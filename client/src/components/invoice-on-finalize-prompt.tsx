import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { BatchEmailEnqueueResult, EmailProviderAccountSummary, InvoiceEmailRecipient } from "@shared/email";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { can, PERMISSIONS } from "@shared/permissions";
import { formatCents } from "@shared/money";
import type { FinalizationInvoicingOutcome } from "@shared/invoice-on-finalize";
import type { Invoice, ServiceRecord } from "@shared/schema";
import { ApplyLocationBalancePrompt } from "@/components/apply-location-balance-prompt";

// D2 (PLAN_BILLING_V1_1.md): the finalization that completes a visit answers
// with an invoicing outcome. Under the PROMPT setting the reviewer is asked -
// Generate / Generate & Send / Later - and both places a ticket can be
// finalized (Service Ticket Review and the location's Services tab) answer with
// this one prompt. Generate is the existing generate route, which adopts a
// DRAFT rather than creating a second invoice. Since Pass 46 (C6.3, decision
// 6b) "Generate & Send" EMAILS the invoice - its PDF and a pay link - to the
// address on file for the visit's Bill To, which the prompt names before the
// click; with no address or no email provider it is disabled and says why
// (the invoice can still be generated and sent from its own Send dialog).

/** Mirrors FinalizeServiceRecordResult (server/storage.ts). */
export interface FinalizeServiceRecordResponse {
  record: ServiceRecord;
  invoicing: FinalizationInvoicingOutcome<Invoice> | null;
}

export interface InvoiceOnFinalizePromptState {
  serviceRecordId: string;
  outcome: FinalizationInvoicingOutcome<Invoice>;
  /** Pass 46: the visit's location - whose Bill To decides where "Generate & Send" emails the invoice. */
  locationId?: string | null;
}

/** The prompt to open for a finalize response, or null when there is nothing to ask. */
export function getInvoiceOnFinalizePrompt(result: FinalizeServiceRecordResponse): InvoiceOnFinalizePromptState | null {
  if (result.invoicing?.action !== "PROMPT") return null;
  return { serviceRecordId: result.record.id, outcome: result.invoicing, locationId: result.record.locationId };
}

/** Toast copy for a finalize response that does not open the prompt. */
export function describeFinalizeResult(result: FinalizeServiceRecordResponse): { title: string; description: string; variant?: "default" | "destructive" } {
  const outcome = result.invoicing;
  const finalized = { title: "Service ticket finalized", description: "The service is now completed and billing-ready." };
  if (!outcome) return finalized;

  switch (outcome.action) {
    case "DRAFTED":
      return {
        title: "Service ticket finalized",
        description: outcome.created
          ? `Draft invoice ${outcome.invoice?.invoiceNumber} was created for this visit. Issue it from the Invoices screen.`
          : `This visit already has draft invoice ${outcome.invoice?.invoiceNumber}. Issue it from the Invoices screen.`,
      };
    case "DRAFT_FAILED":
      return {
        title: "Ticket finalized, but no draft invoice",
        description: `${outcome.message ?? "Drafting was refused."} The visit stays on the ready-to-bill list.`,
        variant: "destructive",
      };
    case "ALREADY_INVOICED":
      return {
        title: "Service ticket finalized",
        description: `This visit was already invoiced as ${outcome.invoice?.invoiceNumber}.`,
      };
    case "PROMPT":
    case "OFF":
    default:
      return finalized;
  }
}

// Lives in lib/ since Pass 6 so the ledger dialogs can share it without
// importing this prompt (which imports one of them); re-exported here for the
// two finalize screens that already import it from this module.
export { invalidateInvoiceViews };

