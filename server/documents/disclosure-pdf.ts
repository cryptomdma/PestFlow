import PDFKitDocument from "pdfkit";
import { PDFDocument } from "pdf-lib";
import { formatCents } from "@shared/money";
import { describeBusinessLicense } from "@shared/pesticide-record";
import {
  DIAGRAM_MARKS,
  DISCLOSURE_CONSTRUCTION_LABELS,
  DISCLOSURE_STATEMENTS,
  DISCLOSURE_TITLES,
  DISCLOSURE_TREATMENT_LABELS,
  JURISDICTION_STATEMENT,
  TREATMENTS_BY_WORK_KIND,
  type DisclosureContent,
  type DisclosureProductLine,
  type DisclosureWorkKind,
} from "@shared/termite-disclosure";
import type { InvoiceDocumentBranding } from "./types";

// The termite disclosure as one PDF to sign on paper (Pass 66, C3.11b). renderDisclosureForm draws the form and the graphs that are
// pictures; assembleDisclosure puts behind it, in order, the graphs that are PDFs, the products' labels and the state's documents.
// Only the form is stored: what goes behind it is kept as its own file and never deleted, so the same PDF comes together again.
// Deterministic, like the other renderers: the dates are pinned and no clock is read. The signature lines are left blank.

export interface DisclosureFile { mimeType: string; content: Buffer }

export interface DisclosureFormContext {
  workKind: DisclosureWorkKind;
  /** A draft says so on every page. */
  draft: boolean;
  /** YYYY-MM-DD; what the PDF's dates are pinned to. */
  dateForMetadata: string;
  branding: InvoiceDocumentBranding;
  customer: { name: string; address: string | null };
  property: { name: string; address: string };
  content: DisclosureContent;
  products: DisclosureProductLine[];
  preparedBy: { name: string; licenseNumber: string | null } | null;
  /** The graphs that are pictures, drawn on pages of their own. */
  pictures: DisclosureFile[];
  attached: { diagramPages: number; labels: string[]; consumerSheet: boolean; buildersGuide: boolean };
}

const LEFT = 50;
const WIDTH = 512;
const BOTTOM = 738;
const TEXT = "#111827";
const MUTED = "#4b5563";
const RULE = "#d1d5db";

const day = (value: string) => `${Number(value.slice(5, 7))}/${Number(value.slice(8, 10))}/${value.slice(0, 4)}`;
const feetOf = (value: number | null, unit: string) => (value == null ? null : `${value.toLocaleString("en-US")} ${unit}`);

