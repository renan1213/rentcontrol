const PAGE_SIZE = 1000;

type PageError = {
  message: string;
  code?: string | null;
  details?: string | null;
  hint?: string | null;
};

type PageResult<T> = PromiseLike<{ data: T[] | null; error: PageError | null }>;

/**
 * Supabase/PostgREST limits each response to 1000 rows by default.
 * This helper pages through the full result set so aggregations are never silently truncated.
 * The query factory must produce a stable ordering for consistent pagination.
 */
export async function fetchAll<T>(
  build: (from: number, to: number) => PageResult<T>,
  maxPages = 50,
): Promise<{ data: T[]; error: string | null }> {
  const all: T[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const from = page * PAGE_SIZE;
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) {
      // Log the full PostgREST payload here, where it is still available; callers only receive the public string.
      console.error("fetchAll: falha em consulta paginada", {
        page,
        from,
        to: from + PAGE_SIZE - 1,
        message: error.message,
        code: error.code ?? null,
        details: error.details ?? null,
        hint: error.hint ?? null,
      });
      return { data: [], error: error.message };
    }
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) {
      return { data: all, error: null };
    }
  }
  console.error("fetchAll: limite de páginas excedido", { maxPages, pageSize: PAGE_SIZE, rowsLoaded: all.length });
  return { data: all, error: "Limite de registros excedido para este período. Reduza o período." };
}
