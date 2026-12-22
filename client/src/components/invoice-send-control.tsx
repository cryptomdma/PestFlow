import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import {
  EMAIL_MAX_RECIPIENTS,
  EMAIL_NOTE_MAX,
  describeEmailMessageStatus,
  describeEmailRecipients,
  emailMessageHasProblem,
  parseEmailAddressList,
  type EmailMessageCopy,
  type EmailMessageInfo,
  type InvoiceEmailOptions,
} from "@shared/email";
import type { Invoice } from "@shared/schema";
import { ChevronDown, ChevronUp, Paperclip, Send } from "lucide-react";

// Pass 46 (PLAN_ROADMAP_V2.md C6.3): "Send" in the invoice modal's HEADER,
// beside Pay link (owner, decision 5a - the footer lost its Mark Sent button
// and gained nothing). The dialog emails the invoice: To (the server's
// default recipient, editable for this message only), CC, an optional note,
// and whether the message carries a pay link. The PDF is always attached -
// the invoice as it stands when the message is sent, a copy of which is
// kept once (Pass 50, C6.3h): each message that left, and the manual stamp,
// offers "Open copy". Send writes the message QUEUED and answers at once; the outbox
// worker sends it, and the invoice is stamped Sent when the vendor accepts
// it - so this component polls while anything is queued. Underneath: what
// was already sent for this invoice and what became of it, and "Mark as
// sent without emailing" for an invoice delivered on paper or by hand.
// The caller renders this only for a role holding SEND_INVOICE on an issued
// invoice.
//
// Pass 55 (owner, 2026-12-22): the dialog opens MINIMIZED - the title, one
// "To" line, Cancel and Send - with "Details" to expand it to the fields,
// the list of what was sent and "Mark as sent without emailing". It opens
// expanded only when there is no address on file (To has to be typed), and
// never remembers having been expanded. The same pass adds the office's copy
// (C6.3i part 2): a line saying who is copied, and "copied to the office" on
// each message that was.

function formatWhen(value: string | Date | null): string {
  return value ? new Date(value).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
}

function newRequestKey(): string {
  return crypto.randomUUID();
}

