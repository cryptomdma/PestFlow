import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AutoChargeOverview } from "@shared/auto-charge";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { invalidatePaymentMethodViews } from "@/lib/invalidate-audit-views";
import { getStripe, usePaymentProviderSummary } from "@/components/payment-methods-block";
import { can, PERMISSIONS } from "@shared/permissions";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";
import {
  PAYMENT_METHOD_CARDHOLDER_NAME_MAX,
  PAYMENT_METHOD_NICKNAME_MAX,
  describePaymentProvider,
  describeStoredPaymentMethod,
} from "@shared/payment-methods";
import { PROCESS_CARD_CURRENCY, type ProcessCardResult, type ProcessCardSession } from "@shared/process-card";
import type { Agreement } from "@shared/schema";

// Pass 43 (PLAN_ROADMAP_V2.md C6.2c): "Process card" - a card keyed in for
// ONE payment, opened from the Balance card of the location's Invoices tab
// (owner, 2026-12-07: not the invoice modal). One screen: the amount, an
// optional agreement designation (as Record Payment has), the cardholder
// name, the provider's own card form, and "also save this card on file".
//
// Nothing reaches the server until Charge is clicked: the Payment Element is
// mounted from the amount alone (Stripe's "collect the details, then create
// the intent" flow), so opening and closing the dialog leaves no record
// anywhere. On Charge the form is validated, the server creates the
// on-session intent, the browser confirms it with the provider (the bank's
// 3-D Secure prompt, when a card asks for one, opens over the dialog), and
// the server reads the intent back and records the payment - CAPTURED, or
// FAILED with the bank's reason. The money always lands unapplied on the
// location's account; the office applies it from the payment's row.
//
// No payment method is hidden or forced here: there is NO `wallets` option
// and no payment-method list - the Stripe dashboard decides what the form
// offers (owner, 2026-12-03). The fields are a <div>, never a <form>
// (Pass 40b: a submit inside a dialog crosses the portal to an outer form).

// The form needs an amount to mount with; the real one replaces it as it is typed and the button stays disabled until it is valid.
const PLACEHOLDER_AMOUNT_CENTS = 100;

