import { z } from "zod";

// The termite disclosure (PLAN_ROADMAP_V2.md C3.11b, Pass 66; owner, 2027-01-01): the written estimate for termite and
// related work with what 4 TAC 7.174 asks to go with it. The rule was read whole on 2027-01-01 (as amended effective
// 2023-01-16) together with the Department's two sample forms. The wording under DISCLOSURE_STATEMENTS is the rule's own and is
// printed as it stands: do not reword it. What PestFlow names as missing is a reminder, never a verdict that a form complies -
// that, and the signature, are the license holder's.

export const DISCLOSURE_WORK_KINDS = ["POST_CONSTRUCTION", "PRE_CONSTRUCTION", "OTHER_INSECTS", "RETREATMENT"] as const;
export type DisclosureWorkKind = (typeof DISCLOSURE_WORK_KINDS)[number];
export const DISCLOSURE_WORK_KIND_LABELS: Record<DisclosureWorkKind, string> = {
  POST_CONSTRUCTION: "Termites, existing structure",
  PRE_CONSTRUCTION: "Termite pretreatment",
  OTHER_INSECTS: "Drywood termites or beetles",
  RETREATMENT: "Re-treatment, existing customer",
};
export const DISCLOSURE_TITLES: Record<DisclosureWorkKind, string> = {
  POST_CONSTRUCTION: "Subterranean Termite Post-Construction Treatment Estimate and Disclosure",
  PRE_CONSTRUCTION: "Subterranean Termite Preconstruction Treatment Estimate and Disclosure",
  OTHER_INSECTS: "Wood Destroying Insect Treatment Estimate and Disclosure",
  RETREATMENT: "Wood Destroying Insect Re-treatment Disclosure",
};

export const DISCLOSURE_TREATMENTS = ["FULL", "PARTIAL", "SPOT", "BAIT", "BARRIER", "WOOD", "OTHER"] as const;
export type DisclosureTreatment = (typeof DISCLOSURE_TREATMENTS)[number];
export const DISCLOSURE_TREATMENT_LABELS: Record<DisclosureTreatment, string> = {
  FULL: "Full", PARTIAL: "Partial", SPOT: "Spot", BAIT: "Baits", BARRIER: "Physical barrier", WOOD: "Wood", OTHER: "Other",
};
/** Which boxes each form has, as the Department's samples and the rule's definitions name them. */
export const TREATMENTS_BY_WORK_KIND: Record<DisclosureWorkKind, readonly DisclosureTreatment[]> = {
  POST_CONSTRUCTION: ["PARTIAL", "SPOT", "BAIT", "BARRIER", "OTHER"],
  PRE_CONSTRUCTION: ["FULL", "PARTIAL", "WOOD", "BAIT", "BARRIER", "OTHER"],
  OTHER_INSECTS: ["FULL", "SPOT"],
  RETREATMENT: ["PARTIAL", "SPOT", "BAIT", "BARRIER", "OTHER"],
};

export const DISCLOSURE_CONSTRUCTIONS = ["SLAB", "PIER_AND_BEAM", "OTHER"] as const;
export type DisclosureConstruction = (typeof DISCLOSURE_CONSTRUCTIONS)[number];
export const DISCLOSURE_CONSTRUCTION_LABELS: Record<DisclosureConstruction, string> = { SLAB: "Slab", PIER_AND_BEAM: "Pier and beam", OTHER: "Other" };

const text = (max = 2000) => z.string().trim().max(max).default("");
const feet = z.number().int().min(1).max(10_000_000).nullable().default(null);

export const disclosureContentSchema = z.object({
  estimateDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date").nullable().default(null),
  propertyUse: z.enum(["SINGLE_FAMILY", "COMMERCIAL"]).nullable().default(null),
  constructions: z.array(z.enum(DISCLOSURE_CONSTRUCTIONS)).max(3).default([]),
  constructionDetails: text(),
  structureMeasurements: text(500),
  perimeterFt: feet,
  treatedLinearFt: feet,
  treatedSqft: feet,
  activeActivity: text(),
  previousActivity: text(),
  otherInsectActivity: text(),
  conduciveConditions: text(),
  areasToTreat: text(),
  treatments: z.array(z.enum(DISCLOSURE_TREATMENTS)).max(DISCLOSURE_TREATMENTS.length).default([]),
  otherTreatment: text(300),
  products: z.array(z.object({ materialProductId: z.string().min(1), concentration: text(100) })).max(10).default([]),
  baitStations: z.number().int().min(1).max(10_000).nullable().default(null),
  barrierAmount: feet,
  barrierUnit: z.enum(["SQUARE_FT", "LINEAR_FT"]).default("SQUARE_FT"),
  priceCents: z.number().int().min(0).max(100_000_000).nullable().default(null),
  priceNotes: text(),
  /** Null until somebody says: no warranty is an answer too. */
  warrantyProvided: z.boolean().nullable().default(null),
  warrantyPeriod: text(300),
  warrantyRenewal: text(),
  warrantyObligations: text(),
  warrantyVoidConditions: text(),
  warrantyWholeStructure: z.boolean().default(true),
  warrantyAreas: text(),
  warrantyDetails: text(4000),
  diagramIds: z.array(z.string().min(1)).max(10).default([]),
  notes: text(4000),
}).strict();
export type DisclosureContent = z.infer<typeof disclosureContentSchema>;

