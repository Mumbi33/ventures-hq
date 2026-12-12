// The starting workspace created the first time you sign in.
// After that, everything here is editable from the app; this file is never re-applied
// to ventures that already exist, so your own changes are never overwritten.
import type { VentureColor } from "./types";

export interface DefaultVenture {
  slug: string;
  name: string;
  description: string;
  color: VentureColor;
  icon: string;
  pillars: { name: string; description?: string }[];
  links?: { label: string; url: string }[];
}

export const DEFAULT_VENTURES: DefaultVenture[] = [
  {
    slug: "revops",
    name: "RevOps & AI Automation",
    description: "Building a RevOps and AI automation freelance business.",
    color: "sage",
    icon: "workflow",
    pillars: [
      { name: "Visibility", description: "LinkedIn content, engagement, connections and personal branding." },
      { name: "Outreach & Pitching", description: "Prospects, pitches, follow-ups and discovery calls." },
      { name: "Projects & Building", description: "Automations, AI assistants and practical experiments." },
      { name: "Portfolio", description: "Case studies, demos and portfolio development." },
      { name: "Learning", description: "Skills, tools and technical development." },
    ],
    links: [{ label: "LinkedIn", url: "https://www.linkedin.com/in/" }],
  },
  {
    slug: "tgs",
    name: "TGS",
    description: "Product, content and business venture.",
    color: "blush",
    icon: "sparkles",
    pillars: [
      { name: "Content & Marketing" },
      { name: "Social Media Growth" },
      { name: "Outreach & Networking" },
      { name: "Products & Development" },
      { name: "Sales & Customers" },
      { name: "Business Growth" },
    ],
  },
  {
    slug: "remote-hunt",
    name: "Remote Hunt",
    description: "Remote-work community, platform and future business.",
    color: "lavender",
    icon: "globe",
    pillars: [
      { name: "Content & Marketing" },
      { name: "Community Growth" },
      { name: "Product & Platform Development" },
      { name: "Automations & Systems" },
      { name: "Customer Acquisition" },
      { name: "Revenue & Business Growth" },
    ],
  },
  {
    slug: "ee-career",
    name: "Electrical Engineering Career",
    description: "Research of problems and solutions, projects done and skills built.",
    color: "honey",
    icon: "zap",
    pillars: [
      { name: "Skills Learnt" },
      { name: "Problems Researched" },
      { name: "Companies Reached Out To" },
      { name: "Jobs Applied To" },
      { name: "Proposed Start-ups" },
      { name: "EIZ Events Attended" },
    ],
  },
];
