import { PERMISSIONS, can, type Permission } from "@shared/permissions";

// Pass 57 (PLAN_ROADMAP_V2.md C5.10): which screens a role may open - ANY of
// the listed permissions. The sidebar, the Operations Home and the router all
// read this one list; a screen not listed is open to every role. The server
// gates each read and write itself: this only keeps a role from being offered
// a screen that would answer nothing.
const PAGE_PERMISSIONS: Record<string, readonly Permission[]> = {
  "/schedule": [PERMISSIONS.SCHEDULE_WORK],
  "/opportunities": [PERMISSIONS.SCHEDULE_WORK],
  "/service-ticket-review": [PERMISSIONS.FINALIZE_TICKET, PERMISSIONS.EDIT_TICKET, PERMISSIONS.REOPEN_TICKET],
  "/invoices": [PERMISSIONS.VIEW_BILLING],
  "/payments": [PERMISSIONS.VIEW_BILLING],
  "/reports": [PERMISSIONS.VIEW_BILLING],
};

/** Any of the office's kinds of work - what the Operations Home is for. A role with none of them starts on the Tech View. */
const OFFICE_HOME: readonly Permission[] = [PERMISSIONS.EDIT_CUSTOMERS, PERMISSIONS.SCHEDULE_WORK, PERMISSIONS.MANAGE_AGREEMENTS, PERMISSIONS.VIEW_BILLING, PERMISSIONS.FINALIZE_TICKET, PERMISSIONS.MANAGE_SETTINGS];

const holdsAny = (role: string, permissions: readonly Permission[]) => permissions.some((permission) => can(role, permission));

export function canOpenPage(role: string | null | undefined, path: string): boolean {
  const needed = PAGE_PERMISSIONS[path];
  return !needed || holdsAny(role ?? "", needed);
}

export function opensOnTechView(role: string | null | undefined): boolean {
  return !holdsAny(role ?? "", OFFICE_HOME);
}
