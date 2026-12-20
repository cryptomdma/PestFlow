// Pass 40 (PLAN_ROADMAP_V2.md C6.1; B18): the cards on file for an account,
// as the customer screen's Edit Location dialog shows them - "Visa •••• 4242
// · exp 04/28" with Default / Expired / Test mode badges, Make default and
// Remove (MANAGE_PAYMENT_METHODS; the list itself is open to every role, the
// last four being the owner's "must be visible"), and Add card: a dialog
// that asks the server for a SetupIntent session (POST
// /api/accounts/:id/setup-intents) and mounts Stripe's own Payment Element
// against its client secret (Pass 40c, FB-028: Pass 40b had swapped it for
// the one-line Card Element, which the owner found unintuitive and not
// working - the Payment Element is back, with the wallets and Link asked
// off since the office keys a card in for a customer, and a Cardholder name
// field of PestFlow's own above it, sent to the provider as the card's
// billing name and stored for display), so no card number ever reaches
// PestFlow (PCI
// SAQ-A - PLAN_BILLING_V1.md §1.2); on success the SetupIntent id goes to
// POST /api/accounts/:id/payment-methods, which reads the intent back from
// the provider and stores the display fields. Stripe.js loads from
// js.stripe.com only when the dialog opens, keyed by the org's publishable
// key. No provider connected (Settings -> Payments): Add card says so and
// does nothing (dev rule 6). The block is account-level - cards belong to
// the account, a billing profile picks one (PaymentMethodSelect). Pass 40b
// (FB-025): a card takes an optional nickname ("Tenant") - typed in the Add
// card dialog, changed from the row's Rename (PATCH /api/payment-methods/:id);
// PestFlow's own field, never sent to the provider. Pass 51 (C6.6): a card
// also carries the cardholder's authorization for automatic charges - a box
// in the Add card dialog, and "Authorize auto-charge" / "Authorization" on
// the row (record, replace or withdraw; MANAGE_PAYMENT_METHODS). The nightly
// job charges no card without it.

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidatePaymentMethodViews } from "@/lib/invalidate-audit-views";
import { invalidateAutoChargeViews } from "@/components/auto-charge-settings";
import { can, describePermissionHolders, PERMISSIONS } from "@shared/permissions";
import {
  AUTO_CHARGE_AUTHORIZATION_METHODS,
  AUTO_CHARGE_AUTHORIZATION_METHOD_LABELS,
  AUTO_CHARGE_AUTHORIZATION_NOTE_MAX,
  describeAutoChargeAuthorizationMethod,
  describeAutoChargeAuthorizationProblem,
  type AutoChargeAuthorizationMethod,
  PAYMENT_METHOD_CARDHOLDER_NAME_MAX,
  PAYMENT_METHOD_NICKNAME_MAX,
  describePaymentProvider,
  describeStoredPaymentMethod,
  isPaymentMethodExpired,
  pickDefaultPaymentMethod,
  type PaymentProviderAccountSummary,
  type SetupIntentSession,
  type StoredPaymentMethodSummary,
} from "@shared/payment-methods";
import { CreditCard, Plus } from "lucide-react";

export function usePaymentProviderSummary() {
  return useQuery<PaymentProviderAccountSummary>({ queryKey: ["/api/payment-provider"] });
}

/** The account's ACTIVE cards (GET /api/accounts/:accountId/payment-methods). */
export function useAccountPaymentMethods(accountId: string | null | undefined) {
  return useQuery<StoredPaymentMethodSummary[]>({ queryKey: ["/api/accounts", accountId, "payment-methods"], enabled: !!accountId });
}

// One Stripe.js load per publishable key for the life of the page.
const stripeLoaders = new Map<string, Promise<Stripe | null>>();
export function getStripe(publishableKey: string): Promise<Stripe | null> {
  let loader = stripeLoaders.get(publishableKey);
  if (!loader) {
    loader = loadStripe(publishableKey);
    stripeLoaders.set(publishableKey, loader);
  }
  return loader;
}

