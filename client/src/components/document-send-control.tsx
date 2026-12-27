import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import { EmailMessageLine, OfficeCopyLine, SendDetailsToggle } from "@/components/invoice-send-control";
import { formatCents } from "@shared/money";
import { can, PERMISSIONS } from "@shared/permissions";
import {
  EMAIL_MAX_RECIPIENTS,
  EMAIL_NOTE_MAX,
  describeEmailMessageStatus,
  describeEmailRecipients,
  emailMessageHasProblem,
  parseEmailAddressList,
  type DocumentEmailOptions,
  type EmailMessageInfo,
} from "@shared/email";
import { Paperclip, Send } from "lucide-react";

// Pass 47 (PLAN_ROADMAP_V2.md C6.3b): "Send" for a stored statement and for a
// ticket's service report - the invoice's Send dialog (invoice-send-control)
// without the pay link and without a manual stamp: neither document has a
// sent stamp, so the message log is the record (decision 5a). To is the
// server's default - a statement follows the Bill To rule, a service report
// goes to the SERVICE location's primary contact - and is editable for this
// message only; a report's dialog also offers the payer as an unchecked CC
// when that is somebody else (decision 3c). The stored PDF is always
// attached. Send writes the message queued and answers at once; the outbox
// worker sends it, so the read is polled while anything is queued. The
// component renders nothing for a role without SEND_INVOICE (decision 7).

// Pass 48 (C6.3c) adds a payment's receipt and a refund's notice: words only
// (no attachment), to the Bill To address. A ledger can list many payments,
// so those two read their options only while the dialog is open; what was
// already sent comes from one read per location (usePaymentEmails).

// Pass 55 (owner, 2026-12-22): like the invoice's, every one of these
// dialogs opens MINIMIZED - the title, one "To" line, Cancel and Send - with
// "Details" to expand it. It opens expanded only when there is no address on
// file, and says who at the office is copied (C6.3i part 2).

export type DocumentSendTarget =
  | { kind: "statement"; statementId: string }
  | { kind: "serviceReport"; serviceRecordId: string }
  | { kind: "paymentReceipt"; paymentId: string }
  | { kind: "refundNotice"; refundId: string }
  // Pass 49 (C6.5): the bank returned the payment - the invoices' PDFs and their pay links are boxes.
  | { kind: "returnNotice"; paymentId: string };

/** Everything that differs by what is being sent. */
function describeTarget(target: DocumentSendTarget): { id: string; optionsKey: string[]; sendUrl: string; noun: string; lazy: boolean; buttonLabel: string | null; noAddress: string } {
  switch (target.kind) {
    case "statement":
      return {
        id: target.statementId,
        optionsKey: ["/api/statements", target.statementId, "email-options"],
        sendUrl: `/api/statements/${target.statementId}/email`,
        noun: "statement",
        lazy: false,
        buttonLabel: null,
        noAddress: "No email address is on file for this statement's Bill To - type one. To keep it, add a billing email to the billing profile.",
      };
    case "serviceReport":
      return {
        id: target.serviceRecordId,
        optionsKey: ["/api/service-records", target.serviceRecordId, "report-email-options"],
        sendUrl: `/api/service-records/${target.serviceRecordId}/report-email`,
        noun: "service report",
        lazy: false,
        buttonLabel: null,
        noAddress: "No email address is on file for the service location's primary contact or the customer - type one.",
      };
    case "paymentReceipt":
      return {
        id: target.paymentId,
        optionsKey: ["/api/payments", target.paymentId, "receipt-email-options"],
        sendUrl: `/api/payments/${target.paymentId}/receipt-email`,
        noun: "receipt",
        lazy: true,
        buttonLabel: "Receipt",
        noAddress: "No email address is on file for this location's Bill To - type one. To keep it, add a billing email to the billing profile.",
      };
    case "refundNotice":
      return {
        id: target.refundId,
        optionsKey: ["/api/payment-refunds", target.refundId, "notice-email-options"],
        sendUrl: `/api/payment-refunds/${target.refundId}/notice-email`,
        noun: "refund notice",
        lazy: true,
        buttonLabel: "Send notice",
        noAddress: "No email address is on file for this location's Bill To - type one. To keep it, add a billing email to the billing profile.",
      };
    case "returnNotice":
      return {
        id: target.paymentId,
        optionsKey: ["/api/payments", target.paymentId, "return-notice-email-options"],
        sendUrl: `/api/payments/${target.paymentId}/return-notice-email`,
        noun: "returned payment notice",
        lazy: true,
        buttonLabel: "Send notice",
        noAddress: "No email address is on file for this location's Bill To - type one. To keep it, add a billing email to the billing profile.",
      };
  }
}

