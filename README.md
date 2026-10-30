# dsh-decision

DeepSeek Harness plugin that exposes a **System One decision model** as a
model-facing tool (`decision_ask`). The active provider is **dynamic
configuration** — switch between the local **Clef** and the hosted **Jev**
(otherwise identical request shapes) at runtime, no rebuild.

## Why

- The chat model gets a calibrated typed-judgment primitive (noul / choice /
  score) instead of prompting-and-parsing prose.
- Provider routing is configuration, not code: flip `providers.defaultProvider`
  (or pass `provider` per call) and the tool follows.

## Install (profile-scoped)

```bash
cd ~/.dsh/profiles/web
npm install /path/to/dsh-decision        # or: npm pack && npm install <tgz>
dsh plugin --profile web allow-version @tsangkingyiu/dsh-decision@<ver> --dsh-version $(dsh --version) --accept-risk
systemctl restart dsh-web   # plugin rows are not hot-mounted
```

## Configuration (all keys hot-reloadable)

```yaml
decision:
  defaultProvider: clef          # clef | jev
  providers:
    clef:
      endpoint: https://kbollama.kirby727.com/v1/systemone
      model: clef:latest
      apiKeyEnv: ''              # LAN-local, no auth
      keepAliveMs: -1            # pin the model in VRAM
      timeoutMs: 120000
    jev:
      endpoint: https://api.typesafe.ai/v1/systemone
      model: jev-latest
      apiKeyEnv: TYPESAFE_API_KEY
      timeoutMs: 60000
```

`TYPESAFE_API_KEY` is read from the launching environment for the Jev route.
Per-call override: the model may pass `provider: "clef" | "jev"`.

## Data-residency note

Clef runs on the LAN (no egress) — safe for NDA/pricebook class judgments.
Jev sends `state` to api.typesafe.ai — egress requires owner sign-off.

## Tool contract

`decision_ask(provider?, state, questions)`

- `state`: string | object | array — everything the questions refer to.
- `questions`: object keyed by id:
  - `{type: 'noul', instructions}` — P(true) 0–1
  - `{type: 'choice', instructions, criteria: {a: '…', b: '…'}}` — ≥2 options
  - `{type: 'score', instructions, criteria: ['low', '…', 'high']}` — ≥2 ordered levels
- Returns `{provider, model, answers, usage}` — answers keyed by question id,
  each shaped exactly like the System One API's answer for its type.

## License

MIT