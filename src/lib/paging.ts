/** Supabase returns at most 1,000 rows per request by default. */
const PAGE = 1000;

interface Page<T> {
  data: T[] | null;
  error: unknown;
  count: number | null;
}

/**
 * Reads every row of a query, page by page. The query must have a fixed order that ends in
 * a unique column, and must ask for `count: 'exact'`. Throws the first error it gets.
 */
export async function fetchAll<T extends object>(query: (from: number, to: number) => PromiseLike<Page<unknown>>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error, count } = await query(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as T[]));
    if (!data?.length || rows.length >= (count ?? 0)) return rows;
  }
}
