import { Briefcase, Globe, Sparkles, Workflow, Zap, type LucideProps } from "lucide-react";

const ICONS = { workflow: Workflow, sparkles: Sparkles, globe: Globe, zap: Zap, briefcase: Briefcase };

export function VentureIcon({ icon, ...p }: { icon: string } & LucideProps) {
  const C = ICONS[icon as keyof typeof ICONS] ?? Briefcase;
  return <C {...p} />;
}
