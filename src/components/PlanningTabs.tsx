"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, FolderKanban, ListChecks } from "lucide-react";
import { cn } from "./ui";

const TABS = [
  { href: "/planning", label: "Plan", icon: CalendarRange },
  { href: "/tasks", label: "All tasks", icon: ListChecks },
  { href: "/projects", label: "Projects", icon: FolderKanban },
];

/** Sub-navigation shared by the Tasks & Planning section. */
export function PlanningTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Tasks & Planning" className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-sand/60 p-1 sm:w-fit">
      {TABS.map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm transition-colors",
              active ? "bg-ivory font-medium text-charcoal shadow-[var(--shadow-soft)]" : "text-muted hover:text-charcoal")}>
            <Icon size={15} />{label}
          </Link>
        );
      })}
    </nav>
  );
}
