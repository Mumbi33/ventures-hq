"use client";

import { useState, type FormEvent } from "react";
import { useStore } from "@/lib/store";
import { ICON_OPTIONS, VentureIcon } from "./VentureIcon";
import { Badge, Button, Field, Input, Modal, Textarea, cn, themeOf } from "./ui";
import { VENTURE_COLORS, type Venture, type VentureColor } from "@/lib/types";
import { VENTURE_TYPES, ventureType, type VentureTypeId } from "@/lib/venture-types";

function slugify(name: string, taken: Set<string>) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "venture";
  let slug = base, n = 2;
  while (taken.has(slug)) slug = `${base}-${n++}`;
  return slug;
}

function ColorPicker({ value, onChange }: { value: VentureColor; onChange: (c: VentureColor) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Colour">
      {VENTURE_COLORS.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={value === c.id} aria-label={c.label} title={c.label} onClick={() => onChange(c.id)}
          className={cn("flex h-9 items-center gap-1.5 rounded-full border-2 px-3 text-sm", value === c.id ? "border-charcoal" : "border-transparent bg-cream")}>
          <span className={cn("h-4 w-4 rounded-full", themeOf(c.id).dot)} />{c.label}
        </button>
      ))}
    </div>
  );
}

function IconPicker({ value, color, onChange }: { value: string; color: VentureColor; onChange: (i: string) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9" role="radiogroup" aria-label="Icon">
      {ICON_OPTIONS.map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={i.replace("-", " ")} onClick={() => onChange(i)}
          className={cn("flex aspect-square items-center justify-center rounded-xl border-2", value === i ? cn("border-charcoal", themeOf(color).soft, themeOf(color).text) : "border-transparent bg-cream text-ink-soft hover:bg-sand")}>
          <VentureIcon icon={i} size={18} />
        </button>
      ))}
    </div>
  );
}

/** Create a venture (with optional suggested pillars and metrics) or edit an existing one. */
export function VentureEditor({ existing, onClose }: { existing?: Venture; onClose: () => void }) {
  const { allData, insert, update, notify } = useStore();
  const used = new Set(allData.ventures.filter((v) => !v.archived_at).map((v) => v.color));
  const [name, setName] = useState(existing?.name ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [color, setColor] = useState<VentureColor>(existing?.color ?? VENTURE_COLORS.find((c) => !used.has(c.id))?.id ?? "sage");
  const [icon, setIcon] = useState(existing?.icon ?? "briefcase");
  const [type, setType] = useState<VentureTypeId>("general");
  const t = ventureType(type);
  const [pillars, setPillars] = useState<Set<string>>(() => new Set(t.pillars));
  const [metrics, setMetrics] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);

  const pickType = (id: VentureTypeId) => { setType(id); setPillars(new Set(ventureType(id).pillars)); setMetrics(new Set()); };
  const toggle = (set: Set<string>, v: string, apply: (s: Set<string>) => void) => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); apply(n); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    if (existing) {
      if (await update("ventures", existing.id, { name: name.trim(), description: description.trim() || null, color, icon })) { notify("success", "Venture updated"); onClose(); }
      setSaving(false);
      return;
    }
    const slug = slugify(name, new Set(allData.ventures.map((v) => v.slug)));
    const order = Math.max(-1, ...allData.ventures.map((v) => v.sort_order)) + 1;
    const v = await insert("ventures", { name: name.trim(), slug, description: description.trim() || null, color, icon, sort_order: order });
    if (!v) { setSaving(false); return; }
    let i = 0;
    for (const p of t.pillars.filter((p) => pillars.has(p))) await insert("pillars", { venture_id: v.id, name: p, description: null, sort_order: i++ });
    i = 0;
    for (const m of t.metrics.filter((m) => metrics.has(m.name))) {
      await insert("metrics", { venture_id: v.id, name: m.name, unit: m.unit, kind: m.kind, category: m.category, aggregation: m.aggregation, target_value: null, target_period: null, sort_order: i++ });
    }
    notify("success", `${v.name} added`);
    setSaving(false);
    onClose();
  }

  return (
    <Modal open onClose={onClose} title={existing ? `Edit ${existing.name}` : "Add a venture"} wide>
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Name">{(id) => <Input id={id} required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Photography studio" />}</Field>
        <Field label="Short description (optional)">{(id) => <Textarea id={id} className="min-h-[60px]" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        <div className="grid gap-2"><span className="text-sm font-medium text-ink-soft">Colour</span><ColorPicker value={color} onChange={setColor} /></div>
        <div className="grid gap-2"><span className="text-sm font-medium text-ink-soft">Icon</span><IconPicker value={icon} color={color} onChange={setIcon} /></div>

        {!existing && (
          <fieldset className="grid gap-3 rounded-2xl bg-cream p-4">
            <legend className="px-1 text-sm font-medium text-ink-soft">Starting point (optional)</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {VENTURE_TYPES.map((vt) => (
                <button key={vt.id} type="button" onClick={() => pickType(vt.id)}
                  className={cn("rounded-xl border-2 bg-ivory p-2.5 text-left", type === vt.id ? "border-charcoal" : "border-transparent hover:border-sand-dark")}>
                  <div className="text-sm font-medium">{vt.label}</div>
                  <div className="text-[11px] text-muted">{vt.hint}</div>
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Pillars</div>
                {t.pillars.map((p) => (
                  <label key={p} className="flex items-center gap-2 py-0.5 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={pillars.has(p)} onChange={() => toggle(pillars, p, setPillars)} />{p}
                  </label>
                ))}
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">Metrics to track</div>
                {t.metrics.map((m) => (
                  <label key={m.name} className="flex items-center gap-2 py-0.5 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={metrics.has(m.name)} onChange={() => toggle(metrics, m.name, setMetrics)} />
                    <span className="flex-1">{m.name}</span><Badge tone={m.kind === "outcome" ? "honey" : "lavender"}>{m.kind}</Badge>
                  </label>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted">All of these can be renamed, added to or removed later on the venture&apos;s page.</p>
          </fieldset>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving || !name.trim()}>{saving ? "Saving…" : existing ? "Save" : "Add venture"}</Button>
        </div>
      </form>
    </Modal>
  );
}

