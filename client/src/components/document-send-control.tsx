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
import { EmailMessageLine } from "@/components/invoice-send-control";
import { can, PERMISSIONS } from "@shared/permissions";
import {
  EMAIL_MAX_RECIPIENTS,
  EMAIL_NOTE_MAX,
  describeEmailMessageStatus,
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

export type DocumentSendTarget =
  | { kind: "statement"; statementId: string }
  | { kind: "serviceReport"; serviceRecordId: string };

function optionsKey(target: DocumentSendTarget): string[] {
  return target.kind === "statement"
    ? ["/api/statements", target.statementId, "email-options"]
    : ["/api/service-records", target.serviceRecordId, "report-email-options"];
}

function sendUrl(target: DocumentSendTarget): string {
  return target.kind === "statement" ? `/api/statements/${target.statementId}/email` : `/api/service-records/${target.serviceRecordId}/report-email`;
}

function useCanSend(): boolean {
  const { user } = useAuth();
  return can(user?.role ?? "", PERMISSIONS.SEND_INVOICE);
}

function useDocumentEmailOptions(target: DocumentSendTarget, enabled: boolean) {
  return useQuery<DocumentEmailOptions>({
    queryKey: optionsKey(target),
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
  const to = message.to.join(", ");
  if (message.status === "QUEUED") return `sending to ${to}...`;
  if (emailMessageHasProblem(message.status)) return `email to ${to} ${describeEmailMessageStatus(message.status).toLowerCase()}`;
  return `emailed to ${to} on ${formatDay(message.sentAt ?? message.createdAt)}`;
}

export function DocumentEmailSentLine({ target, prefix = " - " }: { target: DocumentSendTarget; prefix?: string }) {
  const canSend = useCanSend();
  const { data: options } = useDocumentEmailOptions(target, canSend);
  const latest = options?.messages[0];
  const text = describeLatestDocumentEmail(latest);
  if (!canSend || !text || !latest) return null;
  return (
    <span className={emailMessageHasProblem(latest.status) ? "font-medium text-destructive" : undefined} title={latest.failureMessage ?? undefined} data-testid="text-document-email-latest">
      {prefix}
      {text}
    </span>
  );
}

export function DocumentSendControl({ target, compact = false }: { target: DocumentSendTarget; compact?: boolean }) {
  const { toast } = useToast();
  const canSend = useCanSend();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [note, setNote] = useState("");
  const [ccPayer, setCcPayer] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const queryKey = optionsKey(target);
  const { data: options } = useDocumentEmailOptions(target, canSend);

  const queuedCount = options?.messages.filter((message) => message.status === "QUEUED").length ?? 0;
  const lastQueued = useRef(0);
  useEffect(() => {
    // A message left the queue: History has a new row.
    if (queuedCount < lastQueued.current) invalidateAuditViews();
    lastQueued.current = queuedCount;
  }, [queuedCount]);

  const isStatement = target.kind === "statement";
  const noun = isStatement ? "statement" : "service report";

  const openDialog = () => {
    setTo(options?.defaultTo.address ?? "");
    setCc("");
    setNote("");
    setCcPayer(false);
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
      (await apiRequest("POST", sendUrl(target), {
        to: parsedTo.addresses,
        cc: ccAddresses,
        note: note.trim() || null,
        idempotencyKey: requestKey,
      })).json() as Promise<EmailMessageInfo>,
    onSuccess: (message) => {
      queryClient.invalidateQueries({ queryKey });
      setOpen(false);
      toast({ title: `The ${noun} is queued for email`, description: `To ${message.to.join(", ")}. A failure shows beside the Send button.` });
    },
    onError: (err: Error) => toast({ title: `The ${noun} was not emailed`, description: getApiErrorMessage(err), variant: "destructive" }),
  });

  if (!canSend) return null;

  const latest = options?.messages[0];
  const hasHistory = (options?.messages.length ?? 0) > 0;
  const label = hasHistory ? "Send again" : "Send";
  const testId = isStatement ? target.statementId : target.serviceRecordId;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className={compact ? "h-6 gap-1 px-2 text-xs" : "gap-1"}
        onClick={openDialog}
        title={`Email the ${noun} PDF to the customer`}
        data-testid={`button-send-${target.kind}-${testId}`}
      >
        <Send className="h-3 w-3" />
        {label}
      </Button>
      {latest && latest.status === "QUEUED" ? (
        <span className="text-xs text-muted-foreground" data-testid={`text-document-email-state-${testId}`}>Sending...</span>
      ) : latest && emailMessageHasProblem(latest.status) ? (
        <span className="text-xs font-medium text-destructive" title={latest.failureMessage ?? undefined} data-testid={`text-document-email-state-${testId}`}>
          Email {describeEmailMessageStatus(latest.status).toLowerCase()}
        </span>
      ) : null}

      <Dialog open={open} onOpenChange={(next) => !send.isPending && setOpen(next)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" data-testid="dialog-document-send">
          <DialogHeader>
            <DialogTitle>Send {options?.documentLabel ? options.documentLabel.charAt(0).toLowerCase() + options.documentLabel.slice(1) : `the ${noun}`} to the customer</DialogTitle>
            <DialogDescription>
              {options?.fromLabel
                ? `Emailed from ${options.fromLabel}${options.replyTo ? `; replies go to ${options.replyTo}` : ""}. Nothing is stamped on the ${noun}: the list below is the record of what was sent.`
                : `Emails the ${noun} PDF to the customer.`}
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

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="document-send-to">To</Label>
              <Input id="document-send-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@example.com - separate several with commas" autoComplete="off" data-testid="input-document-send-to" />
              <p className="text-xs text-muted-foreground" data-testid="text-document-send-to-source">
                {!options
                  ? "Checking..."
                  : options.defaultTo.address
                    ? `${options.defaultTo.sourceLabel}. A change here is for this message only.`
                    : isStatement
                      ? "No email address is on file for this statement's Bill To - type one. To keep it, add a billing email to the billing profile."
                      : "No email address is on file for the service location's primary contact or the customer - type one."}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="document-send-cc">CC (optional)</Label>
              <Input id="document-send-cc" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="Copies - separate several with commas" autoComplete="off" data-testid="input-document-send-cc" />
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
            {options ? (
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Paperclip className="h-3 w-3" /> {options.attachmentName} is attached{isStatement ? "" : " - the ticket as it stands now"}.
              </p>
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

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={send.isPending} onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              type="button"
              disabled={send.isPending || !options || !!options.blockedReason || parsedTo.addresses.length === 0 || !!addressProblem}
              onClick={() => send.mutate()}
              data-testid="button-document-send-confirm"
            >
              <Send className="mr-1 h-4 w-4" /> {send.isPending ? "Queuing..." : "Send email"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
