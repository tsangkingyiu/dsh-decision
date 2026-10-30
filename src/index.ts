/**
 * dsh-decision — System One decision model as a model-facing dsh tool.
 * Provider is dynamic configuration (clef ⇄ jev ⇄ custom) — switchable at
 * runtime via the plugin config (settings.update / Settings UI), no rebuild.
 */
import z from '@deepseek-ai/schemastery'
import { credentialRef } from '@deepseek-ai/dsh-credentials'
import { launchEnvironmentOf } from '@deepseek-ai/dsh-launch-environment'
import type { Context } from '@deepseek-ai/cordis'
import { defineTool, type ToolDefinition } from '@deepseek-ai/dsh-tools'

/* ── Configuration (reactive; keys read at call time via .get()) ─────────── */

const PROVIDER_ENDPOINT_DEFAULTS = {
  clef: 'https://kbollama.kirby727.com/v1/systemone',
  jev: 'https://api.typesafe.ai/v1/systemone',
}

export const Config = z.object({
  // Which provider handles calls made WITHOUT an explicit `provider` arg.
  defaultProvider: z.union([z.const('clef'), z.const('jev')]).default('clef').volatile(),
  providers: z.object({
    clef: z
      .object({
        endpoint: z.string().default(PROVIDER_ENDPOINT_DEFAULTS.clef).volatile(),
        model: z.string().default('clef:latest').volatile(),
        // Env-var NAME holding the key ("" = no auth). Clef on LAN needs none.
        apiKeyEnv: z.string().role('credential-ref').default('').volatile(),
        // Ollama keep_alive in ms; -1 pins the model in VRAM forever.
        keepAliveMs: z.number().step(1).min(-1).default(-1).volatile(),
        timeoutMs: z.number().step(1).min(1).default(120000).volatile(),
      }),
    jev: z
      .object({
        endpoint: z.string().default(PROVIDER_ENDPOINT_DEFAULTS.jev).volatile(),
        model: z.string().default('jev-latest').volatile(),
        apiKeyEnv: z.string().role('credential-ref').default('TYPESAFE_API_KEY').volatile(),
        timeoutMs: z.number().step(1).min(1).default(60000).volatile(),
      }),
  }),
})

/** Shape of a resolved provider block. */
export interface ProviderOptions {
  endpoint: string
  model: string
  apiKeyEnv: string
  keepAliveMs?: number
  timeoutMs: number
}

/** Live snapshot of the plugin config (values, not accessors). */
export interface DecisionConfigSnapshot {
  defaultProvider: 'clef' | 'jev'
  providers: {
    clef: ProviderOptions
    jev: ProviderOptions
  }
}

/* ── System One wire shape (shared by Clef & Jev) ────────────────────────── */

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

function isJsonObject(value: JsonValue): value is { [key: string]: JsonValue } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** A question the caller wants judged. `type` picks the primitive. */
export type SystemOneQuestion = {
  type: 'noul' | 'choice' | 'score'
  instructions: string
  /** choice: named options. score: ordered levels, lowest first. */
  criteria?: Record<string, string> | string[]
}

export type SystemOneRequest = {
  model: string
  state: JsonValue
  questions: Record<string, SystemOneQuestion>
  keep_alive?: number
}

export type SystemOneAnswer =
  | { type: 'noul'; noul: number }
  | {
      type: 'choice'
      value: string
      confidence?: number
      probabilities?: Record<string, number>
    }
  | {
      type: 'score'
      value: string | number
      confidence?: number
      probabilities?: Record<string, number>
    }

/* ── Tool argument schema (what the MODEL passes) ────────────────────────── */

export interface DecideToolArgs {
  provider?: 'clef' | 'jev'
  state: JsonValue
  questions: Record<string, SystemOneQuestion>
}

/* ── Client ──────────────────────────────────────────────────────────────── */

const USER_AGENT = 'dsh-decision/0.1.0'

/**
 * Resolve provider options from the live config snapshot, with per-call
 * override. Throws a descriptive error when auth is missing (Jev) so the
 * tool result points the model at the fixed cause instead of guessing.
 */
function resolveProvider(
  name: 'clef' | 'jev',
  snapshot: DecisionConfigSnapshot,
): ProviderOptions {
  const opts = snapshot.providers[name]
  if (!opts) throw new Error(`decision provider "${name}" is not configured`)
  return opts
}

