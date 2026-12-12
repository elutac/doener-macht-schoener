"use client";

import { useId, useState } from "react";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: number;
  label?: string;
  /** Called with the star value under the pointer, or null when it leaves. */
  onHoverChange?: (value: number | null) => void;
}

const GOLD = "#f2a93b";
const EMPTY = "#3a342a";

/**
 * Half-step (0.5) star rating from 0.5 to 5.
 * Interactive when onChange is given: click/tap left or right half of a star,
 * or use the arrow keys.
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
  const setHover = (v: number | null) => {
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

  return (
    <div
      className={`inline-flex items-center ${interactive ? "gap-1" : "gap-0.5"}`}
      style={{ lineHeight: 0 }}
      role={interactive ? "slider" : "img"}
      aria-label={label ?? `${value} von 5 Sternen`}
      aria-valuemin={interactive ? 0.5 : undefined}
      aria-valuemax={interactive ? 5 : undefined}
      aria-valuenow={interactive ? value : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={onKey}
      onMouseLeave={() => setHover(null)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = shown >= star ? "full" : shown >= star - 0.5 ? "half" : "empty";
        return (
          <span
            key={star}
            className={`relative inline-block ${interactive ? "cursor-pointer transition-transform hover:scale-110" : ""}`}
            style={{ width: size, height: size }}
          >
            {interactive && (
              <>
                <span
                  className="absolute inset-y-0 left-0 z-10 w-1/2"
                  onMouseEnter={() => setHover(star - 0.5)}
                  onClick={() => {
                    onChange!(star - 0.5);
                    setHover(null);
                  }}
                />
                <span
                  className="absolute inset-y-0 right-0 z-10 w-1/2"
                  onMouseEnter={() => setHover(star)}
                  onClick={() => {
                    onChange!(star);
                    setHover(null);
                  }}
                />
              </>
            )}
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
