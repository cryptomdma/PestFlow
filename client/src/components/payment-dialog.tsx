import { orgDayKey } from "@shared/org-time";
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { formatDayKey } from "@/lib/returned-payments";
import { DocumentSendControl, LatestEmailText, usePaymentEmails } from "@/components/document-send-control";
import { RefundPaymentDialog } from "@/components/refund-payment-dialog";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";

import { can, PERMISSIONS } from "@shared/permissions";
import { formatPaymentMethod, formatPaymentStatus, isPartiallyRefunded, paymentHoldsValue } from "@shared/payments";
import {
  describeReturnDateProblem,
  isReturnablePaymentMethod,
  PAYMENT_RETURN_NOTE_MAX,
  PAYMENT_RETURN_REASON_LABELS,
  PAYMENT_RETURN_REASONS,
  RETURNED_CHECK_FEE_MAX_CENTS,
  type PaymentDetails,
  type PaymentReturnReason,
} from "@shared/returned-payments";

// Pass 49 (PLAN_ROADMAP_V2.md C6.5): the payment modal - the basic facts of
// one payment and the acts that undo it. The owner's decision 3a: Refund and
// Returned live here, off the payment's row on the location's ledger panel,
// and nothing is added to the invoice modal. Opened from that row, the
// customer's header chip, the Opportunities screen and the Payments screen.
// The server says why an act is not possible (PaymentDetails.*BlockedReason).
// Fields are in a <div>, never a <form> (Pass 40b).

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString() : "";
}