export const emptyDisclosureContent = (): DisclosureContent => disclosureContentSchema.parse({});

/** What the next disclosure of the same kind starts with: the wording of the warranty, nothing about the last property. */
export function warrantyWordingOf(content: DisclosureContent): Partial<DisclosureContent> {
  const { warrantyProvided, warrantyPeriod, warrantyRenewal, warrantyObligations, warrantyVoidConditions, warrantyDetails } = content;
  return { warrantyProvided, warrantyPeriod, warrantyRenewal, warrantyObligations, warrantyVoidConditions, warrantyDetails };
}

export interface DisclosureProductLine { name: string; epaRegNumber: string | null; concentration: string; hasLabel: boolean }

export interface DisclosureSummary {
  id: string;
  workKind: DisclosureWorkKind;
  status: "DRAFT" | "PRINTED";
  estimateDate: string | null;
  priceCents: number | null;
  preparedByName: string | null;
  printedAt: string | Date | null;
  updatedAt: string | Date;
}
export interface DisclosureDetail extends DisclosureSummary {
  locationId: string;
  preparedByUserId: string | null;
  content: DisclosureContent;
  /** In words; empty on a printed one. */
  missing: string[];
}

/** What the rule asks for and this form does not have yet, in words. A reminder: nothing is blocked. */
export function missingFromDisclosure(input: {
  workKind: DisclosureWorkKind;
  content: DisclosureContent;
  business: { address: string | null; phone: string | null; licenseNumber: string | null };
  propertyAddress: string | null;
  products: readonly DisclosureProductLine[];
  diagramCount: number;
  preparedBy: { name: string; licenseNumber: string | null } | null;
  hasConsumerSheet: boolean;
  hasBuildersGuide: boolean;
}): string[] {
  const { content: c, workKind } = input;
  const missing: string[] = [];
  const need = (ok: unknown, words: string) => { if (!ok) missing.push(words); };
  const baitOnly = c.treatments.length > 0 && c.treatments.every((entry) => entry === "BAIT");
  need(input.diagramCount, "a graph of the structure");
  need(c.areasToTreat, "the areas to be treated");
  if (!input.products.length) need(c.treatments.length && c.treatments.every((entry) => entry === "BARRIER"), "the product to be used");
  for (const product of input.products) need(product.hasLabel, `the label of ${product.name} (Settings, Material Products)`);
  need(input.hasConsumerSheet, "the Consumer Information Sheet (Settings, State Documents)");
  if (workKind === "RETREATMENT") return missing;

  need(input.business.address, "your business address (Settings, Organization Branding)");
  need(input.business.phone, "your phone number (Settings, Organization Branding)");
  need(input.business.licenseNumber?.trim(), "your TPCL number (Settings, Organization Branding)");
  need(c.estimateDate, "the date of the estimate");
  need(input.propertyAddress, "the address of the structure");
  need(c.perimeterFt, "the perimeter in feet");
  need(c.activeActivity || c.previousActivity, "termite activity, active or previous (write \"none seen\" if so)");
  need(c.otherInsectActivity, "other wood destroying insects (write \"none seen\" if so)");
  need(c.conduciveConditions, "conditions that invite termites (write \"none seen\" if so)");
  need(c.constructions.length || c.constructionDetails, "how the structure is built");
  need(c.treatments.length, "the type of treatment");
  need(!c.treatments.includes("OTHER") || c.otherTreatment, "what the other treatment is");
  if (!baitOnly) for (const product of input.products) need(product.concentration, `the concentration of ${product.name}`);
  if (c.treatments.includes("BAIT")) need(c.baitStations, "the number of bait stations");
  if (c.treatments.includes("BARRIER")) need(c.barrierAmount, "the size of the physical barrier");
  need(c.priceCents != null, "the price");
  need(c.warrantyProvided != null, "whether there is a warranty");
  if (c.warrantyProvided) {
    need(c.warrantyPeriod, "how long the warranty lasts");
    need(c.warrantyRenewal, "how the warranty is renewed and what it costs");
    need(c.warrantyObligations, "what each side must do under the warranty");
    if (workKind === "POST_CONSTRUCTION") need(c.warrantyVoidConditions, "what would void the warranty");
    need(c.warrantyWholeStructure || c.warrantyAreas, "the areas the warranty covers");
  }
  need(input.preparedBy, "who prepared the estimate");
  if (input.preparedBy) need(input.preparedBy.licenseNumber?.trim(), `${input.preparedBy.name}'s license number`);
  if (workKind === "PRE_CONSTRUCTION") need(input.hasBuildersGuide, "the guide for builders and consumers (Settings, State Documents)");
  return missing;
}

