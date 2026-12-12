"use client";

import { useEffect, useState } from "react";
import { NotebookPen } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button, Card, CardTitle, Field, Textarea } from "./ui";

const FIELDS = [
  { key: "priorities", label: "Priorities this week", placeholder: "The three things that matter most…" },
  { key: "highlights", label: "Highlights & progress", placeholder: "What went well? What moved forward?" },
  { key: "challenges", label: "Challenges", placeholder: "What got in the way?" },
  { key: "next_week", label: "Next week", placeholder: "What will you focus on next?" },
] as const;
type Key = (typeof FIELDS)[number]["key"];

/** Weekly reflection, one per week (saved to weekly_reviews). */
export function WeeklyReview({ weekStart }: { weekStart: string }) {
  const { data, insert, update, notify } = useStore();
  const existing = data.weekly_reviews.find((r) => r.week_start === weekStart);
  const blank = { priorities: "", highlights: "", challenges: "", next_week: "" };
  const [f, setF] = useState<Record<Key, string>>(blank);
  const [saving, setSaving] = useState(false);

  // Load the review for the week being viewed.
  useEffect(() => {
    setF({
      priorities: existing?.priorities ?? "", highlights: existing?.highlights ?? "",
      challenges: existing?.challenges ?? "", next_week: existing?.next_week ?? "",
    });
  }, [existing?.id, weekStart]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = FIELDS.some(({ key }) => (f[key] ?? "") !== ((existing?.[key] as string | null) ?? ""));

  async function save() {
    setSaving(true);
    const row = Object.fromEntries(FIELDS.map(({ key }) => [key, f[key].trim() || null])) as Record<Key, string | null>;
    const ok = existing ? await update("weekly_reviews", existing.id, row) : await insert("weekly_reviews", { ...row, week_start: weekStart });
    if (ok) notify("success", "Weekly review saved");
    setSaving(false);
  }

  return (
    <Card>
      <CardTitle icon={<NotebookPen size={18} />} action={
        <Button size="sm" onClick={() => void save()} disabled={!dirty || saving}>{saving ? "Saving…" : existing && !dirty ? "Saved" : "Save review"}</Button>
      }>Weekly review</CardTitle>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ key, label, placeholder }) => (
          <Field key={key} label={label}>{(id) => (
            <Textarea id={id} value={f[key]} placeholder={placeholder} onChange={(e) => setF((p) => ({ ...p, [key]: e.target.value }))} />
          )}</Field>
        ))}
      </div>
    </Card>
  );
}