function describeInstrument(payment: Pick<PaymentDetails, "method" | "checkNumber" | "referenceNumber">) {
  return `${formatPaymentMethod(payment.method)}${payment.checkNumber ? ` #${payment.checkNumber}` : ""}${payment.referenceNumber ? ` (${payment.referenceNumber})` : ""}`;
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function ReturnPaymentDialog({ payment, open, onOpenChange, onReturned }: { payment: PaymentDetails; open: boolean; onOpenChange: (open: boolean) => void; onReturned: () => void }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const canBillFee = can(user?.role ?? "", PERMISSIONS.GENERATE_INVOICE);
  const [reason, setReason] = useState<PaymentReturnReason | "">("");
  const [note, setNote] = useState("");
  const [returnedOn, setReturnedOn] = useState("");
  const [addFee, setAddFee] = useState(false);
  const [fee, setFee] = useState("");
  const today = orgDayKey(new Date());

  useEffect(() => {
    if (!open) return;
    setReason("");
    setNote("");
    setReturnedOn(today);
    setAddFee(false);
    setFee(payment.defaultFeeCents ? centsToDollarString(payment.defaultFeeCents) : "");
  }, [open, payment.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const feeCents = dollarsToCents(fee);
  const feeValid = !addFee || (feeCents != null && feeCents > 0 && feeCents <= RETURNED_CHECK_FEE_MAX_CENTS);
  const dateProblem = returnedOn ? describeReturnDateProblem(returnedOn, payment.receivedAt) : "Enter the day the bank returned it";
  const reopened = new Map<string, number>();
  for (const application of payment.applications) reopened.set(application.invoiceNumber, (reopened.get(application.invoiceNumber) ?? 0) + application.amountCents);

  const mutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/payments/${payment.id}/return`, {
        reason,
        note: note.trim() || null,
        returnedOn,
        feeCents: addFee ? feeCents : null,
      });
      return response.json();
    },
    onSuccess: () => {
      invalidateInvoiceViews();
      toast({
        title: "Payment marked returned",
        description: `${reopened.size ? `${Array.from(reopened.keys()).join(", ")} ${reopened.size === 1 ? "is" : "are"} open again. ` : ""}A follow-up is on the Opportunities screen.`,
      });
      onOpenChange(false);
      onReturned();
    },
    onError: (error: Error) => {
      invalidateInvoiceViews();
      toast({ title: "The payment was not marked returned", description: getApiErrorMessage(error), variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto" data-testid="dialog-return-payment">
        <DialogHeader><DialogTitle>{describeInstrument(payment)} returned by the bank?</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1 text-sm text-muted-foreground" data-testid="text-return-effect">
            {reopened.size ? (
              Array.from(reopened.entries()).map(([invoiceNumber, cents]) => <p key={invoiceNumber}>{invoiceNumber} will owe {formatCents(cents)} again.</p>)
            ) : (
              <p>It is not applied to an invoice, so no invoice reopens.</p>
            )}
            {payment.unappliedCents > 0 ? <p>{formatCents(payment.unappliedCents)} on account will no longer count.</p> : null}
            <p>This is final. If it was a mistake, record the payment again.</p>
          </div>
          {payment.refundedCents > 0 ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-return-refunded-warning">
              {formatCents(payment.refundedCents)} of this payment was already refunded to the customer. No invoice will ask for it back - add it with Add fee / adjustment if it should be billed.
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label>Why the bank returned it *</Label>
            <Select value={reason} onValueChange={(value) => setReason(value as PaymentReturnReason)}>
              <SelectTrigger data-testid="select-return-reason"><SelectValue placeholder="Choose a reason" /></SelectTrigger>
              <SelectContent>{PAYMENT_RETURN_REASONS.map((key) => <SelectItem key={key} value={key}>{PAYMENT_RETURN_REASON_LABELS[key]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="return-note">Note{reason === "OTHER" ? " *" : " (optional)"}</Label>
            <Textarea id="return-note" rows={2} maxLength={PAYMENT_RETURN_NOTE_MAX} className="resize-none" value={note} onChange={(e) => setNote(e.target.value)} data-testid="input-return-note" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="return-date">Date the bank returned it *</Label>
            <Input id="return-date" type="date" min={orgDayKey(payment.receivedAt)} max={today} value={returnedOn} onChange={(e) => setReturnedOn(e.target.value)} data-testid="input-return-date" />
            {dateProblem ? <p className="text-xs text-destructive">{dateProblem}.</p> : null}
          </div>
          {canBillFee ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Checkbox id="return-fee" checked={addFee} onCheckedChange={(checked) => setAddFee(checked === true)} data-testid="checkbox-return-fee" />
                <Label htmlFor="return-fee" className="font-normal">Add a returned-check fee, as its own invoice</Label>
              </div>
              {addFee ? <Input type="number" min="0.01" step="0.01" aria-label="Fee amount ($)" placeholder="Amount ($)" value={fee} onChange={(e) => setFee(e.target.value)} data-testid="input-return-fee" /> : null}
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Cancel</Button>
          <Button type="button" variant="destructive" onClick={() => mutation.mutate()} disabled={mutation.isPending || !reason || (reason === "OTHER" && !note.trim()) || !!dateProblem || !feeValid} data-testid="button-return-confirm">
            {mutation.isPending ? "Working..." : "Mark returned"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function PaymentDialog({ paymentId, onOpenChange }: { /** null = closed. */ paymentId: string | null; onOpenChange: (open: boolean) => void }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const role = user?.role ?? "";
  const open = !!paymentId;
  const { data, isError, error } = useQuery<PaymentDetails>({ queryKey: ["/api/payments", paymentId ?? "", "details"], enabled: open });
  const payment = data && data.id === paymentId ? data : null;
  const emails = usePaymentEmails(payment?.locationId ?? "");

  const [refundOpen, setRefundOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [justReturned, setJustReturned] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveNote, setResolveNote] = useState("");
  useEffect(() => {
    setRefundOpen(false);
    setReturnOpen(false);
    setJustReturned(false);
    setResolving(false);
    setResolveNote("");
  }, [paymentId]);

  const resolveMutation = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/payments/${paymentId}/return/resolve`, { note: resolveNote.trim() || null })).json(),
    onSuccess: () => {
      invalidateInvoiceViews();
      setResolving(false);
      toast({ title: "Follow-up resolved", description: "It is off the Opportunities queue and the Payments screen." });
    },
    onError: (err: Error) => {
      invalidateInvoiceViews();
      toast({ title: "The follow-up was not resolved", description: getApiErrorMessage(err), variant: "destructive" });
    },
  });

  const returned = payment?.returned ?? null;
  // Pass 51b: a declined automatic charge's follow-up is closed from here too, like a returned payment's.
  const declineFollowUp = payment?.declineFollowUp ?? null;
  const canRefund = can(role, PERMISSIONS.REFUND_PAYMENT);
  const canReturn = can(role, PERMISSIONS.VOID_PAYMENT);
  const canNotify = can(role, PERMISSIONS.SEND_INVOICE);
  const canResolve = can(role, PERMISSIONS.APPLY_PAYMENT);
  // A check still waiting for confirmation shows Returned disabled, with the way forward under it.
  const showReturn = !!payment && canReturn && isReturnablePaymentMethod(payment.method) && paymentHoldsValue(payment.status);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto" data-testid="dialog-payment">
          <DialogHeader><DialogTitle>{payment ? `${describeInstrument(payment)} - ${formatCents(payment.amountCents)}` : "Payment"}</DialogTitle></DialogHeader>
          {isError ? (
            <p className="text-sm text-destructive">{getApiErrorMessage(error)}</p>
          ) : !payment ? (
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : (
            <div className="space-y-4">
              {justReturned && returned && canNotify ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" data-testid="prompt-return-notice">
                  <p className="text-sm font-medium">Email the customer that the payment was returned?</p>
                  <div className="flex items-center gap-2">
                    <DocumentSendControl target={{ kind: "returnNotice", paymentId: payment.id }} />
                    <Button type="button" size="sm" variant="ghost" onClick={() => setJustReturned(false)} data-testid="button-return-notice-skip">Not now</Button>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <Fact label="Status">
                  <div className="flex flex-wrap gap-1">
                    <Badge variant={payment.status === "RETURNED" ? "destructive" : "secondary"} data-testid="badge-payment-status">{formatPaymentStatus(payment.status)}</Badge>
                    {isPartiallyRefunded(payment) ? <Badge variant="outline">Partially refunded</Badge> : null}
                  </div>
                </Fact>
                <Fact label="Customer">{payment.customerLabel}<span className="block text-xs text-muted-foreground">{payment.locationName}</span></Fact>
                <Fact label="Received">{formatDate(payment.receivedAt)}{payment.collectedByLabel ? ` by ${payment.collectedByLabel}` : ""}</Fact>
                {payment.confirmedAt ? <Fact label="Confirmed">{formatDate(payment.confirmedAt)}{payment.confirmedByLabel ? ` by ${payment.confirmedByLabel}` : ""}</Fact> : null}
                {payment.unappliedCents > 0 ? <Fact label="On account">{formatCents(payment.unappliedCents)}</Fact> : null}
                {payment.memo ? <Fact label="Memo">{payment.memo}</Fact> : null}
                {payment.voidReason ? <Fact label="Voided">{payment.voidReason}</Fact> : null}
                {payment.failureMessage ? <Fact label="Not charged">{payment.failureMessage}</Fact> : null}
              </div>

              {payment.applications.length ? (
                <Fact label="Applied to">
                  {payment.applications.map((application) => (
                    <div key={application.applicationId} className="flex justify-between gap-2"><span>{application.invoiceNumber}</span><span>{formatCents(application.amountCents)}</span></div>
                  ))}
                </Fact>
              ) : null}

              {payment.refunds.length ? (
                <Fact label="Refunds">
                  {payment.refunds.map((refund) => <p key={refund.id}>{formatCents(refund.amountCents)} on {formatDate(refund.refundedAt)}: {refund.reason}</p>)}
                </Fact>
              ) : null}

              {returned ? (
                <div className="space-y-2 rounded-md border border-destructive/40 p-3 text-sm" data-testid="block-payment-returned">
                  <p><span className="font-medium">Returned {returned.on ? formatDayKey(returned.on) : ""}</span> - {returned.label}{returned.byLabel ? ` (recorded by ${returned.byLabel})` : ""}</p>
                  {returned.invoices.map((invoice) => (
                    <div key={invoice.invoiceId} className="flex justify-between gap-2 text-xs" data-testid={`row-returned-invoice-${invoice.invoiceNumber}`}>
                      <span>{invoice.invoiceNumber}{invoice.isFee ? " (fee)" : ` - ${formatCents(invoice.reopenedCents)} reopened`}</span>
                      <span><span className="capitalize">{invoice.status.toLowerCase().replace(/_/g, " ")}</span>{invoice.balanceDueCents > 0 ? `, ${formatCents(invoice.balanceDueCents)} due` : ""}</span>
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground" data-testid="text-return-follow-up">
                    {returned.alertOpen ? "Needs follow-up. It closes when every invoice above is paid or void, or when it is marked resolved." : `Follow-up closed${returned.closedReason ? `: ${returned.closedReason}` : ""}.`}
                  </p>
                  <p className="text-xs text-muted-foreground empty:hidden">
                    <LatestEmailText latest={emails.find((message) => message.kind === "PAYMENT_RETURN_NOTICE" && message.paymentId === payment.id)} prefix="Notice " />
                  </p>
                </div>
              ) : null}

              {declineFollowUp ? (
                <div className="space-y-1 rounded-md border border-destructive/40 p-3 text-sm" data-testid="block-payment-decline-follow-up">
                  <p><span className="font-medium">Automatic charge declined</span>{declineFollowUp.invoiceNumber ? ` - invoice ${declineFollowUp.invoiceNumber}` : ""}</p>
                  <p className="text-xs text-muted-foreground" data-testid="text-decline-follow-up">
                    {declineFollowUp.open
                      ? "Needs follow-up. It closes when the invoice is paid or void, or when it is marked resolved."
                      : `Follow-up closed${declineFollowUp.closedReason ? `: ${declineFollowUp.closedReason}` : ""}.`}
                  </p>
                </div>
              ) : null}

              {resolving ? (
                <div className="space-y-2 rounded-md border p-3">
                  <Label htmlFor="resolve-note">Note (optional)</Label>
                  <Textarea id="resolve-note" rows={2} maxLength={PAYMENT_RETURN_NOTE_MAX} className="resize-none" value={resolveNote} onChange={(e) => setResolveNote(e.target.value)} data-testid="input-resolve-note" />
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setResolving(false)} disabled={resolveMutation.isPending}>Cancel</Button>
                    <Button type="button" size="sm" onClick={() => resolveMutation.mutate()} disabled={resolveMutation.isPending} data-testid="button-resolve-confirm">{resolveMutation.isPending ? "Working..." : "Resolve"}</Button>
                  </div>
                </div>
              ) : null}

              {showReturn && payment.returnBlockedReason ? <p className="text-xs text-muted-foreground" data-testid="text-return-blocked">Returned: {payment.returnBlockedReason}.</p> : null}

              <div className="flex flex-wrap justify-end gap-2">
                {returned && !justReturned ? <DocumentSendControl target={{ kind: "returnNotice", paymentId: payment.id }} /> : null}
                {(returned?.alertOpen || declineFollowUp?.open) && canResolve && !resolving ? <Button type="button" size="sm" variant="outline" onClick={() => setResolving(true)} data-testid="button-resolve-return">Mark resolved</Button> : null}
                {canRefund && !payment.refundBlockedReason ? <Button type="button" size="sm" variant="outline" onClick={() => setRefundOpen(true)} data-testid={`button-refund-payment-${payment.id}`}>Refund</Button> : null}
                {showReturn ? <Button type="button" size="sm" variant="outline" disabled={!!payment.returnBlockedReason} onClick={() => setReturnOpen(true)} data-testid={`button-return-payment-${payment.id}`}>Returned</Button> : null}
                <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <RefundPaymentDialog
        payment={refundOpen && payment ? payment : null}
        label={payment ? `${formatPaymentMethod(payment.method)} payment of ${formatCents(payment.amountCents)}` : ""}
        onOpenChange={(next) => !next && setRefundOpen(false)}
      />
      {payment ? <ReturnPaymentDialog payment={payment} open={returnOpen} onOpenChange={setReturnOpen} onReturned={() => setJustReturned(true)} /> : null}
    </>
  );
}
