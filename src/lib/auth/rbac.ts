import type { Role } from "../constants";
import type { SessionPayload } from "./session";

export type Capability =
  | "org.manage"
  | "billing.manage"
  | "members.invite"
  | "members.manage"
  | "pipeline.admin"
  | "content.edit"
  | "content.view"
  | "firm.sensitive"; // UEI/CAGE/SAM/insurance/authorized reps

const ROLE_CAPS: Record<Role, Capability[]> = {
  owner: [
    "org.manage",
    "billing.manage",
    "members.invite",
    "members.manage",
    "pipeline.admin",
    "content.edit",
    "content.view",
    "firm.sensitive",
  ],
  admin: [
    "org.manage",
    "members.invite",
    "members.manage",
    "pipeline.admin",
    "content.edit",
    "content.view",
    "firm.sensitive",
  ],
  bd_lead: [
    "members.invite",
    "pipeline.admin",
    "content.edit",
    "content.view",
  ],
  contributor: ["content.edit", "content.view"],
  viewer: ["content.view"],
};

export function can(role: Role, capability: Capability): boolean {
  return ROLE_CAPS[role]?.includes(capability) ?? false;
}

export function authorize(
  session: SessionPayload,
  capability: Capability,
): void {
  if (!can(session.role, capability)) {
    throw new Error("FORBIDDEN");
  }
}

export function assertSameOrg(session: SessionPayload, orgId: string): void {
  if (session.orgId !== orgId) {
    throw new Error("FORBIDDEN");
  }
}
