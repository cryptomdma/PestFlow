import PDFKitDocument from "pdfkit";
import { PDFDocument } from "pdf-lib";
import { MAX_STORED_FILE_BYTES, MAX_STORED_PDF_PAGES, describeFileSize, sniffMimeType } from "@shared/stored-files";

export class StoredFileRefused extends Error {}

// Pass 65: a file is taken only if it can be printed later - a picture PDFKit can draw, or a PDF whose pages can be copied
// into another. Said at the upload, where somebody can still do something about it.
export async function checkStoredFile(bytes: Buffer): Promise<{ mimeType: string; pageCount: number | null }> {
  if (!bytes.length) throw new StoredFileRefused("The file is empty.");
  if (bytes.length > MAX_STORED_FILE_BYTES) throw new StoredFileRefused(`The file is ${describeFileSize(bytes.length)}. The most PestFlow keeps is ${describeFileSize(MAX_STORED_FILE_BYTES)}.`);
  const mimeType = sniffMimeType(bytes);
  if (!mimeType) throw new StoredFileRefused("Use a PDF, a JPEG or a PNG.");
  if (mimeType !== "application/pdf") {
    try {
      // Not in @types/pdfkit: reads the picture without drawing it.
      (new PDFKitDocument({ autoFirstPage: false }) as unknown as { openImage(source: Buffer): unknown }).openImage(bytes);
    } catch {
      throw new StoredFileRefused("This picture can't be read. Take it again, or save it as a JPEG.");
    }
    return { mimeType, pageCount: null };
  }
  let pageCount: number;
  let locked: boolean;
  try {
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    locked = pdf.isEncrypted;
    pageCount = locked ? 0 : pdf.getPageCount();
  } catch {
    throw new StoredFileRefused("This PDF can't be read. Open it, print it to a new PDF and use that one.");
  }
  if (locked) throw new StoredFileRefused("This PDF is locked against copying. Open it, print it to a new PDF and use that one.");
  if (!pageCount) throw new StoredFileRefused("This PDF has no pages.");
  if (pageCount > MAX_STORED_PDF_PAGES) throw new StoredFileRefused(`This PDF has ${pageCount} pages. The most PestFlow keeps is ${MAX_STORED_PDF_PAGES}.`);
  return { mimeType, pageCount };
}
