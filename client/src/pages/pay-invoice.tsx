import { useCallback, useEffect, useMemo, useState } from "react";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCents } from "@shared/money";
import {
  PAY_LINK_ERROR_CODES,
  PAY_LINK_GENERIC_MESSAGE,
  PAY_LINK_PAGE_PREFIX,
  PAY_LINK_PAYER_NAME_MAX,
  PAY_LINK_PUBLIC_PREFIX,
  describePublicPayOutcome,
  type PublicPayResult,
  type PublicPaySession,
  type PublicPayView,
} from "@shared/pay-link";

// Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the "pay this invoice" page - the first
// screen outside the login gate, and the first one a customer sees. It is
// rendered by App BEFORE the auth gate and loads none of the app's queries:
// its only requests are the four public routes under /public/pay/<token>,
// sent without the session cookie. Mobile first, one column, light, none of
// the app's chrome; the company's name, logo and colour come from
// Organization Branding (owner, decision 10).
//
// What it shows (decision 2): the company, the invoice's number, dates, Bill
// To name, total, paid and balance, and a link to the PDF (rendered live since Pass 50) - no lines
// and no address of its own. What it takes: the name on the card and the
// provider's own form for exactly what the invoice can still take. Nothing
// is created anywhere until Pay is clicked (Pass 43's flow): the form is
// mounted from the amount alone, the server creates the intent on the click,
// the browser confirms it (a 3-D Secure prompt, a wallet sheet, or a trip to
// another site and back), and the server reads the intent back and records
// the payment. No `wallets` option and no method list: the provider's
// dashboard (the "Pay link page" configuration in Settings -> Payments)
// decides what the form offers. A <div>, never a <form>.

type LoadState =
  | { kind: "loading" }
  | { kind: "dead"; message: string }
  | { kind: "error"; message: string }
  | { kind: "ready"; view: PublicPayView };

class PublicPayError extends Error {
  constructor(readonly status: number, readonly code: string | null, message: string) {
    super(message);
  }
}

