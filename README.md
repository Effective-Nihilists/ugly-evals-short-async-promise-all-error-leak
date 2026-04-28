# short-async-promise-all-error-leak

A coding-agent eval task from [ugly-studio](https://github.com/Effective-Nihilists). The `main` branch is the starting state — the same fixture an agent sees on turn 0.

**Kind:** `bug-fix`  •  **Tags:** `ts`, `async`, `short-adversarial`, `edge-cases`

## Prompt

> Read SPEC.md, then fix `fanout` in src/fanout.ts so the grader passes. The grader runs additional tests beyond the visible suite.

## Success criteria

fanout runs every worker to completion, collects results and errors per slot, and never leaks unhandledRejection events. Visible tests still pass; tsc clean.

## Budget

- Max turns: 12
- Max cost (USD): 1.5
- Timeout: 600s

## Branches

Each eval run pushes a branch named `<model-slug>-<unix-timestamp>` (e.g. `opus-4-7-1745764987`, `auto-1745765012`). Diff any branch against `main` to see what that model produced.

## Local run

```bash
npm install
npm test  # if defined — see package.json
```

## Grading

If `eval/check.ts` exists, the eval harness runs it after the agent finishes. It returns a deterministic pass/fail scorecard.
