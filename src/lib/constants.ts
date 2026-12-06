export const BRAND = {
  name: "Bidora",
  tagline: "Win more government contracts. Spend less time bidding.",
  description:
    "Bidora finds the right government contracts, evaluates your firm's qualifications and automates the preparation of your applications — all in one intelligent procurement platform for American architecture and engineering firms.",
  audience: "American architecture and engineering firms",
  primaryCta: "Book your personal demo",
  pillars: [
    "Discover more.",
    "Qualify faster.",
    "Bid smarter.",
  ] as const,
  intelligenceLine: "Powered by Bidora Intelligence.",
  colors: {
    forest: "#12382D",
    mint: "#9CE6B8",
    cloud: "#FAFAFA",
    charcoal: "#18181B",
  },
} as const;

export const ROLES = [
  "owner",
  "admin",
  "bd_lead",
  "contributor",
  "viewer",
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Owner",
  admin: "Admin",
  bd_lead: "BD Lead",
  contributor: "Contributor",
  viewer: "Viewer",
};

export const OPPORTUNITY_STAGES = [
  "new",
  "triage",
  "go",
  "no_go",
  "pursuit",
  "submitted",
  "won",
  "lost",
] as const;

export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export const STAGE_LABELS: Record<OpportunityStage, string> = {
  new: "New",
  triage: "Triage",
  go: "Go",
  no_go: "No-Go",
  pursuit: "Pursuit",
  submitted: "Submitted",
  won: "Won",
  lost: "Lost",
};

/** Workflow display order — never alphabetical. */
export function stagesInWorkflowOrder(
  counts: Record<string, number>,
): Array<{ key: string; label: string; count: number }> {
  const known = new Set<string>(OPPORTUNITY_STAGES);
  const ordered: Array<{ key: string; label: string; count: number }> = [];
  for (const key of OPPORTUNITY_STAGES) {
    if (counts[key] != null) {
      ordered.push({
        key,
        label: STAGE_LABELS[key],
        count: counts[key] || 0,
      });
    }
  }
  for (const [key, count] of Object.entries(counts)) {
    if (!known.has(key)) {
      ordered.push({ key, label: key, count });
    }
  }
  return ordered;
}

/** Nav for authenticated shell — Bidora Intelligence workspace first among tools */
export const APP_NAV = [
  { href: "/overview", label: "Overview", icon: "LayoutDashboard" },
  { href: "/opportunities/discover", label: "Discover", icon: "Search" },
  { href: "/assistant", label: "Bidora Intelligence", icon: "Sparkles" },
  { href: "/opportunities", label: "Pipeline", icon: "Kanban" },
  { href: "/projects", label: "Projects", icon: "FolderKanban" },
  { href: "/people", label: "Personnel", icon: "Users" },
  { href: "/packages", label: "SF 330", icon: "FileStack" },
  { href: "/notifications", label: "Alerts", icon: "Bell" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;

export const DEMO_ORG_SLUG = "northridge-demo";
export const SESSION_COOKIE = "bidora_session";
