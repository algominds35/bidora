import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { onboardingProgress } from "@/lib/db/schema";

export function getOrCreateOnboardingProgress(orgId: string) {
  let row = db
    .select()
    .from(onboardingProgress)
    .where(eq(onboardingProgress.orgId, orgId))
    .get();
  if (!row) {
    db.insert(onboardingProgress)
      .values({
        orgId,
        stepOrg: true,
      })
      .run();
    row = db
      .select()
      .from(onboardingProgress)
      .where(eq(onboardingProgress.orgId, orgId))
      .get()!;
  }
  return row;
}
