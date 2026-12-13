"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3, CalendarCheck, ClipboardList, Home, LogOut, Menu, Plus, Settings, Trophy, X, AlertCircle, Eye,
  CheckSquare, Lightbulb, FolderPlus, Target, LineChart, Settings2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useDailyReminder } from "@/lib/reminders";
import { FormsProvider, useForms } from "./forms";
import { VentureIcon } from "./VentureIcon";
import { Button, Card, Spinner, cn, themeOf } from "./ui";

/** Tasks & Planning covers /planning, /tasks and /projects. */
function sectionActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/planning") return ["/planning", "/tasks", "/projects"].some((p) => pathname.startsWith(p));
  return pathname.startsWith(href);
}

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  /** Sections arriving in a later phase are shown but not clickable. */
  phase?: number;
  color?: string;
}

function useNav(): { main: NavItem[]; ventures: NavItem[]; later: NavItem[] } {
  const { data } = useStore();
  return {
    main: [
      { href: "/", label: "Dashboard", icon: <Home size={18} /> },
    ],
    ventures: data.ventures
      .filter((v) => !v.archived_at)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((v) => ({ href: `/ventures/${v.slug}`, label: v.name, icon: <VentureIcon icon={v.icon} size={18} />, color: v.color })),
    later: [
      { href: "/planning", label: "Tasks & Planning", icon: <ClipboardList size={18} /> },
      { href: "/analytics", label: "Analytics & Progress", icon: <BarChart3 size={18} /> },
      { href: "/reviews", label: "Quarterly Reviews", icon: <CalendarCheck size={18} /> },
      { href: "/wins", label: "Wins & Milestones", icon: <Trophy size={18} /> },
      { href: "/settings", label: "Settings", icon: <Settings size={18} /> },
    ],
  };
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  if (item.phase) {
    return (
      <div className="flex cursor-default items-center gap-3 rounded-xl px-3 py-2 text-sm text-faint" title={`Arrives in Phase ${item.phase}`}>
        {item.icon}
        <span className="flex-1 truncate">{item.label}</span>
        <span className="rounded-full bg-sand px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide">Phase {item.phase}</span>
      </div>
    );
  }
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
        active ? "bg-ivory font-medium text-charcoal shadow-[var(--shadow-soft)]" : "text-ink-soft hover:bg-ivory/60",
      )}
    >
      <span className={cn(item.color ? themeOf(item.color).text : active ? "text-charcoal" : "text-muted")}>{item.icon}</span>
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const nav = useNav();
  const isActive = (href: string) => sectionActive(pathname, href);
  return (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {nav.main.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} onNavigate={onNavigate} />)}
      <div className="mb-1 mt-4 flex items-center justify-between px-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-faint">Ventures</span>
        <Link href="/ventures" className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-muted hover:bg-sand hover:text-charcoal" aria-label="Manage ventures">
          <Settings2 size={12} /> Manage
        </Link>
      </div>
      {nav.ventures.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} onNavigate={onNavigate} />)}
      <div className="mb-1 mt-4 px-3 text-[11px] font-medium uppercase tracking-[0.16em] text-faint">Workspace</div>
      {nav.later.map((i) => <NavLink key={i.href} item={i} active={isActive(i.href)} onNavigate={onNavigate} />)}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-baseline gap-1.5 px-3">
      <span className="font-display text-2xl font-semibold text-charcoal">2027</span>
      <span className="text-sm font-medium tracking-wide text-muted">Ventures HQ</span>
    </Link>
  );
}

