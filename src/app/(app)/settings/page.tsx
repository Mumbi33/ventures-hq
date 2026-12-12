"use client";

import { Download, LogOut, RefreshCw } from "lucide-react";
import { Select } from "@/components/ui";
import { useStore } from "@/lib/store";
import { Button, Card, CardTitle, PageHeader } from "@/components/ui";
import { today } from "@/lib/dates";

export default function SettingsPage() {
  const { data, mode, session, signOut, reload, notify, saveSettings } = useStore();

  function exportJson() {
    const { quotes, ...rest } = data;
    const payload = {
      exported_at: new Date().toISOString(),
      app: "2027 Ventures HQ",
      sample_data: mode === "preview",
      ...rest,
      quotes: quotes.filter((q) => q.user_id),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ventures-hq-export-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify("success", "Export downloaded");
  }

  const counts = [
    ["Ventures", data.ventures.length], ["Pillars", data.pillars.length], ["Tasks", data.tasks.length],
    ["Projects", data.projects.length], ["Milestones", data.milestones.length], ["Goals", data.goals.length], ["Metrics", data.metrics.length], ["Entries", data.metric_entries.length], ["Reviews", data.quarterly_reviews.length + data.weekly_reviews.length], ["Wins", data.wins.length], ["Ideas", data.ideas.length], ["Links", data.links.length],
  ] as const;

  return (
    <div className="grid gap-6">
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Account</CardTitle>
          {mode === "preview" ? (
            <p className="text-sm text-muted">You&apos;re in Preview mode with sample data. Nothing is saved.</p>
          ) : (
            <div className="grid gap-3">
              <div className="text-sm"><span className="text-muted">Signed in as</span> <span className="font-medium">{session?.user.email}</span></div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => void reload()}><RefreshCw size={15} /> Reload data</Button>
                <Button variant="secondary" onClick={() => void signOut()}><LogOut size={15} /> Sign out</Button>
              </div>
            </div>
          )}
        </Card>
        <Card>
          <CardTitle>Preferences</CardTitle>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-ink-soft">Currency for revenue and expenses</span>
            <Select className="sm:w-64" value={data.settings.currency} onChange={async (e) => { if (await saveSettings({ currency: e.target.value })) notify("success", "Currency saved"); }}>
              {["ZMW", "USD", "EUR", "GBP", "ZAR", "KES", "NGN"].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <span className="text-xs text-muted">Changes how amounts are displayed; it does not convert existing values.</span>
          </label>
        </Card>
        <Card>
          <CardTitle>Your data</CardTitle>
          <dl className="mb-4 grid grid-cols-4 gap-2 text-center">
            {counts.map(([k, v]) => (
              <div key={k} className="rounded-xl bg-cream px-2 py-2"><dt className="text-[11px] text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
            ))}
          </dl>
          <Button onClick={exportJson}><Download size={15} /> Export everything (JSON)</Button>
          <p className="mt-2 text-xs text-muted">A complete copy of your records. Attachments stay in your private Supabase storage.</p>
        </Card>
      </div>
    </div>
  );
}
