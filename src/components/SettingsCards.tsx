"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, Download, FileSpreadsheet, MonitorSmartphone, Upload } from "lucide-react";
import { useStore } from "@/lib/store";
import { CSV_TABLES, exportCsv, exportJson, lastBackup, planRestore, runRestore, type CsvTable, type RestorePlan } from "@/lib/backup";
import { loadReminderSettings, notificationsSupported, reminderContent, saveReminderSettings, showNotification, type ReminderSettings } from "@/lib/reminders";
import { formatLong, dateOf } from "@/lib/dates";
import { Button, Card, CardTitle, Input, Modal, Select } from "./ui";

// --------------------------------------------------------------------------- Install
interface InstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

export function InstallCard() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPromptEvent); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  return (
    <Card>
      <CardTitle icon={<MonitorSmartphone size={18} />}>Install the app</CardTitle>
      {installed ? (
        <p className="text-sm text-ink-soft">You&apos;re using the installed app. ✨</p>
      ) : prompt ? (
        <div className="grid gap-2">
          <p className="text-sm text-muted">Add Ventures HQ to your home screen or desktop. It opens in its own window, like any other app.</p>
          <Button className="w-fit" onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>
            <Download size={15} /> Install Ventures HQ
          </Button>
        </div>
      ) : ios ? (
        <p className="text-sm text-muted">On iPhone or iPad: open this page in <strong>Safari</strong>, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>.</p>
      ) : (
        <div className="grid gap-1.5 text-sm text-muted">
          <p><strong>Android (Chrome):</strong> menu ⋮ → <strong>Install app</strong> (or “Add to Home screen”).</p>
          <p><strong>Computer (Chrome or Edge):</strong> the install icon at the right of the address bar.</p>
          <p className="text-xs">Installing works once the app is online at its web address (Phase 4 deployment), not on this local preview.</p>
        </div>
      )}
    </Card>
  );
}

// --------------------------------------------------------------------------- Reminders
export function RemindersCard() {
  const { data, mode, notify } = useStore();
  const [s, setS] = useState<ReminderSettings>({ enabled: false, time: "08:00" });
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    setS(loadReminderSettings());
    setPerm(notificationsSupported() ? Notification.permission : "unsupported");
  }, []);

  const update = (next: ReminderSettings) => { setS(next); saveReminderSettings(next); };

  async function enable() {
    const p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") { update({ ...s, enabled: true }); notify("success", `Daily reminder set for ${s.time}`); }
    else notify("error", "Notifications are blocked for this site. Allow them in your browser’s site settings.");
  }

  async function test() {
    const c = reminderContent(data) ?? { title: "Nothing due today", body: "Reminders are working. Enjoy the clear day!", url: "/planning" };
    await showNotification(mode === "preview" ? { ...c, title: `${c.title} (sample data)` } : c);
  }

  return (
    <Card>
      <CardTitle icon={<Bell size={18} />}>Reminders</CardTitle>
      {perm === "unsupported" ? (
        <p className="text-sm text-muted">This browser doesn&apos;t support notifications. On iPhone, install the app to your home screen first (iOS 16.4 or later).</p>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm text-muted">A daily summary of tasks due today, overdue tasks and milestones, on this device.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-sm">
              <span className="font-medium text-ink-soft">Time</span>
              <Input type="time" className="w-36" value={s.time} onChange={(e) => update({ ...s, time: e.target.value || "08:00" })} />
            </label>
            {s.enabled && perm === "granted" ? (
              <Button variant="secondary" onClick={() => { update({ ...s, enabled: false }); notify("success", "Daily reminder turned off"); }}><BellOff size={15} /> Turn off</Button>
            ) : (
              <Button onClick={() => void enable()}><Bell size={15} /> Turn on daily reminder</Button>
            )}
            {perm === "granted" && <Button variant="ghost" onClick={() => void test()}>Send a test</Button>}
          </div>
          {perm === "denied" && <p className="text-xs text-blush-700">Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then try again.</p>}
          <p className="text-xs text-muted">Reminders arrive while Ventures HQ is open, in a browser tab or the installed app (it can stay in the background). If the app was closed at reminder time, you get it the next time you open it that day.</p>
        </div>
      )}
    </Card>
  );
}