function useCanSend(): boolean {
  const { user } = useAuth();
  return can(user?.role ?? "", PERMISSIONS.SEND_INVOICE);
}

function useDocumentEmailOptions(target: DocumentSendTarget, enabled: boolean) {
  return useQuery<DocumentEmailOptions>({
    queryKey: describeTarget(target).optionsKey,
    enabled,
    // While a message is queued the worker is about to send it: read its state back.
    refetchInterval: (query) => (query.state.data?.messages.some((message) => message.status === "QUEUED") ? 2000 : false),
  });
}

function formatDay(value: string | Date | null): string {
  return value ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
}

/** Decision 5b: "emailed to X on <date>" for the latest message of a document, or what went wrong with it. Empty until something was sent, and for a role without SEND_INVOICE. */
export function describeLatestDocumentEmail(message: EmailMessageInfo | undefined): string | null {
  if (!message) return null;
  // Pass 48: an automatic message with nobody to write to.
  if (!message.to.length) return "not emailed - no email address on file";
  const to = describeEmailRecipients(message);
  if (message.status === "QUEUED") return `sending to ${to}...`;
  if (emailMessageHasProblem(message.status)) return `email to ${to} ${describeEmailMessageStatus(message.status).toLowerCase()}`;
  return `emailed to ${to} on ${formatDay(message.sentAt ?? message.createdAt)}`;
}

export function DocumentEmailSentLine({ target, prefix = " - " }: { target: DocumentSendTarget; prefix?: string }) {
  const canSend = useCanSend();
  const { data: options } = useDocumentEmailOptions(target, canSend);
  return canSend ? <LatestEmailText latest={options?.messages[0]} prefix={prefix} /> : null;
}

const PAYMENT_EMAILS_KEY = "/api/payments/emails/by-location";

/** Pass 48: every receipt and refund notice about a location's payments, newest first. Empty for a role without SEND_INVOICE. */
export function usePaymentEmails(locationId: string): EmailMessageInfo[] {
  const canSend = useCanSend();
  const { data } = useQuery<EmailMessageInfo[]>({
    queryKey: [PAYMENT_EMAILS_KEY, locationId],
    enabled: canSend && !!locationId,
    refetchInterval: (query) => (query.state.data?.some((message) => message.status === "QUEUED") ? 2000 : false),
  });
  const queuedCount = data?.filter((message) => message.status === "QUEUED").length ?? 0;
  const lastQueued = useRef(0);
  useEffect(() => {
    if (queuedCount < lastQueued.current) invalidateAuditViews();
    lastQueued.current = queuedCount;
  }, [queuedCount]);
  return data ?? [];
}

/** "Receipt emailed to X on Dec 16, 2026", or what went wrong with it. Nothing until something was sent. */
export function LatestEmailText({ latest, prefix = "" }: { latest: EmailMessageInfo | undefined; prefix?: string }) {
  const text = describeLatestDocumentEmail(latest);
  if (!text || !latest) return null;
  return (
    <span className={emailMessageHasProblem(latest.status) ? "font-medium text-destructive" : undefined} title={latest.failureMessage ?? undefined} data-testid="text-document-email-latest">
      {prefix}
      {text}
    </span>
  );
}

