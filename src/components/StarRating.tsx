"use client";

import { useId, useRef, useState } from "react";
import { starsAt } from "@/lib/starDrag";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: number;
  label?: string;
  /** Called with the star value under the pointer or finger, or null when it leaves. */
  onHoverChange?: (value: number | null) => void;
}

const GOLD = "#f2a93b";
const EMPTY = "#3a342a";

/**
 * Half-step (0.5) star rating from 0.5 to 5.
 * Interactive when onChange is given: click/tap left or right half of a star,
 * swipe across the stars for more or fewer, or use the arrow keys. The value is
 * only set on release, so scrolling the page from the stars changes nothing.
 */
export default function StarRating({
  value,
  onChange,
  readOnly = !onChange,
  size = 24,
  label,
  onHoverChange,
}: StarRatingProps) {
  const [hover, setHoverState] = useState<number | null>(null);
  // A ref, because several pointer events can arrive before the next render.
  const lastHover = useRef<number | null>(null);
  const dragging = useRef(false);
  const setHover = (v: number | null) => {
    if (v === lastHover.current) return;
    lastHover.current = v;
    setHoverState(v);
    onHoverChange?.(v);
  };
  const uid = useId();
  const shown = hover ?? value;
  const interactive = !readOnly && !!onChange;

  function onKey(e: React.KeyboardEvent) {
    if (!interactive) return;
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 0.5 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -0.5 : 0;
    if (step) {
      e.preventDefault();
      onChange!(Math.min(5, Math.max(0.5, (value || 0) + step)));
    }
  }

  const valueAt = (e: React.PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    return starsAt(e.clientX - left, width);
  };

  const pointerHandlers: React.HTMLAttributes<HTMLDivElement> = {
    onPointerDown: (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      dragging.current = true;
      // Keep following the finger when it slides off the stars.
      e.currentTarget.setPointerCapture(e.pointerId);
      setHover(valueAt(e));
    },
    onPointerMove: (e) => {
      if (e.isPrimary && (dragging.current || e.pointerType === "mouse")) setHover(valueAt(e));
    },
    onPointerUp: (e) => {
      if (!e.isPrimary || !dragging.current) return;
      dragging.current = false;
      onChange!(valueAt(e));
      setHover(null);
    },
    // The browser took over the gesture (vertical scrolling): keep the old value.
    onPointerCancel: (e) => {
      if (!e.isPrimary) return;
      dragging.current = false;
      setHover(null);
    },
    onPointerLeave: () => {
      if (!dragging.current) setHover(null);
    },
  };

  return (
    <div
      // touch-pan-y: sideways swipes are ours, vertical ones still scroll the page.
      // The vertical padding only enlarges the touch area, not the layout.
      className={`inline-flex items-center ${
        interactive
          ? "-my-2 cursor-pointer touch-pan-y select-none gap-1 py-2 [-webkit-touch-callout:none]"
          : "gap-0.5"
      }`}
      style={{ lineHeight: 0 }}
      role={interactive ? "slider" : "img"}
      aria-label={label ?? `${value} von 5 Sternen`}
      aria-valuemin={interactive ? 0.5 : undefined}
      aria-valuemax={interactive ? 5 : undefined}
      aria-valuenow={interactive ? value : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={onKey}
      {...(interactive ? pointerHandlers : {})}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = shown >= star ? "full" : shown >= star - 0.5 ? "half" : "empty";
        return (
          <span
            key={star}
            className={`relative inline-block ${interactive ? "transition-transform hover:scale-110" : ""}`}
            style={{ width: size, height: size }}
          >
            <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
              {fill === "half" && (
                <defs>
                  <linearGradient id={`${uid}-${star}`}>
                    <stop offset="50%" stopColor={GOLD} />
                    <stop offset="50%" stopColor={EMPTY} />
                  </linearGradient>
                </defs>
              )}
              <path
                d="M12 2.5l2.85 5.95 6.55.85-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.1 1.2-6.5-4.8-4.5 6.55-.85z"
                fill={fill === "full" ? GOLD : fill === "half" ? `url(#${uid}-${star})` : EMPTY}
                stroke={fill === "empty" ? "#4a4236" : GOLD}
                strokeWidth="0.8"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        );
      })}
    </div>
  );
}
