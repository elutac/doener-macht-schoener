import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  CATEGORIES,
  formatScore,
  scoreColor,
  scoreEmoji,
  type CategoryKey,
} from "@/lib/scoring";

export function ScoreBadge({
  score,
  size = "md",
  emoji = true,
}: {
  score: number | null;
  size?: "sm" | "md" | "lg" | "xl";
  emoji?: boolean;
}) {
  const color = scoreColor(score);
  const cls = {
    sm: "px-2 py-0.5 text-xs rounded-lg",
    md: "px-2.5 py-1 text-sm rounded-xl",
    lg: "px-3.5 py-1.5 text-lg rounded-xl",
    xl: "px-4 py-2 text-3xl rounded-2xl",
  }[size];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 font-display font-bold tabular-nums ${cls}`}
      style={{ color, background: `${color}1f`, boxShadow: `inset 0 0 0 1px ${color}33` }}
    >
      {formatScore(score)}
      {emoji && <span className="text-[0.85em]">{scoreEmoji(score)}</span>}
    </span>
  );
}

/** Circular score gauge (SVG). */
export function ScoreRing({ score, size = 88 }: { score: number | null; size?: number }) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = score === null ? 0 : score / 5;
  const color = scoreColor(score);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#2f2a22" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-bold tabular-nums" style={{ color }}>
          {formatScore(score)}
        </span>
        <span className="text-[10px] uppercase tracking-wider text-ink/40">von 5</span>
      </div>
    </div>
  );
}

export function KindChips({
  normal,
  veggie,
}: {
  normal: number | null;
  veggie: number | null;
}) {
  return (
    <>
      {normal !== null && <span className="chip-meat">🥩 {formatScore(normal)}</span>}
      {veggie !== null && <span className="chip-veg">🥬 {formatScore(veggie)}</span>}
    </>
  );
}

export function CategoryBars({
  values,
  compact = false,
}: {
  values: Record<CategoryKey, number | null>;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "space-y-1.5" : "space-y-3"}>
      {CATEGORIES.map((c) => {
        const v = values[c.key];
        return (
          <div key={c.key} className="grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3">
            <span className={`truncate text-ink/70 ${compact ? "text-xs" : "text-sm"}`}>
              {c.emoji} {c.label}
            </span>
            <div className="h-2 overflow-hidden rounded-full bg-night">
              <div
                className="h-full rounded-full"
                style={{ width: `${((v ?? 0) / 5) * 100}%`, background: scoreColor(v) }}
              />
            </div>
            <span className="text-right text-sm font-semibold tabular-nums text-ink/80">
              {formatScore(v)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-ink/45">
        {label}
        {icon && <span className="text-gold/70">{icon}</span>}
      </div>
      <div className="mt-2 truncate font-display text-2xl font-bold tabular-nums text-ink">
        {value}
      </div>
      {hint && <div className="mt-0.5 truncate text-xs text-ink/45">{hint}</div>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  crumbs,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  crumbs?: Array<{ href: string; label: string }>;
}) {
  return (
    <header className="mb-6 animate-fade-up sm:mb-8">
      {crumbs && crumbs.length > 0 && <Breadcrumbs items={crumbs} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink/55">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Breadcrumbs({ items }: { items: Array<{ href: string; label: string }> }) {
  return (
    <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs text-ink/45">
      {items.map((it, i) => (
        <span key={it.href} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={12} />}
          <Link href={it.href} className="hover:text-gold">
            {it.label}
          </Link>
        </span>
      ))}
    </nav>
  );
}

export function SectionTitle({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 className="font-display text-lg font-semibold text-ink">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({
  emoji = "🥙",
  title,
  text,
  action,
}: {
  emoji?: string;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <div className="text-4xl">{emoji}</div>
      <p className="mt-3 font-display text-lg font-semibold text-ink/85">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-ink/50">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Medal({ rank }: { rank: number }) {
  if (rank <= 3) return <span className="text-lg">{["🥇", "🥈", "🥉"][rank - 1]}</span>;
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-raised text-xs font-bold tabular-nums text-ink/60">
      {rank}
    </span>
  );
}

/** Shown to guests where logged-in users get an editing control. */
export function LoginPrompt({
  from,
  title = "Mitmachen?",
  text = "Melde dich an, um zu bewerten, Fotos hochzuladen und Läden zu pflegen.",
}: {
  from: string;
  title?: string;
  text?: string;
}) {
  return (
    <div className="card flex flex-col items-start gap-3 border-dashed p-5">
      <div>
        <div className="font-display text-lg font-semibold">{title}</div>
        <p className="mt-0.5 text-sm text-ink/55">{text}</p>
      </div>
      <Link href={`/login?from=${encodeURIComponent(from)}`} className="btn-primary">
        Anmelden
      </Link>
    </div>
  );
}
