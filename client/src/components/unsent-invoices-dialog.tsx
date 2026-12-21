import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { formatDayKey } from "@/lib/returned-payments";
import { formatCents } from "@shared/money";
import {
  BATCH_EMAIL_MAX_INVOICES,
  UNSENT_INVOICE_SOURCE_LABELS,
  type BatchEmailEnqueueResult,
  type BatchEmailProgress,
  type UnsentInvoiceCount,
  type UnsentInvoiceItem,
  type UnsentInvoiceList,
} from "@shared/email";
import type { Invoice } from "@shared/schema";
import { Send } from "lucide-react";

// Pass 52 (PLAN_ROADMAP_V2.md C6.3d): "Email unsent invoices" on the Invoices
// screen - the door for the invoices nobody sent, above all the nightly
// billing run's (issued with nobody at the keyboard). SEND_INVOICE.
//
// It lists what the SERVER calls unsent - issued, still owed, no Sent stamp -
// with each one's Bill To address. The billing run's invoices start checked;
// a visit's and a fee's are listed unchecked (their own door was there). An
// invoice with no address cannot be emailed and says so - it can be opened,
// or stamped "sent without emailing" for a customer billed on paper. One with
// a message already queued is shown as sending and cannot be picked.
//
// "Email" names invoices only; the server looks at each again, queues one
// message per invoice and answers at once, and this dialog polls the batch
// (the progress of "Email all"). Closing the dialog does not stop the
// messages - they are sent by the server.
//
// A <div>, never a <form> (Pass 40b).

function newBatchKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC 4122 shape from Math.random - the server requires a uuid.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function plural(count: number): string {
  return `${count} invoice${count === 1 ? "" : "s"}`;
}

/** The number on the button (GET /api/invoices/unsent/count, SEND_INVOICE). */
export function useUnsentInvoiceCount(enabled: boolean) {
  return useQuery<UnsentInvoiceCount>({ queryKey: ["/api/invoices/unsent/count"], enabled });
}

