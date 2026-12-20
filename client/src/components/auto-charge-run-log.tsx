import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateInvoiceViews } from "@/lib/invalidate-invoice-views";
import { formatDayKey } from "@/lib/returned-payments";
import { AutoChargePreviewLines, invalidateAutoChargeViews } from "@/components/auto-charge-settings";
import { can, describePermissionHolders, PERMISSIONS } from "@shared/permissions";
import { formatCents } from "@shared/money";
import {
  BATCH_CHARGE_STATE_LABELS,
  describeAutoChargeRun,
  type AutoChargeOverview,
  type AutoChargeRunDetail,
  type AutoChargeRunSummary,
  type BatchChargeItemState,
} from "@shared/auto-charge";

// Pass 51 (PLAN_ROADMAP_V2.md C6.6, decision 9a): where the nightly
// auto-charge's result is seen - one line on the Invoices screen beside
// "Charge cards on file" ("Auto-charge: last run ... - View") and the run log
// it opens: each run (scheduled or by hand, test or live), the invoices it
// charged with what became of each, and the ones it held back with the reason.
// "Run automatic charges now" lives here (MANAGE_SETTINGS), behind the same
// preview the switch shows. CHARGE_CARD reads all of it.

const STATE_CLASSES: Record<BatchChargeItemState, string> = {
  queued: "text-muted-foreground",
  processing: "text-muted-foreground",
  captured: "text-emerald-700 dark:text-emerald-400",
  failed: "text-destructive",
  pending: "text-amber-700 dark:text-amber-400",
  skipped: "text-amber-700 dark:text-amber-400",
  error: "text-destructive",
};

function runTitle(run: AutoChargeRunSummary): string {
  return `${formatDayKey(run.runDate)} - ${run.trigger === "manual" ? `run by ${run.startedByLabel ?? "the office"}` : "nightly run"}`;
}

export function AutoChargeStatusLine({ onOpenInvoice }: { onOpenInvoice?: (invoiceId: string) => void }) {
  const { data } = useQuery<AutoChargeOverview>({ queryKey: ["/api/auto-charge"] });
  const [open, setOpen] = useState(false);
  if (!data || (!data.settings.enabled && !data.lastRun)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground" data-testid="line-auto-charge-status">
      <span>
        Auto-charge is {data.settings.enabled ? "on" : "off"}
        {data.lastRun ? ` - last run ${describeAutoChargeRun(data.lastRun)}` : " - no run yet"}
      </span>
      {data.providerMode === "test" ? <Badge variant="outline">Test mode</Badge> : null}
      <Button type="button" variant="ghost" size="sm" className="h-auto px-0 underline underline-offset-2" onClick={() => setOpen(true)} data-testid="button-auto-charge-log">
        View
      </Button>
      <AutoChargeRunLogDialog open={open} onOpenChange={setOpen} overview={data} onOpenInvoice={onOpenInvoice} />
    </div>
  );
}

