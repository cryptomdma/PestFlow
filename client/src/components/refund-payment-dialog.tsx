import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";
import { planRefundRelease, type PaymentRefundOptions } from "@shared/payments";
import type { Payment } from "@shared/schema";

// Pass 45 (PLAN_ROADMAP_V2.md C6.2e): refund all or PART of a payment, from
// the payment modal (payment-dialog.tsx; Pass 49 moved it off the payment's
// row - nothing is on the invoice modal). The amount defaults to everything
// still refundable. A card payment's refund goes back to the card through
// the provider; cash, check and "other" record a refund made outside the app.
//
// Applied money (decision 2-B): the refund takes the payment's unapplied part
// first. When it needs more, this dialog NAMES the invoice(s) it is taken
// from - one application: stated; several: the office picks - and the server
// releases exactly those, applying back what the refund does not need.
// Nothing is released that this dialog did not say (shared/payments.ts
// planRefundRelease is the one plan, read here and enforced there).
// The fields are a <div>, never a <form> (Pass 40b).

function newRequestKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `refund-${Date.now()}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

export function RefundPaymentDialog({
  payment,
  label,
  onOpenChange,
}: {
  /** The payment to refund; null = closed. */
  payment: { id: string } | null;
  /** How the row names it: "Card payment of $100.00". */
  label: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const open = !!payment;
  const paymentId = payment?.id ?? "";
  const { data: options, isLoading, isError, error } = useQuery<PaymentRefundOptions>({
    queryKey: ["/api/payments", paymentId, "refund-options"],
    enabled: open,
  });

  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  // One key per request: a double click or a retried request is one refund;
  // a new attempt after a refusal gets a new key.
  const [requestKey, setRequestKey] = useState("");
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setRequestKey(newRequestKey());
    setFailure(null);
    setReason("");
    setPicked([]);
    setAmount("");
  }, [open, paymentId]);
  useEffect(() => {
    if (!open || !options || options.paymentId !== paymentId) return;
    setAmount(options.refundableCents > 0 ? centsToDollarString(options.refundableCents) : "");
  }, [open, paymentId, options?.paymentId, options?.refundableCents]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !!options && options.paymentId === paymentId;
  const amountCents = dollarsToCents(amount);
  const refundableCents = ready ? options!.refundableCents : 0;
  const unappliedCents = ready ? options!.unappliedCents : 0;
  const applications = ready ? options!.applications : [];
  const appliedCents = applications.reduce((sum, application) => sum + application.amountCents, 0);
  const validAmount = amountCents != null && amountCents > 0 && amountCents <= refundableCents;
  const fromInvoicesCents = validAmount ? Math.max(amountCents! - unappliedCents, 0) : 0;
  // The distinct invoices the payment sits on, newest application first.
  const invoiceChoices = useMemo(() => {
    const seen = new Map<string, { invoiceId: string; invoiceNumber: string; amountCents: number }>();
    for (const application of applications) {
      const known = seen.get(application.invoiceId);
      if (known) known.amountCents += application.amountCents;
      else seen.set(application.invoiceId, { invoiceId: application.invoiceId, invoiceNumber: application.invoiceNumber, amountCents: application.amountCents });
    }
    return Array.from(seen.values());
  }, [applications]);
  // Nothing to choose when one invoice holds it all, or when the refund needs every application.
  const mustTakeAll = fromInvoicesCents > 0 && (invoiceChoices.length === 1 || fromInvoicesCents >= appliedCents);
  const releaseFromInvoiceIds = fromInvoicesCents <= 0
    ? []
    : mustTakeAll
      ? invoiceChoices.map((choice) => choice.invoiceId)
      : invoiceChoices.filter((choice) => picked.includes(choice.invoiceId)).map((choice) => choice.invoiceId);
  const plan = planRefundRelease({
    amountCents: validAmount ? amountCents! : 0,
    unappliedCents,
    applications: releaseFromInvoiceIds.flatMap((invoiceId) => applications.filter((application) => application.invoiceId === invoiceId)),
  });
  // What each named invoice will owe again: what is released from it less what goes back on it.
  const reopened = useMemo(() => {
    const byInvoice = new Map<string, number>();
    for (const step of plan.steps) byInvoice.set(step.invoiceId, (byInvoice.get(step.invoiceId) ?? 0) + step.releasedCents - step.reappliedCents);
    return invoiceChoices.filter((choice) => (byInvoice.get(choice.invoiceId) ?? 0) > 0).map((choice) => ({ ...choice, reopenedCents: byInvoice.get(choice.invoiceId)! }));
  }, [plan.steps, invoiceChoices]);

  const mutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/payments/${paymentId}/refund`, {
        reason,
        amountCents,
        releaseFromInvoiceIds,
        idempotencyKey: requestKey,
      });
      return (await response.json()) as Payment;
    },
    onSuccess: (updated) => {
      invalidateInvoiceViews();
      const left = Math.max(updated.amountCents - updated.refundedCents, 0);
      toast({
        title: options?.throughProvider ? `${formatCents(amountCents ?? 0)} refunded to the card` : `Refund of ${formatCents(amountCents ?? 0)} recorded`,
        description: updated.status === "REFUNDED"
          ? "The payment is refunded in full."
          : `${formatCents(left)} of the payment is left.${reopened.length ? ` ${reopened.map((entry) => `${entry.invoiceNumber} owes ${formatCents(entry.reopenedCents)} again`).join("; ")}.` : ""}`,
      });
      onOpenChange(false);
    },
    onError: (err: Error) => {
      // A refused refund changed nothing; the next attempt is a new request.
      invalidateInvoiceViews();
      const message = getApiErrorMessage(err);
      setFailure(message);
      setRequestKey(newRequestKey());
      toast({ title: "The refund was not made", description: message, variant: "destructive" });
    },
  });

  const blocked = ready ? options!.blockedReason : null;
  const canSubmit = ready && !blocked && validAmount && plan.shortCents === 0 && !!reason.trim() && !!requestKey && !mutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="max-w-md" data-testid="dialog-refund-payment">
        <DialogHeader><DialogTitle>Refund {label}?</DialogTitle></DialogHeader>
        {isError ? (
          <p className="text-sm text-destructive" data-testid="text-refund-load-error">{getApiErrorMessage(error as Error)}</p>
        ) : !ready || isLoading ? (
          // Also the frames after the dialog closes (the payment is gone, the content is still animating out):
          // nothing below may read `options` unless it is this payment's.
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : blocked ? (
          <p className="text-sm" data-testid="text-refund-blocked">{blocked}.</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground" data-testid="text-refund-summary">
              {options!.throughProvider
                ? "The money goes back to the card through the payment provider."
                : "Records that the money was returned to the customer - the refund itself happens outside PestFlow."}{" "}
              {formatCents(refundableCents)} of this payment can be refunded
              {options!.refundedCents > 0 ? ` (${formatCents(options!.refundedCents)} of ${formatCents(options!.amountCents)} already refunded)` : ""}
              {appliedCents > 0 ? `; ${formatCents(unappliedCents)} of it is not applied to an invoice` : ""}.
            </p>
            <div className="space-y-1.5">
              <Label>Amount ($) *</Label>
              <Input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid="input-refund-amount" />
              {amountCents != null && amountCents > refundableCents ? (
                <p className="text-xs text-destructive" data-testid="text-refund-over">Only {formatCents(refundableCents)} is left to refund.</p>
              ) : null}
            </div>
            {fromInvoicesCents > 0 ? (
              <div className="rounded-md border p-3 text-sm space-y-1.5" data-testid="block-refund-release">
                {mustTakeAll ? (
                  <p>
                    {formatCents(fromInvoicesCents)} of this refund is applied to {invoiceChoices.map((choice) => choice.invoiceNumber).join(", ")} and is taken from {invoiceChoices.length === 1 ? "it" : "them"}.
                  </p>
                ) : (
                  <>
                    <p>{formatCents(fromInvoicesCents)} of this refund is applied to invoices. Choose which to take it from:</p>
                    {invoiceChoices.map((choice) => (
                      <label key={choice.invoiceId} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={picked.includes(choice.invoiceId)}
                          onChange={(e) => setPicked((current) => (e.target.checked ? [...current, choice.invoiceId] : current.filter((id) => id !== choice.invoiceId)))}
                          data-testid={`checkbox-refund-invoice-${choice.invoiceId}`}
                        />
                        {choice.invoiceNumber} - {formatCents(choice.amountCents)} applied
                      </label>
                    ))}
                    {plan.shortCents > 0 ? (
                      <p className="text-xs text-destructive" data-testid="text-refund-short">Choose invoices covering {formatCents(plan.shortCents)} more.</p>
                    ) : null}
                  </>
                )}
                {reopened.map((entry) => (
                  <p key={entry.invoiceId} className="text-xs text-muted-foreground" data-testid={`text-refund-reopens-${entry.invoiceId}`}>
                    {entry.invoiceNumber} will owe {formatCents(entry.reopenedCents)} again{entry.reopenedCents < entry.amountCents ? `; the other ${formatCents(entry.amountCents - entry.reopenedCents)} stays applied to it` : ""}.
                  </p>
                ))}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label>Reason *</Label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} className="resize-none" rows={2} data-testid="input-refund-reason" />
            </div>
            {failure ? <p className="text-sm text-destructive" data-testid="text-refund-failure">{failure}</p> : null}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Cancel</Button>
          <Button type="button" onClick={() => mutation.mutate()} disabled={!canSubmit} data-testid="button-refund-confirm">
            {mutation.isPending
              ? "Working..."
              : ready && options!.throughProvider
                ? `Refund ${validAmount ? formatCents(amountCents!) : ""} to the card`
                : `Record refund${validAmount ? ` of ${formatCents(amountCents!)}` : ""}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
