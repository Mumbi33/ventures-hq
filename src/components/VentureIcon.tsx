import {
  BookOpen, Briefcase, Camera, Code, Coffee, Dumbbell, Gem, Globe, GraduationCap, Hammer, Heart, Home, Leaf, Lightbulb,
  Megaphone, Mic, Music, Palette, PenTool, Plane, Rocket, ShoppingBag, Sparkles, Target, Users, Workflow, Zap, type LucideProps,
} from "lucide-react";

const ICONS = {
  briefcase: Briefcase, workflow: Workflow, sparkles: Sparkles, globe: Globe, zap: Zap, rocket: Rocket, "shopping-bag": ShoppingBag,
  heart: Heart, "book-open": BookOpen, camera: Camera, code: Code, palette: Palette, leaf: Leaf, coffee: Coffee,
  "graduation-cap": GraduationCap, mic: Mic, "pen-tool": PenTool, home: Home, dumbbell: Dumbbell, music: Music, plane: Plane,
  gem: Gem, hammer: Hammer, lightbulb: Lightbulb, target: Target, users: Users, megaphone: Megaphone,
};

/** Icons offered when creating or editing a venture. */
export const ICON_OPTIONS = Object.keys(ICONS);

export function VentureIcon({ icon, ...p }: { icon: string } & LucideProps) {
  const C = ICONS[icon as keyof typeof ICONS] ?? Briefcase;
  return <C {...p} />;
}
