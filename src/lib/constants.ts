export const BRAND = {
  name: "Bidora",
  tagline: "Win more. Bid smarter.",
  colors: {
    forest: "#12382D",
    mint: "#D7EBE3",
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

/** Nav for authenticated shell — mirrors PRODUCT_SPEC modules */
export const APP_NAV = [
  { href: "/overview", label: "Overview", icon: "LayoutDashboard" },
  { href: "/opportunities", label: "Pipeline", icon: "Kanban" },
  { href: "/opportunities/discover", label: "Discover", icon: "Search" },
  { href: "/projects", label: "Projects", icon: "FolderKanban" },
  { href: "/people", label: "People", icon: "Users" },
  { href: "/packages", label: "Packages", icon: "FileStack" },
  { href: "/assistant", label: "Assistant", icon: "Sparkles" },
  { href: "/notifications", label: "Alerts", icon: "Bell" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;

export const DEMO_ORG_SLUG = "northridge-demo";
export const SESSION_COOKIE = "bidora_session";
