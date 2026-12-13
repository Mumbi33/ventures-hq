// Venture "types": starting suggestions for pillars and metrics.
// They are only suggestions — every venture's pillars and metrics stay fully editable,
// and nothing is created unless you tick it.
import type { MetricAggregation, MetricCategory, MetricKind } from "./types";

export interface MetricTemplate {
  name: string;
  unit: string | null; // "currency" = shown in your currency from Settings
  kind: MetricKind;
  category: MetricCategory;
  aggregation: MetricAggregation;
}

const T = (name: string, category: MetricCategory, unit: string | null, kind: MetricKind, aggregation: MetricAggregation): MetricTemplate =>
  ({ name, category, unit, kind, aggregation });

const MONEY = [T("Revenue", "revenue", "currency", "outcome", "sum"), T("Expenses", "expense", "currency", "outcome", "sum")];
const TIME = T("Time invested", "time", "hours", "activity", "sum");

export type VentureTypeId = "service" | "product" | "audience" | "career" | "learning" | "general";

export interface VentureType {
  id: VentureTypeId;
  label: string;
  hint: string;
  pillars: string[];
  metrics: MetricTemplate[];
}

export const VENTURE_TYPES: VentureType[] = [
  {
    id: "service", label: "Service business", hint: "Consulting, freelancing, agency, coaching",
    pillars: ["Visibility & content", "Outreach & sales", "Offers & pricing", "Client delivery", "Systems & tools"],
    metrics: [...MONEY, TIME, T("Leads generated", "leads", "leads", "outcome", "sum"), T("Discovery calls", "engagement", "calls", "outcome", "sum"),
      T("Paying clients", "customers", "clients", "outcome", "latest"), T("LinkedIn followers", "audience", "followers", "outcome", "latest"),
      T("Projects delivered", "projects", "projects", "activity", "sum")],
  },
  {
    id: "product", label: "Product / shop", hint: "Physical or digital products, e-commerce",
    pillars: ["Product development", "Sourcing & suppliers", "Marketing & social", "Sales channels", "Operations & finance"],
    metrics: [...MONEY, TIME, T("Customers", "customers", "customers", "outcome", "latest"), T("Orders", "leads", "orders", "outcome", "sum"),
      T("Social followers", "audience", "followers", "outcome", "latest"), T("Engagement", "engagement", "interactions", "outcome", "sum"),
      T("Partnerships", "partnerships", "partners", "outcome", "latest")],
  },
  {
    id: "audience", label: "Audience / community", hint: "Newsletter, content, platform, community",
    pillars: ["Content", "Community", "Growth & partnerships", "Monetisation"],
    metrics: [...MONEY, TIME, T("Subscribers", "audience", "subscribers", "outcome", "latest"), T("Community members", "audience", "members", "outcome", "latest"),
      T("Paid consultations", "customers", "consultations", "outcome", "sum"), T("Leads", "leads", "leads", "outcome", "sum")],
  },
  {
    id: "career", label: "Career / job search", hint: "Landing a role, promotions, professional growth",
    pillars: ["Applications", "Networking", "Skills & certifications", "Portfolio projects", "Interview preparation"],
    metrics: [TIME, T("Applications sent", "leads", "applications", "activity", "sum"), T("Companies contacted", "engagement", "companies", "activity", "sum"),
      T("Interviews", "customers", "interviews", "outcome", "sum"), T("Projects completed", "projects", "projects", "activity", "sum"),
      T("Skills completed", "other", "skills", "activity", "sum")],
  },
  {
    id: "learning", label: "Learning / personal project", hint: "A course, a skill, a creative or side project",
    pillars: ["Learning", "Practice", "Projects", "Sharing my work"],
    metrics: [TIME, T("Lessons completed", "other", "lessons", "activity", "sum"), T("Projects completed", "projects", "projects", "activity", "sum"),
      T("Pieces published", "engagement", "pieces", "outcome", "sum")],
  },
  {
    id: "general", label: "Something else", hint: "A simple starting point",
    pillars: ["Planning", "Execution", "Marketing", "Finance"],
    metrics: [...MONEY, TIME],
  },
];

/** The original four ventures keep their tailored suggestions. */
const SLUG_TYPE: Record<string, VentureTypeId> = { revops: "service", tgs: "product", "remote-hunt": "audience", "ee-career": "career" };

export const typeForSlug = (slug: string): VentureTypeId => SLUG_TYPE[slug] ?? "general";
export const ventureType = (id: string) => VENTURE_TYPES.find((t) => t.id === id) ?? VENTURE_TYPES[VENTURE_TYPES.length - 1];
export const templatesFor = (slug: string): MetricTemplate[] => ventureType(typeForSlug(slug)).metrics;
