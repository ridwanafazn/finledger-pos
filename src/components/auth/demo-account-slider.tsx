"use client";

import { useCallback, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Store,
  User,
  UserCog,
} from "lucide-react";
import type { DemoAccount } from "@/lib/demo-accounts";
import { cn } from "@/lib/utils";

const ICONS: Record<DemoAccount["role"], typeof User> = {
  CUSTOMER: User,
  MERCHANT: Store,
  ADMIN: UserCog,
};

const FADE_MASK = "linear-gradient(to right, #000 calc(100% - 1.75rem), transparent)";
const FADE_EDGE = {
  maskImage: FADE_MASK,
  WebkitMaskImage: FADE_MASK,
} as const;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Demo accounts as a swipeable row: native scroll-snap does the swiping, the
 * arrows and arrow keys move one card, and the next card peeks in to show there
 * is more. Picking a card signs in immediately.
 */
export function DemoAccountSlider({
  accounts,
  disabled,
  pendingUsername,
  onSelect,
}: {
  accounts: DemoAccount[];
  disabled: boolean;
  pendingUsername: string | null;
  onSelect: (account: DemoAccount) => void;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const targetRef = useRef<number | null>(null);
  const lockTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const last = accounts.length - 1;

  const releaseTarget = useCallback(() => {
    clearTimeout(lockTimer.current);
    targetRef.current = null;
  }, []);

  // Cheap enough to run on every scroll event (a few offsets), and it must not
  // wait for a frame, so the counter never lags behind the cards.
  const syncIndex = useCallback(() => {
    // While an arrow-driven scroll is in flight the target wins, otherwise the
    // counter flips back through the cards the animation passes over.
    if (targetRef.current !== null) return;
    const track = trackRef.current;
    if (!track) return;
    const slides = Array.from(track.children) as HTMLElement[];
    if (slides.length === 0) return;

    // The last card is snapped to the right edge, so the end of the track is
    // the last card even though it cannot reach the left edge.
    if (track.scrollWidth - track.clientWidth - track.scrollLeft < 4) {
      setIndex(slides.length - 1);
      return;
    }

    const origin = slides[0].offsetLeft;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    slides.forEach((slide, slideIndex) => {
      const distance = Math.abs(slide.offsetLeft - origin - track.scrollLeft);
      if (distance < nearestDistance) {
        nearest = slideIndex;
        nearestDistance = distance;
      }
    });
    setIndex(nearest);
  }, []);

  const goTo = useCallback((target: number, focusCard = false) => {
    const track = trackRef.current;
    if (!track) return;
    const slides = Array.from(track.children) as HTMLElement[];
    const next = Math.min(Math.max(target, 0), slides.length - 1);
    track.scrollTo({
      left:
        next === slides.length - 1
          ? track.scrollWidth - track.clientWidth
          : slides[next].offsetLeft - slides[0].offsetLeft,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    setIndex(next);
    targetRef.current = next;
    clearTimeout(lockTimer.current);
    // `scrollend` releases the lock; the timer covers browsers without it.
    lockTimer.current = setTimeout(() => {
      targetRef.current = null;
    }, 900);
    if (focusCard) {
      slides[next]
        .querySelector<HTMLButtonElement>("button")
        ?.focus({ preventScroll: true });
    }
  }, []);

  function handleKeyDown(event: React.KeyboardEvent<HTMLUListElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    // Move from the card that has focus, not from the last scroll position.
    const slides = Array.from(trackRef.current?.children ?? []);
    const from = slides.findIndex((slide) =>
      slide.contains(event.target as Node),
    );
    if (from < 0) return;
    const to = from + (event.key === "ArrowRight" ? 1 : -1);
    if (to < 0 || to > last) return;
    event.preventDefault();
    goTo(to, true);
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Akun demo"
      className="min-w-0"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[13px] font-semibold text-ink-900">
          Coba akun demo
        </h3>
        <div className="flex items-center gap-2">
          <span
            aria-live="polite"
            className="min-w-8 text-right text-[12px] font-medium tabular-nums text-ink-500"
          >
            {index + 1}/{accounts.length}
          </span>
          {[
            { label: "Akun sebelumnya", Icon: ChevronLeft, step: -1 },
            { label: "Akun berikutnya", Icon: ChevronRight, step: 1 },
          ].map(({ label, Icon, step }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onClick={() => goTo((targetRef.current ?? index) + step)}
              disabled={step < 0 ? index === 0 : index === last}
              className="relative grid size-8 place-items-center rounded-full border border-border bg-surface text-ink-700 transition-colors duration-150 after:absolute after:-inset-1.5 after:content-[''] hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-surface"
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>

      <ul
        ref={trackRef}
        onScroll={syncIndex}
        onScrollEnd={() => {
          releaseTarget();
          syncIndex();
        }}
        onPointerDown={releaseTarget}
        onWheel={releaseTarget}
        onKeyDown={handleKeyDown}
        // Soften the cut edge of the peeking card while more cards remain.
        style={index < last ? FADE_EDGE : undefined}
        className="no-scrollbar relative -mx-1 mt-2.5 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-1 py-1.5"
      >
        {accounts.map((account, slideIndex) => {
          const Icon = ICONS[account.role];
          const loading = pendingUsername === account.username;
          const active = slideIndex === index;
          return (
            <li
              key={account.username}
              role="group"
              aria-roledescription="slide"
              aria-label={`${slideIndex + 1} dari ${accounts.length}`}
              className="min-w-0 shrink-0 basis-[88%] snap-start last:snap-end"
            >
              <button
                type="button"
                onClick={() => onSelect(account)}
                disabled={disabled}
                className={cn(
                  "group flex h-full min-h-[6.75rem] w-full flex-col justify-between rounded-2xl border p-3.5 text-left transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out",
                  "hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-14px_rgb(0_0_0/0.25)] active:translate-y-0 active:shadow-none",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
                  "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none",
                  active
                    ? "border-brand-200 bg-brand-50/70"
                    : "border-border bg-surface hover:border-brand-200",
                )}
              >
                <span className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-brand-600 shadow-xs ring-1 ring-border">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-bold leading-tight text-ink-900">
                      {account.title}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-[12px] leading-snug text-ink-500">
                      {account.description}
                    </span>
                  </span>
                </span>

                <span className="mt-3 flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] text-ink-500">
                    {account.username} · {account.password}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-brand-600">
                    {loading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <>
                        Masuk
                        <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
