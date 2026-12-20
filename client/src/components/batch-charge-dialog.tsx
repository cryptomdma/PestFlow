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
import { describeStoredPaymentMethod } from "@shared/payment-methods";
import {
  BATCH_CHARGE_MAX_INVOICES,
  BATCH_CHARGE_STATE_LABELS,
  CHARGE_CARD_SOURCE_LABELS,
  type AutoChargeCandidate,
  type AutoChargeCandidates,
  type BatchChargeEnqueueResult,
  type BatchChargeItemState,
  type BatchChargeProgress,
} from "@shared/auto-charge";
import { CreditCard } from "lucide-react";

// Pass 42 (PLAN_ROADMAP_V2.md C6.2b; B19 "auto-process with a confirmation"):
// the batch card charge. One dialog, two doors - the Batch Invoice result
// view (limited to the invoices that batch just generated) and "Charge cards
// on file" on the Invoices screen (every open invoice with auto-charge on).
//
// It lists what the SERVER resolved - the invoice, the card and where it came
// from (the agreement's, the billing profile's, the account default), and the
// amount (what the invoice can still take, never more; not editable here) -
// with a checkbox per row, all checked except an invoice whose last card
// charge was declined. Confirm names invoices only; the server re-resolves
// each, queues one job per invoice and answers at once, and this dialog polls
// the progress. A decline never stops the rest. Closing the dialog does not
// stop the charges - they run on the server.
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

const STATE_CLASSES: Record<BatchChargeItemState, string> = {
  queued: "text-muted-foreground",
  processing: "text-muted-foreground",
  captured: "text-emerald-700 dark:text-emerald-400",
  failed: "text-destructive",
  pending: "text-amber-700 dark:text-amber-400",
  skipped: "text-amber-700 dark:text-amber-400",
  error: "text-destructive",
};

/** The candidates the prompt would list (GET /api/invoices/auto-charge-candidates, CHARGE_CARD) - also what the two buttons count. */
export function useAutoChargeCandidates(enabled: boolean) {
  return useQuery<AutoChargeCandidates>({ queryKey: ["/api/invoices/auto-charge-candidates"], enabled });
}

