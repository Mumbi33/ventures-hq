"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Archive, ArrowDown, ArrowUp, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { VentureIcon } from "@/components/VentureIcon";
import { VentureEditor } from "@/components/VentureEditor";
import { Button, Card, CardTitle, Field, Input, Modal, PageHeader, cn, themeOf } from "@/components/ui";
import type { Venture } from "@/lib/types";
import { isDone } from "@/lib/progress";

function DeleteVenture({ venture, onClose }: { venture: Venture; onClose: () => void }) {
  const { allData, remove, reload, notify, mode } = useStore();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const c = {
    tasks: allData.tasks.filter((t) => t.venture_id === venture.id).length,
    projects: allData.projects.filter((p) => p.venture_id === venture.id).length,
    goals: allData.goals.filter((g) => g.venture_id === venture.id).length,
    metrics: allData.metrics.filter((m) => m.venture_id === venture.id).length,
    reviews: allData.quarterly_reviews.filter((r) => r.venture_id === venture.id).length,
  };
  async function del() {
    setBusy(true);
    if (await remove("ventures", venture.id)) {
      if (mode === "live") await reload(); // the database removed everything linked to it
      notify("success", `${venture.name} deleted`);
      onClose();
    }
    setBusy(false);
  }
  return (
    <Modal open onClose={() => !busy && onClose()} title={`Delete ${venture.name} permanently?`}>
      <div className="grid gap-4 text-sm">
        <p>This permanently deletes the venture and everything in it. <strong>It cannot be undone.</strong></p>
        <ul className="grid grid-cols-2 gap-1 rounded-2xl bg-blush-50 p-3 text-blush-700 sm:grid-cols-3">
          <li>{c.tasks} tasks</li><li>{c.projects} projects</li><li>{c.goals} goals</li><li>{c.metrics} metrics + history</li><li>{c.reviews} quarterly reviews</li><li>pillars, ideas, links</li>
        </ul>
        <p className="text-muted">Wins are kept (no longer linked to a venture). If you might want this later, archive it instead, or download a backup first in Settings.</p>
        <Field label={`Type “${venture.name}” to confirm`}>{(id) => <Input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />}</Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button variant="danger" disabled={busy || typed.trim() !== venture.name.trim()} onClick={() => void del()}><Trash2 size={15} /> {busy ? "Deleting…" : "Delete forever"}</Button>
        </div>
      </div>
    </Modal>
  );
}

export default function ManageVenturesPage() {
  const { allData, update, notify } = useStore();
  const [editing, setEditing] = useState<Venture | "new" | null>(null);
  const [deleting, setDeleting] = useState<Venture | null>(null);
  const active = useMemo(() => allData.ventures.filter((v) => !v.archived_at).sort((a, b) => a.sort_order - b.sort_order), [allData.ventures]);
  const archived = allData.ventures.filter((v) => v.archived_at);

  async function move(i: number, dir: -1 | 1) {
    const a = active[i], b = active[i + dir];
    if (!a || !b) return;
    // Swap positions; if two share a number, renumber the whole list.
    const same = a.sort_order === b.sort_order;
    if (same) { await Promise.all(active.map((v, k) => update("ventures", v.id, { sort_order: k === i ? i + dir : k === i + dir ? i : k }))); return; }
    await update("ventures", a.id, { sort_order: b.sort_order });
    await update("ventures", b.id, { sort_order: a.sort_order });
  }

  const stats = (v: Venture) => {
    const t = allData.tasks.filter((x) => x.venture_id === v.id && !x.archived_at);
    const m = allData.metrics.filter((x) => x.venture_id === v.id && !x.archived_at).length;
    return `${t.filter(isDone).length}/${t.length} tasks · ${m} metric${m === 1 ? "" : "s"}`;
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Ventures" subtitle="Add, rename, reorder, pause or remove the ventures you’re building."
        actions={<Button onClick={() => setEditing("new")}><Plus size={16} /> Add venture</Button>} />

      <Card>
        <CardTitle>Active ({active.length})</CardTitle>
        <ul className="grid grid-cols-1 gap-2">
          {active.map((v, i) => {
            const th = themeOf(v.color);
            return (
              <li key={v.id} className="flex items-center gap-3 rounded-2xl border border-sand p-3">
                <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", th.soft, th.text)}><VentureIcon icon={v.icon} size={18} /></span>
                <div className="min-w-0 flex-1">
                  <Link href={`/ventures/${v.slug}`} className="block truncate font-medium hover:underline">{v.name}</Link>
                  <div className="truncate text-xs text-muted">{stats(v)}</div>
                </div>
                <div className="flex shrink-0 items-center">
                  <Button size="icon" variant="ghost" aria-label={`Move ${v.name} up`} disabled={i === 0} onClick={() => void move(i, -1)}><ArrowUp size={15} /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Move ${v.name} down`} disabled={i === active.length - 1} onClick={() => void move(i, 1)}><ArrowDown size={15} /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Edit ${v.name}`} onClick={() => setEditing(v)}><Pencil size={14} /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Archive ${v.name}`} title="Archive (pause)" disabled={active.length <= 1}
                    onClick={async () => { if (await update("ventures", v.id, { archived_at: new Date().toISOString() })) notify("success", `${v.name} archived. Restore it any time below.`); }}>
                    <Archive size={15} />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">Archiving pauses a venture: it leaves the menu, planning and analytics, but nothing is deleted. Wins and past reviews stay in your history.</p>
      </Card>

      {archived.length > 0 && (
        <Card>
          <CardTitle>Archived ({archived.length})</CardTitle>
          <ul className="grid grid-cols-1 gap-2">
            {archived.map((v) => (
              <li key={v.id} className="flex items-center gap-3 rounded-2xl bg-cream p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sand text-muted"><VentureIcon icon={v.icon} size={18} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-ink-soft">{v.name}</div>
                  <div className="truncate text-xs text-muted">{stats(v)}</div>
                </div>
                <Button size="sm" variant="secondary" onClick={async () => {
                  const order = Math.max(-1, ...active.map((x) => x.sort_order)) + 1;
                  if (await update("ventures", v.id, { archived_at: null, sort_order: order })) notify("success", `${v.name} restored`);
                }}><ArchiveRestore size={14} /> Restore</Button>
                <Button size="icon" variant="ghost" aria-label={`Delete ${v.name} permanently`} onClick={() => setDeleting(v)}><Trash2 size={15} className="text-blush-700" /></Button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">To delete a venture for good, archive it first, then use the bin icon here.</p>
        </Card>
      )}

      {editing && <VentureEditor existing={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && <DeleteVenture venture={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}
