import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";
import { describeStoredPaymentMethod } from "@shared/payment-methods";
import type { ChargeInvoiceResult, InvoiceChargeOptions } from "@shared/payment-charges";
import type { Invoice } from "@shared/schema";
import { CreditCard } from "lucide-react";

// Pass 41 (PLAN_ROADMAP_V2.md C6.2a): "Charge card on file" from the invoice
// modal. The dialog opens with the account's cards (the billing profile's
// card, else the account default, preselected; a picker only when there is
// more than one) and the balance due as the amount. The amount is editable
// both ways: less is a partial payment, more is allowed for paid-in-advance
// customers - what the invoice cannot take stays on the location's account
// as unapplied money (owner, 2026-12-03). The server asks the provider for
// the money and answers the outcome; an approved charge counts at once.
//
// No card data is typed here - the card is already on file - so there is no
// provider form. The fields are a <div>, never a <form> (Pass 40b: a submit
// inside a dialog rendered from another form's tree crosses the portal).

function newAttemptKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `attempt-${Date.now()}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

/** What the Charge card dialog opens with (GET /api/invoices/:id/charge-options, CHARGE_CARD). */
export function useInvoiceChargeOptions(invoiceId: string | null | undefined, enabled: boolean) {
  return useQuery<InvoiceChargeOptions>({ queryKey: ["/api/invoices", invoiceId ?? "", "charge-options"], enabled: enabled && !!invoiceId });
}

export function ChargeCardDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const { data: options, isLoading, isError, error } = useInvoiceChargeOptions(invoice.id, open);

  const [amount, setAmount] = useState("");
  const [cardId, setCardId] = useState("");
  // One key per attempt: a double click or a retried request is the same
  // charge; a new attempt after a decline gets a new key.
  const [attemptKey, setAttemptKey] = useState("");
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setAttemptKey(newAttemptKey());
    setFailure(null);
  }, [open]);
  useEffect(() => {
    if (!open || !options) return;
    setAmount(options.balanceDueCents > 0 ? centsToDollarString(options.balanceDueCents) : "");
    setCardId(options.defaultPaymentMethodId ?? options.cards[0]?.id ?? "");
  }, [open, options?.invoiceId, options?.balanceDueCents, options?.defaultPaymentMethodId]); // eslint-disable-line react-hooks/exhaustive-deps

  const amountCents = dollarsToCents(amount);
  const cards = options?.cards ?? [];
  const selectedCard = cards.find((card) => card.id === cardId) ?? null;
  const capacityCents = options?.capacityCents ?? 0;
  const overCents = amountCents != null && amountCents > capacityCents ? amountCents - capacityCents : 0;

  const mutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/invoices/${invoice.id}/charge`, {
        amountCents,
        paymentMethodId: cardId || null,
        idempotencyKey: attemptKey,
      });
      return (await response.json()) as ChargeInvoiceResult;
    },
    onSuccess: (result) => {
      invalidateInvoiceViews();
      if (result.outcome === "failed") {
        // The attempt is recorded (a Failed payment); the dialog stays open
        // so the office can try another card or amount under a new key.
        const message = result.failureMessage ?? "The card was not charged.";
        setFailure(message);
        setAttemptKey(newAttemptKey());
        toast({ title: "The card was not charged", description: message, variant: "destructive" });
        return;
      }
      const card = result.card ? describeStoredPaymentMethod(result.card) : "the card";
      if (result.outcome === "pending") {
        toast({
          title: `Charge of ${formatCents(result.amountCents)} sent`,
          description: "The provider has not settled it yet. It will count toward the invoice once it does.",
        });
      } else {
        toast({
          title: `${formatCents(result.amountCents)} charged to ${card}`,
          description: `${formatCents(result.appliedCents)} applied to ${result.invoice.invoiceNumber}${result.unappliedCents > 0 ? `; ${formatCents(result.unappliedCents)} stays on the location's account` : ""}.`,
        });
      }
      onOpenChange(false);
    },
    onError: (err: Error) => {
      const message = getApiErrorMessage(err);
      setFailure(message);
      toast({ title: "Unable to charge the card", description: message, variant: "destructive" });
    },
  });

  const blocked = options?.blockedReason ?? null;
  const canSubmit = !!options && !blocked && !!selectedCard && amountCents != null && amountCents > 0 && !!attemptKey && !mutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent className="max-w-md" data-testid="dialog-charge-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Charge card for {invoice.invoiceNumber}
            {options?.providerMode === "test" ? <Badge variant="outline" className="text-xs" data-testid="badge-charge-test-mode">Test mode</Badge> : null}
          </DialogTitle>
          <DialogDescription>
            The card on file is charged now. An approved charge counts toward the invoice at once; to reverse it, refund the payment.
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading the cards on file...</p>
        ) : isError || !options ? (
          <p className="text-sm text-destructive" data-testid="text-charge-options-error">{error ? getApiErrorMessage(error as Error) : "Unable to load the cards on file."}</p>
        ) : (
          <div className="space-y-4">
            {blocked ? (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="text-charge-blocked">{blocked}</p>
            ) : null}
            {failure ? (
              <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" data-testid="alert-charge-failed">{failure}</p>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="charge-card-select">Card</Label>
              {cards.length > 1 ? (
                <Select value={cardId} onValueChange={setCardId}>
                  <SelectTrigger id="charge-card-select" data-testid="select-charge-card"><SelectValue placeholder="Choose a card" /></SelectTrigger>
                  <SelectContent>
                    {cards.map((card) => (
                      <SelectItem key={card.id} value={card.id}>{describeStoredPaymentMethod(card)}{card.id === options.defaultPaymentMethodId ? (options.defaultCardSource === "agreement" ? " (this agreement's card)" : " (this location's card)") : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="flex items-center gap-2 text-sm" data-testid="text-charge-card">
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                  {selectedCard ? describeStoredPaymentMethod(selectedCard) : "No card on file"}
                </p>
              )}
              {/* Pass 42 (FB-023): the invoice belongs to one agreement that names its own card - preselected ahead of the profile's. */}
              {options.defaultCardSource === "agreement" && cardId === options.defaultPaymentMethodId ? (
                <p className="text-xs text-muted-foreground" data-testid="text-charge-agreement-card">
                  The card named on the agreement{options.agreementName ? ` "${options.agreementName}"` : ""}.
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="charge-card-amount">Amount ($) *</Label>
              <Input
                id="charge-card-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                data-testid="input-charge-amount"
              />
              <p className="text-xs text-muted-foreground" data-testid="text-charge-amount-note">
                Balance due {formatCents(options.balanceDueCents)}.{" "}
                {overCents > 0
                  ? `${formatCents(overCents)} is more than this invoice can take and will stay on the location's account as unapplied money.`
                  : "Charge less for a partial payment, or more to leave money on the location's account."}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Cancel</Button>
              <Button type="button" onClick={() => canSubmit && mutation.mutate()} disabled={!canSubmit} data-testid="button-charge-card-confirm">
                {mutation.isPending ? "Charging..." : amountCents != null && amountCents > 0 ? `Charge ${formatCents(amountCents)}` : "Charge"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
