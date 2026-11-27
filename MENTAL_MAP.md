# Mental Map: Incident Triage Harness

**What:** a generic, durable agent runtime (the harness) on Claude, plus an incident triage agent that runs on it.
**Path:** learn it (Days 1-3) → harden it (Weeks 2-3) → release as open source (Week 4). CCA exam prep runs alongside.
**Proof we're aiming for:** swap the domain, and `harness/` changes zero lines.

## How it flows

```
browser ─ws─> server/ws.ts ─> index.ts startIncident() ─> harness/runtime.ts runAgent(agent)
                                                            loop: askClaude → stop_reason?
                                                              end_turn → done
                                                              tool_use → runTool() → tool_result → repeat
runtime ─emit()─> bus ─subscribe─> ws.ts ─> browser (inspector)
```

| Layer | Files | Generic? |
|---|---|---|
| Transports | `server/ws.ts`, `http.ts`, `index.ts` (composition root) | yes |
| Harness | `harness/runtime.ts`, `tool.ts`, `agent.ts`, `bus.ts`, `model.ts` | yes |
| Domain pack | `domains/incident/` data, tools, prompt, agent | no |

## Status

**Now:** Ch1, refactor to `@anthropic-ai/sdk` + `Tool`/`Agent` injection. Waiting on your test run.
**Next:** Ch1 Step 5, failure drill (crash mid-run) + CCA lens + concept check.

- [x] Ch1 Steps 0-4: starter, plumbing, Claude, domain pack, ReAct loop (root cause found correctly)
- [ ] Ch1 Step 5: failure drill
- [ ] Ch2 durability · Ch3 sandbox · Ch4 memory · Ch5 handoffs · Ch6 supervisor · Ch7 approval
- [ ] Day 3: domain-agnostic harness, victim service + chaos script, Incident Console UI, mock exam
- [ ] Weeks 2-4: harden (real sandbox, auth, idempotency, injection defense), MCP + GitHub + Slack, evals, release

**Known agent gaps (from first run):** never checked traffic, never saw payments red herring, posted status without approval, asked for approval after the run ended.

## Key decisions

| Decision | Why |
|---|---|
| `@anthropic-ai/sdk` only | One SDK; code uses the same words as the API docs and the CCA exam |
| We own the loop (no Agent SDK) | The loop is the thing we're learning to build |
| Harness runs tools, not the SDK | The gap between "Claude asks" and "tool runs" is where Ch2/3/7 plug in |
| Agent injected into `runAgent` | Harness stays generic; swapping domain is one line in `index.ts` |
| Incident domain from Ch1 | Every chapter fits one real story; harness logic on `main` is still the answer key |
| Fixtures with planted root cause + red herrings | Correctness is measurable, which sets up evals |
| ISO 8601 UTC timestamps | The investigation is time correlation |
| Deterministic work in tools, judgement in the model | LLMs are unreliable at filtering and arithmetic |
| In-memory state in Ch1 on purpose | Feel the crash before fixing it |
| Open source + portfolio, not a pilot | No real incidents at work; the victim service gives realistic ones |
| You type the code, I explain it | Keeps your vocabulary strong |

## Working agreements

- One step at a time: goal, problem solved, code, pattern, check
- No push and no push reminders until you say so
- One command per code block (Windows PowerShell 5.1, no `&&`)

**Patterns so far:** Observer/Pub-Sub · Composition Root · Adapter · Strategy · Command · ReAct · Registry · Dependency Injection
**Open:** exam date · hours per day