function AutoChargeRunLogDialog({
  open,
  onOpenChange,
  overview,
  onOpenInvoice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  overview: AutoChargeOverview;
  onOpenInvoice?: (invoiceId: string) => void;
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const canRun = can(user?.role ?? "", PERMISSIONS.MANAGE_SETTINGS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmRun, setConfirmRun] = useState(false);

  const { data: runs } = useQuery<AutoChargeRunSummary[]>({ queryKey: ["/api/auto-charge/runs"], enabled: open });
  useEffect(() => {
    if (open && !selectedId && runs?.length) setSelectedId(runs[0].id);
  }, [open, runs, selectedId]);
  const { data: detail } = useQuery<AutoChargeRunDetail>({
    queryKey: ["/api/auto-charge/runs", selectedId ?? ""],
    enabled: open && !!selectedId,
    // The charges run on the server after the run is written: follow them until every one has an answer.
    refetchInterval: (query) => (query.state.data && !query.state.data.finished ? 1500 : false),
  });
  useEffect(() => {
    if (detail?.finished) {
      invalidateAutoChargeViews();
      invalidateInvoiceViews();
    }
  }, [detail?.finished, detail?.id]);

  const runNow = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/auto-charge/run", {})).json() as Promise<AutoChargeRunSummary | null>,
    onSuccess: (run) => {
      setConfirmRun(false);
      invalidateAutoChargeViews();
      if (run) setSelectedId(run.id);
      toast({ title: run ? `Run started - ${run.queued} charge${run.queued === 1 ? "" : "s"} queued, ${run.held} held` : "Nothing was run" });
    },
    onError: (err: Error) => {
      setConfirmRun(false);
      toast({ title: "The run was not started", description: getApiErrorMessage(err), variant: "destructive" });
    },
  });

  const runDisabledReason = !canRun
    ? `Managed by ${describePermissionHolders(PERMISSIONS.MANAGE_SETTINGS)} (Manage Settings)`
    : !overview.settings.enabled
      ? "Automatic charges are off - turn them on under Settings -> Payments"
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl" data-testid="dialog-auto-charge-log">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            Automatic charges
            {overview.providerMode === "test" ? <Badge variant="outline">Test mode</Badge> : null}
          </DialogTitle>
          <DialogDescription>
            Each run of the nightly auto-charge: what it charged, what was declined, and what it held back. Held invoices stay in Charge cards on file.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {overview.settings.enabled ? `On - invoices issued on or after ${overview.settings.startDate ? formatDayKey(overview.settings.startDate) : "today"}.` : "Off."}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setConfirmRun(true)} disabled={!!runDisabledReason || runNow.isPending} title={runDisabledReason ?? undefined} data-testid="button-auto-charge-run-now">
            Run automatic charges now
          </Button>
        </div>

        {!runs ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : !runs.length ? (
          <p className="text-sm text-muted-foreground" data-testid="text-auto-charge-no-runs">No run yet.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <div className="max-h-[50vh] space-y-1 overflow-y-auto pr-1">
              {runs.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  className={`w-full rounded-md border px-2 py-1.5 text-left text-sm ${run.id === selectedId ? "border-primary bg-muted/60" : "hover:bg-muted/40"}`}
                  onClick={() => setSelectedId(run.id)}
                  data-testid={`auto-charge-run-${run.id}`}
                >
                  <span className="flex flex-wrap items-center gap-1.5 font-medium">
                    {runTitle(run)}
                    {run.mode === "test" ? <Badge variant="outline" className="text-xs">Test</Badge> : null}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {run.note ?? `${run.charged} charged (${formatCents(run.chargedCents)}), ${run.declined} declined${run.other ? `, ${run.other} not charged` : ""}, ${run.held} held${run.finished ? "" : " - running"}`}
                  </span>
                </button>
              ))}
            </div>
            <div className="max-h-[50vh] space-y-3 overflow-y-auto pr-1" data-testid="block-auto-charge-run-detail">
              {!detail ? (
                <p className="text-sm text-muted-foreground">Pick a run.</p>
              ) : (
                <>
                  {detail.note ? <p className="text-sm text-amber-700 dark:text-amber-400">{detail.note}</p> : null}
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium">Charged by this run ({detail.items.length})</p>
                    {!detail.items.length ? <p className="text-xs text-muted-foreground">No invoice was due for a charge.</p> : null}
                    {detail.items.map((item) => (
                      <div key={item.invoiceId} className="rounded-md border px-2 py-1.5 text-sm" data-testid={`auto-charge-item-${item.invoiceId}`}>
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
                            <span className={STATE_CLASSES[item.state]} data-testid={`auto-charge-state-${item.invoiceId}`}>{BATCH_CHARGE_STATE_LABELS[item.state]}</span>
                          </span>
                        </div>
                        {item.message ? <p className={`text-xs ${STATE_CLASSES[item.state]}`}>{item.message}</p> : null}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium">Held back ({detail.heldItems.length})</p>
                    {!detail.heldItems.length ? <p className="text-xs text-muted-foreground">Nothing was held back.</p> : null}
                    {detail.heldItems.map((item) => (
                      <div key={item.invoiceId} className="rounded-md border px-2 py-1.5 text-sm" data-testid={`auto-charge-held-${item.invoiceId}`}>
                        <div className="flex items-center justify-between gap-3">
                          <span className="min-w-0 truncate">
                            {onOpenInvoice ? (
                              <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => onOpenInvoice(item.invoiceId)}>{item.invoiceNumber}</button>
                            ) : (
                              <span className="font-medium">{item.invoiceNumber}</span>
                            )}
                            <span className="text-muted-foreground"> - {item.customerName}</span>
                          </span>
                          <span className="shrink-0 font-medium">{formatCents(item.amountCents)}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{item.reason}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <AlertDialog open={confirmRun} onOpenChange={(next) => { if (!next) setConfirmRun(false); }}>
          <AlertDialogContent data-testid="dialog-auto-charge-run-now">
            <AlertDialogHeader>
              <AlertDialogTitle>Run automatic charges now?</AlertDialogTitle>
              <AlertDialogDescription>
                The same run as tonight's, made now. An invoice already tried today is not tried again.
                {overview.providerMode === "test" ? " The payment provider is in test mode, so no real card is charged." : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {overview.preview ? <AutoChargePreviewLines preview={overview.preview} lead="This run would charge" /> : null}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={runNow.isPending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={runNow.isPending}
                onClick={(event) => {
                  event.preventDefault();
                  runNow.mutate();
                }}
                data-testid="button-auto-charge-run-confirm"
              >
                {runNow.isPending ? "Starting..." : "Run now"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