export function InvoiceOnFinalizePrompt({ prompt, onClose }: { prompt: InvoiceOnFinalizePromptState | null; onClose: () => void }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const canGenerate = can(user?.role ?? "", PERMISSIONS.GENERATE_INVOICE);
  const canSend = canGenerate && can(user?.role ?? "", PERMISSIONS.SEND_INVOICE);
  const draft = prompt?.outcome.invoice ?? null;
  // D4: once the visit's invoice is issued, the second question - "Apply $X
  // location balance to it?" - belongs at this same moment. The apply prompt
  // fetches the location's unapplied balance itself and opens only when there
  // is something to suggest.
  const [balanceInvoice, setBalanceInvoice] = useState<Invoice | null>(null);

  // Pass 46 (C6.3, 6b): where "Generate & Send" would email the invoice -
  // the server's default recipient for the visit's location - and whether an
  // email provider is connected at all.
  const locationId = prompt?.locationId ?? draft?.locationId ?? null;
  const { data: recipient } = useQuery<InvoiceEmailRecipient>({ queryKey: ["/api/locations", locationId, "invoice-email-recipient"], enabled: !!prompt && canSend && !!locationId });
  const { data: emailProvider } = useQuery<EmailProviderAccountSummary>({ queryKey: ["/api/email-provider"], enabled: !!prompt && canSend });
  const sendBlockedReason = !canSend
    ? null
    : emailProvider && !emailProvider.configured
      ? "no email provider is connected (Settings -> Email)"
      : !locationId || (recipient && !recipient.address)
        ? "no email address is on file for this visit's Bill To"
        : null;
  const sendReady = canSend && !!emailProvider?.configured && !!recipient?.address;

  const generateMutation = useMutation({
    mutationFn: async ({ serviceRecordId, send }: { serviceRecordId: string; send: boolean }) => {
      const response = await apiRequest("POST", `/api/invoices/generate-from-service-record/${serviceRecordId}`, {});
      const invoice = (await response.json()) as Invoice;
      if (!send) {
        return { invoice, sent: false, sendError: null as string | null };
      }
      // The invoice exists from here on, so a failed send must not read as a
      // failed generate.
      try {
        const queued = (await (await apiRequest("POST", "/api/invoices/batch-email", { batchKey: crypto.randomUUID(), invoiceIds: [invoice.id] })).json()) as BatchEmailEnqueueResult;
        if (queued.queued === 0) {
          return { invoice, sent: false, sendError: queued.skipped[0]?.reason ?? "It was not emailed." };
        }
        return { invoice, sent: true, sendError: null as string | null };
      } catch (err) {
        return { invoice, sent: false, sendError: getApiErrorMessage(err) };
      }
    },
    onSuccess: ({ invoice, sent, sendError }) => {
      invalidateInvoiceViews();
      const amount = formatCents(invoice.totalAmountCents);
      if (sendError) {
        toast({ title: `Invoice ${invoice.invoiceNumber} issued, but not emailed`, description: `${sendError} Open the invoice and use Send.`, variant: "destructive" });
      } else {
        toast({
          title: sent ? `Invoice ${invoice.invoiceNumber} issued and queued for email` : `Invoice ${invoice.invoiceNumber} issued`,
          description: `${draft ? `${amount}. The draft was issued in place - no second invoice.` : `${amount} for the whole visit.`}${sent && recipient?.address ? ` Emailing ${recipient.address}; it is marked Sent once the email provider accepts it.` : ""}`,
        });
      }
      onClose();
      if (invoice.locationId && invoice.balanceDueCents > 0) {
        setBalanceInvoice(invoice);
      }
    },
    onError: (error: Error) => toast({ title: "Unable to generate the invoice", description: getApiErrorMessage(error), variant: "destructive" }),
  });

  const isPending = generateMutation.isPending;

  return (
    <>
    <ApplyLocationBalancePrompt invoice={balanceInvoice} onClose={() => setBalanceInvoice(null)} />
    <AlertDialog open={!!prompt} onOpenChange={(open) => !open && !isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{draft ? `Issue draft ${draft.invoiceNumber} for this visit?` : "Invoice this visit?"}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-2">
              <p>Every ticket on this visit is finalized, so it is ready to bill.</p>
              {draft ? (
                <p>
                  The draft ({formatCents(draft.totalAmountCents)} as previewed) is re-priced from the finalized tickets and issued as the visit's one invoice - it is never duplicated.
                </p>
              ) : (
                <p>Generate issues one invoice for the whole visit, one line per finalized ticket.</p>
              )}
              {canGenerate ? (
                <p className="text-sm">
                  {sendReady ? (
                    <span data-testid="text-finalize-send-recipient">Generate &amp; Send also emails it, with its PDF and a pay link, to {recipient?.address}. </span>
                  ) : sendBlockedReason ? (
                    <span data-testid="text-finalize-send-blocked">Generate &amp; Send is unavailable: {sendBlockedReason}. Generate, then send it from the invoice. </span>
                  ) : null}
                  Later leaves the visit on the ready-to-bill list, where Generate and Batch Invoice still pick it up.
                </p>
              ) : (
                <p className="text-sm">Your role cannot generate invoices. The visit stays on the ready-to-bill list for someone who can.</p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>Later</Button>
          {canGenerate ? (
            <Button
              type="button"
              variant={sendReady ? "secondary" : "default"}
              onClick={() => prompt && generateMutation.mutate({ serviceRecordId: prompt.serviceRecordId, send: false })}
              disabled={isPending}
            >
              {isPending && !generateMutation.variables?.send ? "Generating..." : "Generate"}
            </Button>
          ) : null}
          {canSend ? (
            <Button
              type="button"
              onClick={() => prompt && generateMutation.mutate({ serviceRecordId: prompt.serviceRecordId, send: true })}
              disabled={isPending || !sendReady}
              title={sendBlockedReason ? `Unavailable: ${sendBlockedReason}` : undefined}
              data-testid="button-finalize-generate-send"
            >
              {isPending && generateMutation.variables?.send ? "Generating..." : "Generate & Send"}
            </Button>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
