import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiProblem, PageResponse } from "@/types/api";

/** A list with its loading, error and empty states, and the page buttons. */
export function PagedList<T extends { id: string }>({
  name,
  data,
  error,
  empty,
  onRetry,
  onPage,
  children,
}: {
  /** What the list holds, for example "pembayaran". */
  name: string;
  data: PageResponse<T> | null;
  error: ApiProblem | null;
  empty: string;
  onRetry: () => void;
  onPage: (page: number) => void;
  children: (item: T) => React.ReactNode;
}) {
  if (error) {
    return (
      <Notice tone="danger" className="mt-5">
        <p>
          Daftar {name} tidak dapat dimuat. {error.detail ?? error.title}
        </p>
        <Button variant="outline" className="mt-3" onClick={onRetry}>
          Coba lagi
        </Button>
      </Notice>
    );
  }
  if (!data) {
    return (
      <div role="status" className="mt-5 grid gap-2">
        <span className="sr-only">Memuat daftar {name}</span>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-16" />
        ))}
      </div>
    );
  }
  const { number, totalPages } = data.page;
  return (
    <>
      {data.content.length === 0 ? (
        <p role="status" className="mt-5 rounded-md bg-surface-muted px-4 py-5">
          {empty}
        </p>
      ) : (
        <ul className="mt-5 border-t border-border">
          {data.content.map((item) => (
            <li key={item.id} className="border-b border-border">
              {children(item)}
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 ? (
        <nav
          aria-label={`Halaman daftar ${name}`}
          className="mt-4 flex items-center justify-between gap-3"
        >
          <Button
            variant="outline"
            disabled={number === 0}
            onClick={() => onPage(number - 1)}
          >
            Sebelumnya
          </Button>
          <span role="status" className="text-sm tabular-nums">
            Halaman {number + 1} dari {totalPages}
          </span>
          <Button
            variant="outline"
            disabled={number + 1 >= totalPages}
            onClick={() => onPage(number + 1)}
          >
            Berikutnya
          </Button>
        </nav>
      ) : null}
    </>
  );
}
