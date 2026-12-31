// The state pesticide record on a ticket (PLAN_ROADMAP_V2.md C3.9, Pass 62; owner, 2026-12-31). Texas keeps a list of
// what a record of a pesticide use holds (4 TAC 7.144); most of it was already on the ticket. This file is the rest:
// the business's own license number, everybody else on the job with theirs, and the square feet treated on termite
// work. It names what a ticket does not have yet. It never blocks a post and never says that a record is complete -
// that is the license holder's to judge.

export const TICKET_PERSON_ROLES = ["APPLIED", "SUPERVISED", "TRAINING"] as const;
export type TicketPersonRole = (typeof TICKET_PERSON_ROLES)[number];
export const TICKET_PERSON_ROLE_LABELS: Record<TicketPersonRole, string> = {
  APPLIED: "Applied",
  SUPERVISED: "Supervised",
  TRAINING: "In training",
};

/** Someone on the job beside the ticket's technician. Name and license are copied when they are added, like the technician's (canon §12). */
export interface TicketPerson {
  technicianId: string;
  name: string;
  licenseNumber: string | null;
  role: TicketPersonRole;
}

/** What a post, an edit or a preview sends: who and as what. The server copies the name and the license. */
export interface TicketPersonInput {
  technicianId: string;
  role: TicketPersonRole;
}

export const MAX_BUSINESS_LICENSE_LENGTH = 40;
export const MAX_AREA_TREATED_SQFT = 10_000_000;

export function ticketPeopleOf(record: { otherPeople?: unknown } | null | undefined): TicketPerson[] {
  return Array.isArray(record?.otherPeople) ? (record.otherPeople as TicketPerson[]) : [];
}

/** "Dana Cruz (License # 123), supervised" */
export function describeTicketPerson(person: TicketPerson): string {
  return `${person.name} (${person.licenseNumber ? `License # ${person.licenseNumber}` : "license not on record"}), ${TICKET_PERSON_ROLE_LABELS[person.role].toLowerCase()}`;
}

export function describeAreaTreated(sqft: number | null | undefined): string | null {
  return sqft == null ? null : `${sqft.toLocaleString("en-US")} sq ft treated`;
}

export function describeBusinessLicense(value: string | null | undefined): string | null {
  return value?.trim() ? `TPCL # ${value.trim()}` : null;
}

interface RecordMaterial {
  productName?: string | null;
  amountApplied?: string | null;
  applicationMethod?: string | null;
  device?: string | null;
  targetPests?: string[] | null;
  areaTreatedSqft?: number | null;
}

const TERMITE = /termit/i;
const BAIT = /\bbait|\bstation/i;

/** Termite work by the service's name or shelf, or by a termite among the pests: there is no flag to keep in step. */
export function isTermiteWork(input: { serviceTypeName?: string | null; serviceTypeCategory?: string | null; targetPests?: readonly string[] | null; materials?: readonly RecordMaterial[] }): boolean {
  return [input.serviceTypeName, input.serviceTypeCategory, ...(input.targetPests ?? []), ...(input.materials ?? []).flatMap((row) => row.targetPests ?? [])].some((value) => !!value && TERMITE.test(value));
}

/** The square feet are not asked for on bait. */
export function isBaitApplication(row: Omit<RecordMaterial, "areaTreatedSqft">): boolean {
  return [row.productName, row.applicationMethod, row.device].some((value) => !!value && BAIT.test(value));
}

/** What the ticket does not have, in words for the office and the technician. Empty when no product was applied: there is no pesticide use to record. */
export function missingFromPesticideRecord(input: {
  businessLicenseNumber: string | null | undefined;
  technicianName: string | null | undefined;
  technicianLicenseNumber: string | null | undefined;
  otherPeople: readonly TicketPerson[];
  targetPests: readonly string[] | null | undefined;
  termiteWork: boolean;
  materials: readonly RecordMaterial[];
}): string[] {
  const rows = input.materials.filter((row) => row.productName?.trim());
  if (!rows.length) return [];
  const missing: string[] = [];
  if (!input.businessLicenseNumber?.trim()) missing.push("the business's TPCL number (Settings, Organization Branding)");
  if (!input.technicianName?.trim()) missing.push("who did the work");
  else if (!input.technicianLicenseNumber?.trim()) missing.push(`${input.technicianName.trim()}'s license number`);
  for (const person of input.otherPeople) {
    if (!person.licenseNumber?.trim()) missing.push(`${person.name}'s license number`);
  }
  if (!input.targetPests?.length && !rows.some((row) => row.targetPests?.length)) missing.push("a target pest");
  for (const row of rows) {
    if (!row.amountApplied?.trim()) missing.push(`the amount of ${row.productName!.trim()}`);
    if (input.termiteWork && row.areaTreatedSqft == null && !isBaitApplication(row)) missing.push(`square feet treated with ${row.productName!.trim()}`);
  }
  return missing;
}