/** Settle promptly on caller cancellation while still observing the resolver's outcome. */
function abortable<T>(operation: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    operation.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error) => {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}

/** Resolve the API key per operation, using the same precedence as official plugins. */
function makeKeyResolver(ctx: Context) {
  return async (_name: 'clef' | 'jev', opts: ProviderOptions): Promise<string | undefined> => {
    if (!opts.apiKeyEnv) return undefined
    const ref = credentialRef(opts.apiKeyEnv)
    const credentials = ctx.get('credentials')
    if (credentials !== undefined) return (await credentials.resolve(ref))?.value
    const ambient = launchEnvironmentOf(ctx).get(ref)
    return ambient !== undefined && ambient.value.length > 0 ? ambient.value : undefined
  }
}

/**
 * POST one System One request. Uses only native fetch — provider-private,
 * never `ctx.llm` (System One models reject generate-style adapters).
 */
async function callSystemOne(
  opts: ProviderOptions,
  apiKey: string | undefined,
  body: SystemOneRequest,
  callerSignal: AbortSignal,
): Promise<{ status: number; payload: JsonValue }> {
  if (callerSignal.aborted) throw callerSignal.reason
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'user-agent': USER_AGENT,
  }
  if (apiKey) headers['authorization'] = `Bearer ${apiKey}`
  const controller = new AbortController()
  const onCallerAbort = () => controller.abort(callerSignal.reason)
  if (callerSignal.aborted) onCallerAbort()
  else callerSignal.addEventListener('abort', onCallerAbort, { once: true })
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, opts.timeoutMs)
  try {
    const res = await fetch(opts.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    const text = await res.text()
    let payload: JsonValue
    try {
      payload = JSON.parse(text) as JsonValue
    } catch {
      payload = text
    }
    return { status: res.status, payload }
  } catch (error) {
    if (timedOut) {
      throw new Error(`decision: provider request timed out after ${opts.timeoutMs} ms`, { cause: error })
    }
    throw error
  } finally {
    clearTimeout(timer)
    callerSignal.removeEventListener('abort', onCallerAbort)
  }
}

/** Validate the model-facing arguments before touching the network. */
function validateArgs(args: unknown): asserts args is DecideToolArgs {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    throw new Error('decision: expected an argument object')
  }
  const input = args as Record<string, unknown>
  const q = input.questions
  if (typeof q !== 'object' || q === null || Array.isArray(q)) {
    throw new Error('questions: required object keyed by question id')
  }
  const entries = Object.entries(q)
  if (entries.length < 1 || entries.length > 8) {
    throw new Error('questions: expected between 1 and 8 questions')
  }
  for (const [id, value] of entries) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error(`questions.${id}: must be an object`)
    }
    const question = value as Record<string, unknown>
    if (question.type !== 'noul' && question.type !== 'choice' && question.type !== 'score') {
      throw new Error(`questions.${id}.type: expected noul | choice | score`)
    }
    if (typeof question.instructions !== 'string' || question.instructions.length === 0) {
      throw new Error(`questions.${id}.instructions: required non-empty string`)
    }
    if (question.type === 'choice') {
      const criteria = question.criteria
      if (
        typeof criteria !== 'object' ||
        criteria === null ||
        Array.isArray(criteria) ||
        Object.keys(criteria).length < 2 ||
        Object.values(criteria).some((option) => typeof option !== 'string')
      ) {
        throw new Error(`questions.${id}: choice needs ≥2 named string criteria options`)
      }
    }
    if (question.type === 'score') {
      const criteria = question.criteria
      if (!Array.isArray(criteria) || criteria.length < 2 || criteria.some((level) => typeof level !== 'string')) {
        throw new Error(`questions.${id}: score needs ≥2 ordered string criteria levels (lowest first)`)
      }
    }
  }
  if (input.state === undefined || input.state === null || input.state === '') {
    throw new Error('state: required — the content all questions refer to')
  }
}

/* ── Tool definition ─────────────────────────────────────────────────────── */

export const DECISION_TOOL_NAMES = ['decision_ask'] as const

/**
 * Build the model-facing tool. `getSnapshot` returns the CURRENT config
 * values each call — that is what makes the provider dynamic.
 */
