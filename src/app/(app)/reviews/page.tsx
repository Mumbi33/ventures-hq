"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Info, Scale, Target, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { VentureIcon } from "@/components/VentureIcon";
import { Badge, Button, Card, CardTitle, Field, PageHeader, ProgressBar, Textarea, cn, themeOf } from "@/components/ui";
import { dateOf, formatLong, formatShort, inPeriod, periodFor, periodLabel, periodTense, shiftPeriod, today, type Period } from "@/lib/dates";
import { delta, finances, formatNumber, metricValue } from "@/lib/metrics";
import { executionIn, goalProgress, goalsInPeriod, isActive, isDone } from "@/lib/progress";
import { DECISIONS, type Decision, type QuarterlyReview, type Venture } from "@/lib/types";

const yq = (p: Period) => ({ year: Number(p.start.slice(0, 4)), quarter: Math.floor((Number(p.start.slice(5, 7)) - 1) / 3) + 1 });
const DECISION_TONE: Record<Decision, string> = {
  continue: "border-sage-300 bg-sage-50 text-sage-700",
  adjust: "border-lavender-300 bg-lavender-50 text-lavender-700",
  pause: "border-honey-300 bg-honey-50 text-honey-700",
  stop: "border-blush-300 bg-blush-50 text-blush-700",
};

function EvidenceRow({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-sand py-2 first:border-t-0">
      <span className="text-sm text-ink-soft">{label}</span>
      <span className="text-right"><span className="font-medium tabular-nums">{value}</span>{sub && <span className="block text-xs text-muted">{sub}</span>}</span>
    </div>
  );
}

/** Evidence gathered automatically for one venture and quarter. Presents facts only. */
function Evidence({ venture, q }: { venture: Venture; q: Period }) {
  const { data } = useStore();
  const cur = data.settings.currency;
  const prevQ = periodFor("quarterly", shiftPeriod("quarterly", q.start, -1));
  const tasks = data.tasks.filter((t) => isActive(t) && t.venture_id === venture.id);
  const exec = executionIn(tasks, q);
  const doneInQ = tasks.filter((t) => isDone(t) && inPeriod(dateOf(t.completed_at), q)).length;
  const goals = goalsInPeriod(data.goals, q.start, q.end, "quarterly").filter((g) => g.venture_id === venture.id && g.status !== "dropped");
  const achieved = goals.filter((g) => g.status === "achieved").length;
  const projects = data.projects.filter((p) => isActive(p) && p.venture_id === venture.id);
  const projectsDone = projects.filter((p) => inPeriod(dateOf(p.completed_at), q)).length;
  const msDone = data.milestones.filter((m) => projects.some((p) => p.id === m.project_id) && inPeriod(dateOf(m.completed_at), q)).length;
  const f = finances(data.metrics, data.metric_entries, q, venture.id);
  const fPrev = finances(data.metrics, data.metric_entries, prevQ, venture.id);
  const metrics = data.metrics.filter((m) => !m.archived_at && m.venture_id === venture.id);
  const byCat = (cats: string[]) => metrics.filter((m) => cats.includes(m.category));
  const hours = byCat(["time"]).reduce((s, m) => s + (metricValue(m, data.metric_entries, q) ?? 0), 0);
  const wins = data.wins.filter((w) => w.venture_id === venture.id && inPeriod(w.achieved_on, q));
  const pct = (d: ReturnType<typeof delta>) => (d && d.pct !== null ? `${d.pct > 0 ? "+" : ""}${d.pct}% vs ${periodLabel("quarterly", prevQ.start)}` : undefined);

  const metricRows = (cats: string[]) => byCat(cats).map((m) => {
    const a = metricValue(m, data.metric_entries, q), b = metricValue(m, data.metric_entries, prevQ);
    const d = delta(a, b);
    return <EvidenceRow key={m.id} label={m.name} value={formatNumber(a, m.unit, cur)} sub={d ? `${d.abs >= 0 ? "+" : ""}${formatNumber(d.abs, m.unit, cur)} vs previous quarter` : undefined} />;
  });

  return (
    <div className="grid gap-4">
      <Card>
        <CardTitle icon={<Target size={18} />}>Objectives</CardTitle>
        {goals.length ? (
          <>
            <p className="mb-2 text-sm text-ink-soft"><span className="font-semibold">{achieved} of {goals.length}</span> quarterly objectives marked achieved</p>
            <ul className="grid grid-cols-1 gap-2">
              {goals.map((g) => {
                const gp = goalProgress(g, data.tasks, data.goals);
                return (
                  <li key={g.id} className="rounded-xl bg-cream px-3 py-2">
                    <div className="flex items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate font-medium">{g.title}</span>{g.status !== "active" && <Badge tone={g.status === "achieved" ? "sage" : "blush"}>{g.status}</Badge>}</div>
                    <div className="mt-1.5"><ProgressBar size="sm" progress={gp} color={venture.color} label="Linked tasks & sub-goals" /></div>
                    {gp.measured && <div className="mt-1 text-xs text-muted">Result: {g.current_value ?? 0} / {g.target_value} {g.target_unit ?? ""}</div>}
                  </li>
                );
              })}
            </ul>
          </>
        ) : <p className="text-sm text-muted">No quarterly objectives were set for this venture.</p>}
      </Card>

      <Card>
        <CardTitle icon={<CheckCircle2 size={18} />}>Execution <Badge tone="lavender">Activity</Badge></CardTitle>
        <ProgressBar progress={exec} color={venture.color} label="Tasks planned for this quarter, completed" />
        <div className="mt-2">
          <EvidenceRow label="Tasks completed" value={doneInQ} />
          <EvidenceRow label="Projects completed" value={projectsDone} />
          <EvidenceRow label="Milestones reached" value={msDone} />
          <EvidenceRow label="Time invested" value={byCat(["time"]).length ? `${hours} h` : "—"} sub={!byCat(["time"]).length ? "Add a “Time invested” metric to track this" : undefined} />
          {metricRows(["projects", "other"])}
        </div>
      </Card>

      <Card>
        <CardTitle icon={<Scale size={18} />}>Commercial evidence <Badge tone="honey">Outcome</Badge></CardTitle>
        <EvidenceRow label="Revenue" value={formatNumber(f.revenue, "currency", cur)} sub={pct(delta(f.revenue, fPrev.revenue))} />
        <EvidenceRow label="Expenses" value={formatNumber(f.expenses, "currency", cur)} sub={pct(delta(f.expenses, fPrev.expenses))} />
        <EvidenceRow label="Profit" value={<span className={cn(f.profit !== null && f.profit < 0 && "text-blush-700")}>{formatNumber(f.profit, "currency", cur)}</span>} />
        {f.revenue !== null && hours > 0 && <EvidenceRow label="Revenue per hour invested" value={formatNumber(Math.round((f.revenue / hours) * 100) / 100, "currency", cur)} />}
        {metricRows(["customers", "leads", "engagement", "audience", "partnerships"])}
        {!metrics.some((m) => m.kind === "outcome") && <p className="mt-2 text-sm text-muted">No outcome metrics yet. Without them, demand can’t be measured. Set them up on the venture page.</p>}
      </Card>

      <Card>
        <CardTitle icon={<Trophy size={18} />}>Wins this quarter</CardTitle>
        {wins.length ? (
          <ul className="grid grid-cols-1 gap-1.5">{wins.map((w) => <li key={w.id} className="rounded-xl bg-honey-50 px-3 py-1.5 text-sm"><span className="font-medium">{w.title}</span> <span className="text-xs text-muted">· {formatLong(w.achieved_on)}</span></li>)}</ul>
        ) : <p className="text-sm text-muted">No wins recorded in this quarter.</p>}
      </Card>
    </div>
  );
}

