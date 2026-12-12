"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Paperclip, Plus, Sparkles, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase";
import { useForms } from "@/components/forms";
import { VentureIcon } from "@/components/VentureIcon";
import { WinSuggestions } from "@/components/WinSuggestions";
import { Badge, Button, Card, EmptyState, PageHeader, Select, cn, themeOf } from "@/components/ui";
import { formatLong, parseISODate, periodFor, today } from "@/lib/dates";
import type { Win } from "@/lib/types";

const money = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const monthFmt = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

function Attachment({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    getSupabase()?.storage.from("win-attachments").createSignedUrl(path, 3600).then(({ data }) => { if (live) setUrl(data?.signedUrl ?? null); });
    return () => { live = false; };
  }, [path]);
  if (!url) return null;
  const isImage = /\.(png|jpe?g|gif|webp|avif|heic)$/i.test(path);
  return isImage ? (
    // eslint-disable-next-line @next/next/no-img-element
    <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Win attachment" className="mt-3 max-h-56 rounded-2xl object-cover" /></a>
  ) : (
    <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-lavender-700 hover:underline"><Paperclip size={13} /> View attachment</a>
  );
}

export default function WinsPage() {
  const { data } = useStore();
  const { openWin } = useForms();
  const [venture, setVenture] = useState("");
  const ventures = data.ventures.filter((v) => !v.archived_at).sort((a, b) => a.sort_order - b.sort_order);

  const wins = useMemo(
    () => data.wins.filter((w) => !venture || w.venture_id === venture).sort((a, b) => b.achieved_on.localeCompare(a.achieved_on) || b.created_at.localeCompare(a.created_at)),
    [data.wins, venture],
  );
  const q = periodFor("quarterly", today());
  const thisQuarter = wins.filter((w) => w.achieved_on >= q.start && w.achieved_on <= q.end).length;
  const totalValue = wins.reduce((s, w) => s + (w.financial_value ?? 0), 0);

  const byMonth = useMemo(() => {
    const m = new Map<string, Win[]>();
    for (const w of wins) {
      const k = w.achieved_on.slice(0, 7);
      m.set(k, [...(m.get(k) ?? []), w]);
    }
    return [...m.entries()];
  }, [wins]);

  return (
    <div className="grid gap-6">
      <PageHeader eyebrow="Celebrate the journey" title="Wins & Milestones"
        actions={<Button onClick={() => openWin({ defaults: { venture_id: venture || undefined } })}><Plus size={16} /> Record a win</Button>} />

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Wins recorded", value: wins.length, icon: <Trophy size={18} />, tone: "from-honey-100 to-honey-50 text-honey-700" },
          { label: "This quarter", value: thisQuarter, icon: <Sparkles size={18} />, tone: "from-blush-100 to-blush-50 text-blush-700" },
          { label: "Value recorded", value: money.format(totalValue), icon: <Award size={18} />, tone: "from-sage-100 to-sage-50 text-sage-700" },
        ].map((s) => (
          <div key={s.label} className={cn("rounded-[var(--radius-card)] bg-gradient-to-br p-4", s.tone)}>
            {s.icon}
            <div className="mt-2 font-display text-3xl font-semibold text-charcoal tabular-nums">{s.value}</div>
            <div className="text-xs text-ink-soft">{s.label}</div>
          </div>
        ))}
      </div>

      <WinSuggestions />

      <div className="flex justify-end">
        <Select aria-label="Filter wins by venture" className="w-auto!" value={venture} onChange={(e) => setVenture(e.target.value)}>
          <option value="">All ventures</option>
          {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
      </div>

      {wins.length === 0 ? (
        <EmptyState icon={<Trophy size={32} />} title="Your timeline starts with your first win"
          action={<Button onClick={() => openWin()}><Plus size={16} /> Record a win</Button>}>
          First client, first launch, first 100 subscribers — every milestone deserves a place here.
        </EmptyState>
      ) : (
        <div className="relative pl-8 sm:pl-10">
          <div className="absolute bottom-2 left-3 top-2 w-px bg-gradient-to-b from-honey-300 via-blush-300 to-lavender-300 sm:left-4" aria-hidden />
          {byMonth.map(([month, items]) => (
            <section key={month} className="mb-8">
              <h2 className="-ml-8 mb-4 flex items-center gap-3 text-xl font-semibold sm:-ml-10">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ivory ring-4 ring-cream sm:h-9 sm:w-9"><span className="h-2.5 w-2.5 rounded-full bg-honey-500" /></span>
                {monthFmt.format(parseISODate(month + "-01"))}
              </h2>
              <ol className="grid grid-cols-1 gap-4">
                {items.map((w) => {
                  const v = data.ventures.find((x) => x.id === w.venture_id);
                  const project = data.projects.find((p) => p.id === w.project_id);
                  const th = themeOf(v?.color ?? "honey");
                  return (
                    <li key={w.id} className="animate-fade-up">
                      <Card className="cursor-pointer transition-shadow hover:shadow-[var(--shadow-lift)]" onClick={() => openWin({ existing: w })}>
                        <div className="flex items-start gap-3">
                          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl", th.soft, th.text)}>
                            {v ? <VentureIcon icon={v.icon} size={18} /> : <Trophy size={18} />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-xl font-semibold leading-tight">{w.title}</h3>
                              {w.suggestion_key && <Badge tone="honey">milestone</Badge>}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-muted">
                              <span>{formatLong(w.achieved_on)}</span>
                              {v && <span>· {v.name}</span>}
                              <span>· {w.category}</span>
                              {project && <span>· {project.name}</span>}
                            </div>
                            {w.description && <p className="mt-2 text-sm text-ink-soft">{w.description}</p>}
                            {w.financial_value != null && <div className="mt-2"><Badge tone="sage">Value: {money.format(w.financial_value)}</Badge></div>}
                            {w.attachment_path && <div onClick={(e) => e.stopPropagation()}><Attachment path={w.attachment_path} /></div>}
                          </div>
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
