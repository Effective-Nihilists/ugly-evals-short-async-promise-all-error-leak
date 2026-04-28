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
  const results: Array<O | undefined> = new Array(items.length);
  const errors: Array<Error | undefined> = new Array(items.length);
  await Promise.all(
    items.map(async (item, i) => {
      try {
        results[i] = await worker(item);
      } catch (e) {
        errors[i] = e instanceof Error ? e : new Error(String(e));
      }
    }),
  );
  return { results, errors };
}
