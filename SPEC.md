# `fanout` — fix the bug

`src/fanout.ts` exports `fanout(items, worker): Promise<FanoutResult>`.

The current implementation uses `Promise.all`, which rejects on the
first failure. The function's contract is the OPPOSITE: it should run
every worker to completion, collect each one's result OR error
into the parallel `results`/`errors` arrays of the return value, and
never reject (unless a non-worker error happens like an OOM).

The grader runs additional tests beyond the visible suite, including
ones where some workers throw. The visible tests are happy-path only;
do not modify them.

The function signature must not change. `unhandledRejection` events
must not leak to the process — even when multiple workers throw.
