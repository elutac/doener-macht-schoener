"use client";

import { useState } from "react";

interface StarRatingProps {
  value: number;
  onChange?: (value: number) => void;
  readOnly?: boolean;
  size?: number;
}

/**
 * Half-step (0.5) star rating from 0.5 to 5.
 * Interactive when onChange is provided; otherwise read-only display.
 */
export default function StarRating({
  value,
  onChange,
  readOnly = false,
  size = 24,
}: StarRatingProps) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;

  function pick(star: number, half: boolean) {
    if (readOnly || !onChange) return;
    onChange(half ? star - 0.5 : star);
  }

  return (
    <div className="inline-flex items-center gap-1" style={{ lineHeight: 0 }}>
      {[1, 2, 3, 4, 5].map((star) => {
        const full = shown >= star;
        const half = !full && shown >= star - 0.5;
        return (
          <span
            key={star}
            className="relative inline-block"
            style={{ width: size, height: size, cursor: readOnly ? "default" : "pointer" }}
            onMouseLeave={() => !readOnly && setHover(null)}
          >
            {/* left (half) and right (full) hit zones for input */}
            {!readOnly && (
              <>
                <span
                  className="absolute inset-y-0 left-0 z-10"
                  style={{ width: size / 2 }}
                  onMouseEnter={() => setHover(star - 0.5)}
                  onClick={() => pick(star, true)}
                />
                <span
                  className="absolute inset-y-0 right-0 z-10"
                  style={{ width: size / 2 }}
                  onMouseEnter={() => setHover(star)}
                  onClick={() => pick(star, false)}
                />
              </>
            )}
            <Star size={size} fill={full ? "full" : half ? "half" : "empty"} />
          </span>
        );
      })}
    </div>
  );
}

function Star({ size, fill }: { size: number; fill: "full" | "half" | "empty" }) {
  const gold = "#e8a13a";
  const empty = "#3a352c";
  const id = `half-${Math.random().toString(36).slice(2)}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      {fill === "half" && (
        <defs>
          <linearGradient id={id}>
            <stop offset="50%" stopColor={gold} />
            <stop offset="50%" stopColor={empty} />
          </linearGradient>
        </defs>
      )}
      <path
        d="M12 2l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.8 6.1 20.8l1.2-6.6L2.4 9.6l6.7-.9z"
        fill={fill === "full" ? gold : fill === "half" ? `url(#${id})` : empty}
        stroke={gold}
        strokeWidth="0.5"
      />
    </svg>
  );
}
