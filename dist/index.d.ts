/**
 * dsh-decision — System One decision model as a model-facing dsh tool.
 * Provider is dynamic configuration (clef ⇄ jev ⇄ custom) — switchable at
 * runtime via the plugin config (settings.update / Settings UI), no rebuild.
 */
import z from '@deepseek-ai/schemastery';
import type { Context } from '@deepseek-ai/cordis';
import { type ToolDefinition } from '@deepseek-ai/dsh-tools';
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    defaultProvider: z<"clef" | "jev", "clef" | "jev", "volatile-defined">;
    providers: z<Schemastery.ObjectS<NoInfer<{
        clef: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
        jev: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
    }>>, Schemastery.ObjectT<NoInfer<{
        clef: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
        jev: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
    }>>, "plain">;
}>>, Schemastery.ObjectT<NoInfer<{
    defaultProvider: z<"clef" | "jev", "clef" | "jev", "volatile-defined">;
    providers: z<Schemastery.ObjectS<NoInfer<{
        clef: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
        jev: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
    }>>, Schemastery.ObjectT<NoInfer<{
        clef: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            keepAliveMs: z<number, number, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
        jev: z<Schemastery.ObjectS<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, Schemastery.ObjectT<NoInfer<{
            endpoint: z<string, string, "volatile-defined">;
            model: z<string, string, "volatile-defined">;
            apiKeyEnv: z<string, string, "volatile-defined">;
            timeoutMs: z<number, number, "volatile-defined">;
        }>>, "plain">;
    }>>, "plain">;
}>>, "plain">;
/** Shape of a resolved provider block. */
export interface ProviderOptions {
    endpoint: string;
    model: string;
    apiKeyEnv: string;
    keepAliveMs?: number;
    timeoutMs: number;
}
/** Live snapshot of the plugin config (values, not accessors). */
export interface DecisionConfigSnapshot {
    defaultProvider: 'clef' | 'jev';
    providers: {
        clef: ProviderOptions;
        jev: ProviderOptions;
    };
}
type JsonValue = null | boolean | number | string | JsonValue[] | {
    [key: string]: JsonValue;
};
/** A question the caller wants judged. `type` picks the primitive. */
export type SystemOneQuestion = {
    type: 'noul' | 'choice' | 'score';
    instructions: string;
    /** choice: named options. score: ordered levels, lowest first. */
    criteria?: Record<string, string> | string[];
};
export type SystemOneRequest = {
    model: string;
    state: JsonValue;
    questions: Record<string, SystemOneQuestion>;
    keep_alive?: number;
};
export type SystemOneAnswer = {
    type: 'noul';
    noul: number;
} | {
    type: 'choice';
    value: string;
    confidence?: number;
    probabilities?: Record<string, number>;
} | {
    type: 'score';
    value: string | number;
    confidence?: number;
    probabilities?: Record<string, number>;
};
export interface DecideToolArgs {
    provider?: 'clef' | 'jev';
    state: JsonValue;
    questions: Record<string, SystemOneQuestion>;
}
export declare const DECISION_TOOL_NAMES: readonly ["decision_ask"];
/**
 * Build the model-facing tool. `getSnapshot` returns the CURRENT config
 * values each call — that is what makes the provider dynamic.
 */
export declare function createDecisionTool(getSnapshot: () => DecisionConfigSnapshot, resolveApiKey: (name: 'clef' | 'jev', opts: ProviderOptions) => Promise<string | undefined>): ToolDefinition;
export declare const name = "dsh-decision";
export declare const inject: string[];
type DecisionConfig = ReturnType<typeof Config>;
export declare function apply(ctx: Context, config: DecisionConfig): void;
export {};