function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { openTask, openWin, openProject, openIdea, openGoal, openEntry } = useForms();
  if (!open) return null;
  const items = [
    { label: "Set a goal", icon: <Target size={18} />, run: () => openGoal() },
    { label: "Add a task", icon: <CheckSquare size={18} />, run: () => openTask() },
    { label: "Record a win", icon: <Trophy size={18} />, run: () => openWin() },
    { label: "Create a project", icon: <FolderPlus size={18} />, run: () => openProject() },
    { label: "Add an idea", icon: <Lightbulb size={18} />, run: () => openIdea() },
    { label: "Record a metric", icon: <LineChart size={18} />, run: () => openEntry() },
  ];
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-charcoal/25" onClick={onClose} />
      <div className="animate-fade-up absolute inset-x-3 bottom-24 rounded-3xl bg-ivory p-3 shadow-[var(--shadow-lift)]">
        {items.map((i) => (
          <button key={i.label} type="button" onClick={() => { onClose(); i.run(); }} className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-medium hover:bg-cream">
            <span className="text-muted">{i.icon}</span>{i.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const { mode, exitPreview, signOut, session, toasts, dismissToast, data } = useStore();
  useDailyReminder(data, mode === "live");
  const [drawer, setDrawer] = useState(false);
  const [quick, setQuick] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setDrawer(false); setQuick(false); }, [pathname]);

  const footer = (
    <div className="mt-auto border-t border-sand-dark/60 pt-4">
      {mode === "preview" ? (
        <Button variant="ghost" size="sm" className="w-full justify-start" onClick={exitPreview}><X size={16} /> Leave preview</Button>
      ) : (
        <>
          <p className="truncate px-3 pb-2 text-xs text-muted">{session?.user.email}</p>
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => void signOut()}><LogOut size={16} /> Sign out</Button>
        </>
      )}
    </div>
  );

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r border-sand bg-cream px-3 py-6 lg:flex">
        <Brand />
        <NavList />
        {footer}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-charcoal/25" onClick={() => setDrawer(false)} />
          <aside className="animate-fade-up absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto bg-cream px-3 py-6 shadow-[var(--shadow-lift)]">
            <div className="flex items-center justify-between pr-1"><Brand /><Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={18} /></Button></div>
            <NavList onNavigate={() => setDrawer(false)} />
            {footer}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {mode === "preview" && (
          <div className="flex items-center justify-center gap-2 bg-lavender-100 px-4 py-2 text-center text-xs font-medium text-lavender-700 sm:text-sm">
            <Eye size={15} /> Preview mode — sample data only. Nothing you do here is saved.
          </div>
        )}
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sand bg-cream/90 px-4 pb-3 pt-[max(env(safe-area-inset-top),0.75rem)] backdrop-blur lg:hidden">
          <Brand />
          <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={20} /></Button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-sand bg-ivory/95 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur lg:hidden" aria-label="Mobile">
        {[
          { href: "/", label: "Home", icon: <Home size={20} /> },
          { href: "/planning", label: "Plan", icon: <ClipboardList size={20} /> },
        ].map((i) => <BottomLink key={i.href} {...i} />)}
        <div className="flex justify-center">
          <button type="button" aria-label="Quick add" onClick={() => setQuick((q) => !q)} className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-charcoal text-ivory shadow-[var(--shadow-lift)]">
            <Plus size={24} className={cn("transition-transform", quick && "rotate-45")} />
          </button>
        </div>
        <BottomLink href="/wins" label="Wins" icon={<Trophy size={20} />} />
        <button type="button" onClick={() => setDrawer(true)} className="flex flex-col items-center gap-0.5 py-1 text-[11px] text-muted">
          <Menu size={20} />More
        </button>
      </nav>
      <QuickAddSheet open={quick} onClose={() => setQuick(false)} />

      {/* Toasts */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:pr-6" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cn("animate-fade-up pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-[var(--shadow-lift)]",
            t.kind === "error" ? "bg-blush-100 text-blush-700" : "bg-charcoal text-ivory")}>
            {t.kind === "error" && <AlertCircle size={16} />}
            <span className="flex-1">{t.message}</span>
            <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)} className="opacity-70 hover:opacity-100"><X size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function BottomLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  const pathname = usePathname();
  const active = sectionActive(pathname, href);
  return (
    <Link href={href} className={cn("flex flex-col items-center gap-0.5 py-1 text-[11px]", active ? "font-medium text-charcoal" : "text-muted")}>
      {icon}{label}
    </Link>
  );
}

/** Wraps every signed-in page: waits for the session, redirects to /login when signed out. */
export function AppShell({ children }: { children: ReactNode }) {
  const { status, error, reload, signOut } = useStore();
  const router = useRouter();
  useEffect(() => {
    if (status === "signed_out") router.replace("/login");
  }, [status, router]);

  if (status === "checking" || status === "loading" || status === "signed_out") {
    return <div className="flex min-h-dvh items-center justify-center"><Spinner label={status === "loading" ? "Loading your workspace…" : "Loading…"} /></div>;
  }
  if (status === "error") {
    return (
      <div className="flex min-h-dvh items-center justify-center p-4">
        <Card className="max-w-lg">
          <h1 className="mb-2 text-2xl font-semibold">We couldn&apos;t load your workspace</h1>
          <p className="mb-2 text-sm text-muted">This usually means the database migration hasn&apos;t been run yet in Supabase (see docs/SETUP.md, step 3).</p>
          <pre className="mb-4 whitespace-pre-wrap rounded-xl bg-blush-50 p-3 text-xs text-blush-700">{error}</pre>
          <div className="flex gap-2"><Button onClick={() => void reload()}>Try again</Button><Button variant="secondary" onClick={() => void signOut()}>Sign out</Button></div>
        </Card>
      </div>
    );
  }
  return (
    <FormsProvider>
      <Shell>{children}</Shell>
    </FormsProvider>
  );
}