const FIELDS: { key: keyof QuarterlyReview; label: string; placeholder: string }[] = [
  { key: "objectives_achieved", label: "Objectives achieved", placeholder: "Which objectives did you meet, partly meet or miss?" },
  { key: "evidence_of_demand", label: "Evidence of demand", placeholder: "Who paid, asked, signed up or came back? What did they say?" },
  { key: "experiments", label: "Experiments conducted", placeholder: "What did you try this quarter?" },
  { key: "what_worked", label: "What worked", placeholder: "Keep doing…" },
  { key: "what_failed", label: "What failed", placeholder: "Stop doing…" },
  { key: "lessons", label: "Lessons learned", placeholder: "What do you know now that you didn’t before?" },
  { key: "next_priorities", label: "Next-quarter priorities", placeholder: "The 2–3 things that matter most next quarter" },
];

function ReviewForm({ venture, q }: { venture: Venture; q: Period }) {
  const { data, insert, update, notify } = useStore();
  const { year, quarter } = yq(q);
  const existing = data.quarterly_reviews.find((r) => r.venture_id === venture.id && r.year === year && r.quarter === quarter);
  const blank = () => Object.fromEntries([...FIELDS.map((f) => [f.key, ""]), ["decision", ""], ["decision_reason", ""]]) as Record<string, string>;
  const [f, setF] = useState<Record<string, string>>(blank);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const b = blank();
    if (existing) for (const k of Object.keys(b)) b[k] = (existing[k as keyof QuarterlyReview] as string | null) ?? "";
    setF(b);
  }, [existing?.id, venture.id, q.start]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = Object.keys(f).some((k) => f[k] !== (((existing?.[k as keyof QuarterlyReview]) as string | null) ?? ""));

  async function save() {
    setSaving(true);
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null])) as Partial<QuarterlyReview>;
    const ok = existing ? await update("quarterly_reviews", existing.id, row) : await insert("quarterly_reviews", { ...row, venture_id: venture.id, year, quarter });
    if (ok) notify("success", `${venture.name} review saved`);
    setSaving(false);
  }

  return (
    <Card>
      <CardTitle icon={<ClipboardCheck size={18} />} action={<Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>{saving ? "Saving…" : existing && !dirty ? "Saved" : "Save review"}</Button>}>
        Your review
      </CardTitle>
      <div className="grid gap-4">
        {FIELDS.map(({ key, label, placeholder }) => (
          <Field key={key} label={label}>{(id) => <Textarea id={id} value={f[key] ?? ""} placeholder={placeholder} onChange={(e) => setF((p) => ({ ...p, [key]: e.target.value }))} />}</Field>
        ))}
        <fieldset className="grid gap-3 rounded-2xl bg-cream p-4">
          <legend className="px-1 font-display text-lg font-semibold">Decision</legend>
          <p className="flex items-start gap-1.5 text-xs text-muted"><Info size={13} className="mt-0.5 shrink-0" />The evidence is there to inform you. The app will never choose for you.</p>
          <div className="grid grid-cols-2 gap-2">
            {DECISIONS.map((d) => (
              <label key={d.id} className={cn("cursor-pointer rounded-2xl border-2 p-3 text-center transition-colors", f.decision === d.id ? DECISION_TONE[d.id] : "border-sand bg-ivory hover:border-sand-dark")}>
                <input type="radio" name={`decision-${venture.id}`} value={d.id} checked={f.decision === d.id} className="sr-only" onChange={() => setF((p) => ({ ...p, decision: d.id }))} />
                <div className="font-medium">{d.label}</div>
                <div className="text-[11px] opacity-80">{d.hint}</div>
              </label>
            ))}
          </div>
          {f.decision && <button type="button" className="w-fit text-xs text-muted underline" onClick={() => setF((p) => ({ ...p, decision: "" }))}>Clear decision</button>}
          <Field label="Why this decision?">{(id) => <Textarea id={id} value={f.decision_reason ?? ""} onChange={(e) => setF((p) => ({ ...p, decision_reason: e.target.value }))} placeholder="The evidence that convinced you" />}</Field>
        </fieldset>
      </div>
    </Card>
  );
}