export function EmailMessageLine({ message, showInvoice = false }: { message: EmailMessageInfo; showInvoice?: boolean }) {
  const problem = emailMessageHasProblem(message.status);
  return (
    <div className="rounded-md border px-2 py-1.5 text-xs" data-testid={`row-email-message-${message.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <span className="min-w-0 break-all">
          {/* Pass 47: the org-wide list names what each message carried - an invoice's number, a statement, a service report. */}
          {showInvoice && (message.aboutLabel ?? message.invoiceNumber) ? <span className="font-medium">{message.aboutLabel ?? message.invoiceNumber} · </span> : null}
          To {describeEmailRecipients(message) || "nobody"}
          {message.cc.length ? <span className="text-muted-foreground"> · CC {message.cc.join(", ")}</span> : null}
        </span>
        <span className={problem ? "shrink-0 font-medium text-destructive" : "shrink-0 font-medium"} data-testid={`text-email-message-status-${message.id}`}>
          {describeEmailMessageStatus(message.status)}
        </span>
      </div>
      <p className="text-muted-foreground">
        {formatWhen(message.sentAt ?? message.createdAt)}
        {message.sentByLabel ? ` · ${message.sentByLabel}` : ""}
        {message.payLinkIncluded ? " · with a pay link" : ""}
        {message.redirectedTo ? ` · test redirect: went to ${message.redirectedTo}` : ""}
        {/* Pass 55: the office's BCC. Under the test redirect nothing was copied - the row only records who would have been. */}
        {message.officeCopy?.length && !message.redirectedTo ? (
          <span title={message.officeCopy.join(", ")} data-testid={`text-email-message-office-copy-${message.id}`}> · copied to the office</span>
        ) : null}
      </p>
      {message.failureMessage ? <p className={problem ? "text-destructive" : "text-muted-foreground"}>{message.failureMessage}</p> : null}
      <InvoiceCopyLinks copies={message.copies ?? []} testId={`link-email-message-copy-${message.id}`} />
    </div>
  );
}

/** Pass 55: "A copy goes to the office (a@b.com)" - who is copied on the message being written, less anyone already typed as To or CC. Nothing under the test redirect, which sends no copy. */
export function OfficeCopyLine({ officeCopy, typed, redirected, testId }: { officeCopy: string[] | undefined; typed: string[]; redirected: boolean; testId: string }) {
  const copied = redirected ? [] : (officeCopy ?? []).filter((address) => !typed.includes(address));
  if (!copied.length) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid={testId}>
      A copy goes to the office ({copied.join(", ")}).
    </p>
  );
}

/** Pass 55: the marker that expands a minimized Send dialog, and folds it again. */
export function SendDetailsToggle({ expanded, onToggle, testId }: { expanded: boolean; onToggle: () => void; testId: string }) {
  return (
    <button
      type="button"
      className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
      onClick={onToggle}
      aria-expanded={expanded}
      data-testid={testId}
    >
      {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      {expanded ? "Hide details" : "Details"}
    </button>
  );
}

/** Pass 50 (C6.3h, decision 5): the kept copy - the PDF exactly as it went to the customer - in a new tab. */
export function InvoiceCopyLinks({ copies, testId }: { copies: EmailMessageCopy[]; testId: string }) {
  if (!copies.length) return null;
  return (
    <p className="flex flex-wrap gap-x-3">
      {copies.map((copy) => (
        <a
          key={copy.documentId}
          href={`/api/invoices/${copy.invoiceId}/copies/${copy.documentId}`}
          target="_blank"
          rel="noopener"
          className="text-primary underline underline-offset-2"
          title="The PDF exactly as it was sent"
          data-testid={`${testId}-${copy.documentId}`}
        >
          {copies.length > 1 ? `Open copy (${copy.invoiceNumber})` : "Open copy"}
        </a>
      ))}
    </p>
  );
}

export function InvoiceSendControl({ invoice }: { invoice: Pick<Invoice, "id" | "invoiceNumber" | "sentAt"> }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [note, setNote] = useState("");
  const [includePayLink, setIncludePayLink] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const queryKey = ["/api/invoices", invoice.id, "email-options"];
  const { data: options } = useQuery<InvoiceEmailOptions>({
    queryKey,
    // While a message is queued the worker is about to send it: read its state back.
    refetchInterval: (query) => (query.state.data?.messages.some((message) => message.status === "QUEUED") ? 2000 : false),
  });

  const queuedCount = options?.messages.filter((message) => message.status === "QUEUED").length ?? 0;
  const lastQueued = useRef(0);
  useEffect(() => {
    // A message left the queue: the invoice may have been stamped Sent, and History has a new row.
    if (queuedCount < lastQueued.current) invalidateInvoiceViews();
    lastQueued.current = queuedCount;
  }, [queuedCount]);

  const openDialog = () => {
    setTo(options?.defaultTo.address ?? "");
    setCc("");
    setNote("");
    setIncludePayLink(true);
    // Minimized, unless To has to be typed.
    setExpanded(!options?.defaultTo.address);
    setRequestKey(newRequestKey());
    setOpen(true);
  };

  const parsedTo = parseEmailAddressList(to);
  const parsedCc = parseEmailAddressList(cc);
  const tooMany = parsedTo.addresses.length + parsedCc.addresses.length > EMAIL_MAX_RECIPIENTS;
  const addressProblem = parsedTo.invalid.length
    ? `Not an email address: ${parsedTo.invalid.join(", ")}`
    : parsedCc.invalid.length
      ? `Not an email address (CC): ${parsedCc.invalid.join(", ")}`
      : tooMany
        ? `A message takes at most ${EMAIL_MAX_RECIPIENTS} addresses.`
        : null;

  const send = useMutation({
    mutationFn: async () =>
      (await apiRequest("POST", `/api/invoices/${invoice.id}/email`, {
        to: parsedTo.addresses,
        cc: parsedCc.addresses,
        note: note.trim() || null,
        includePayLink: includePayLink && !options?.payLinkBlockedReason,
        idempotencyKey: requestKey,
      })).json() as Promise<EmailMessageInfo>,
    onSuccess: (message) => {
      invalidateInvoiceViews();
      setOpen(false);
      toast({ title: `Invoice ${invoice.invoiceNumber} queued for email`, description: `To ${message.to.join(", ")}. It is marked Sent once the email provider accepts it; a failure shows beside the Send button.` });
    },
    onError: (err: Error) => toast({ title: "The invoice was not emailed", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const markSent = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/invoices/batch-send", { invoiceIds: [invoice.id] })).json() as Promise<Invoice[]>,
    onSuccess: (sent) => {
      invalidateInvoiceViews();
      if (sent.length === 0) {
        toast({ title: `${invoice.invoiceNumber} was not marked sent`, description: "Only an issued invoice can be marked sent - not a draft or a voided one.", variant: "destructive" });
        return;
      }
      setOpen(false);
      toast({ title: `Invoice ${invoice.invoiceNumber} marked sent`, description: "Nothing was emailed. A copy of the PDF as it stands now was kept." });
    },
    onError: (err: Error) => toast({ title: "Unable to mark the invoice sent", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const latest = options?.messages[0];
  const busy = send.isPending || markSent.isPending;
  const hasHistory = !!invoice.sentAt || (options?.messages.length ?? 0) > 0;

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="h-6 gap-1 px-2 text-xs" onClick={openDialog} data-testid="button-invoice-send">
        <Send className="h-3.5 w-3.5" />
        {hasHistory ? "Send again" : "Send"}
      </Button>
      {latest && latest.status === "QUEUED" ? (
        <span className="text-xs text-muted-foreground" data-testid="text-invoice-email-state">Sending...</span>
      ) : latest && emailMessageHasProblem(latest.status) ? (
        <span className="text-xs font-medium text-destructive" title={latest.failureMessage ?? undefined} data-testid="text-invoice-email-state">
          Email {describeEmailMessageStatus(latest.status).toLowerCase()}
        </span>
      ) : null}

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className={`max-h-[90vh] overflow-y-auto ${expanded ? "sm:max-w-lg" : "sm:max-w-md"}`} data-testid="dialog-invoice-send">
          <DialogHeader>
            <DialogTitle>Send invoice {invoice.invoiceNumber} to the customer</DialogTitle>
            <DialogDescription className={expanded ? undefined : "sr-only"}>
              {options?.fromLabel
                ? `Emailed from ${options.fromLabel}${options.replyTo ? `; replies go to ${options.replyTo}` : ""}. The invoice is marked Sent when the email provider accepts the message.`
                : "Emails the invoice PDF to the customer."}
            </DialogDescription>
          </DialogHeader>

          {options?.blockedReason ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-invoice-send-blocked">
              {options.blockedReason}
            </p>
          ) : null}
          {options?.redirectTo ? (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-invoice-send-redirect">
              Test redirect is on: this message will go to {options.redirectTo}, not to the addresses below (Settings -&gt; Email).
            </p>
          ) : null}

          {!expanded ? (
            <div className="space-y-1" data-testid="block-invoice-send-summary">
              <p className="break-all text-sm" data-testid="text-invoice-send-summary-to">
                <span className="text-muted-foreground">To </span>
                {parsedTo.addresses.length ? parsedTo.addresses.join(", ") : "nobody yet - open Details to type an address"}
                {parsedCc.addresses.length ? <span className="text-muted-foreground"> · CC {parsedCc.addresses.join(", ")}</span> : null}
              </p>
              <OfficeCopyLine officeCopy={options?.officeCopy} typed={[...parsedTo.addresses, ...parsedCc.addresses]} redirected={!!options?.redirectTo} testId="text-invoice-send-office-copy" />
              {addressProblem ? <p className="text-xs text-destructive" data-testid="text-invoice-send-address-problem">{addressProblem}</p> : null}
            </div>
          ) : null}
          <SendDetailsToggle expanded={expanded} onToggle={() => setExpanded((current) => !current)} testId="button-invoice-send-details" />

          {expanded ? (
          <>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="invoice-send-to">To</Label>
              <Input id="invoice-send-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com - separate several with commas" autoComplete="off" data-testid="input-invoice-send-to" />
              <p className="text-xs text-muted-foreground" data-testid="text-invoice-send-to-source">
                {!options
                  ? "Checking..."
                  : options.defaultTo.address
                    ? `${options.defaultTo.sourceLabel}. A change here is for this message only.`
                    : "No email address is on file for this invoice's Bill To - type one. To keep it, add a billing email to the billing profile."}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invoice-send-cc">CC (optional)</Label>
              <Input id="invoice-send-cc" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="Copies - separate several with commas" autoComplete="off" data-testid="input-invoice-send-cc" />
              <OfficeCopyLine officeCopy={options?.officeCopy} typed={[...parsedTo.addresses, ...parsedCc.addresses]} redirected={!!options?.redirectTo} testId="text-invoice-send-office-copy" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invoice-send-note">Add a note (optional)</Label>
              <Textarea id="invoice-send-note" rows={3} maxLength={EMAIL_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Printed above the invoice details in the email" data-testid="input-invoice-send-note" />
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="invoice-send-pay-link"
                className="mt-0.5"
                checked={includePayLink && !options?.payLinkBlockedReason}
                disabled={!!options?.payLinkBlockedReason}
                onCheckedChange={(checked) => setIncludePayLink(checked === true)}
                data-testid="checkbox-invoice-send-pay-link"
              />
              <Label htmlFor="invoice-send-pay-link" className="space-y-0.5 font-normal">
                <span className="block font-medium text-foreground">Include a pay link</span>
                <span className="block text-xs text-muted-foreground" data-testid="text-invoice-send-pay-link">
                  {options?.payLinkBlockedReason
                    ? `No pay link in this message: ${options.payLinkBlockedReason}`
                    : "A new link to the page where the customer pays what is left of this invoice by card."}
                </span>
              </Label>
            </div>
            {options?.subject ? (
              <p className="text-xs text-muted-foreground" data-testid="text-invoice-send-subject">Subject: {options.subject}</p>
            ) : null}
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Paperclip className="h-3 w-3" /> invoice-{invoice.invoiceNumber}.pdf is attached.
            </p>
            {addressProblem ? <p className="text-xs text-destructive" data-testid="text-invoice-send-address-problem">{addressProblem}</p> : null}
          </div>

          {options?.messages.length || options?.markedSent ? (
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Already sent</p>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {options.messages.map((message) => (
                  <EmailMessageLine key={message.id} message={message} />
                ))}
                {options.markedSent ? (
                  <div className="rounded-md border px-2 py-1.5 text-xs" data-testid="row-invoice-marked-sent">
                    <span>Marked sent without emailing</span>
                    <p className="text-muted-foreground">
                      {formatWhen(options.markedSent.at)}
                      {options.markedSent.byLabel ? ` · ${options.markedSent.byLabel}` : ""}
                    </p>
                    <InvoiceCopyLinks copies={options.markedSent.copy ? [options.markedSent.copy] : []} testId="link-invoice-marked-sent-copy" />
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Pass 55: off the footer, which now holds Cancel and Send only. */}
          {!invoice.sentAt ? (
            <div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={busy}
                onClick={() => markSent.mutate()}
                title="For an invoice delivered on paper or by hand: stamps it Sent and keeps a copy of its PDF as it stands now. Nothing is emailed."
                data-testid="button-invoice-mark-sent"
              >
                {markSent.isPending ? "Marking..." : "Mark as sent without emailing"}
              </Button>
            </div>
          ) : null}
          </>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)} data-testid="button-invoice-send-cancel">Cancel</Button>
            <Button
              type="button"
              disabled={busy || !options || !!options.blockedReason || parsedTo.addresses.length === 0 || !!addressProblem}
              onClick={() => send.mutate()}
              data-testid="button-invoice-send-confirm"
            >
              <Send className="mr-1 h-4 w-4" /> {send.isPending ? "Queuing..." : "Send"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