export function createDecisionTool(
  getSnapshot: () => DecisionConfigSnapshot,
  resolveApiKey: (name: 'clef' | 'jev', opts: ProviderOptions) => Promise<string | undefined>,
): ToolDefinition {
  return defineTool({
    name: 'decision_ask',
    description: [
      'Ask a System One decision model to return typed judgments (not text):',
      'probability a condition holds (noul), one selected option with per-option',
      'probabilities (choice), or a position on ordered levels (score).',
      'Ask 1–8 independent questions in one call. Does NOT generate prose.',
      'Use instead of guessing whenever a typed verdict with calibration helps.',
    ].join(' '),
    parameters: {
      provider: {
        type: 'string',
        enum: ['clef', 'jev'],
        description: 'Decision provider. Omit = the configured default (currently dynamic via plugin config).',
      },
      state: {
        type: 'json',
        required: true,
        description: 'The content all questions refer to: source text, identities, policies, current facts.',
      },
      questions: {
        type: 'object',
        additionalProperties: true,
        required: true,
        description:
          'Questions keyed by an id you choose. Each: {type: noul|choice|score, instructions, criteria}. choice needs ≥2 named criteria; score needs ≥2 ordered levels (lowest first); noul has no criteria.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: true,
        properties: {
          provider: { type: 'string', required: true },
          model: { type: 'string', required: true },
          answers: { type: 'object', additionalProperties: true, required: true },
          usage: { type: 'object', additionalProperties: true },
        },
      },
      render: renderJson,
    },
    async execute(args, exec) {
      validateArgs(args)
      const snapshot = getSnapshot()
      const name = args.provider ?? snapshot.defaultProvider
      const opts = resolveProvider(name, snapshot)
      if (exec.signal.aborted) throw exec.signal.reason
      const apiKey = await abortable(resolveApiKey(name, opts), exec.signal)
      if (opts.apiKeyEnv && !apiKey) {
        throw new Error(
          `decision: missing API key for provider "${name}" — set env ${opts.apiKeyEnv} or switch provider (currently configured default: ${snapshot.defaultProvider})`,
        )
      }
      const body: SystemOneRequest = { model: opts.model, state: args.state, questions: args.questions }
      if (name === 'clef' && opts.keepAliveMs !== undefined) body.keep_alive = opts.keepAliveMs
      const { status, payload } = await callSystemOne(opts, apiKey, body, exec.signal)
      if (status !== 200) {
        const detail = typeof payload === 'object' && payload !== null ? JSON.stringify(payload, null, 2) : String(payload)
        throw new Error(`decision: provider "${name}" returned HTTP ${status}: ${detail}`)
      }
      if (!isJsonObject(payload)) {
        throw new Error(`decision: provider "${name}" returned a non-object success payload`)
      }
      const answers = payload.answers ?? {}
      const usage = payload.usage ?? {}
      if (!isJsonObject(answers) || !isJsonObject(usage)) {
        throw new Error(`decision: provider "${name}" returned invalid answers or usage; expected objects`)
      }
      return {
        provider: name,
        model: String(payload.model ?? opts.model),
        answers,
        usage,
      }
    },
  })
}

function renderJson(_args: unknown, value: unknown): [{ type: 'text'; text: string }] {
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

/* ── Plugin entry (0.2.1 pattern: apply(ctx, config), reactive accessors) ── */

export const name = 'dsh-decision'
export const inject = ['tools']

type DecisionConfig = ReturnType<typeof Config>

/** Pull plain values out of the reactive config accessors. */
function snapshot(config: DecisionConfig): DecisionConfigSnapshot {
  return {
    defaultProvider: config.defaultProvider.get(),
    providers: {
      clef: {
        endpoint: config.providers.clef.endpoint.get(),
        model: config.providers.clef.model.get(),
        apiKeyEnv: config.providers.clef.apiKeyEnv.get(),
        keepAliveMs: config.providers.clef.keepAliveMs.get(),
        timeoutMs: config.providers.clef.timeoutMs.get(),
      },
      jev: {
        endpoint: config.providers.jev.endpoint.get(),
        model: config.providers.jev.model.get(),
        apiKeyEnv: config.providers.jev.apiKeyEnv.get(),
        timeoutMs: config.providers.jev.timeoutMs.get(),
      },
    },
  }
}

export function apply(ctx: Context, config: DecisionConfig): void {
  // Read the LIVE config at every call — provider switching needs no rebuild.
  const resolveKey = makeKeyResolver(ctx)
  const tool = createDecisionTool(() => snapshot(config), resolveKey)
  ctx.tools.register(tool)
  ctx.logger.info('dsh-decision mounted (decision_ask; clef + jev providers)')
}