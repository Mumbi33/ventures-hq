"use client";

import { useMemo } from "react";
import { PartyPopper, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { computeSuggestions } from "@/lib/suggestions";
import { Button, Card } from "./ui";

/** Shows milestone-based win suggestions. Nothing is recorded until you accept one. */
export function WinSuggestions({ ventureId }: { ventureId?: string }) {
  const { data, acceptSuggestion, dismissSuggestion } = useStore();
  const suggestions = useMemo(
    () => computeSuggestions(data).filter((s) => !ventureId || s.venture_id === ventureId),
    [data, ventureId],
  );
  if (!suggestions.length) return null;
  return (
    <Card className="border-honey-200 bg-gradient-to-br from-honey-50 to-blush-50">
      <div className="mb-3 flex items-center gap-2">
        <PartyPopper size={18} className="text-honey-600" />
        <h2 className="text-xl font-semibold">You&apos;ve hit a milestone</h2>
      </div>
      <ul className="grid grid-cols-1 gap-2">
        {suggestions.slice(0, 4).map((s) => (
          <li key={s.key} className="flex flex-col gap-2 rounded-2xl bg-ivory/80 p-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <div className="text-sm font-medium">{s.title}</div>
              <div className="text-xs text-muted">{s.description}</div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void acceptSuggestion(s)}>Add to wins</Button>
              <Button size="sm" variant="ghost" aria-label="Dismiss suggestion" onClick={() => void dismissSuggestion(s.key)}><X size={15} /></Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
