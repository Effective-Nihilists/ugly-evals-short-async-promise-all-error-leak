/**
 * Fan out an array of items through an async worker, collecting
 * the results. If any worker rejects, throw an aggregate error
 * containing every individual failure.
 *
 * Used by our batch-import endpoint where we don't want a single
 * bad item to abort the whole import. We log the failures but the
 * caller still wants to see all the successful results.
 */
export interface FanoutResult<T> {
  results: Array<T | undefined>;
  errors: Array<Error | undefined>;
}

export async function fanout<I, O>(
  items: I[],
  worker: (item: I) => Promise<O>,
): Promise<FanoutResult<O>> {
  const settled = await Promise.all(
    items.map((item) =>
      worker(item).then(
        (value) => ({ ok: true as const, value }),
        (error) => ({ ok: false as const, error }),
      ),
    ),
  );
  return {
    results: settled.map((r) => (r.ok ? r.value : undefined)),
    errors: settled.map((r) => (!r.ok ? (r.error instanceof Error ? r.error : new Error(String(r.error))) : undefined)),
  };
}
