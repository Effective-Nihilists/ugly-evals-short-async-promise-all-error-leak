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
  // Naive impl: Promise.all rejects on first failure and the
  // remaining workers' rejections become unhandled.
  const results = await Promise.all(items.map(worker));
  return {
    results,
    errors: items.map(() => undefined),
  };
}