export function BatchChargeDialog({
  open,
  onOpenChange,
  invoiceIds,
  onOpenInvoice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Limit the list to these invoices (the batch just generated); omitted = every open auto-charge invoice. */
  invoiceIds?: string[];
  onOpenInvoice?: (invoiceId: string) => void;
}) {
  const { toast } = useToast();
  const { data, isLoading, isError, error, refetch } = useAutoChargeCandidates(open);
  const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
  const [batchKey, setBatchKey] = useState("");
  // Set once the confirmation is accepted: the dialog shows progress from then on.
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [enqueued, setEnqueued] = useState<BatchChargeEnqueueResult | null>(null);

  const candidates = useMemo<AutoChargeCandidate[]>(() => {
    const all = data?.candidates ?? [];
    if (!invoiceIds) return all;
    const wanted = new Set(invoiceIds);
    return all.filter((candidate) => wanted.has(candidate.invoiceId));
  }, [data, invoiceIds]);

  useEffect(() => {
    if (!open) return;
    setBatchKey(newBatchKey());
    setRunningKey(null);
    setEnqueued(null);
    void refetch();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // A declined invoice is listed but starts unchecked (owner, decision 3d); so
  // does one a returned check reopened (Pass 49, decision 2e).
  useEffect(() => {
    if (!open || runningKey) return;
    setUnchecked(new Set(candidates.filter((candidate) => candidate.lastDecline || candidate.lastReturn).map((candidate) => candidate.invoiceId)));
  }, [open, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = candidates.filter((candidate) => !unchecked.has(candidate.invoiceId));
  const selectedCents = selected.reduce((sum, candidate) => sum + candidate.amountCents, 0);
  const tooMany = selected.length > BATCH_CHARGE_MAX_INVOICES;

  const { data: progress } = useQuery<BatchChargeProgress>({
    queryKey: ["/api/invoices/batch-charge", runningKey ?? ""],
    enabled: open && !!runningKey,
    refetchInterval: (query) => (query.state.data?.finished ? false : 1500),
  });

  // When the run finishes, every invoice / payment view is stale.
  useEffect(() => {
    if (progress?.finished) {
      invalidateInvoiceViews();
    }
  }, [progress?.finished]);

  const confirmMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/invoices/batch-charge", { batchKey, invoiceIds: selected.map((candidate) => candidate.invoiceId) });
      return (await response.json()) as BatchChargeEnqueueResult;
    },
    onSuccess: (result) => {
      setEnqueued(result);
      if (result.queued > 0) {
        setRunningKey(result.batchKey);
      } else {
        toast({ title: "Nothing was charged", description: result.skipped[0]?.reason ?? "No invoice in the list could be charged.", variant: "destructive" });
        void refetch();
        setBatchKey(newBatchKey());
      }
    },
    onError: (err: Error) => toast({ title: "Unable to charge the cards", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const toggle = (invoiceId: string, checked: boolean) => {
    setUnchecked((prev) => {
      const next = new Set(prev);
      if (checked) next.delete(invoiceId);
      else next.add(invoiceId);
      return next;
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !confirmMutation.isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl" data-testid="dialog-batch-charge">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4" /> Charge cards on file
            {data?.providerMode === "test" ? <Badge variant="outline" className="text-xs" data-testid="badge-batch-charge-test-mode">Test mode</Badge> : null}
          </DialogTitle>
          <DialogDescription>
            {runningKey
              ? "The charges run on the server, one invoice at a time. Closing this window does not stop them."
              : "Invoices with auto-charge on - their billing profile's instruction when they were issued, or an agreement that names its own card. Each checked invoice is charged to the card shown for what it can still take. An approved charge counts at once; a decline leaves the invoice open and does not stop the rest."}
          </DialogDescription>
        </DialogHeader>

        {runningKey ? (
          <div className="space-y-3">
            <div className="rounded-md border bg-muted/20 p-3 text-sm" data-testid="text-batch-charge-progress">
              {progress ? (
                <>
                  <span className="font-medium">{progress.done} of {progress.total}</span> answered - <span className="font-medium">{progress.captured}</span> charged ({formatCents(progress.capturedCents)})
                  {progress.failed > 0 ? <>, <span className="font-medium text-destructive">{progress.failed} declined</span></> : null}
                  {progress.finished ? <span className="font-medium"> - finished</span> : <span className="text-muted-foreground"> - working...</span>}
                </>
              ) : (
                <span className="text-muted-foreground">Starting...</span>
              )}
            </div>
            <div className="max-h-[45vh] space-y-1 overflow-y-auto">
              {(progress?.items ?? []).map((item) => (
                <div key={item.invoiceId} className="rounded-md border px-2 py-1.5 text-sm" data-testid={`batch-charge-item-${item.invoiceId}`}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate">
                      {onOpenInvoice ? (
                        <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => onOpenInvoice(item.invoiceId)}>{item.invoiceNumber}</button>
                      ) : (
                        <span className="font-medium">{item.invoiceNumber}</span>
                      )}
                      <span className="text-muted-foreground"> - {item.customerName} - {item.cardLabel}</span>
                    </span>
                    <span className="shrink-0">
                      <span className="font-medium">{formatCents(item.amountCents)}</span>{" "}
                      <span className={STATE_CLASSES[item.state]} data-testid={`batch-charge-state-${item.invoiceId}`}>{BATCH_CHARGE_STATE_LABELS[item.state]}</span>
                    </span>
                  </div>
                  {item.message ? <p className={`text-xs ${STATE_CLASSES[item.state]}`}>{item.message}</p> : null}
                </div>
              ))}
            </div>
            {enqueued && enqueued.skipped.length > 0 ? (
              <div className="space-y-1" data-testid="batch-charge-not-queued">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Not queued</p>
                {enqueued.skipped.map((row) => (
                  <div key={row.invoiceId} className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
                    {row.invoiceNumber ? <span className="font-medium">{row.invoiceNumber}: </span> : null}{row.reason}
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="button-batch-charge-close">Close</Button>
            </div>
          </div>
        ) : isLoading ? (
          <p className="text-sm text-muted-foreground">Loading the invoices to charge...</p>
        ) : isError || !data ? (
          <p className="text-sm text-destructive" data-testid="text-batch-charge-error">{error ? getApiErrorMessage(error as Error) : "Unable to load the invoices to charge."}</p>
        ) : (
          <div className="space-y-3">
            {data.blockedReason ? (
              <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="text-batch-charge-blocked">{data.blockedReason}</p>
            ) : null}
            {!data.blockedReason && candidates.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground" data-testid="text-batch-charge-empty">
                {invoiceIds
                  ? "None of these invoices has auto-charge on with a card on file and a balance."
                  : "No open invoice has auto-charge on with a card on file and a balance."}
                {data.inFlight > 0 ? ` ${data.inFlight} already have a charge queued or in flight.` : ""}
              </p>
            ) : null}
            {candidates.length > 0 ? (
              <>
                <div className="rounded-md border bg-muted/20 p-3 text-sm" data-testid="text-batch-charge-summary">
                  <span className="font-medium">{selected.length} of {candidates.length}</span> selected, <span className="font-medium">{formatCents(selectedCents)}</span> to charge
                </div>
                <div className="max-h-[45vh] space-y-1 overflow-y-auto">
                  {candidates.map((candidate) => {
                    const checked = !unchecked.has(candidate.invoiceId);
                    return (
                      <div key={candidate.invoiceId} className="flex items-start gap-2 rounded-md border px-2 py-1.5 text-sm" data-testid={`batch-charge-candidate-${candidate.invoiceId}`}>
                        <Checkbox
                          id={`batch-charge-${candidate.invoiceId}`}
                          className="mt-0.5"
                          checked={checked}
                          onCheckedChange={(next) => toggle(candidate.invoiceId, next === true)}
                          data-testid={`checkbox-batch-charge-${candidate.invoiceId}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-3">
                            <label htmlFor={`batch-charge-${candidate.invoiceId}`} className="min-w-0 truncate">
                              <span className="font-medium">{candidate.invoiceNumber}</span>
                              <span className="text-muted-foreground"> - {candidate.customerName}{candidate.locationName ? ` - ${candidate.locationName}` : ""}</span>
                            </label>
                            <span className="shrink-0 font-medium">{formatCents(candidate.amountCents)}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {describeStoredPaymentMethod(candidate.card)} - {CHARGE_CARD_SOURCE_LABELS[candidate.cardSource]}
                            {candidate.cardSource === "agreement" && candidate.agreementName ? ` (${candidate.agreementName})` : ""}
                          </p>
                          {candidate.lastReturn ? (
                            <p className="text-xs text-destructive" data-testid={`text-batch-charge-returned-${candidate.invoiceId}`}>
                              Check returned{candidate.lastReturn.returnedOn ? ` ${formatDayKey(candidate.lastReturn.returnedOn)}` : ""}
                            </p>
                          ) : null}
                          {candidate.lastDecline ? (
                            <p className="text-xs text-destructive" data-testid={`text-batch-charge-declined-${candidate.invoiceId}`}>
                              Declined {new Date(candidate.lastDecline.at).toLocaleDateString()}{candidate.lastDecline.message ? `: ${candidate.lastDecline.message}` : ""}
                            </p>
                          ) : null}
                          {candidate.nextAutoChargeOn ? (
                            <p className="text-xs text-muted-foreground" data-testid={`text-batch-charge-next-auto-${candidate.invoiceId}`}>
                              Next automatic try {formatDayKey(candidate.nextAutoChargeOn)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {tooMany ? (
                  <p className="text-xs text-destructive">At most {BATCH_CHARGE_MAX_INVOICES} invoices can be charged in one confirmation - uncheck some and run the rest afterwards.</p>
                ) : null}
              </>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={confirmMutation.isPending}>Cancel</Button>
              <Button
                type="button"
                onClick={() => confirmMutation.mutate()}
                disabled={!!data.blockedReason || selected.length === 0 || tooMany || !batchKey || confirmMutation.isPending}
                data-testid="button-batch-charge-confirm"
              >
                {confirmMutation.isPending ? "Queuing..." : `Charge ${selected.length} card${selected.length === 1 ? "" : "s"} - ${formatCents(selectedCents)}`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
