"use client";

import { useState } from "react";
import { ExternalLink, Link2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import type { LinkItem } from "@/lib/types";
import { Button, Card, CardTitle, Input } from "./ui";

function normaliseUrl(u: string) {
  const s = u.trim();
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

/** Configurable quick links for a venture (e.g. LinkedIn profile). */
export function LinksCard({ ventureId }: { ventureId: string }) {
  const { data, insert, update, remove } = useStore();
  const links = data.links.filter((l) => l.venture_id === ventureId).sort((a, b) => a.sort_order - b.sort_order);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState({ label: "", url: "" });

  function start(l?: LinkItem) {
    setEditing(l ? l.id : "new");
    setDraft({ label: l?.label ?? "", url: l?.url ?? "" });
  }

  async function save() {
    if (!draft.label.trim() || !draft.url.trim()) return;
    const row = { label: draft.label.trim(), url: normaliseUrl(draft.url) };
    const ok = editing === "new"
      ? await insert("links", { ...row, venture_id: ventureId, sort_order: links.length })
      : await update("links", editing!, row);
    if (ok) setEditing(null);
  }

  return (
    <Card>
      <CardTitle icon={<Link2 size={18} />} action={editing === null && <Button size="sm" variant="ghost" onClick={() => start()}><Plus size={15} /> Add</Button>}>Quick links</CardTitle>
      <ul className="grid grid-cols-1 gap-1">
        {links.map((l) => (
          <li key={l.id} className="group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-cream">
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
              <ExternalLink size={14} className="shrink-0 text-muted" /><span className="truncate">{l.label}</span>
            </a>
            <Button size="icon" variant="ghost" aria-label={`Edit ${l.label}`} onClick={() => start(l)}><Pencil size={14} /></Button>
            <Button size="icon" variant="ghost" aria-label={`Remove ${l.label}`} onClick={() => { if (confirm(`Remove the link “${l.label}”?`)) void remove("links", l.id); }}><Trash2 size={14} /></Button>
          </li>
        ))}
      </ul>
      {!links.length && editing === null && <p className="text-sm text-muted">No links yet.</p>}
      {editing !== null && (
        <div className="mt-2 grid gap-2 rounded-2xl bg-cream p-3">
          <Input aria-label="Link label" placeholder="Label (e.g. LinkedIn)" value={draft.label} autoFocus onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))} />
          <Input aria-label="Link URL" placeholder="https://…" value={draft.url} onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && void save()} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X size={14} /> Cancel</Button>
            <Button size="sm" onClick={() => void save()}>Save link</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
