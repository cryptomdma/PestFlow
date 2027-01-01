// The state pesticide record on a ticket (PLAN_ROADMAP_V2.md C3.9, Pass 62; owner, 2026-12-31). Texas keeps a list of
// what a record of a pesticide use holds (4 TAC 7.144); most of it was already on the ticket. This file is the rest:
// the business's own license number, everybody else on the job with theirs, and how much was treated on termite work,
// in linear feet, square feet or both (Pass 64; which one is asked for is the service type's setting). It names what a ticket does not have yet. It never blocks a post and never says that a record is complete -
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
export const MAX_AREA_TREATED_LINEAR_FT = 1_000_000;

// Pass 64 (owner, 2027-01-01): "Linear feet is typically a more relevant measurement, as Sq ft only applies to
// pretreatments." Both fields exist; which one a ticket is asked for is set per service type in Settings.
export const TREATMENT_MEASUREMENTS = ["AUTO", "LINEAR_FT", "SQUARE_FT", "EITHER", "BOTH", "NONE"] as const;
export type TreatmentMeasurement = (typeof TREATMENT_MEASUREMENTS)[number];
export const TREATMENT_MEASUREMENT_LABELS: Record<TreatmentMeasurement, string> = {
  AUTO: "Automatic",
  LINEAR_FT: "Linear feet",
  SQUARE_FT: "Square feet",
  EITHER: "Linear or square feet",
  BOTH: "Linear and square feet",
  NONE: "Not asked for",
};

export function normalizeTreatmentMeasurement(value: unknown): TreatmentMeasurement {
  return TREATMENT_MEASUREMENTS.find((entry) => entry === value) ?? "AUTO";
}

export function ticketPeopleOf(record: { otherPeople?: unknown } | null | undefined): TicketPerson[] {
  return Array.isArray(record?.otherPeople) ? (record.otherPeople as TicketPerson[]) : [];
}

/** "Dana Cruz (License # 123), supervised" */
export function describeTicketPerson(person: TicketPerson): string {
  return `${person.name} (${person.licenseNumber ? `License # ${person.licenseNumber}` : "license not on record"}), ${TICKET_PERSON_ROLE_LABELS[person.role].toLowerCase()}`;
}

/** "120 linear ft treated", "120 linear ft, 1,200 sq ft treated" */
export function describeAreaTreated(row: { areaTreatedLinearFt?: number | null; areaTreatedSqft?: number | null }): string | null {
  const parts = [
    row.areaTreatedLinearFt == null ? null : `${row.areaTreatedLinearFt.toLocaleString("en-US")} linear ft`,
    row.areaTreatedSqft == null ? null : `${row.areaTreatedSqft.toLocaleString("en-US")} sq ft`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(", ")} treated` : null;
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
  areaTreatedLinearFt?: number | null;
  areaTreatedSqft?: number | null;
}

const TERMITE = /termit/i;
const BAIT = /\bbait|\bstation/i;
const PRETREAT = /\bpre[\s-]?(treat|construction)/i;

/** Termite work by the service's name or shelf, or by a termite among the pests: there is no flag to keep in step. */
export interface TreatedWork {
  serviceTypeName?: string | null;
  serviceTypeCategory?: string | null;
  targetPests?: readonly string[] | null;
  materials?: readonly RecordMaterial[];
}

export function isTermiteWork(input: TreatedWork): boolean {
  return [input.serviceTypeName, input.serviceTypeCategory, ...(input.targetPests ?? []), ...(input.materials ?? []).flatMap((row) => row.targetPests ?? [])].some((value) => !!value && TERMITE.test(value));
}

/** What a ticket is asked for, with Automatic worked out: square feet on a pretreatment, linear feet on other termite work, nothing elsewhere. */
export function measurementAskedFor(input: TreatedWork & { treatmentMeasurement?: string | null }): Exclude<TreatmentMeasurement, "AUTO"> {
  const setting = normalizeTreatmentMeasurement(input.treatmentMeasurement);
  if (setting !== "AUTO") return setting;
  if ([input.serviceTypeName, input.serviceTypeCategory].some((value) => !!value && PRETREAT.test(value))) return "SQUARE_FT";
  return isTermiteWork(input) ? "LINEAR_FT" : "NONE";
}

/** No measurement is asked for on bait. */
export function isBaitApplication(row: Pick<RecordMaterial, "productName" | "applicationMethod" | "device">): boolean {
  return [row.productName, row.applicationMethod, row.device].some((value) => !!value && BAIT.test(value));
}

/** What the ticket does not have, in words for the office and the technician. Empty when no product was applied: there is no pesticide use to record. */
export function missingFromPesticideRecord(input: {
  businessLicenseNumber: string | null | undefined;
  technicianName: string | null | undefined;
  technicianLicenseNumber: string | null | undefined;
  otherPeople: readonly TicketPerson[];
  targetPests: readonly string[] | null | undefined;
  measurement: Exclude<TreatmentMeasurement, "AUTO">;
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
    if (isBaitApplication(row)) continue;
    const noLinear = row.areaTreatedLinearFt == null;
    const noSquare = row.areaTreatedSqft == null;
    if (input.measurement === "EITHER") {
      if (noLinear && noSquare) missing.push(`linear or square feet treated with ${row.productName!.trim()}`);
      continue;
    }
    if (noLinear && (input.measurement === "LINEAR_FT" || input.measurement === "BOTH")) missing.push(`linear feet treated with ${row.productName!.trim()}`);
    if (noSquare && (input.measurement === "SQUARE_FT" || input.measurement === "BOTH")) missing.push(`square feet treated with ${row.productName!.trim()}`);
  }
  return missing;
}