export default function ReviewsPage() {
  const { data } = useStore();
  const t0 = today();
  const ventures = data.ventures.filter(isActive).sort((a, b) => a.sort_order - b.sort_order);
  const [ref, setRef] = useState(t0);
  const [ventureId, setVentureId] = useState(ventures[0]?.id ?? "");
  const q = periodFor("quarterly", ref);
  const venture = ventures.find((v) => v.id === ventureId) ?? ventures[0];
  const tense = periodTense("quarterly", ref);
  const { year, quarter } = yq(q);
  if (!venture) return null;
  const history = data.quarterly_reviews.filter((r) => r.venture_id === venture.id).sort((a, b) => b.year - a.year || b.quarter - a.quarter);

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Quarterly Reviews" subtitle="Look at the evidence, reflect honestly, then decide: continue, adjust, pause or stop." />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label="Previous quarter" onClick={() => setRef(shiftPeriod("quarterly", ref, -1))}><ChevronLeft size={18} /></Button>
          <div className="min-w-28 text-center font-display text-xl font-semibold">{periodLabel("quarterly", q.start)}</div>
          <Button size="icon" variant="ghost" aria-label="Next quarter" onClick={() => setRef(shiftPeriod("quarterly", ref, 1))}><ChevronRight size={18} /></Button>
          <span className="ml-2 whitespace-nowrap text-xs text-muted">{tense === "current" ? `Ends ${formatShort(q.end)}` : tense === "past" ? "Completed quarter" : "Upcoming quarter"}</span>
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1 xl:ml-auto">
          {ventures.map((v) => {
            const done = data.quarterly_reviews.find((r) => r.venture_id === v.id && r.year === year && r.quarter === quarter);
            return (
              <button key={v.id} type="button" onClick={() => setVentureId(v.id)}
                className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm ring-1 transition-colors",
                  venture.id === v.id ? cn("font-medium ring-transparent", themeOf(v.color).soft, themeOf(v.color).text) : "text-muted ring-sand hover:text-charcoal")}>
                <VentureIcon icon={v.icon} size={14} />{v.name}{done?.decision && <CheckCircle2 size={13} aria-label="reviewed" />}
              </button>
            );
          })}
        </div>
      </div>

      {tense === "future" && <p className="rounded-2xl bg-cream p-3 text-sm text-muted">This quarter hasn’t started. You can still write priorities ahead of time.</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-2">
          <h2 className="text-xl font-semibold">Evidence</h2>
          <p className="-mt-1 mb-1 text-xs text-muted">Gathered automatically from your tasks, goals, projects, metrics and wins.</p>
          <Evidence venture={venture} q={q} />
        </div>
        <div className="grid content-start gap-6">
          <ReviewForm venture={venture} q={q} />
          {history.length > 0 && (
            <Card>
              <CardTitle>Decision history · {venture.name}</CardTitle>
              <ul className="grid grid-cols-1 gap-2">
                {history.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 text-sm">
                    <span className="w-16 shrink-0 font-medium">Q{r.quarter} {r.year}</span>
                    {r.decision ? <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium capitalize", DECISION_TONE[r.decision])}>{r.decision}</span> : <span className="text-xs text-faint">No decision</span>}
                    <span className="min-w-0 flex-1 text-xs text-muted">{r.decision_reason}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