export function DocumentSendControl({ target, compact = false, iconOnly = false }: { target: DocumentSendTarget; compact?: boolean; /** Pass 59 (FB-048): the icon alone, its words on hover. */ iconOnly?: boolean }) {
  const { toast } = useToast();
  const canSend = useCanSend();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [note, setNote] = useState("");
  const [ccPayer, setCcPayer] = useState(false);
  const [attachInvoices, setAttachInvoices] = useState(true);
  const [includePayLinks, setIncludePayLinks] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const { id: testId, optionsKey: queryKey, sendUrl, noun, lazy, buttonLabel, noAddress } = describeTarget(target);
  const { data: options, isFetching } = useDocumentEmailOptions(target, canSend && (!lazy || open));
  // A lazy dialog opens before its options are read: fill To once, when they arrive.
  const toFilled = useRef(true);
  useEffect(() => {
    if (!open || toFilled.current || !options || isFetching) return;
    toFilled.current = true;
    setTo((current) => current || (options.defaultTo.address ?? ""));
    // Pass 55: nothing on file - To has to be typed, so the fields are shown.
    if (!options.defaultTo.address) setExpanded(true);
  }, [open, options, isFetching]);

  const queuedCount = options?.messages.filter((message) => message.status === "QUEUED").length ?? 0;
  const lastQueued = useRef(0);
  useEffect(() => {
    // A message left the queue: History has a new row.
    if (queuedCount < lastQueued.current) invalidateAuditViews();
    lastQueued.current = queuedCount;
  }, [queuedCount]);

  const openDialog = () => {
    if (lazy) {
      // What was read on an earlier open may be out of date (the address, what was sent).
      queryClient.removeQueries({ queryKey });
      toFilled.current = false;
    }
    setTo(lazy ? "" : options?.defaultTo.address ?? "");
    setCc("");
    setNote("");
    setCcPayer(false);
    setAttachInvoices(true);
    setIncludePayLinks(true);
    // Minimized, unless To has to be typed (a lazy dialog learns that when its options arrive).
    setExpanded(!lazy && !!options && !options.defaultTo.address);
    setRequestKey(crypto.randomUUID());
    setOpen(true);
  };

  const payerAddress = options?.payer?.address ?? null;
  const parsedTo = parseEmailAddressList(to);
  const typedCc = parseEmailAddressList(cc);
  const ccAddresses = ccPayer && payerAddress && !typedCc.addresses.includes(payerAddress) ? [...typedCc.addresses, payerAddress] : typedCc.addresses;
  const tooMany = parsedTo.addresses.length + ccAddresses.length > EMAIL_MAX_RECIPIENTS;
  const addressProblem = parsedTo.invalid.length
    ? `Not an email address: ${parsedTo.invalid.join(", ")}`
    : typedCc.invalid.length
      ? `Not an email address (CC): ${typedCc.invalid.join(", ")}`
      : tooMany
        ? `A message takes at most ${EMAIL_MAX_RECIPIENTS} addresses.`
        : null;

  const send = useMutation({
    mutationFn: async () =>
      (await apiRequest("POST", sendUrl, {
        to: parsedTo.addresses,
        cc: ccAddresses,
        note: note.trim() || null,
        idempotencyKey: requestKey,
        ...(target.kind === "returnNotice" ? { attachInvoices, includePayLinks: includePayLinks && !options?.returnNotice?.payLinkBlockedReason } : {}),
      })).json() as Promise<EmailMessageInfo>,
    onSuccess: (message) => {
      queryClient.invalidateQueries({ queryKey: lazy ? [PAYMENT_EMAILS_KEY] : queryKey });
      setOpen(false);
      toast({ title: `The ${noun} is queued for email`, description: `To ${message.to.join(", ")}. A failure shows ${lazy ? `on the ${target.kind === "refundNotice" ? "refund's" : "payment's"} line` : "beside the Send button"}.` });
    },
    onError: (err: Error) => toast({ title: `The ${noun} was not emailed`, description: getApiErrorMessage(err), variant: "destructive" }),
  });

  if (!canSend) return null;

  const latest = options?.messages[0];
  const hasHistory = (options?.messages.length ?? 0) > 0;
  const label = buttonLabel ?? (hasHistory ? "Send again" : "Send");

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size={iconOnly ? "icon" : "sm"}
        className={iconOnly ? undefined : compact ? "h-6 gap-1 px-2 text-xs" : "gap-1"}
        onClick={openDialog}
        title={lazy ? `Email the customer a ${noun}` : `Email the ${noun} PDF to the customer${iconOnly && hasHistory ? " again" : ""}`}
        aria-label={iconOnly ? `${label}: ${noun}` : undefined}
        data-testid={`button-send-${target.kind}-${testId}`}
      >
        <Send className={iconOnly ? "h-4 w-4" : "h-3 w-3"} />
        {iconOnly ? null : label}
      </Button>
      {lazy ? null : latest && latest.status === "QUEUED" ? (
        <span className="text-xs text-muted-foreground" data-testid={`text-document-email-state-${testId}`}>Sending...</span>
      ) : latest && emailMessageHasProblem(latest.status) ? (
        <span className="text-xs font-medium text-destructive" title={latest.failureMessage ?? undefined} data-testid={`text-document-email-state-${testId}`}>
          Email {describeEmailMessageStatus(latest.status).toLowerCase()}
        </span>
      ) : null}

      <Dialog open={open} onOpenChange={(next) => !send.isPending && setOpen(next)}>
        <DialogContent className={`max-h-[90vh] overflow-y-auto ${expanded ? "sm:max-w-lg" : "sm:max-w-md"}`} data-testid="dialog-document-send">
          <DialogHeader>
            <DialogTitle>Send {options?.documentLabel ? options.documentLabel.charAt(0).toLowerCase() + options.documentLabel.slice(1) : `the ${noun}`} to the customer</DialogTitle>
            <DialogDescription className={expanded ? undefined : "sr-only"}>
              {options?.fromLabel
                ? `Emailed from ${options.fromLabel}${options.replyTo ? `; replies go to ${options.replyTo}` : ""}. Nothing is stamped on the ${noun}: the list below is the record of what was sent.`
                : lazy ? `Emails the customer a ${noun}.` : `Emails the ${noun} PDF to the customer.`}
            </DialogDescription>
          </DialogHeader>

          {options?.blockedReason ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-document-send-blocked">
              {options.blockedReason}
            </p>
          ) : null}
          {options?.redirectTo ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-document-send-redirect">
              Test redirect is on: this message will go to {options.redirectTo}, not to the addresses below (Settings -&gt; Email).
            </p>
          ) : null}

          {!expanded ? (
            <div className="space-y-1" data-testid="block-document-send-summary">
              <p className="break-all text-sm" data-testid="text-document-send-summary-to">
                <span className="text-muted-foreground">To </span>
                {!options ? "..." : parsedTo.addresses.length ? parsedTo.addresses.join(", ") : "nobody yet - open Details to type an address"}
                {ccAddresses.length ? <span className="text-muted-foreground"> · CC {ccAddresses.join(", ")}</span> : null}
              </p>
              <OfficeCopyLine officeCopy={options?.officeCopy} typed={[...parsedTo.addresses, ...ccAddresses]} redirected={!!options?.redirectTo} testId="text-document-send-office-copy" />
              {addressProblem ? <p className="text-xs text-destructive" data-testid="text-document-send-address-problem">{addressProblem}</p> : null}
            </div>
          ) : null}
          <SendDetailsToggle expanded={expanded} onToggle={() => setExpanded((current) => !current)} testId="button-document-send-details" />

          {expanded ? (
          <>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="document-send-to">To</Label>
              <Input id="document-send-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com - separate several with commas" autoComplete="off" data-testid="input-document-send-to" />
              <p className="text-xs text-muted-foreground" data-testid="text-document-send-to-source">
                {!options
                  ? "Checking..."
                  : options.defaultTo.address
                    ? `${options.defaultTo.sourceLabel}. A change here is for this message only.`
                    : noAddress}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="document-send-cc">CC (optional)</Label>
              <Input id="document-send-cc" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="Copies - separate several with commas" autoComplete="off" data-testid="input-document-send-cc" />
              <OfficeCopyLine officeCopy={options?.officeCopy} typed={[...parsedTo.addresses, ...ccAddresses]} redirected={!!options?.redirectTo} testId="text-document-send-office-copy" />
            </div>
            {payerAddress ? (
              <div className="flex items-start gap-2">
                <Checkbox id="document-send-cc-payer" className="mt-0.5" checked={ccPayer} onCheckedChange={(checked) => setCcPayer(checked === true)} data-testid="checkbox-document-send-cc-payer" />
                <Label htmlFor="document-send-cc-payer" className="space-y-0.5 font-normal">
                  <span className="block font-medium text-foreground">CC the payer ({payerAddress})</span>
                  <span className="block text-xs text-muted-foreground">{options?.payer?.sourceLabel} - where this location's invoices go.</span>
                </Label>
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="document-send-note">Add a note (optional)</Label>
              <Textarea id="document-send-note" rows={3} maxLength={EMAIL_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Printed above the message's own words" data-testid="input-document-send-note" />
            </div>
            {target.kind === "returnNotice" ? (
              options?.returnNotice ? (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground" data-testid="text-return-notice-invoices">
                    The email says the payment was returned and no longer counts{options.returnNotice.invoices.length ? `, and lists what is owed: ${options.returnNotice.invoices.map((invoice) => `${invoice.invoiceNumber}${invoice.isFee ? " (fee)" : ""} ${formatCents(invoice.balanceDueCents)}`).join(", ")}` : ""}. It does not say why the bank returned it.
                  </p>
                  {options.returnNotice.invoices.length ? (
                    <>
                      <div className="flex items-start gap-2">
                        <Checkbox id="return-notice-attach" className="mt-0.5" checked={attachInvoices} onCheckedChange={(checked) => setAttachInvoices(checked === true)} data-testid="checkbox-return-notice-attach" />
                        <Label htmlFor="return-notice-attach" className="font-normal">Attach the {options.returnNotice.invoices.length === 1 ? "invoice" : "invoices"} (PDF)</Label>
                      </div>
                      <div className="flex items-start gap-2">
                        <Checkbox
                          id="return-notice-links"
                          className="mt-0.5"
                          checked={includePayLinks && !options.returnNotice.payLinkBlockedReason}
                          disabled={!!options.returnNotice.payLinkBlockedReason}
                          onCheckedChange={(checked) => setIncludePayLinks(checked === true)}
                          data-testid="checkbox-return-notice-links"
                        />
                        <Label htmlFor="return-notice-links" className="space-y-0.5 font-normal">
                          <span className="block">Include a link to pay each invoice online</span>
                          {options.returnNotice.payLinkBlockedReason ? <span className="block text-xs text-muted-foreground">{options.returnNotice.payLinkBlockedReason}</span> : null}
                        </Label>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null
            ) : options?.attachmentName ? (
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Paperclip className="h-3 w-3" /> {options.attachmentName} is attached{target.kind === "statement" ? "" : " - the ticket as it stands now"}.
              </p>
            ) : target.kind === "paymentReceipt" ? (
              <p className="text-xs text-muted-foreground">The email states the payment as it stands now: the amount, date and method, the invoices it is applied to and what is on account. Nothing is attached.</p>
            ) : target.kind === "refundNotice" ? (
              <p className="text-xs text-muted-foreground">The email states the amount refunded and the original payment. The refund's reason and the invoice are not mentioned. Nothing is attached.</p>
            ) : null}
            {addressProblem ? <p className="text-xs text-destructive" data-testid="text-document-send-address-problem">{addressProblem}</p> : null}
          </div>

          {options?.messages.length ? (
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Already sent</p>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {options.messages.map((message) => (
                  <EmailMessageLine key={message.id} message={message} />
                ))}
              </div>
            </div>
          ) : null}
          </>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={send.isPending} onClick={() => setOpen(false)} data-testid="button-document-send-cancel">Cancel</Button>
            <Button
              type="button"
              disabled={send.isPending || !options || !!options.blockedReason || parsedTo.addresses.length === 0 || !!addressProblem}
              onClick={() => send.mutate()}
              data-testid="button-document-send-confirm"
            >
              <Send className="mr-1 h-4 w-4" /> {send.isPending ? "Queuing..." : "Send"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