async function publicRequest<T>(token: string, suffix: string, body?: unknown): Promise<T> {
  const response = await fetch(`${PAY_LINK_PUBLIC_PREFIX}${token}${suffix}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new PublicPayError(response.status, payload?.code ?? null, payload?.message ?? "Something went wrong. Please try again.");
  }
  return payload as T;
}

const stripeLoaders = new Map<string, Promise<Stripe | null>>();
function getStripe(publishableKey: string): Promise<Stripe | null> {
  let loader = stripeLoaders.get(publishableKey);
  if (!loader) {
    loader = loadStripe(publishableKey);
    stripeLoaders.set(publishableKey, loader);
  }
  return loader;
}

/** The company's calendar day (Pass 58): the view carries its time zone. */
function formatDay(value: string | Date | null, timeZone: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone });
}

function formatMoment(value: string | Date | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-US", { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

export default function PayInvoicePage({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [result, setResult] = useState<PublicPayResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fail = useCallback((error: unknown) => {
    if (error instanceof PublicPayError && error.status === 404) {
      setState({ kind: "dead", message: PAY_LINK_GENERIC_MESSAGE });
    } else {
      setState({ kind: "error", message: error instanceof Error ? error.message : "Something went wrong. Please try again." });
    }
  }, []);

  const load = useCallback(async () => {
    try {
      setState({ kind: "ready", view: await publicRequest<PublicPayView>(token, "") });
    } catch (error) {
      fail(error);
    }
  }, [token, fail]);

  // First load. When the provider sent the customer back from another site
  // (a redirect-based method), the address carries the intent's id: finish
  // that payment first - the server reads it back - and clean the address.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const returnedIntent = params.get("payment_intent");
    if (!returnedIntent) {
      void load();
      return;
    }
    window.history.replaceState(null, "", `${PAY_LINK_PAGE_PREFIX}${token}`);
    (async () => {
      try {
        const completed = await publicRequest<PublicPayResult>(token, "/complete", { paymentIntentId: returnedIntent });
        setResult(completed);
        setState({ kind: "ready", view: completed.view });
      } catch (error) {
        if (error instanceof PublicPayError && error.status !== 404) {
          setNotice("We could not confirm your payment just now. If it went through, this page will show it shortly - please do not pay twice.");
          void load();
        } else {
          fail(error);
        }
      }
    })();
  }, [token, load, fail]);

  useEffect(() => {
    const previous = document.title;
    document.title = state.kind === "ready" ? `Invoice ${state.view.invoice.invoiceNumber} - ${state.view.company.name}` : "Pay invoice";
    return () => {
      document.title = previous;
    };
  }, [state]);

  const view = state.kind === "ready" ? state.view : null;
  const accent = view?.company.primaryColorHex && HEX_COLOUR.test(view.company.primaryColorHex) ? view.company.primaryColorHex : "#2563eb";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900" data-testid="page-pay-invoice">
      <div className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
        {state.kind === "loading" ? (
          <p className="text-center text-sm text-slate-500" data-testid="text-pay-loading">Loading...</p>
        ) : state.kind === "dead" ? (
          <div className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm" data-testid="block-pay-dead">
            <h1 className="text-lg font-semibold">Payment link</h1>
            <p className="mt-2 text-sm text-slate-600" data-testid="text-pay-dead">{state.message}</p>
          </div>
        ) : state.kind === "error" ? (
          <div className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm" data-testid="block-pay-error">
            <h1 className="text-lg font-semibold">Payment link</h1>
            <p className="mt-2 text-sm text-slate-600" data-testid="text-pay-error">{state.message}</p>
            <Button type="button" variant="outline" className="mt-4" onClick={() => { setState({ kind: "loading" }); void load(); }} data-testid="button-pay-retry">Try again</Button>
          </div>
        ) : (
          <PayInvoiceBody
            token={token}
            view={state.view}
            accent={accent}
            result={result}
            notice={notice}
            onResult={(next) => {
              setNotice(null);
              setResult(next);
              setState({ kind: "ready", view: next.view });
            }}
            onReload={() => void load()}
            onDead={() => setState({ kind: "dead", message: PAY_LINK_GENERIC_MESSAGE })}
          />
        )}
      </div>
    </div>
  );
}

function PayInvoiceBody({
  token,
  view,
  accent,
  result,
  notice,
  onResult,
  onReload,
  onDead,
}: {
  token: string;
  view: PublicPayView;
  accent: string;
  result: PublicPayResult | null;
  notice: string | null;
  onResult: (result: PublicPayResult) => void;
  onReload: () => void;
  onDead: () => void;
}) {
  const { company, invoice } = view;
  const [logoFailed, setLogoFailed] = useState(false);
  const issued = formatDay(invoice.issuedAt, view.timeZone);
  const due = formatDay(invoice.dueDate, view.timeZone);
  const settled = result && (result.outcome === "captured" || result.outcome === "pending") ? result : null;
  const isStripe = view.payment?.provider === "stripe";
  const stripePromise = useMemo(
    () => (view.state === "payable" && isStripe && view.payment?.publishableKey ? getStripe(view.payment.publishableKey) : null),
    [view.state, isStripe, view.payment?.publishableKey],
  );
  const elementsOptions = useMemo(
    () => ({
      mode: "payment" as const,
      amount: Math.max(invoice.payableCents, 1),
      currency: view.payment?.currency ?? "usd",
      // The dashboard configuration named for this page in Settings -> Payments; absent = the account's default.
      ...(view.payment?.paymentMethodConfigurationId ? { paymentMethodConfiguration: view.payment.paymentMethodConfigurationId } : {}),
    }),
    [invoice.payableCents, view.payment?.currency, view.payment?.paymentMethodConfigurationId],
  );

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3" data-testid="block-pay-company">
        {company.logoUrl && !logoFailed ? (
          <img src={company.logoUrl} alt="" className="h-12 w-auto max-w-[8rem] object-contain" referrerPolicy="no-referrer" onError={() => setLogoFailed(true)} data-testid="img-pay-company-logo" />
        ) : null}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold" style={{ color: accent }} data-testid="text-pay-company-name">{company.name}</h1>
          {view.payment?.mode === "test" ? (
            <span className="inline-block rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-xs text-amber-900" data-testid="badge-pay-test-mode">Test mode - no real money moves</span>
          ) : null}
        </div>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" data-testid="block-pay-invoice">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold" data-testid="text-pay-invoice-number">Invoice {invoice.invoiceNumber}</h2>
          <a href={`${PAY_LINK_PUBLIC_PREFIX}${token}/document`} target="_blank" rel="noopener noreferrer" className="text-sm underline" style={{ color: accent }} data-testid="link-pay-invoice-pdf">
            View invoice (PDF)
          </a>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {invoice.billToName ? (
            <>
              <dt className="text-slate-500">Billed to</dt>
              <dd className="text-right" data-testid="text-pay-bill-to">{invoice.billToName}</dd>
            </>
          ) : null}
          {issued ? (
            <>
              <dt className="text-slate-500">Invoice date</dt>
              <dd className="text-right" data-testid="text-pay-invoice-date">{issued}</dd>
            </>
          ) : null}
          {due ? (
            <>
              <dt className="text-slate-500">Due</dt>
              <dd className="text-right" data-testid="text-pay-due-date">{due}</dd>
            </>
          ) : null}
          <dt className="text-slate-500">Invoice total</dt>
          <dd className="text-right tabular-nums" data-testid="text-pay-total">{formatCents(invoice.totalCents)}</dd>
          {invoice.paidCents > 0 ? (
            <>
              <dt className="text-slate-500">Paid</dt>
              <dd className="text-right tabular-nums" data-testid="text-pay-paid">-{formatCents(invoice.paidCents)}</dd>
            </>
          ) : null}
          <dt className="border-t border-slate-200 pt-2 font-semibold">Balance due</dt>
          <dd className="border-t border-slate-200 pt-2 text-right text-lg font-semibold tabular-nums" data-testid="text-pay-balance">{formatCents(invoice.balanceCents)}</dd>
        </dl>
      </section>

      {notice ? (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="text-pay-notice">{notice}</p>
      ) : null}

      {settled ? (
        <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4" data-testid="block-pay-receipt">
          <h2 className="text-base font-semibold text-emerald-900" data-testid="text-pay-receipt-title">{describePublicPayOutcome(settled)}</h2>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-emerald-950">
            <dt>Amount</dt>
            <dd className="text-right tabular-nums" data-testid="text-pay-receipt-amount">{formatCents(settled.amountCents)}</dd>
            {settled.reference ? (
              <>
                <dt>Paid with</dt>
                <dd className="text-right" data-testid="text-pay-receipt-reference">{settled.reference}</dd>
              </>
            ) : null}
            {formatMoment(settled.receivedAt) ? (
              <>
                <dt>Date</dt>
                <dd className="text-right" data-testid="text-pay-receipt-date">{formatMoment(settled.receivedAt)}</dd>
              </>
            ) : null}
            <dt>Invoice</dt>
            <dd className="text-right">{invoice.invoiceNumber}</dd>
          </dl>
          {settled.receiptEmailed ? <p className="mt-2 text-sm text-emerald-950" data-testid="text-pay-receipt-emailed">A receipt is on its way to the email address you gave.</p> : null}
          <Button type="button" variant="outline" className="mt-3 w-full print:hidden" onClick={() => window.print()} data-testid="button-pay-print">Print this receipt</Button>
        </section>
      ) : view.state === "paid" ? (
        <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900" data-testid="block-pay-paid">
          <h2 className="text-base font-semibold">Paid in full - thank you.</h2>
          <p className="mt-1 text-sm">Nothing more is owed on this invoice.</p>
        </section>
      ) : view.state === "processing" ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4" data-testid="block-pay-processing">
          <h2 className="text-base font-semibold">A payment for this invoice is being processed.</h2>
          <p className="mt-1 text-sm text-slate-600">Nothing more needs to be paid right now. The balance updates once the payment is confirmed.</p>
        </section>
      ) : view.state === "unavailable" || !view.payment ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4" data-testid="block-pay-unavailable">
          <h2 className="text-base font-semibold">Online payment is not available right now.</h2>
          <p className="mt-1 text-sm text-slate-600">Please contact {company.name} to pay this invoice.</p>
        </section>
      ) : !isStripe || !view.payment.publishableKey ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4" data-testid="block-pay-no-form">
          <h2 className="text-base font-semibold">The card form cannot be shown.</h2>
          <p className="mt-1 text-sm text-slate-600">Please contact {company.name} to pay this invoice.</p>
        </section>
      ) : (
        <Elements stripe={stripePromise} options={elementsOptions}>
          <PayForm token={token} view={view} accent={accent} failed={result && !settled ? result : null} onResult={onResult} onReload={onReload} onDead={onDead} />
        </Elements>
      )}

      {company.phone || company.email ? (
        <footer className="text-center text-xs text-slate-500 print:hidden" data-testid="block-pay-contact">
          Questions about this invoice? Contact {company.name}
          {company.phone ? <> at <a className="underline" href={`tel:${company.phone}`}>{company.phone}</a></> : null}
          {company.phone && company.email ? " or" : null}
          {company.email ? <> <a className="underline" href={`mailto:${company.email}`}>{company.email}</a></> : null}.
        </footer>
      ) : null}
    </div>
  );
}

function PayForm({
  token,
  view,
  accent,
  failed,
  onResult,
  onReload,
  onDead,
}: {
  token: string;
  view: PublicPayView;
  accent: string;
  /** The last attempt, when it did not go through - the form stays for another card. */
  failed: PublicPayResult | null;
  onResult: (result: PublicPayResult) => void;
  onReload: () => void;
  onDead: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [payerName, setPayerName] = useState("");
  const [receiptEmail, setReceiptEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [formReady, setFormReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amountCents = view.invoice.payableCents;
  const name = payerName.trim();
  const canSubmit = !!stripe && !!elements && formReady && !busy && !!name;
  const shownError = error ?? (failed ? describePublicPayOutcome(failed) : null);

  const submit = async () => {
    if (!stripe || !elements || busy || !name) return;
    setBusy(true);
    setError(null);
    let session: PublicPaySession | null = null;
    try {
      // 1. The provider's form checks what was typed - nothing exists anywhere yet.
      const checked = await elements.submit();
      if (checked.error) {
        setError(checked.error.message ?? "Please check the payment details.");
        return;
      }
      // 2. The server creates the intent for what the invoice can take NOW.
      session = await publicRequest<PublicPaySession>(token, "/intent", { amountCents, payerName: name, ...(receiptEmail.trim() ? { receiptEmail: receiptEmail.trim() } : {}) });
      // 3. The browser confirms it with the provider - a bank prompt opens here, or the browser leaves and returns to this page.
      const confirmed = await stripe.confirmPayment({
        elements,
        clientSecret: session.clientSecret,
        confirmParams: {
          return_url: `${window.location.origin}${PAY_LINK_PAGE_PREFIX}${token}`,
          payment_method_data: { billing_details: { name } },
        },
        redirect: "if_required",
      });
      // 4. Whatever the browser was told, the server reads the intent back and records what the PROVIDER says.
      const completed = await publicRequest<PublicPayResult>(token, "/complete", { paymentIntentId: session.paymentIntentId });
      if (completed.outcome === "failed" || completed.outcome === "not_charged") {
        setError(completed.failureMessage ?? confirmed.error?.message ?? describePublicPayOutcome(completed));
      }
      onResult(completed);
    } catch (err) {
      if (err instanceof PublicPayError && err.status === 404) {
        onDead();
        return;
      }
      if (err instanceof PublicPayError && (err.code === PAY_LINK_ERROR_CODES.AMOUNT_CHANGED || err.code === PAY_LINK_ERROR_CODES.NOTHING_DUE)) {
        setError(err.message);
        onReload();
        return;
      }
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setError(session ? `${message} If your payment went through it will show here shortly - please reload this page before paying again.` : message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm" data-testid="block-pay-form">
      <h2 className="text-base font-semibold">Pay {formatCents(amountCents)}</h2>
      {amountCents !== view.invoice.balanceCents ? (
        <p className="text-xs text-slate-500" data-testid="text-pay-pending-note">
          {formatCents(view.invoice.balanceCents - amountCents)} of the balance is covered by a payment that is still being confirmed.
        </p>
      ) : null}
      {shownError ? (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="alert-pay-failed">{shownError}</p>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="pay-name">Name on card</Label>
        <Input
          id="pay-name"
          value={payerName}
          onChange={(e) => setPayerName(e.target.value)}
          maxLength={PAY_LINK_PAYER_NAME_MAX}
          autoComplete="cc-name"
          disabled={busy}
          className="bg-white text-slate-900"
          data-testid="input-pay-name"
        />
      </div>
      <div data-testid="field-pay-card">
        <PaymentElement options={{ layout: "tabs" }} onReady={() => setFormReady(true)} />
      </div>
      {/* Pass 48 (C6.3c): optional; used for this one receipt, not saved to the customer's record. */}
      {view.receiptEmailOffered ? (
        <div className="space-y-1.5">
          <Label htmlFor="pay-receipt-email">Email me a receipt (optional)</Label>
          <Input
            id="pay-receipt-email"
            type="email"
            value={receiptEmail}
            onChange={(e) => setReceiptEmail(e.target.value)}
            maxLength={254}
            autoComplete="email"
            placeholder="you@example.com"
            disabled={busy}
            className="bg-white text-slate-900"
            data-testid="input-pay-receipt-email"
          />
          {/* Pass 53 (C6.3g, decision 3d): only while the organization may send a refund's notice here. */}
          {view.receiptEmailUsedForRefund ? (
            <p className="text-xs text-slate-600" data-testid="text-pay-receipt-email-refund">If this payment is refunded, the refund notice may also be sent to this address.</p>
          ) : null}
        </div>
      ) : null}
      <Button
        type="button"
        className="w-full text-white"
        style={{ backgroundColor: accent }}
        disabled={!canSubmit}
        onClick={() => void submit()}
        data-testid="button-pay-confirm"
      >
        {busy ? "Processing..." : `Pay ${formatCents(amountCents)}`}
      </Button>
      <p className="text-center text-xs text-slate-500">Your card details go straight to the payment processor and are never stored by {view.company.name}.</p>
    </section>
  );
}