export function UnsentInvoicesDialog({
  open,
  onOpenChange,
  onOpenInvoice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenInvoice?: (invoiceId: string) => void;
}) {
  const { toast } = useToast();
  const { data, isLoading, isError, error, refetch } = useQuery<UnsentInvoiceList>({ queryKey: ["/api/invoices/unsent"], enabled: open });
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [batchKey, setBatchKey] = useState("");
  // Set once "Email" is accepted: the dialog shows that batch's progress from then on.
  const [enqueued, setEnqueued] = useState<BatchEmailEnqueueResult | null>(null);

  const items = data?.items ?? [];
  const byId = useMemo(() => new Map(items.map((item) => [item.invoiceId, item])), [items]);

  useEffect(() => {
    if (!open) return;
    setBatchKey(newBatchKey());
    setEnqueued(null);
    void refetch();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // The billing run's invoices start checked (decision 3d); nothing else does.
  useEffect(() => {
    if (!open || enqueued) return;
    setChecked(new Set(items.filter((item) => item.source === "BILLING_RUN" && item.state !== "sending").map((item) => item.invoiceId)));
  }, [open, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = items.filter((item) => checked.has(item.invoiceId) && item.state !== "sending");
  const toEmail = selected.filter((item) => item.state === "ready");
  const tooMany = toEmail.length > BATCH_EMAIL_MAX_INVOICES;
  const noAddressCount = items.filter((item) => item.state === "no_address").length;

  const { data: progress } = useQuery<BatchEmailProgress>({
    queryKey: ["/api/invoices/batch-email", enqueued?.batchKey ?? ""],
    enabled: open && !!enqueued && enqueued.queued > 0,
    refetchInterval: (query) => (query.state.data?.finished ? false : 2000),
  });
  // The messages that went out stamped their invoices Sent.
  useEffect(() => {
    if (progress?.finished) invalidateInvoiceViews();
  }, [progress?.finished]);

  const emailMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/invoices/unsent/email", { batchKey, invoiceIds: toEmail.map((item) => item.invoiceId) });
      return (await response.json()) as BatchEmailEnqueueResult;
    },
    onSuccess: (result) => {
      setEnqueued(result);
      invalidateInvoiceViews();
      if (result.queued === 0) {
        toast({ title: "No invoice was emailed", description: result.skipped[0]?.reason ?? "None of the selected invoices could be emailed.", variant: "destructive" });
      }
    },
    onError: (err: Error) => toast({ title: "Unable to email the invoices", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  // "Mark selected as sent without emailing" (decision 4d): the existing
  // manual stamp, which keeps a copy of each PDF. Nothing is emailed.
  const markMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/invoices/batch-send", { invoiceIds: selected.map((item) => item.invoiceId) });
      return (await response.json()) as Invoice[];
    },
    onSuccess: (stamped) => {
      invalidateInvoiceViews();
      void refetch();
      toast({ title: `${plural(stamped.length)} marked as sent`, description: "Nothing was emailed. Each invoice's History says who marked it." });
    },
    onError: (err: Error) => toast({ title: "Unable to mark the invoices as sent", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const busy = emailMutation.isPending || markMutation.isPending;
  const toggle = (invoiceId: string, next: boolean) => {
    setChecked((prev) => {
      const copy = new Set(prev);
      if (next) copy.add(invoiceId);
      else copy.delete(invoiceId);
      return copy;
    });
  };

  const openLink = (invoiceId: string, label: string) =>
    onOpenInvoice ? (
      <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => onOpenInvoice(invoiceId)} data-testid={`button-unsent-open-${invoiceId}`}>{label}</button>
    ) : (
      <span className="font-medium">{label}</span>
    );

  const describe = (item: UnsentInvoiceItem) => `${item.customerName}${item.locationName ? ` - ${item.locationName}` : ""}`;

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl" data-testid="dialog-unsent-invoices">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-4 w-4" /> Email unsent invoices
            {data?.redirectTo ? <Badge variant="outline" className="border-amber-400 text-xs text-amber-800 dark:text-amber-200" data-testid="badge-unsent-redirect">Test redirect on</Badge> : null}
          </DialogTitle>
          <DialogDescription>
            {enqueued
              ? "The messages are sent by the server, one at a time. Closing this window does not stop them."
              : "Issued invoices that are still owed and were never sent. Each checked invoice is emailed to its Bill To address with its PDF and a pay link, and is marked Sent once the email provider accepts it. The billing run's invoices start checked."}
          </DialogDescription>
        </DialogHeader>

        {enqueued ? (
          <div className="space-y-3">
            <div className="rounded-md border bg-muted/20 p-3 text-sm" data-testid="text-unsent-progress">
              <span className="font-medium">{plural(enqueued.queued)}</span> queued for email
              {progress ? <> - {progress.sent} sent, {progress.failed} failed{progress.finished ? " - finished" : `, ${progress.total - progress.done} still sending`}</> : null}
              {enqueued.skipped.length ? <> - {enqueued.skipped.length} skipped</> : null}
            </div>
            <div className="max-h-[45vh] space-y-1 overflow-y-auto">
              {(progress?.items ?? []).map((item) => (
                <div key={item.messageId} className="rounded-md border px-2 py-1.5 text-sm" data-testid={`unsent-progress-item-${item.invoiceId}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {item.invoiceId ? openLink(item.invoiceId, item.invoiceNumber ?? "Invoice") : <span className="font-medium">{item.invoiceNumber}</span>}
                      <span className="text-muted-foreground"> to {item.to.join(", ")}</span>
                    </span>
                    <span className={item.state === "failed" ? "shrink-0 text-destructive" : item.state === "sent" ? "shrink-0 text-emerald-700 dark:text-emerald-400" : "shrink-0 text-muted-foreground"} data-testid={`unsent-progress-state-${item.invoiceId}`}>
                      {item.state === "failed" ? "Failed" : item.state === "sent" ? "Sent" : "Sending..."}
                    </span>
                  </div>
                  {item.state === "failed" && item.message ? <p className="text-xs text-destructive">{item.message}</p> : null}
                </div>
              ))}
            </div>
            {enqueued.skipped.length > 0 ? (
              <div className="space-y-1" data-testid="unsent-not-queued">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Not emailed</p>
                {enqueued.skipped.map((row) => (
                  <div key={row.invoiceId} className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
                    {row.invoiceNumber ? <span className="font-medium">{row.invoiceNumber}: </span> : null}{row.reason}
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="button-unsent-close">Close</Button>
            </div>
          </div>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading the unsent invoices...</p>
        ) : isError || !data ? (
          <p className="text-sm text-destructive" data-testid="text-unsent-error">{error ? getApiErrorMessage(error as Error) : "Unable to load the unsent invoices."}</p>
        ) : (
          <div className="space-y-3">
            {!data.providerConfigured ? (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-unsent-no-provider">
                No email provider is connected - connect one under Settings -&gt; Email. An invoice can still be marked as sent without emailing.
              </p>
            ) : null}
            {data.redirectTo ? (
              <p className="text-xs text-amber-800 dark:text-amber-200" data-testid="text-unsent-redirect">Test redirect: every message goes to {data.redirectTo} instead of the address shown.</p>
            ) : null}
            {items.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground" data-testid="text-unsent-empty">Every issued invoice with a balance has been sent.</p>
            ) : (
              <>
                <div className="rounded-md border bg-muted/20 p-3 text-sm" data-testid="text-unsent-summary">
                  <span className="font-medium">{selected.length} of {items.length}</span> selected
                  {noAddressCount > 0 ? <span className="text-muted-foreground"> - {noAddressCount} with no email address</span> : null}
                </div>
                <div className="max-h-[45vh] space-y-1 overflow-y-auto">
                  {items.map((item) => {
                    const sending = item.state === "sending";
                    return (
                      <div key={item.invoiceId} className="flex items-start gap-2 rounded-md border px-2 py-1.5 text-sm" data-testid={`unsent-item-${item.invoiceId}`}>
                        <Checkbox
                          id={`unsent-${item.invoiceId}`}
                          className="mt-0.5"
                          checked={!sending && checked.has(item.invoiceId)}
                          disabled={sending || busy}
                          onCheckedChange={(next) => toggle(item.invoiceId, next === true)}
                          data-testid={`checkbox-unsent-${item.invoiceId}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-3">
                            <span className="min-w-0 truncate">
                              {openLink(item.invoiceId, item.invoiceNumber)}
                              <span className="text-muted-foreground"> - {describe(item)}</span>
                            </span>
                            <span className="shrink-0 font-medium">{formatCents(item.balanceDueCents)}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {UNSENT_INVOICE_SOURCE_LABELS[item.source]} - issued {formatDayKey(item.issuedOn)}
                            {item.to ? ` - to ${item.to}` : ""}
                          </p>
                          {sending ? (
                            <p className="text-xs text-muted-foreground" data-testid={`text-unsent-sending-${item.invoiceId}`}>Sending... an email is already queued for it.</p>
                          ) : item.state === "no_address" ? (
                            <p className="text-xs text-amber-800 dark:text-amber-200" data-testid={`text-unsent-no-address-${item.invoiceId}`}>
                              No email address on file - it cannot be emailed from here. Add a billing email, a primary contact's email or the customer's email, send it from the invoice, or mark it as sent.
                            </p>
                          ) : null}
                          {item.lastFailure ? (
                            <p className="text-xs text-destructive" data-testid={`text-unsent-failed-${item.invoiceId}`}>Last email failed: {item.lastFailure}</p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {tooMany ? (
                  <p className="text-xs text-destructive">At most {BATCH_EMAIL_MAX_INVOICES} invoices can be emailed in one press - uncheck some and send the rest afterwards.</p>
                ) : null}
                {selected.length > toEmail.length ? (
                  <p className="text-xs text-muted-foreground" data-testid="text-unsent-selected-no-address">
                    {plural(selected.length - toEmail.length)} selected with no address will not be emailed.
                  </p>
                ) : null}
              </>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => markMutation.mutate()}
                disabled={selected.length === 0 || busy}
                title="For invoices delivered on paper or another way. Stamps each selected invoice Sent and keeps a copy of its PDF; nothing is emailed."
                data-testid="button-unsent-mark-sent"
              >
                {markMutation.isPending ? "Marking..." : `Mark ${selected.length} as sent without emailing`}
              </Button>
              <Button
                type="button"
                onClick={() => emailMutation.mutate()}
                disabled={!data.providerConfigured || toEmail.length === 0 || tooMany || !batchKey || busy}
                title={!data.providerConfigured ? "No email provider is connected - connect one under Settings -> Email." : undefined}
                data-testid="button-unsent-email"
              >
                <Send className="mr-1 h-4 w-4" /> {emailMutation.isPending ? "Queuing..." : `Email ${plural(toEmail.length)}`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