export function ProcessCardDialog({
  open,
  onOpenChange,
  locationId,
  agreements,
  defaultAmountCents,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locationId: string;
  /** Agreements at the location, offered for designation. */
  agreements?: Agreement[];
  /** What the dialog opens with - the location's open balance; 0 = blank. */
  defaultAmountCents?: number;
}) {
  const { data: provider, isLoading } = usePaymentProviderSummary();
  const [amount, setAmount] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(defaultAmountCents && defaultAmountCents > 0 ? centsToDollarString(defaultAmountCents) : "");
    setSaveCard(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const amountCents = dollarsToCents(amount);
  const validAmount = amountCents != null && amountCents > 0;
  const isStripe = provider?.provider === "stripe";
  const stripePromise = useMemo(() => (open && isStripe && provider?.publishableKey ? getStripe(provider.publishableKey) : null), [open, isStripe, provider?.publishableKey]);
  const elementsOptions = useMemo(
    () => ({
      mode: "payment" as const,
      amount: validAmount ? amountCents! : PLACEHOLDER_AMOUNT_CENTS,
      currency: PROCESS_CARD_CURRENCY,
      setupFutureUsage: saveCard ? ("off_session" as const) : null,
      // Pass 44 (decision 7a): the dashboard configuration named for this form in Settings -> Payments - the server creates the intent
      // with the same id, so the form and the intent agree on what is offered. Absent = the account's default.
      ...(provider?.processCardConfigurationId ? { paymentMethodConfiguration: provider.processCardConfigurationId } : {}),
    }),
    [validAmount, amountCents, saveCard, provider?.processCardConfigurationId],
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" data-testid="dialog-process-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Process card
            {provider?.configured && provider.mode === "test" ? <Badge variant="outline" className="text-xs font-normal" data-testid="badge-process-card-test-mode">Test mode</Badge> : null}
          </DialogTitle>
          <DialogDescription>
            A card keyed in for one payment. It is recorded on this location's account, unapplied - apply it to an invoice from the payment's row.
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <Skeleton className="h-24" />
        ) : !provider?.configured ? (
          <p className="text-sm text-muted-foreground" data-testid="text-process-card-blocked">No payment provider is connected - connect one under Settings -&gt; Payments.</p>
        ) : !isStripe ? (
          <p className="text-sm text-muted-foreground" data-testid="text-process-card-no-form">
            The connected provider ({describePaymentProvider(provider.provider)}) has no card form in the browser; a card payment is taken through the API.
          </p>
        ) : !provider.publishableKey ? (
          <p className="text-sm text-destructive" data-testid="text-process-card-blocked">The payment provider has no publishable key - add it under Settings -&gt; Payments.</p>
        ) : (
          <Elements stripe={stripePromise} options={elementsOptions}>
            <ProcessCardForm
              locationId={locationId}
              agreements={agreements}
              amount={amount}
              onAmountChange={setAmount}
              amountCents={validAmount ? amountCents! : null}
              saveCard={saveCard}
              onSaveCardChange={setSaveCard}
              busy={busy}
              onBusyChange={setBusy}
              providerName={provider.provider ?? "stripe"}
              onDone={() => onOpenChange(false)}
            />
          </Elements>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProcessCardForm({
  locationId,
  agreements,
  amount,
  onAmountChange,
  amountCents,
  saveCard,
  onSaveCardChange,
  busy,
  onBusyChange,
  providerName,
  onDone,
}: {
  locationId: string;
  agreements?: Agreement[];
  amount: string;
  onAmountChange: (value: string) => void;
  amountCents: number | null;
  saveCard: boolean;
  onSaveCardChange: (value: boolean) => void;
  busy: boolean;
  onBusyChange: (value: boolean) => void;
  providerName: string;
  onDone: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const { user } = useAuth();
  // "Also save this card on file" needs Manage cards on file as well (the owner's decision 5d); without it the box is not offered.
  const canSaveCard = can(user?.role ?? "", PERMISSIONS.MANAGE_PAYMENT_METHODS);
  // Pass 51b (B14): when the org's setting is on, saving the card records the authorization under this user's name - say so.
  const canReadAutoCharge = can(user?.role ?? "", PERMISSIONS.CHARGE_CARD) || can(user?.role ?? "", PERMISSIONS.MANAGE_SETTINGS);
  const { data: autoCharge } = useQuery<AutoChargeOverview>({ queryKey: ["/api/auto-charge"], enabled: canSaveCard && saveCard && canReadAutoCharge });

  const [cardholderName, setCardholderName] = useState("");
  const [nickname, setNickname] = useState("");
  const [designatedAgreementId, setDesignatedAgreementId] = useState("NONE");
  const [formComplete, setFormComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const holder = cardholderName.trim().replace(/\s+/g, " ");
  const openAgreements = (agreements ?? []).filter((agreement) => agreement.status !== "CANCELLED");
  const nameMissing = saveCard && !holder;
  const canSubmit = !!stripe && !!elements && formComplete && amountCents != null && !nameMissing && !busy;

  // A refusal is said twice, as in Add card: the banner above the fields (it stays) and a toast.
  const fail = (title: string, message: string) => {
    setError(message);
    toast({ title, description: message, variant: "destructive" });
  };

  const submit = async () => {
    if (!stripe || !elements || busy || amountCents == null) return;
    if (nameMissing) {
      fail("The card was not charged", "Enter the cardholder name to save this card on file");
      return;
    }
    onBusyChange(true);
    setError(null);
    let session: ProcessCardSession | null = null;
    try {
      // 1. The provider's form checks what was typed - nothing has been created anywhere yet.
      const checked = await elements.submit();
      if (checked.error) {
        fail("The card was not charged", checked.error.message ?? "Check the card details");
        return;
      }
      // 2. The server creates the on-session intent for exactly this amount.
      const created = await apiRequest("POST", `/api/locations/${locationId}/card-payments/intent`, {
        amountCents,
        saveCard: saveCard && canSaveCard,
        designatedAgreementId: designatedAgreementId !== "NONE" ? designatedAgreementId : null,
      });
      session = (await created.json()) as ProcessCardSession;
      // 3. The browser confirms it with the provider; a 3-D Secure prompt opens here when the bank asks for one.
      const confirmed = await stripe.confirmPayment({
        elements,
        clientSecret: session.clientSecret,
        confirmParams: {
          return_url: window.location.href,
          ...(holder ? { payment_method_data: { billing_details: { name: holder } } } : {}),
        },
        redirect: "if_required",
      });
      // 4. Whatever the browser was told, the server reads the intent back and records what the PROVIDER says.
      const completed = await apiRequest("POST", `/api/locations/${locationId}/card-payments/complete`, {
        paymentIntentId: session.paymentIntentId,
        nickname: saveCard ? nickname.trim() || null : null,
        cardholderName: holder || null,
      });
      const result = (await completed.json()) as ProcessCardResult;
      invalidateInvoiceViews();
      if (result.savedCard) invalidatePaymentMethodViews();

      if (result.outcome === "failed") {
        // Recorded as a Failed payment; the dialog stays open for another card (a new attempt is a new intent).
        fail("The card was not charged", result.failureMessage ?? confirmed.error?.message ?? "The card was declined");
        return;
      }
      if (result.outcome === "not_charged") {
        fail("The card was not charged", confirmed.error?.message ?? "The payment was not attempted. Nothing was recorded.");
        return;
      }
      const instrument = result.reference ?? "the card";
      if (result.outcome === "pending") {
        toast({
          title: `Payment of ${formatCents(result.amountCents)} sent`,
          description: "The provider has not settled it yet. It will count once it does.",
        });
      } else {
        toast({
          title: `${formatCents(result.amountCents)} charged to ${instrument}`,
          description: `On the location's account, unapplied.${result.savedCard ? ` ${describeStoredPaymentMethod(result.savedCard)} is now on file${result.savedCard.isDefault ? " as the default card" : ""}.` : ""}`,
        });
      }
      onDone();
    } catch (err) {
      // A request failed part-way. If an intent exists the provider's webhook still records an approved payment.
      fail(
        "Unable to finish the card payment",
        `${getApiErrorMessage(err)}${session ? " - check this location's payments before trying again; an approved charge is recorded when the provider reports it." : ""}`,
      );
    } finally {
      onBusyChange(false);
    }
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (canSubmit) void submit();
    }
  };

  return (
    <div className="space-y-4" data-testid="form-process-card">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" data-testid="alert-process-card-failed">
          {error}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="process-card-amount">Amount ($) *</Label>
        <Input
          id="process-card-amount"
          type="number"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => onAmountChange(e.target.value)}
          onKeyDown={onEnter}
          disabled={busy}
          data-testid="input-process-card-amount"
        />
      </div>
      {openAgreements.length > 0 && (
        <div className="space-y-1.5">
          <Label>For agreement (optional)</Label>
          <Select value={designatedAgreementId} onValueChange={setDesignatedAgreementId} disabled={busy}>
            <SelectTrigger data-testid="select-process-card-designation"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="NONE">Not designated</SelectItem>
              {openAgreements.map((agreement) => (
                <SelectItem key={agreement.id} value={agreement.id}>{agreement.agreementName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Intent only: when that agreement's invoice is issued, this money is suggested first. The office still applies it.</p>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="process-card-holder">Cardholder name{saveCard ? " *" : " (optional)"}</Label>
        <Input
          id="process-card-holder"
          value={cardholderName}
          maxLength={PAYMENT_METHOD_CARDHOLDER_NAME_MAX}
          placeholder="Name as it appears on the card"
          autoComplete="off"
          onChange={(e) => setCardholderName(e.target.value)}
          onKeyDown={onEnter}
          disabled={busy}
          data-testid="input-process-card-holder"
        />
      </div>
      {/* Which payment methods appear here is decided in the Stripe dashboard - nothing is hidden or forced in code. */}
      <div data-testid="field-process-card">
        <PaymentElement
          options={{ layout: "tabs" }}
          onChange={(event) => {
            setFormComplete(event.complete);
            if (error) setError(null);
          }}
        />
      </div>
      {canSaveCard ? (
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={saveCard} onCheckedChange={(checked) => onSaveCardChange(checked === true)} disabled={busy} data-testid="checkbox-process-card-save" />
            <span>Also save this card on file</span>
          </label>
          {saveCard ? (
            <div className="space-y-1.5">
              <Label htmlFor="process-card-nickname">Nickname (optional)</Label>
              <Input
                id="process-card-nickname"
                value={nickname}
                maxLength={PAYMENT_METHOD_NICKNAME_MAX}
                placeholder="e.g. Tenant, Office card"
                onChange={(e) => setNickname(e.target.value)}
                onKeyDown={onEnter}
                disabled={busy}
                data-testid="input-process-card-nickname"
              />
              <p className="text-xs text-muted-foreground">Saved only if the charge goes through. It becomes the default card only when the account has no other card on file.</p>
              {autoCharge?.settings.processCardAuthorizes ? (
                <p className="text-xs text-muted-foreground" data-testid="text-process-card-authorizes">
                  Saving it also records, under your name, that the cardholder authorized automatic charges to this card by phone. Do not save it without that.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-muted-foreground">
        The card details go to {describePaymentProvider(providerName)} directly. {saveCard ? "PestFlow stores the cardholder name, brand, last four and expiry." : "PestFlow keeps only the brand and last four on the payment."}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={busy}>Cancel</Button>
        <Button type="button" onClick={() => void submit()} disabled={!canSubmit} title={formComplete && nameMissing ? "Enter the cardholder name to save the card" : undefined} data-testid="button-process-card-confirm">
          {busy ? "Charging..." : amountCents != null ? `Charge ${formatCents(amountCents)}` : "Charge"}
        </Button>
      </div>
    </div>
  );
}
