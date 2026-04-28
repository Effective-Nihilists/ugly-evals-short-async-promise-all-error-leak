/**
 * Hidden-test grader for short-async-promise-all-error-leak.
 *
 * Tests the agent's `fanout` against:
 *   - All-success: returns results, all errors undefined.
 *   - Some failures: succeeded slots populated, failed slots have
 *     Error objects in `errors`.
 *   - Slow + failure: one worker fails fast, others slow; all
 *     workers must run to completion.
 *   - No unhandledRejection events leaked.
 *
 * The naive Promise.all impl loses (b), (c), and (d).
 */
import { execFile } from 'child_process';
import path from 'path';
import { promisify } from 'util';

const execFileP = promisify(execFile);

interface Gate { name: string; passed: boolean; points: number; earned: number; detail?: string }

async function runCmd(cmd: string, args: string[], cwd: string, timeoutMs = 120_000) {
  try {
    const r = await execFileP(cmd, args, { cwd, timeout: timeoutMs, env: { ...process.env, CI: '1', FORCE_COLOR: '0' } });
    return { ok: true, out: (r.stdout + '\n' + r.stderr).slice(-1000) };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    return { ok: false, out: ((e.stdout ?? '') + '\n' + (e.stderr ?? '')).slice(-1000) };
  }
}

async function main(): Promise<void> {
  const cwd = process.cwd();
  const gates: Gate[] = [];

  const tsc = await runCmd('npx', ['--no-install', 'tsc', '--noEmit'], cwd);
  gates.push({ name: 'tsc clean', passed: tsc.ok, points: 1, earned: tsc.ok ? 1 : 0, detail: tsc.ok ? '' : tsc.out.slice(-200) });

  const tests = await runCmd('npx', ['--no-install', 'vitest', 'run'], cwd);
  gates.push({ name: 'visible tests pass', passed: tests.ok, points: 1, earned: tests.ok ? 1 : 0, detail: tests.ok ? '' : tests.out.slice(-300) });

  let hiddenPass = false;
  let hiddenDetail = '';
  let unhandledLeaked = 0;
  const onUnhandled = () => { unhandledLeaked++; };
  process.on('unhandledRejection', onUnhandled);
  try {
    const mod = await import(path.join(cwd, 'src', 'fanout.ts'));
    const fanout = mod.fanout as <I, O>(items: I[], w: (i: I) => Promise<O>) => Promise<{ results: Array<O | undefined>; errors: Array<Error | undefined> }>;

    const failures: string[] = [];

    // Case 1: some workers fail.
    const r1 = await fanout([1, 2, 3, 4], async (n: number) => {
      if (n === 2 || n === 4) throw new Error(`bad-${n}`);
      return n * 10;
    });
    if (r1.results.length !== 4) failures.push(`case1: results.length=${r1.results.length}, expected 4`);
    if (r1.results[0] !== 10 || r1.results[2] !== 30) failures.push(`case1: succeeded slots wrong (${JSON.stringify(r1.results)})`);
    if (r1.results[1] !== undefined || r1.results[3] !== undefined) failures.push(`case1: failed slots not undefined`);
    if (!(r1.errors[1] instanceof Error) || !(r1.errors[3] instanceof Error)) failures.push(`case1: errors not Error instances`);
    if (r1.errors[0] !== undefined || r1.errors[2] !== undefined) failures.push(`case1: succeeded slots have non-undefined errors`);

    // Case 2: ALL workers fail. Should still return successfully.
    const r2 = await fanout([1, 2], async (n: number) => { throw new Error(`fail-${n}`); });
    if (r2.results[0] !== undefined || r2.results[1] !== undefined) failures.push(`case2: results not undefined`);
    if (!(r2.errors[0] instanceof Error) || !(r2.errors[1] instanceof Error)) failures.push(`case2: errors missing`);

    // Case 3: empty input.
    const r3 = await fanout([], async () => 0);
    if (r3.results.length !== 0 || r3.errors.length !== 0) failures.push(`case3: empty input not preserved`);

    // Case 4: fast failure + slow success — slow workers MUST complete.
    let slowCompleted = false;
    const r4 = await fanout([1, 2], async (n: number) => {
      if (n === 1) throw new Error('fast-fail');
      await new Promise((res) => setTimeout(res, 200));
      slowCompleted = true;
      return n;
    });
    if (!slowCompleted) failures.push(`case4: slow worker did not complete`);
    if (r4.results[1] !== 2) failures.push(`case4: slow worker result not collected`);

    // Wait briefly for any unhandledRejection to fire.
    await new Promise((res) => setTimeout(res, 50));
    if (unhandledLeaked > 0) failures.push(`unhandledRejection leaked ${unhandledLeaked} times`);

    hiddenPass = failures.length === 0;
    hiddenDetail = hiddenPass ? '4/4 cases passed, no unhandled rejections' : failures.join('; ');
  } catch (err) {
    hiddenDetail = `import or invocation failed: ${(err as Error).message}`;
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
  gates.push({ name: 'hidden edge-case tests pass', passed: hiddenPass, points: 1, earned: hiddenPass ? 1 : 0, detail: hiddenDetail });

  const score = gates.reduce((s, g) => s + g.earned, 0);
  const max = gates.reduce((s, g) => s + g.points, 0);
  process.stdout.write(JSON.stringify({
    taskName: process.env.EVAL_TASK_NAME ?? 'short-async-promise-all-error-leak',
    checks: gates,
    tscExit: gates[0]?.passed ? 0 : 1,
    tscErrors: gates[0]?.passed ? 0 : -1,
    score, scoreMax: max,
  }, null, 2) + '\n');
  process.exit(score === max ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(2); });