// --------------------------------------------------------------------------- Data
export function DataCard() {
  const { allData: data, mode, reload, notify } = useStore(); // backups always include archived ventures
  const [table, setTable] = useState<CsvTable>("tasks");
  const [plan, setPlan] = useState<RestorePlan | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setLast(lastBackup()), []);

  const counts = [
    ["Ventures", data.ventures.length], ["Pillars", data.pillars.length], ["Tasks", data.tasks.length], ["Projects", data.projects.length],
    ["Milestones", data.milestones.length], ["Goals", data.goals.length], ["Metrics", data.metrics.length], ["Values", data.metric_entries.length],
    ["Reviews", data.quarterly_reviews.length + data.weekly_reviews.length], ["Wins", data.wins.length], ["Ideas", data.ideas.length], ["Links", data.links.length],
  ] as const;
  const daysSince = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null;

  async function onFile(f: File) {
    try {
      const p = planRestore(JSON.parse(await f.text()), data);
      setPlan(p);
    } catch (e) {
      notify("error", e instanceof SyntaxError ? "That file isn't valid JSON." : (e as Error).message);
    } finally {
      if (file.current) file.current.value = "";
    }
  }

  async function restore() {
    if (!plan) return;
    setBusy("Starting…");
    try {
      const r = await runRestore(plan, setBusy);
      await reload();
      notify("success", `Restored ${r.added} record${r.added === 1 ? "" : "s"}${r.skipped ? `; ${r.skipped} skipped because they clash with existing records` : ""}.`);
      setPlan(null);
    } catch (e) {
      notify("error", `Restore stopped: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardTitle>Your data</CardTitle>
      <dl className="mb-5 grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
        {counts.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-cream px-2 py-2"><dt className="text-[11px] text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
        ))}
      </dl>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="grid content-start gap-2">
          <h3 className="font-sans text-sm font-semibold">Full backup</h3>
          <p className="text-xs text-muted">Everything in one file (JSON). Keep it somewhere safe, like Google Drive or OneDrive. Attachments stay in your private Supabase storage.</p>
          <Button className="w-fit" onClick={() => { exportJson(data, mode === "preview"); setLast(lastBackup()); notify("success", "Backup downloaded"); }}><Download size={15} /> Download backup</Button>
          {mode === "live" && (
            <p className={daysSince === null || daysSince > 30 ? "text-xs text-blush-700" : "text-xs text-muted"}>
              {last ? `Last backup from this device: ${formatLong(dateOf(last) ?? "")}${daysSince && daysSince > 30 ? " (over a month ago)" : ""}` : "No backup downloaded on this device yet."}
            </p>
          )}
        </section>

        <section className="grid content-start gap-2">
          <h3 className="font-sans text-sm font-semibold">Spreadsheet export</h3>
          <p className="text-xs text-muted">One table as CSV, which opens in Excel or Google Sheets.</p>
          <Select aria-label="Table to export" value={table} onChange={(e) => setTable(e.target.value as CsvTable)}>
            {CSV_TABLES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
          <Button variant="secondary" className="w-fit" onClick={() => { exportCsv(data, table); notify("success", "CSV downloaded"); }}><FileSpreadsheet size={15} /> Download CSV</Button>
        </section>

        <section className="grid content-start gap-2">
          <h3 className="font-sans text-sm font-semibold">Restore from backup</h3>
          <p className="text-xs text-muted">Adds back any records from a backup file that are missing. It never changes or deletes what you already have.</p>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
          <Button variant="secondary" className="w-fit" disabled={mode !== "live"} onClick={() => file.current?.click()}><Upload size={15} /> Choose backup file</Button>
          {mode !== "live" && <p className="text-xs text-muted">Available when signed in (not in Preview mode).</p>}
        </section>
      </div>

      {plan && (
        <Modal open onClose={() => !busy && setPlan(null)} title="Restore from backup">
          <div className="grid gap-4 text-sm">
            <p className="text-muted">Backup from {plan.exportedAt ? formatLong(dateOf(plan.exportedAt) ?? "") : "an unknown date"}: {plan.total} records, {plan.existing} already in your account.</p>
            {plan.add.length ? (
              <>
                <ul className="grid gap-1 rounded-2xl bg-cream p-3">
                  {plan.add.map((a) => <li key={a.table} className="flex justify-between"><span className="capitalize">{a.table.replace("_", " ")}</span><span className="font-medium tabular-nums">+{a.rows.length}</span></li>)}
                </ul>
                <p className="text-xs text-muted">Only these missing records are added. Nothing you already have is changed or removed.</p>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" disabled={!!busy} onClick={() => setPlan(null)}>Cancel</Button>
                  <Button disabled={!!busy} onClick={() => void restore()}>{busy ?? `Add ${plan.add.reduce((s, a) => s + a.rows.length, 0)} records`}</Button>
                </div>
              </>
            ) : (
              <>
                <p>Everything in this backup is already in your account. Nothing to restore.</p>
                <div className="flex justify-end"><Button variant="secondary" onClick={() => setPlan(null)}>Close</Button></div>
              </>
            )}
          </div>
        </Modal>
      )}
    </Card>
  );
}
