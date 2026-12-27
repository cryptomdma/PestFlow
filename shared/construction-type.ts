// Pass 59 (OWNER_FEEDBACK.md FB-041): how the structure at a location is built. Optional - blank means nobody recorded it.
// Nothing reads it yet; the pricing calculator and reports will. A new kind is a new line here, no migration.
export const CONSTRUCTION_TYPES = ["slab", "pier_and_beam", "partial"] as const;
export type ConstructionType = (typeof CONSTRUCTION_TYPES)[number];

const LABELS: Record<ConstructionType, string> = { slab: "Slab", pier_and_beam: "Pier & Beam", partial: "Partial" };

export const CONSTRUCTION_TYPE_OPTIONS = CONSTRUCTION_TYPES.map((value) => ({ value, label: LABELS[value] }));

export function describeConstructionType(value: string | null | undefined): string | null {
  return value ? LABELS[value as ConstructionType] ?? value : null;
}
