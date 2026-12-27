/** Help under a field; an error takes its place. */
export function Hint({
  id,
  error,
  children,
}: {
  id: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      id={id}
      className={
        error ? "text-sm font-semibold text-danger" : "text-sm text-ink-500"
      }
    >
      {error ?? children}
    </p>
  );
}
