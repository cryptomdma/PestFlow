import PDFDocument from "pdfkit";
import { formatCents } from "@shared/money";
import { NO_CHARGE_LABEL } from "@shared/invoice-status";
import { drawServiceReport } from "./service-report-pdf";
import { describeBusinessLicense } from "@shared/pesticide-record";
import type { InvoiceDocumentContext } from "./types";

// Deterministic PDF generation: the same context must always produce the
// exact same bytes. Since Pass 50 (C6.3h) that is what the keep-once rule
// stands on: the PDF is rendered at every request, a copy is stored only
// when one goes to a customer, and a copy whose checksum is already stored
// for the invoice is not stored again. PDFKit stamps CreationDate/
// ModDate with the current time by default, which would break that
// guarantee on every regeneration - both are pinned here to the invoice's
// own issueDate instead of Date.now(). Everything else PDFKit writes
// (object ordering, the trailer /ID) is a pure function of the document
// content and these info fields, so fixing this one source of "now" is
// sufficient for byte-identical output across regenerations.
export function renderInvoicePdf(context: InvoiceDocumentContext): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const fixedDate = new Date(`${context.issueDate}T00:00:00.000Z`);
    const doc = new PDFDocument({
      size: "LETTER",
      margin: 50,
      info: {
        Title: `Invoice ${context.invoiceNumber}`,
        Author: context.branding.orgName,
        CreationDate: fixedDate,
        ModDate: fixedDate,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const accentColor = context.branding.primaryColorHex || "#2563eb";

    doc.fillColor(accentColor).fontSize(20).text(context.branding.orgName, { continued: false });
    doc.moveDown(0.3);
    doc.fillColor("#111827").fontSize(10);
    doc.text(`Invoice ${context.invoiceNumber}`, { align: "right" });
    doc.text(`Issued: ${context.issueDate}`, { align: "right" });
    if (context.dueDate) doc.text(`Due: ${context.dueDate}`, { align: "right" });
    doc.text(`Status: ${context.noChargeCoveredByAgreement ? "No Charge" : context.status}`, { align: "right" });

    doc.moveDown(1.5);
    const partiesY = doc.y;
    // Three party blocks on one row (Pass 11c added Service Location): each
    // is positioned absolutely, so the table below starts under the tallest
    // of them rather than under whichever was written last.
    const partyColumns = { remit: 50, billTo: 220, serviceLocation: 390 };
    const partyWidth = 155;
    let partiesBottom = partiesY;
    const partyBlock = (heading: string, lines: string[], x: number) => {
      doc.fontSize(9).fillColor("#6b7280").text(heading, x, partiesY);
      doc.fillColor("#111827").fontSize(10);
      doc.text(lines.join("\n") || "-", x, partiesY + 12, { width: partyWidth });
      partiesBottom = Math.max(partiesBottom, doc.y);
    };

    const remitLines = [context.branding.remitToName, context.branding.remitToAddress, context.branding.remitToEmail, context.branding.remitToPhone, describeBusinessLicense(context.branding.businessLicenseNumber)].filter(
      (line): line is string => !!line,
    );
    partyBlock("REMIT TO", remitLines, partyColumns.remit);

    const billLines = [context.billToName, context.billToAddress].filter((line): line is string => !!line);
    partyBlock("BILL TO", billLines, partyColumns.billTo);

    // Omitted, not dashed, for the location-less rows from before Pass 10:
    // a customer-facing "Service Location: -" says nothing useful.
    if (context.serviceLocation) {
      const serviceLines = [context.serviceLocation.name, context.serviceLocation.address].filter((line): line is string => !!line);
      partyBlock("SERVICE LOCATION", serviceLines, partyColumns.serviceLocation);
    }

    doc.y = partiesBottom;
    doc.moveDown(2);
    const tableTop = doc.y + 10;
    const columns = { description: 50, qty: 320, unitPrice: 380, amount: 460 };
    doc.fontSize(9).fillColor("#6b7280");
    doc.text("DESCRIPTION", columns.description, tableTop);
    doc.text("QTY", columns.qty, tableTop, { width: 50, align: "right" });
    doc.text("UNIT PRICE", columns.unitPrice, tableTop, { width: 70, align: "right" });
    doc.text("AMOUNT", columns.amount, tableTop, { width: 70, align: "right" });
    doc.moveTo(50, tableTop + 14).lineTo(545, tableTop + 14).strokeColor("#d1d5db").stroke();

    let rowY = tableTop + 22;
    doc.fontSize(10).fillColor("#111827");
    for (const item of context.lineItems) {
      doc.text(item.description, columns.description, rowY, { width: 260 });
      doc.text(String(item.quantity), columns.qty, rowY, { width: 50, align: "right" });
      doc.text(formatCents(item.unitPriceCents), columns.unitPrice, rowY, { width: 70, align: "right" });
      doc.text(formatCents(item.amountCents), columns.amount, rowY, { width: 70, align: "right" });
      rowY += 20;
    }

    doc.moveTo(50, rowY + 4).lineTo(545, rowY + 4).strokeColor("#d1d5db").stroke();
    let totalsY = rowY + 14;
    const totalLine = (label: string, value: string, bold = false) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(bold ? 12 : 10);
      doc.text(label, 380, totalsY, { width: 90, align: "right" });
      doc.text(value, 470, totalsY, { width: 75, align: "right" });
      totalsY += bold ? 18 : 16;
    };
    totalLine("Subtotal", formatCents(context.subtotalCents));
    totalLine("Tax", formatCents(context.taxCents));
    totalLine(context.noChargeCoveredByAgreement ? "Amount Due" : "Total", formatCents(context.totalCents), true);
    // Pass 50 (C6.3h): every issued invoice says what is owed and as of when.
    // "Paid" only when money counts; "Balance Due" always; money awaiting
    // confirmation shown and not counted (D5); then the day the figures last
    // changed in the ledger. balanceAsOf is null for a DRAFT, a VOID and a
    // no-charge invoice, which print none of it.
    if (context.balanceAsOf) {
      if (context.amountPaidCents > 0) {
        totalLine("Paid", `-${formatCents(context.amountPaidCents)}`);
      }
      totalLine("Balance Due", formatCents(context.balanceDueCents), true);
      const balanceNote = (text: string) => {
        doc.font("Helvetica").fontSize(9).fillColor("#6b7280");
        doc.text(text, 250, totalsY, { width: 295, align: "right" });
        totalsY += 13;
      };
      if (context.pendingAppliedCents > 0) {
        balanceNote(`Payment pending confirmation ${formatCents(context.pendingAppliedCents)}`);
      }
      balanceNote(`Balance as of ${context.balanceAsOf}`);
      doc.fillColor("#111827").fontSize(10);
    }
    doc.font("Helvetica");

    // The agreement absorbed this visit, so say that rather than letting the
    // derived "PAID" imply the customer settled a bill.
    if (context.noChargeCoveredByAgreement) {
      const bannerY = totalsY + 6;
      doc.roundedRect(320, bannerY, 225, 26, 4).strokeColor(accentColor).stroke();
      doc.font("Helvetica-Bold").fontSize(10).fillColor(accentColor)
        .text(NO_CHARGE_LABEL, 324, bannerY + 8, { width: 217, align: "center" });
      doc.font("Helvetica").fillColor("#111827");
      totalsY = bannerY + 32;
    }

    if (context.notes) {
      doc.moveDown(2);
      doc.fontSize(9).fillColor("#4b5563").text(context.notes, 50, totalsY + 20, { width: 495 });
    }

    // Pass 22 (C3.5; B11): the visit's service reports, one per ticket, each
    // starting on a page of its own after the invoice - drawn into this same
    // document rather than merged from another PDF (pdfkit cannot embed
    // pages, and a merge library is a dependency this repo does not carry).
    // The invoice's own pages above are untouched; an invoice with nothing to
    // attach ends exactly as it did before this pass.
    for (const report of context.attachedServiceReports ?? []) {
      doc.addPage();
      drawServiceReport(doc, report);
    }

    doc.end();
  });
}