// ---------------------------------------------------------------------------
// The state's wording. 4 TAC 7.174(b)(8), (9), (11) and (13), word for word; "sample form" marks the Department's preconstruction
// sample of 07/30/2010. At least 8-point type: the renderer prints it at 9.

export interface DisclosureStatement { heading?: string; text: string }

const FOR_ALL_TREATMENTS: DisclosureStatement = {
  text: "For all treatments there will be a diagram showing exactly what will be treated. Treatment specifications and warranties for those treatments may vary widely. Review the pesticide label provided to you for minimum treatment specification. If you have any questions, contact the pest control company or the Texas Department of Agriculture, P.O. Box 12847, Austin, Texas 78711-2847. Phone (866) 918-4481.",
};

const POST_CONSTRUCTION_STATEMENTS: DisclosureStatement[] = [
  { text: "A termite treatment may be a partial treatment or spot treatment using termiticide, approved physical barriers, or a baiting system. These types of treatments are defined as follows:" },
  { heading: "Partial Treatments.", text: "This technique allows a wide variety of treatment strategies but is more involved than a spot treatment (see definition below). Ex.: treatment of some or all of the perimeter, bath traps, expansion joints, stress cracks, portions of framing, walls and bait locations." },
  { heading: "Spot Treatments.", text: "Any treatment which concerns a limited, defined area less than ten (10) linear or square feet that is intended to protect a specific location or \"spot.\" Often there are adjacent areas that are susceptible to termite infestation which are not treated." },
  { heading: "Baiting Systems.", text: "This type of treatment may include interior and/or perimeter placement of monitoring or baiting systems along with routine inspection intervals. The baiting technique may include one (1) or more locations as prescribed by the product label and instructions." },
  { heading: "Barriers.", text: "If a physical barrier is used, the square footage of the physical barrier must be recorded and a diagram describing the installation will be provided." },
  { text: "The types of treatment defined may apply to construction types as follows:" },
  { heading: "Pier and Beam.", text: "Treatment of the outer perimeter including porches, patios and treatment of the attached garage. In the crawl space, treatment would include any soil to structure contacts (piers and/or pipes)." },
  { heading: "Slab Construction.", text: "Treatment of the perimeter and all known slab penetrations as well as any known expansion joints or stress cracks." },
];

export const DISCLOSURE_STATEMENTS: Record<DisclosureWorkKind, readonly DisclosureStatement[]> = {
  POST_CONSTRUCTION: [FOR_ALL_TREATMENTS, ...POST_CONSTRUCTION_STATEMENTS],
  PRE_CONSTRUCTION: [
    FOR_ALL_TREATMENTS,
    // Sample form.
    { text: "Termiticide may not be applied at lower than label rates." },
    { text: "Before conducting a termite preconstruction treatment, the company will present a complete diagram of the structure including construction details. When construction prevents performance of a full treatment, in accordance with a bid for full treatment, any change to a partial treatment by the company providing the treatment will be permitted if the owner of the structure or the person in charge of the construction and the certified applicator for the pest control company sign a statement attesting to the construction conditions. The agreement must be attached to the contract with an amended diagram showing the exact areas to be treated. Copies must be sent to the owner of the property within seven days of the application." },
  ],
  OTHER_INSECTS: [
    FOR_ALL_TREATMENTS,
    { text: "A drywood termite, powder post beetle, wood boring beetle, or other related wood destroying insect treatment may be a full treatment or spot treatment. These types of treatments are defined as follows:" },
    { heading: "Full Treatment:", text: "A treatment to control 100% of the insect infestation by tarpaulin fumigation or appropriate sealing method. A full treatment by fumigation is designed to eliminate every insect colony. It should include the infested structure and all attached structures; or" },
    { heading: "Spot Treatment:", text: "Any treatment less than a full treatment by tarpaulin fumigation. This treatment should be considered only when a drywood termite, powder post beetle, wood boring beetle or related insect infestation has a limited and defined area of infestation. Adjacent areas susceptible to dry wood termite, powder post beetle, wood boring beetle or related insect infestations are not treated. Because of the nature of wood destroying insects, these untreated areas may continue to harbor drywood termites, powder post beetle, wood boring beetle, and related insects throughout the structure without detection." },
  ],
  RETREATMENT: [FOR_ALL_TREATMENTS],
};

export const JURISDICTION_STATEMENT = "Licensed and regulated by: Texas Department of Agriculture, P.O. Box 12847, Austin, TX 78711-2847, Phone (866) 918-4481, Fax (888) 232-2567.";

/** The marks the Department's sample form suggests for the graph. */
export const DIAGRAM_MARKS = "Marks: E evidence, A active, P previous, S subterranean termite, F Formosan termite, C conducive conditions. Areas to be treated: X drilled, O trenched, R rodded, BS bait stations, BT barrier.";

export function describeTreatments(content: DisclosureContent): string {
  return content.treatments.map((entry) => (entry === "OTHER" && content.otherTreatment ? `Other: ${content.otherTreatment}` : DISCLOSURE_TREATMENT_LABELS[entry])).join(", ");
}
