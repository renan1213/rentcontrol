import type { JSX } from "react";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

export const DEFAULT_PAGE_SIZE = 15;

type PaginationProps = {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
};

export function paginate<T>(rows: T[], pageParam: string | undefined, pageSize = DEFAULT_PAGE_SIZE): { rows: T[]; page: number; total: number; pageSize: number } {
  const parsed = Number.parseInt(pageParam ?? "1", 10);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), totalPages) : 1;
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), page, total: rows.length, pageSize };
}

function hrefFor(basePath: string, params: Record<string, string | undefined>, page: number): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && key !== "page" && key !== "sucesso" && key !== "erro") search.set(key, value);
  }
  if (page > 1) search.set("page", String(page));
  const qs = search.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function Pagination({ basePath, params, page, pageSize, total }: PaginationProps): JSX.Element | null {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3 border-t border-border-subtle px-4 py-3 text-sm">
      <p className="text-xs text-muted-foreground">
        {from}–{to} de {total}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={hrefFor(basePath, params, page - 1)} className="btn btn-secondary btn-sm" aria-label="Página anterior">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" /> Anterior
          </Link>
        ) : (
          <span className="btn btn-secondary btn-sm pointer-events-none opacity-40" aria-hidden="true">
            <ChevronLeft className="h-3.5 w-3.5" /> Anterior
          </span>
        )}
        <span className="px-1 text-xs text-muted">
          {page} / {totalPages}
        </span>
        {page < totalPages ? (
          <Link href={hrefFor(basePath, params, page + 1)} className="btn btn-secondary btn-sm" aria-label="Próxima página">
            Próxima <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <span className="btn btn-secondary btn-sm pointer-events-none opacity-40" aria-hidden="true">
            Próxima <ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </nav>
  );
}
