import { Button } from "@/components/ui/button";
import type { Invoice } from "@shared/schema";
import { Download, FileText } from "lucide-react";

// The invoice document, in the invoice modal's footer (Pass 10). Since Pass
// 50 (C6.3h) GET /api/invoices/:id/document renders the PDF at the moment of
// the request - the frozen bill with the paid and balance figures as the
// ledger has them now - and stores nothing.
//
// Open shows the PDF in a new tab (the route answers inline); Download asks
// the same route for an attachment. A DRAFT renders as a preview that says
// "Status: DRAFT", so its buttons say Preview. Sending
// is not here since Pass 46 (C6.3): "Send" in the invoice modal's header
// emails the PDF (components/invoice-send-control.tsx), and the manual stamp
// - "Mark as sent without emailing" - is inside that dialog. The Sent stamp
// is shown wherever the row is.

export function invoiceDocumentUrl(invoice: Pick<Invoice, "id">, download = false): string {
  return `/api/invoices/${invoice.id}/document${download ? "?download=1" : ""}`;
}

function downloadInvoiceDocument(invoice: Pick<Invoice, "id" | "invoiceNumber">) {
  const anchor = document.createElement("a");
  anchor.href = invoiceDocumentUrl(invoice, true);
  anchor.download = `invoice-${invoice.invoiceNumber}.pdf`;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** "Sent <date>" for an invoice that was emailed or marked sent, else nothing. */
export function InvoiceSentStamp({ invoice, className }: { invoice: Pick<Invoice, "id" | "sentAt">; className?: string }) {
  if (!invoice.sentAt) return null;
  return (
    <span className={className} data-testid={`text-invoice-sent-${invoice.id}`}>
      Sent {new Date(invoice.sentAt).toLocaleDateString()}
    </span>
  );
}

export function InvoiceDocumentActions({ invoice, compact = false }: { invoice: Invoice; compact?: boolean }) {
  const isDraft = invoice.status === "DRAFT";
  const sizeClass = compact ? "h-6 px-2 text-xs" : undefined;
  const iconClass = compact ? "h-3 w-3" : "h-3 w-3 mr-1";

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={sizeClass}
        onClick={() => window.open(invoiceDocumentUrl(invoice), "_blank", "noopener")}
        title={isDraft ? "Preview the draft as a PDF. The numbers are re-priced at issue." : "Open the invoice PDF in a new tab, with the balance as it stands now"}
        data-testid={`button-open-document-${invoice.id}`}
      >
        <FileText className={iconClass} /> {isDraft ? "Preview PDF" : "Open PDF"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className={compact ? "h-6 w-6 p-0" : "h-8 w-8 p-0"}
        onClick={() => downloadInvoiceDocument(invoice)}
        title={isDraft ? "Download the draft preview" : "Download the invoice PDF"}
        aria-label={isDraft ? "Download the draft preview" : "Download the invoice PDF"}
        data-testid={`button-download-document-${invoice.id}`}
      >
        <Download className="h-3 w-3" />
      </Button>
    </>
  );
}