export function renderDisclosureForm(context: DisclosureFormContext): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const pinned = new Date(`${context.dateForMetadata}T00:00:00.000Z`);
    const title = DISCLOSURE_TITLES[context.workKind];
    // The bottom margin is narrower than BOTTOM leaves, so the foot of a page can be drawn without starting a new one.
    const doc = new PDFKitDocument({ size: "LETTER", margins: { top: 50, left: 50, right: 50, bottom: 20 }, bufferPages: true, info: { Title: title, Author: context.branding.orgName, CreationDate: pinned, ModDate: pinned } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const { content: c, branding } = context;
    const accent = branding.primaryColorHex || "#2563eb";
    let y = 50;
    const nextPage = () => { doc.addPage(); y = 50; };
    const room = (height: number) => { if (y + height > BOTTOM) nextPage(); };
    const heading = (words: string) => {
      room(44);
      y += 8;
      doc.font("Helvetica-Bold").fontSize(11).fillColor(accent).text(words, LEFT, y, { width: WIDTH });
      y = doc.y + 3;
    };
    // A long answer is broken by paragraph lines so that it never runs off the foot of a page.
    const write = (words: string, x: number, width: number, font: string, size: number, color: string) => {
      doc.font(font).fontSize(size);
      for (const line of wrap(words, width)) {
        const height = doc.currentLineHeight(true);
        room(height);
        doc.font(font).fontSize(size).fillColor(color).text(line || " ", x, y, { width: width + 4, lineBreak: false });
        y += height;
      }
    };
    const wrap = (words: string, width: number): string[] => {
      const lines: string[] = [];
      for (const paragraph of words.split(/\r?\n/)) {
        let line = "";
        for (let word of paragraph.split(/[ \t]+/).filter(Boolean)) {
          while (doc.widthOfString(word) > width) {
            let cut = word.length - 1;
            while (cut > 1 && doc.widthOfString(word.slice(0, cut)) > width) cut -= 1;
            if (line) { lines.push(line); line = ""; }
            lines.push(word.slice(0, cut));
            word = word.slice(cut);
          }
          const longer = line ? `${line} ${word}` : word;
          if (doc.widthOfString(longer) <= width) line = longer;
          else { lines.push(line); line = word; }
        }
        lines.push(line);
      }
      return lines;
    };
    const LABEL = 150;
    /** A label and its answer; an empty one leaves a line to write on. */
    const field = (label: string, answer: string | null | undefined) => {
      doc.font("Helvetica").fontSize(9.5);
      room(doc.currentLineHeight(true) + 5);
      const top = y;
      doc.fillColor(MUTED).text(label, LEFT, top, { width: LABEL - 8 });
      const labelBottom = doc.y;
      const page = doc.bufferedPageRange().count;
      if (answer?.trim()) write(answer.trim(), LEFT + LABEL, WIDTH - LABEL, "Helvetica", 9.5, TEXT);
      else {
        y = top + 11;
        doc.moveTo(LEFT + LABEL, y).lineTo(LEFT + WIDTH, y).lineWidth(0.5).strokeColor(RULE).stroke();
      }
      y = (doc.bufferedPageRange().count === page ? Math.max(y, labelBottom) : y) + 4;
    };
    // Hard spaces keep a box with its word and the boxes apart.
    const box = (on: boolean) => (on ? "[X]\u00a0" : "[\u00a0\u00a0]\u00a0");
    const BETWEEN = "\u00a0\u00a0\u00a0 ";

    // ---- Head
    doc.font("Helvetica-Bold").fontSize(18).fillColor(accent).text(branding.orgName, LEFT, y, { width: 300 });
    let leftY = doc.y + 2;
    const letterhead = [describeBusinessLicense(branding.businessLicenseNumber), branding.remitToAddress, branding.remitToPhone, branding.remitToEmail].filter((line): line is string => !!line?.trim());
    if (letterhead.length) {
      doc.font("Helvetica").fontSize(9).fillColor(MUTED).text(letterhead.join("\n"), LEFT, leftY, { width: 290 });
      leftY = doc.y;
    }
    doc.font("Helvetica-Bold").fontSize(12).fillColor(TEXT).text(title, LEFT + 300, y, { width: WIDTH - 300, align: "right" });
    doc.font("Helvetica").fontSize(10).text(`${context.workKind === "RETREATMENT" ? "Date" : "Estimate submitted"}: ${c.estimateDate ? day(c.estimateDate) : "____________"}`, LEFT + 300, doc.y + 4, { width: WIDTH - 300, align: "right" });
    y = Math.max(leftY, doc.y) + 8;
    doc.moveTo(LEFT, y).lineTo(LEFT + WIDTH, y).lineWidth(1).strokeColor(RULE).stroke();
    y += 8;
    field("Customer", [context.customer.name, context.customer.address].filter(Boolean).join("\n"));
    field("Structure to be treated", [context.property.name === context.customer.name ? null : context.property.name, context.property.address].filter(Boolean).join("\n"));

    // ---- The structure
    heading("The structure");
    if (c.propertyUse) field("Use", c.propertyUse === "COMMERCIAL" ? "Commercial" : "Single family");
    field("Type of construction", (Object.keys(DISCLOSURE_CONSTRUCTION_LABELS) as (keyof typeof DISCLOSURE_CONSTRUCTION_LABELS)[]).map((entry) => `${box(c.constructions.includes(entry))}${DISCLOSURE_CONSTRUCTION_LABELS[entry]}`).join(BETWEEN));
    field("Construction details", c.constructionDetails);
    field("Perimeter of the structure", feetOf(c.perimeterFt, "linear feet"));
    field("Approximate measurements", c.structureMeasurements);

    // ---- What was found
    heading("What was found");
    field("Active termites", c.activeActivity);
    field("Previous termite activity", c.previousActivity);
    field("Other wood destroying insects", c.otherInsectActivity);
    field("Conducive conditions", c.conduciveConditions);

    // ---- The treatment
    heading("The proposed treatment");
    field("Type of treatment", TREATMENTS_BY_WORK_KIND[context.workKind].map((entry) => `${box(c.treatments.includes(entry))}${DISCLOSURE_TREATMENT_LABELS[entry]}${entry === "OTHER" && c.otherTreatment ? `: ${c.otherTreatment}` : ""}`).join(BETWEEN));
    field("Areas to be treated", c.areasToTreat);
    field("Total to be treated", [feetOf(c.treatedLinearFt, "linear feet"), feetOf(c.treatedSqft, "square feet")].filter(Boolean).join(", "));
    field("Product and concentration", context.products.map((product) => `${product.name}${product.epaRegNumber ? ` (EPA ${product.epaRegNumber})` : ""}: ${product.concentration || "concentration ____________"}`).join("\n"));
    if (c.treatments.includes("BAIT") || c.baitStations) field("Minimum number of bait stations", c.baitStations == null ? null : String(c.baitStations));
    if (c.treatments.includes("BARRIER") || c.barrierAmount) field("Size of the physical barrier", feetOf(c.barrierAmount, c.barrierUnit === "LINEAR_FT" ? "linear feet" : "square feet"));
    if (c.notes) field("Notes", c.notes);

    // ---- Price and warranty
    if (context.workKind !== "RETREATMENT" || c.priceCents != null) {
      heading("Price");
      field("Price of the treatment", c.priceCents == null ? null : formatCents(c.priceCents));
      if (c.priceNotes) field("About the price", c.priceNotes);
    }
    if (context.workKind !== "RETREATMENT" || c.warrantyProvided != null) {
      heading("Warranty");
      if (c.warrantyProvided === false) field("Warranty", "No warranty is provided with this treatment.");
      else {
        field("Time period", c.warrantyPeriod);
        field("Renewal options and cost", c.warrantyRenewal);
        field("Obligations of the parties", c.warrantyObligations);
        field("What would void it", c.warrantyVoidConditions);
        field("Areas included", c.warrantyProvided && c.warrantyWholeStructure ? "The entire structure treated." : c.warrantyAreas);
        field("Company responsible", branding.orgName);
        if (c.warrantyDetails) field("Further details", c.warrantyDetails);
      }
    }

    // ---- The state's wording, at 9 point: the rule asks for at least 8.
    heading("What you should know about these treatments");
    for (const statement of DISCLOSURE_STATEMENTS[context.workKind]) {
      doc.font("Helvetica").fontSize(9);
      room(Math.min(48, doc.heightOfString(statement.text, { width: WIDTH }) + 12));
      if (statement.heading) write(statement.heading, LEFT, WIDTH, "Helvetica-Bold", 9, TEXT);
      write(statement.text, LEFT, WIDTH, "Helvetica", 9, TEXT);
      y += 5;
    }

    // ---- What comes with it
    const attached = [
      context.pictures.length || context.attached.diagramPages ? "the diagram of the structure" : null,
      ...context.attached.labels.map((name) => `the label of ${name}`),
      context.attached.consumerSheet ? "the Consumer Information Sheet" : null,
      context.attached.buildersGuide ? "the guide for builders and consumers on proper pre-construction treatments" : null,
    ].filter(Boolean);
    if (attached.length) {
      heading("Enclosed");
      write(`${attached.join("; ")}.`.replace(/^t/, "T"), LEFT, WIDTH, "Helvetica", 9.5, TEXT);
    }

    // ---- Signatures, kept together
    if (y + 158 > BOTTOM) nextPage();
    heading("Signatures");
    const line = (parts: [string, number, string?][]) => {
      y += 24;
      let x = LEFT;
      for (const [label, width, filled] of parts) {
        if (filled) doc.font("Helvetica").fontSize(9.5).fillColor(TEXT).text(filled, x, y - 12, { width: width - 12, height: 12, lineBreak: false, ellipsis: true });
        doc.moveTo(x, y).lineTo(x + width - 12, y).lineWidth(0.75).strokeColor(TEXT).stroke();
        doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(label, x, y + 3, { width: width - 12 });
        x += width;
      }
      y += 24;
    };
    line([["Signature of certified applicator or technician completing estimate", 222], ["Printed name", 140, context.preparedBy?.name], ["License #", 75, context.preparedBy?.licenseNumber ?? undefined], ["Date", 75]]);
    line([["Customer's signature", 222], ["Printed name", 215], ["Date", 75]]);
    y += 4;
    write(JURISDICTION_STATEMENT, LEFT, WIDTH, "Helvetica-Bold", 9, TEXT);

    // ---- Graphs that are pictures
    context.pictures.forEach((picture, index) => {
      nextPage();
      heading(`Diagram of the structure${context.pictures.length > 1 ? ` (${index + 1} of ${context.pictures.length})` : ""}`);
      write(context.property.address, LEFT, WIDTH, "Helvetica", 9.5, TEXT);
      write(DIAGRAM_MARKS, LEFT, WIDTH, "Helvetica", 8, MUTED);
      y += 6;
      doc.image(picture.content, LEFT, y, { fit: [WIDTH, BOTTOM - y], align: "center" });
    });

    // ---- The foot of every page
    const pages = doc.bufferedPageRange().count;
    for (let index = 0; index < pages; index += 1) {
      doc.switchToPage(index);
      doc.font("Helvetica").fontSize(8).fillColor(MUTED);
      doc.text(`${context.draft ? "DRAFT - not given to the customer    " : ""}${branding.orgName}    ${context.property.address}`, LEFT, 752, { width: 400, height: 10, lineBreak: false, ellipsis: true });
      doc.text(`Page ${index + 1} of ${pages}`, LEFT + 400, 752, { width: WIDTH - 400, align: "right", lineBreak: false });
    }
    doc.end();
  });
}

/** The form with its enclosures behind it. */
export async function assembleDisclosure(form: Buffer, files: readonly DisclosureFile[], dateForMetadata: string): Promise<Buffer> {
  const pdf = await PDFDocument.load(form, { updateMetadata: false });
  for (const file of files) {
    if (file.mimeType === "application/pdf") {
      const source = await PDFDocument.load(file.content, { updateMetadata: false });
      for (const page of await pdf.copyPages(source, source.getPageIndices())) pdf.addPage(page);
      continue;
    }
    const picture = file.mimeType === "image/png" ? await pdf.embedPng(file.content) : await pdf.embedJpg(file.content);
    const page = pdf.addPage([612, 792]);
    const { width, height } = picture.scaleToFit(552, 732);
    page.drawImage(picture, { x: (612 - width) / 2, y: (792 - height) / 2, width, height });
  }
  const pinned = new Date(`${dateForMetadata}T00:00:00.000Z`);
  pdf.setCreationDate(pinned);
  pdf.setModificationDate(pinned);
  return Buffer.from(await pdf.save());
}
