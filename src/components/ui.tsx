"use client";

// Design-system primitives. Every screen is built from these so the look stays consistent.
import { useEffect, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { X } from "lucide-react";
import type { VentureColor } from "@/lib/types";
import type { Progress } from "@/lib/progress";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// ---------------- venture colour themes (static class strings so Tailwind keeps them) ----------------
export const THEME: Record<VentureColor, { bar: string; soft: string; text: string; ring: string; dot: string; border: string }> = {
  sage: { bar: "bg-sage-500", soft: "bg-sage-50", text: "text-sage-700", ring: "stroke-sage-500", dot: "bg-sage-500", border: "border-sage-200" },
  blush: { bar: "bg-blush-500", soft: "bg-blush-50", text: "text-blush-700", ring: "stroke-blush-500", dot: "bg-blush-500", border: "border-blush-200" },
  lavender: { bar: "bg-lavender-500", soft: "bg-lavender-50", text: "text-lavender-700", ring: "stroke-lavender-500", dot: "bg-lavender-500", border: "border-lavender-200" },
  honey: { bar: "bg-honey-500", soft: "bg-honey-50", text: "text-honey-700", ring: "stroke-honey-500", dot: "bg-honey-500", border: "border-honey-200" },
  sky: { bar: "bg-sky-500", soft: "bg-sky-50", text: "text-sky-700", ring: "stroke-sky-500", dot: "bg-sky-500", border: "border-sky-200" },
  clay: { bar: "bg-clay-500", soft: "bg-clay-50", text: "text-clay-700", ring: "stroke-clay-500", dot: "bg-clay-500", border: "border-clay-200" },
};
export const themeOf = (c?: string | null) => THEME[(c as VentureColor) ?? "sage"] ?? THEME.sage;

// ---------------- Button ----------------
type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const btnBase = "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-charcoal text-ivory hover:bg-ink-soft",
  secondary: "bg-ivory text-charcoal border border-sand-dark hover:bg-sand/60",
  ghost: "text-ink-soft hover:bg-sand/70",
  danger: "bg-blush-100 text-blush-700 hover:bg-blush-200",
};
const btnSizes = { sm: "h-8 px-3 text-sm", md: "h-10 px-4 text-sm", icon: "h-9 w-9" };

export function Button({ variant = "primary", size = "md", className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof btnSizes }) {
  return <button type="button" className={cn(btnBase, btnVariants[variant], btnSizes[size], className)} {...props} />;
}

// ---------------- Card ----------------
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("min-w-0 rounded-[var(--radius-card)] border border-sand bg-ivory p-5 shadow-[var(--shadow-soft)]", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({ children, action, icon }: { children: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-xl font-semibold text-charcoal">
        {icon && <span className="text-muted">{icon}</span>}
        {children}
      </h2>
      {action}
    </div>
  );
}

// ---------------- Page header ----------------
export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <div className="mb-1 text-xs font-medium uppercase tracking-[0.18em] text-muted">{eyebrow}</div>}
        <h1 className="text-3xl font-semibold text-charcoal sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

// ---------------- Form fields ----------------
const fieldCls = "w-full rounded-xl border border-sand-dark bg-ivory px-3 py-2.5 text-base text-charcoal placeholder:text-faint sm:text-sm focus:border-lavender-500 focus:outline-none focus:ring-2 focus:ring-lavender-200";

export function Field({ label, hint, children, error }: { label: string; hint?: string; error?: string | null; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">{label}</label>
      {children(id)}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs text-blush-700">{error}</p>}
    </div>
  );
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldCls, className)} {...p} />;
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldCls, "min-h-[84px] resize-y", className)} {...p} />;
}
export function Select({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(fieldCls, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2375717a%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_0.8rem_center] bg-no-repeat pr-9", className)} {...p} />;
}

// ---------------- Badge ----------------
const badgeTones = {
  neutral: "bg-sand/70 text-ink-soft",
  sage: "bg-sage-100 text-sage-700",
  blush: "bg-blush-100 text-blush-700",
  lavender: "bg-lavender-100 text-lavender-700",
  honey: "bg-honey-100 text-honey-700",
  sky: "bg-sky-100 text-sky-700",
  clay: "bg-clay-100 text-clay-700",
};
export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof badgeTones; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", badgeTones[tone], className)}>{children}</span>;
}

export const PRIORITY_TONE = { urgent: "blush", high: "honey", medium: "lavender", low: "neutral" } as const;

// ---------------- Progress ----------------
export function ProgressBar({ progress, color = "sage", size = "md", showLabel = true, label }: { progress: Progress; color?: string; size?: "sm" | "md"; showLabel?: boolean; label?: ReactNode }) {
  const t = themeOf(color);
  const pct = progress.percent ?? 0;
  return (
    <div className="w-full">
      {showLabel && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-muted">
          <span className="truncate">{label}</span>
          <span className="shrink-0 tabular-nums">
            {progress.percent === null ? "No tasks yet" : <><span className="font-semibold text-charcoal">{pct}%</span> · {progress.done}/{progress.total}</>}
          </span>
        </div>
      )}
      <div
        className={cn("w-full overflow-hidden rounded-full bg-sand/80", size === "sm" ? "h-1.5" : "h-2.5")}
        role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
        aria-label={typeof label === "string" ? label : undefined}
      >
        <div className={cn("h-full rounded-full transition-[width] duration-500 ease-out", t.bar)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ProgressRing({ progress, color = "sage", size = 72, stroke = 7, children }: { progress: Progress; color?: string; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = progress.percent ?? 0;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-sand" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} strokeLinecap="round"
          className={cn("fill-none transition-[stroke-dashoffset] duration-500 ease-out", themeOf(color).ring)}
          strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">
        {children ?? <span className="text-sm font-semibold tabular-nums">{progress.percent === null ? "—" : `${pct}%`}</span>}
      </div>
    </div>
  );
}

// ---------------- Modal ----------------
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-charcoal/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cn("animate-fade-up relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-ivory p-6 shadow-[var(--shadow-lift)] sm:rounded-3xl", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X size={18} /></Button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------------- Empty state ----------------
export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sand-dark px-6 py-8 text-center">
      {icon && <div className="mb-2 text-faint">{icon}</div>}
      <p className="font-medium text-ink-soft">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-muted" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-sand-dark border-t-lavender-500" />
      {label}
    </div>
  );
}
