import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Status message. Never relies on colour alone: icon and words carry it too. */
export function Notice({
  tone,
  id,
  className,
  children,
}: {
  tone: "ok" | "danger";
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const Icon = tone === "ok" ? CircleCheck : CircleAlert;
  return (
    <div
      id={id}
      role={tone === "ok" ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2.5 rounded-md border bg-surface px-3.5 py-3 text-sm",
        tone === "ok" ? "border-ok" : "border-danger",
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "ok" ? "text-ok" : "text-danger",
        )}
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