/** "Card for this profile": the account's default card (named) or one of the active cards - the profile's `defaultPaymentMethodId`. */
export function PaymentMethodSelect({
  value,
  onChange,
  methods,
  idPrefix,
}: {
  /** "" = the account's default card. */
  value: string;
  onChange: (next: string) => void;
  methods: StoredPaymentMethodSummary[];
  idPrefix: string;
}) {
  const accountDefault = pickDefaultPaymentMethod(methods);
  const active = methods.filter((method) => method.status === "active");
  const current = value && !active.some((method) => method.id === value) ? "" : value;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-card`}>Card for this profile</Label>
      <Select value={current || "ACCOUNT_DEFAULT"} onValueChange={(next) => onChange(next === "ACCOUNT_DEFAULT" ? "" : next)}>
        <SelectTrigger id={`${idPrefix}-card`} data-testid={`select-${idPrefix}-card`}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="ACCOUNT_DEFAULT">{accountDefault ? `Account default card (${describeStoredPaymentMethod(accountDefault)})` : "Account default card (none on file yet)"}</SelectItem>
          {active.map((method) => (
            <SelectItem key={method.id} value={method.id}>{describeStoredPaymentMethod(method)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function CardBadges({ method }: { method: StoredPaymentMethodSummary }) {
  const expired = isPaymentMethodExpired(method);
  return (
    <>
      {method.isDefault && <Badge variant="secondary" className="text-xs" data-testid={`badge-card-default-${method.id}`}>Default</Badge>}
      {expired && <Badge variant="destructive" className="text-xs" data-testid={`badge-card-expired-${method.id}`}>Expired</Badge>}
      {!method.livemode && <Badge variant="outline" className="text-xs" data-testid={`badge-card-test-${method.id}`}>Test mode</Badge>}
    </>
  );
}

export function PaymentMethodsBlock({
  accountId,
  idPrefix,
  warnNoCard,
}: {
  accountId: string;
  idPrefix: string;
  /** The profile shown beside this block bills by card: say so when there is none. */
  warnNoCard: boolean;
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const canManage = can(user?.role ?? "", PERMISSIONS.MANAGE_PAYMENT_METHODS);
  const managedBy = `Managed by ${describePermissionHolders(PERMISSIONS.MANAGE_PAYMENT_METHODS)} (Manage cards on file)`;
  const { data: methods, isLoading } = useAccountPaymentMethods(accountId);
  const { data: provider } = usePaymentProviderSummary();
  const [addOpen, setAddOpen] = useState(false);
  const [removing, setRemoving] = useState<StoredPaymentMethodSummary | null>(null);
  const [renaming, setRenaming] = useState<StoredPaymentMethodSummary | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState("");
  // Pass 51 (C6.6): the authorization dialog of one card.
  const [authorizing, setAuthorizing] = useState<StoredPaymentMethodSummary | null>(null);
  const [authorizationMethod, setAuthorizationMethod] = useState<AutoChargeAuthorizationMethod>("SIGNED_AGREEMENT");
  const [authorizationNote, setAuthorizationNote] = useState("");
  const authorizationProblem = describeAutoChargeAuthorizationProblem({ method: authorizationMethod, note: authorizationNote });

  const authorize = useMutation({
    mutationFn: async ({ method, withdraw }: { method: StoredPaymentMethodSummary; withdraw: boolean }) =>
      (
        await apiRequest(
          "POST",
          `/api/payment-methods/${method.id}/auto-charge-authorization${withdraw ? "/withdraw" : ""}`,
          withdraw ? {} : { method: authorizationMethod, note: authorizationNote.trim() || null },
        )
      ).json(),
    onSuccess: (_saved, { withdraw }) => {
      invalidatePaymentMethodViews();
      invalidateAutoChargeViews();
      setAuthorizing(null);
      toast({ title: withdraw ? "Authorization withdrawn" : "Authorization recorded" });
    },
    onError: (err: Error) => toast({ title: "Could not save the authorization", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const rename = useMutation({
    mutationFn: async ({ method, nickname }: { method: StoredPaymentMethodSummary; nickname: string }) =>
      (await apiRequest("PATCH", `/api/payment-methods/${method.id}`, { nickname: nickname.trim() || null })).json(),
    onSuccess: () => {
      invalidatePaymentMethodViews();
      setRenaming(null);
      toast({ title: "Card nickname saved" });
    },
    onError: (err: Error) => toast({ title: "Could not save the nickname", description: getApiErrorMessage(err), variant: "destructive" }),
  });
  const makeDefault = useMutation({
    mutationFn: async (method: StoredPaymentMethodSummary) => (await apiRequest("POST", `/api/payment-methods/${method.id}/make-default`, {})).json(),
    onSuccess: () => {
      invalidatePaymentMethodViews();
      toast({ title: "Default card updated" });
    },
    onError: (err: Error) => toast({ title: "Could not change the default card", description: getApiErrorMessage(err), variant: "destructive" }),
  });
  const remove = useMutation({
    mutationFn: async (method: StoredPaymentMethodSummary) => (await apiRequest("POST", `/api/payment-methods/${method.id}/remove`, {})).json(),
    onSuccess: () => {
      invalidatePaymentMethodViews();
      setRemoving(null);
      toast({ title: "Card removed" });
    },
    onError: (err: Error) => {
      setRemoving(null);
      toast({ title: "Could not remove the card", description: getApiErrorMessage(err), variant: "destructive" });
    },
  });

  const active = (methods ?? []).filter((method) => method.status === "active");
  const providerReady = !!provider?.configured;
  const addDisabledReason = !canManage ? managedBy : !providerReady ? "Connect a payment provider under Settings -> Payments before adding a card." : null;

  return (
    <div className="space-y-2 rounded-md border p-3" data-testid={`block-${idPrefix}-cards`}>
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-sm font-medium flex items-center gap-1.5"><CreditCard className="h-3.5 w-3.5" /> Cards on file</p>
          <p className="text-xs text-muted-foreground">Held by the payment provider for this account; PestFlow keeps the brand, last four and expiry only.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={() => setAddOpen(true)} disabled={!!addDisabledReason} title={addDisabledReason ?? undefined} data-testid={`button-${idPrefix}-add-card`}>
          <Plus className="h-3 w-3 mr-1" /> Add card
        </Button>
      </div>
      {isLoading ? (
        <Skeleton className="h-10" />
      ) : active.length === 0 ? (
        <p className={warnNoCard ? "text-xs text-amber-700 dark:text-amber-400" : "text-xs text-muted-foreground"} data-testid={`text-${idPrefix}-no-card`}>
          {warnNoCard ? "No card on file - this profile bills by card. Invoices still issue; nothing can be charged until a card is added." : "No card on file."}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {active.map((method) => (
            <li key={method.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5" data-testid={`row-card-${method.id}`}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span data-testid={`text-card-${method.id}`}>{describeStoredPaymentMethod(method)}</span>
                {method.cardholderName && <span className="text-xs text-muted-foreground" data-testid={`text-card-holder-${method.id}`}>{method.cardholderName}</span>}
                <CardBadges method={method} />
                {method.autoChargeAuthorization ? (
                  <span className="w-full text-xs text-muted-foreground" data-testid={`text-card-authorization-${method.id}`}>
                    Automatic charges authorized - {describeAutoChargeAuthorizationMethod(method.autoChargeAuthorization.method)}, {new Date(method.autoChargeAuthorization.at).toLocaleDateString()}
                    {method.autoChargeAuthorization.byLabel ? `, recorded by ${method.autoChargeAuthorization.byLabel}` : ""}
                    {method.autoChargeAuthorization.note ? ` - ${method.autoChargeAuthorization.note}` : ""}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const current = method.autoChargeAuthorization;
                    setAuthorizationMethod(current && (AUTO_CHARGE_AUTHORIZATION_METHODS as readonly string[]).includes(current.method) ? (current.method as AutoChargeAuthorizationMethod) : "SIGNED_AGREEMENT");
                    setAuthorizationNote(current?.note ?? "");
                    setAuthorizing(method);
                  }}
                  disabled={!canManage || authorize.isPending}
                  title={canManage ? "The cardholder's authorization for automatic (nightly) charges" : managedBy}
                  data-testid={`button-card-authorization-${method.id}`}
                >
                  {method.autoChargeAuthorization ? "Authorization" : "Authorize auto-charge"}
                </Button>
                {!method.isDefault && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => makeDefault.mutate(method)} disabled={!canManage || makeDefault.isPending} title={canManage ? undefined : managedBy} data-testid={`button-card-default-${method.id}`}>
                    Make default
                  </Button>
                )}
                <Button type="button" size="sm" variant="ghost" onClick={() => { setNicknameDraft(method.nickname ?? ""); setRenaming(method); }} disabled={!canManage || rename.isPending} title={canManage ? undefined : managedBy} data-testid={`button-card-rename-${method.id}`}>
                  {method.nickname ? "Rename" : "Add nickname"}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setRemoving(method)} disabled={!canManage || remove.isPending} title={canManage ? undefined : managedBy} data-testid={`button-card-remove-${method.id}`}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!providerReady && canManage && (
        <p className="text-xs text-muted-foreground" data-testid={`text-${idPrefix}-no-provider`}>No payment provider is connected yet - Settings &rarr; Payments.</p>
      )}
      <AddCardDialog accountId={accountId} open={addOpen} onOpenChange={setAddOpen} provider={provider ?? null} />
      <Dialog open={!!renaming} onOpenChange={(open) => { if (!open) setRenaming(null); }}>
        <DialogContent className="max-w-sm" data-testid="dialog-card-nickname">
          <DialogHeader>
            <DialogTitle>Card nickname</DialogTitle>
          </DialogHeader>
          {/* A div, not a form: this dialog renders inside Edit Location's form, and a nested submit would save the location. */}
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{renaming ? describeStoredPaymentMethod({ ...renaming, nickname: null }) : ""}</p>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-card-nickname`}>Nickname (optional)</Label>
              <Input
                id={`${idPrefix}-card-nickname`}
                value={nicknameDraft}
                maxLength={PAYMENT_METHOD_NICKNAME_MAX}
                placeholder="e.g. Tenant, Office card"
                onChange={(e) => setNicknameDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (renaming && !rename.isPending) rename.mutate({ method: renaming, nickname: nicknameDraft });
                  }
                }}
                data-testid="input-card-nickname"
              />
              <p className="text-xs text-muted-foreground">Shown beside the card wherever it is listed. Leave it blank for none.</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRenaming(null)} disabled={rename.isPending}>Cancel</Button>
              <Button type="button" onClick={() => { if (renaming) rename.mutate({ method: renaming, nickname: nicknameDraft }); }} disabled={rename.isPending} data-testid="button-card-nickname-save">
                {rename.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!authorizing} onOpenChange={(open) => { if (!open) setAuthorizing(null); }}>
        <DialogContent className="max-w-md" data-testid="dialog-card-authorization">
          <DialogHeader>
            <DialogTitle>Authorization for automatic charges</DialogTitle>
          </DialogHeader>
          {/* A div, not a form: this dialog renders inside Edit Location's form. */}
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{authorizing ? describeStoredPaymentMethod(authorizing) : ""}</p>
            <p className="text-xs text-muted-foreground">
              Record that the cardholder agreed to have this card charged automatically. The nightly auto-charge charges no card without it; charges the office makes itself never need it.
            </p>
            {authorizing?.autoChargeAuthorization ? (
              <p className="text-xs" data-testid="text-card-authorization-current">
                On record: {describeAutoChargeAuthorizationMethod(authorizing.autoChargeAuthorization.method)}, {new Date(authorizing.autoChargeAuthorization.at).toLocaleDateString()}
                {authorizing.autoChargeAuthorization.byLabel ? `, recorded by ${authorizing.autoChargeAuthorization.byLabel}` : ""}.
              </p>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-card-authorization-method`}>How it was given</Label>
              <Select value={authorizationMethod} onValueChange={(next) => setAuthorizationMethod(next as AutoChargeAuthorizationMethod)}>
                <SelectTrigger id={`${idPrefix}-card-authorization-method`} data-testid="select-card-authorization-method"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AUTO_CHARGE_AUTHORIZATION_METHODS.map((value) => (
                    <SelectItem key={value} value={value}>{AUTO_CHARGE_AUTHORIZATION_METHOD_LABELS[value]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-card-authorization-note`}>Note {authorizationMethod === "OTHER" ? "" : "(optional)"}</Label>
              <Input
                id={`${idPrefix}-card-authorization-note`}
                value={authorizationNote}
                maxLength={AUTO_CHARGE_AUTHORIZATION_NOTE_MAX}
                placeholder="e.g. signed with the service agreement"
                onChange={(e) => setAuthorizationNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                data-testid="input-card-authorization-note"
              />
              {authorizationProblem ? <p className="text-xs text-destructive">{authorizationProblem}</p> : null}
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                {authorizing?.autoChargeAuthorization ? (
                  <Button type="button" variant="outline" onClick={() => { if (authorizing) authorize.mutate({ method: authorizing, withdraw: true }); }} disabled={authorize.isPending} data-testid="button-card-authorization-withdraw">
                    Withdraw
                  </Button>
                ) : null}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setAuthorizing(null)} disabled={authorize.isPending}>Cancel</Button>
                <Button type="button" onClick={() => { if (authorizing) authorize.mutate({ method: authorizing, withdraw: false }); }} disabled={authorize.isPending || !!authorizationProblem} data-testid="button-card-authorization-save">
                  {authorize.isPending ? "Saving..." : authorizing?.autoChargeAuthorization ? "Replace" : "Record authorization"}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog open={!!removing} onOpenChange={(open) => { if (!open) setRemoving(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this card?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing ? `${describeStoredPaymentMethod(removing)} is detached at the provider and can no longer be charged. Any billing profile pointing at it falls back to the account's default card. The record of it stays in History.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (removing) remove.mutate(removing); }} data-testid="button-card-remove-confirm">Remove card</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// The capture dialog. Opening it asks the server for a SetupIntent session;
// the Payment Element mounts against the session's client secret (one
// Elements instance per session - the secret is single-use); Save confirms
// with Stripe in the browser (no redirect for a card; the bank's 3-D Secure
// prompt, when a card asks for one, opens over the dialog), sending the
// typed cardholder name as the card's billing name, and then posts the
// intent id for the server to verify and store. The dialog scrolls inside
// the window (Pass 40b).
//
// Pass 40b (FB-024): the fields are NOT a <form>. The dialog is rendered
// from inside Edit Location's own form, and React delivers a submit event
// through a portal to that form - a Save here also saved the location and
// closed Edit Location, taking this dialog and a decline's message with it.
function AddCardDialog({
  accountId,
  open,
  onOpenChange,
  provider,
}: {
  accountId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  provider: PaymentProviderAccountSummary | null;
}) {
  const [session, setSession] = useState<SetupIntentSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSession(null);
      setSessionError(null);
      return;
    }
    let cancelled = false;
    apiRequest("POST", `/api/accounts/${accountId}/setup-intents`, {})
      .then((res) => res.json() as Promise<SetupIntentSession>)
      .then((next) => { if (!cancelled) setSession(next); })
      .catch((err) => { if (!cancelled) setSessionError(getApiErrorMessage(err)); });
    return () => { cancelled = true; };
  }, [open, accountId]);

  const stripePromise = useMemo(() => (session?.provider === "stripe" && session.publishableKey ? getStripe(session.publishableKey) : null), [session?.provider, session?.publishableKey]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" data-testid="dialog-add-card">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Add card on file
            {session && session.mode === "test" && <Badge variant="outline" className="text-xs font-normal" data-testid="badge-add-card-test-mode">Test mode</Badge>}
          </DialogTitle>
        </DialogHeader>
        {sessionError ? (
          <p className="text-sm text-destructive" data-testid="text-add-card-error">{sessionError}</p>
        ) : !session ? (
          <Skeleton className="h-24" />
        ) : session.provider !== "stripe" ? (
          <p className="text-sm text-muted-foreground" data-testid="text-add-card-no-form">
            The connected provider ({describePaymentProvider(session.provider)}) has no card form in the browser; a card is confirmed through the API.
          </p>
        ) : !session.publishableKey ? (
          <p className="text-sm text-destructive">The payment provider has no publishable key - add it under Settings -&gt; Payments.</p>
        ) : (
          <Elements key={session.setupIntentId} stripe={stripePromise} options={{ clientSecret: session.clientSecret }}>
            <CardForm accountId={accountId} session={session} onDone={() => onOpenChange(false)} providerName={provider?.provider ?? session.provider} />
          </Elements>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CardForm({ accountId, session, onDone, providerName }: { accountId: string; session: SetupIntentSession; onDone: () => void; providerName: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [makeDefault, setMakeDefault] = useState(false);
  const [nickname, setNickname] = useState("");
  const [cardComplete, setCardComplete] = useState(false);
  const [cardholderName, setCardholderName] = useState("");
  // Pass 51 (C6.6): the cardholder's authorization for automatic charges, recorded with the card when the box is ticked.
  const [authorized, setAuthorized] = useState(false);
  const [authorizationMethod, setAuthorizationMethod] = useState<AutoChargeAuthorizationMethod>("SIGNED_AGREEMENT");
  const [authorizationNote, setAuthorizationNote] = useState("");
  const authorizationProblem = authorized ? describeAutoChargeAuthorizationProblem({ method: authorizationMethod, note: authorizationNote }) : null;
  const holder = cardholderName.trim().replace(/\s+/g, " ");
  const canSave = !!stripe && !!elements && cardComplete && !!holder && !submitting && !authorizationProblem;

  // A refusal is said twice: the banner above the card field (it stays) and a toast (seen wherever the dialog is scrolled).
  const fail = (message: string) => {
    setError(message);
    toast({ title: "The card was not saved", description: message, variant: "destructive" });
  };

  const submit = async () => {
    if (!stripe || !elements || submitting) return;
    if (!holder) {
      fail("Enter the cardholder name as it appears on the card");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await stripe.confirmSetup({
        elements,
        confirmParams: { return_url: window.location.href, payment_method_data: { billing_details: { name: holder } } },
        redirect: "if_required",
      });
      if (result.error) {
        fail(result.error.message ?? "The card was declined or could not be verified");
        return;
      }
      const setupIntentId = result.setupIntent?.id ?? session.setupIntentId;
      const res = await apiRequest("POST", `/api/accounts/${accountId}/payment-methods`, {
        setupIntentId,
        makeDefault,
        nickname: nickname.trim() || null,
        cardholderName: holder,
        ...(authorized ? { autoChargeAuthorization: { method: authorizationMethod, note: authorizationNote.trim() || null } } : {}),
      });
      const saved = (await res.json()) as StoredPaymentMethodSummary;
      invalidatePaymentMethodViews();
      invalidateAutoChargeViews();
      toast({ title: "Card saved", description: `${describeStoredPaymentMethod(saved)} is on file${saved.isDefault ? " as the default card" : ""}.` });
      onDone();
    } catch (err) {
      fail(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="form-add-card">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" data-testid="text-add-card-error">
          {error}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="add-card-holder">Cardholder name</Label>
        <Input
          id="add-card-holder"
          value={cardholderName}
          maxLength={PAYMENT_METHOD_CARDHOLDER_NAME_MAX}
          placeholder="Name as it appears on the card"
          autoComplete="off"
          onChange={(e) => setCardholderName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (canSave) void submit();
            }
          }}
          data-testid="input-add-card-holder"
        />
      </div>
      {/* The office keys the card in for a customer: no wallets, no Link, and the name is the field above (so Stripe shows none of its own). */}
      <div data-testid="field-add-card">
        <PaymentElement
          options={{
            layout: "tabs",
            wallets: { applePay: "never", googlePay: "never", link: "never" },
            fields: { billingDetails: { name: "never" } },
          }}
          onChange={(event) => {
            setCardComplete(event.complete);
            if (error) setError(null);
          }}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="add-card-nickname">Nickname (optional)</Label>
        <Input
          id="add-card-nickname"
          value={nickname}
          maxLength={PAYMENT_METHOD_NICKNAME_MAX}
          placeholder="e.g. Tenant, Office card"
          onChange={(e) => setNickname(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (canSave) void submit();
            }
          }}
          data-testid="input-add-card-nickname"
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={makeDefault} onCheckedChange={(checked) => setMakeDefault(checked === true)} data-testid="checkbox-add-card-default" />
        <span>Make this the account's default card</span>
      </label>
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={authorized} onCheckedChange={(checked) => setAuthorized(checked === true)} data-testid="checkbox-add-card-authorized" />
          <span>The cardholder authorized automatic charges to this card</span>
        </label>
        {authorized ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="add-card-authorization-method">How it was given</Label>
              <Select value={authorizationMethod} onValueChange={(next) => setAuthorizationMethod(next as AutoChargeAuthorizationMethod)}>
                <SelectTrigger id="add-card-authorization-method" data-testid="select-add-card-authorization-method"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {AUTO_CHARGE_AUTHORIZATION_METHODS.map((value) => (
                    <SelectItem key={value} value={value}>{AUTO_CHARGE_AUTHORIZATION_METHOD_LABELS[value]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="add-card-authorization-note">Note {authorizationMethod === "OTHER" ? "" : "(optional)"}</Label>
              <Input
                id="add-card-authorization-note"
                value={authorizationNote}
                maxLength={AUTO_CHARGE_AUTHORIZATION_NOTE_MAX}
                onChange={(e) => setAuthorizationNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                data-testid="input-add-card-authorization-note"
              />
            </div>
          </div>
        ) : null}
        {authorizationProblem ? <p className="text-xs text-destructive">{authorizationProblem}</p> : null}
        <p className="text-xs text-muted-foreground">Needed only for the nightly auto-charge. It can be recorded or withdrawn later from the card's row.</p>
      </div>
      <p className="text-xs text-muted-foreground">The card details go to {describePaymentProvider(providerName)} directly; PestFlow stores the cardholder name, brand, last four and expiry.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={submitting}>Cancel</Button>
        <Button type="button" onClick={() => void submit()} disabled={!canSave} title={cardComplete && !holder ? "Enter the cardholder name" : undefined} data-testid="button-add-card-save">{submitting ? "Saving..." : "Save card"}</Button>
      </div>
    </div>
  );
}
