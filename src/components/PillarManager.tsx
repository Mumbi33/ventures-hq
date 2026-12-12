"use client";

import { useState } from "react";
import { Archive, ArrowDown, ArrowUp, Check, Pencil, Plus, RotateCcw, Settings2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { pillarProgress } from "@/lib/progress";
import type { Pillar, Venture } from "@/lib/types";
import { Button, Card, CardTitle, Input, ProgressBar, cn } from "./ui";

/** Growth pillars with live progress. Manage mode allows add, rename, reorder, archive and restore. */
export function PillarManager({ venture, selected, onSelect }: { venture: Venture; selected: string | null; onSelect: (id: string | null) => void }) {
  const { data, insert, update, notify } = useStore();
  const [managing, setManaging] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", description: "" });
  const [newName, setNewName] = useState("");

  const all = data.pillars.filter((p) => p.venture_id === venture.id).sort((a, b) => a.sort_order - b.sort_order);
  const active = all.filter((p) => !p.archived_at);
  const archived = all.filter((p) => p.archived_at);

  async function move(p: Pillar, dir: -1 | 1) {
    const i = active.findIndex((x) => x.id === p.id);
    const j = i + dir;
    if (j < 0 || j >= active.length) return;
    const reordered = [...active];
    [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
    // Renumber so the order is always clean and unambiguous.
    await Promise.all(reordered.map((x, idx) => (x.sort_order !== idx ? update("pillars", x.id, { sort_order: idx }) : Promise.resolve(true))));
  }

  async function saveEdit(p: Pillar) {
    if (!draft.name.trim()) return;
    if (await update("pillars", p.id, { name: draft.name.trim(), description: draft.description.trim() || null })) setEditing(null);
  }

  async function add() {
    if (!newName.trim()) return;
    const maxOrder = all.reduce((m, p) => Math.max(m, p.sort_order), -1);
    if (await insert("pillars", { venture_id: venture.id, name: newName.trim(), description: null, sort_order: maxOrder + 1 })) {
      setNewName("");
      notify("success", "Pillar added");
    }
  }

  return (
    <Card>
      <CardTitle action={
        <Button size="sm" variant={managing ? "primary" : "ghost"} onClick={() => { setManaging((m) => !m); setEditing(null); }}>
          {managing ? <><Check size={15} /> Done</> : <><Settings2 size={15} /> Manage</>}
        </Button>
      }>Growth pillars</CardTitle>

      <ul className="grid grid-cols-1 gap-1">
        {active.map((p, i) => {
          const prog = pillarProgress(data.tasks, p.id);
          if (managing && editing === p.id) {
            return (
              <li key={p.id} className="grid gap-2 rounded-2xl bg-cream p-3">
                <Input aria-label="Pillar name" value={draft.name} autoFocus onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && void saveEdit(p)} />
                <Input aria-label="Pillar description" placeholder="Description (optional)" value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && void saveEdit(p)} />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X size={15} /> Cancel</Button>
                  <Button size="sm" onClick={() => void saveEdit(p)}>Save</Button>
                </div>
              </li>
            );
          }
          return (
            <li key={p.id} className={cn("flex items-center gap-2 rounded-2xl px-3 py-2.5", !managing && selected === p.id ? "bg-cream ring-1 ring-sand-dark" : "hover:bg-cream")}>
              {managing ? (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{p.name}</div>
                    {p.description && <div className="truncate text-xs text-muted">{p.description}</div>}
                  </div>
                  <Button size="icon" variant="ghost" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => void move(p, -1)}><ArrowUp size={15} /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Move ${p.name} down`} disabled={i === active.length - 1} onClick={() => void move(p, 1)}><ArrowDown size={15} /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Rename ${p.name}`} onClick={() => { setEditing(p.id); setDraft({ name: p.name, description: p.description ?? "" }); }}><Pencil size={15} /></Button>
                  <Button size="icon" variant="ghost" aria-label={`Archive ${p.name}`} onClick={async () => {
                    if (await update("pillars", p.id, { archived_at: new Date().toISOString() })) {
                      if (selected === p.id) onSelect(null);
                      notify("success", `“${p.name}” archived — its tasks are kept`);
                    }
                  }}><Archive size={15} /></Button>
                </>
              ) : (
                <button type="button" className="w-full text-left" onClick={() => onSelect(selected === p.id ? null : p.id)} aria-pressed={selected === p.id}>
                  <ProgressBar progress={prog} color={venture.color} label={<span className="text-sm font-medium text-charcoal">{p.name}</span>} />
                  {p.description && <div className="mt-1 truncate text-xs text-muted">{p.description}</div>}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {!active.length && <p className="px-3 py-2 text-sm text-muted">No active pillars.</p>}

      {managing && (
        <div className="mt-3 grid gap-3 border-t border-sand pt-3">
          <div className="flex gap-2">
            <Input aria-label="New pillar name" placeholder="New pillar name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void add()} />
            <Button onClick={() => void add()} disabled={!newName.trim()}><Plus size={16} /> Add</Button>
          </div>
          {archived.length > 0 && (
            <div>
              <button type="button" className="text-xs font-medium text-muted underline-offset-2 hover:underline" onClick={() => setShowArchived((s) => !s)}>
                {showArchived ? "Hide" : "Show"} archived pillars ({archived.length})
              </button>
              {showArchived && (
                <ul className="mt-2 grid grid-cols-1 gap-1">
                  {archived.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded-xl px-3 py-1.5 text-sm text-muted">
                      {p.name}
                      <Button size="sm" variant="ghost" onClick={() => void update("pillars", p.id, { archived_at: null, sort_order: active.length })}><RotateCcw size={14} /> Restore</Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
      {!managing && selected && (
        <p className="mt-2 px-3 text-xs text-muted">Showing tasks for the selected pillar. <button type="button" className="underline" onClick={() => onSelect(null)}>Show all</button></p>
      )}
    </Card>
  );
}
