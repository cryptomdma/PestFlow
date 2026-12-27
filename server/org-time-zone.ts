import { asc, eq, and } from "drizzle-orm";
import { appSettings, organizations } from "@shared/schema";
import { ORG_TIME_ZONE_SETTING_KEY, setOrgTimeZone } from "@shared/org-time";
import { db } from "./db";

// Pass 58 (PLAN_ROADMAP_V2.md C5.5): fill the time-zone registry at boot, from the first organization's setting - the
// permission registry's rule (server/role-profile-bootstrap.ts). No row reads as the default (US Central).
export async function loadOrgTimeZone(): Promise<void> {
  const [org] = await db.select({ id: organizations.id }).from(organizations).orderBy(asc(organizations.createdAt), asc(organizations.id)).limit(1);
  if (!org) return;
  const [row] = await db
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(and(eq(appSettings.orgId, org.id), eq(appSettings.key, ORG_TIME_ZONE_SETTING_KEY)));
  setOrgTimeZone(row?.value);
}
