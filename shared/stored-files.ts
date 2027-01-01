// Files the business keeps in PestFlow (PLAN_ROADMAP_V2.md C3.11a, Pass 65; owner, 2027-01-01): the graph of a structure
// and photos on a location, the label of a product, and the two state documents that go out with a termite estimate.
// They live in the database beside the PDFs, so a backup holds them and a new release of the program loses nothing.

export const STORED_FILE_KINDS = ["LOCATION_DIAGRAM", "LOCATION_PHOTO", "PRODUCT_LABEL", "CONSUMER_INFORMATION_SHEET", "BUILDERS_GUIDE"] as const;
export type StoredFileKind = (typeof STORED_FILE_KINDS)[number];
export const LOCATION_FILE_KINDS = ["LOCATION_DIAGRAM", "LOCATION_PHOTO"] as const satisfies readonly StoredFileKind[];
/** One of each per organization; a new one takes the old one's place. */
export const ORGANIZATION_FILE_KINDS = ["CONSUMER_INFORMATION_SHEET", "BUILDERS_GUIDE"] as const satisfies readonly StoredFileKind[];

export const STORED_FILE_KIND_LABELS: Record<StoredFileKind, string> = {
  LOCATION_DIAGRAM: "Graph",
  LOCATION_PHOTO: "Photo",
  PRODUCT_LABEL: "Product label",
  CONSUMER_INFORMATION_SHEET: "Consumer Information Sheet",
  BUILDERS_GUIDE: "Builders and consumers guide (pretreatments)",
};

export const STORED_FILE_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;
export const MAX_STORED_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_STORED_PDF_PAGES = 150;
export const MAX_FILE_NAME_LENGTH = 120;

/** What a screen knows of a file; its content is fetched on its own. */
export interface StoredFileInfo {
  id: string;
  kind: StoredFileKind;
  locationId: string | null;
  materialProductId: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** PDFs only. */
  pageCount: number | null;
  uploadedByLabel: string | null;
  createdAt: string | Date;
}

/** "roof plan.pdf": no path, no control or quote characters, never empty. */
export function cleanFileName(name: string | null | undefined): string {
  const base = (name ?? "").split(/[\\/]/).pop() ?? "";
  // eslint-disable-next-line no-control-regex
  return base.replace(/[\u0000-\u001f\u007f"]/g, "").trim().slice(0, MAX_FILE_NAME_LENGTH) || "file";
}

/** What the bytes are, whatever they were called. Null for anything PestFlow does not keep. */
export function sniffMimeType(bytes: Uint8Array): (typeof STORED_FILE_MIME_TYPES)[number] | null {
  const at = (offset: number, ...values: number[]) => values.every((value, index) => bytes[offset + index] === value);
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  return null;
}

export function describeFileSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
