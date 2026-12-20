import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import { formatDayKey } from "@/lib/returned-payments";
import { can, PERMISSIONS } from "@shared/permissions";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";
import { AUTO_CHARGE_CAP_MAX_CENTS, describeAutoChargeRun, type AutoChargeOverview, type AutoChargePreview, type AutoChargeSettings } from "@shared/auto-charge";

// Pass 51 (PLAN_ROADMAP_V2.md C6.6): the nightly auto-charge on Settings ->
// Payments. The switch (off by default, MANAGE_SETTINGS), the floor date
// ("invoices issued on or after"), the optional largest automatic charge, and
// the standing dry run: what tonight's run would charge and what it holds
// back, by reason. Turning the switch ON goes through a confirmation that
// shows that preview for the chosen floor date; nothing is charged by the
// switch itself - the next run does that. Read by whoever may manage settings
// or charge a card; everyone else sees nothing here.

/** Every query the auto-charge screens read - after a settings change, a run, or a card's authorization. */
export function invalidateAutoChargeViews() {
  queryClient.invalidateQueries({ predicate: (query) => typeof query.queryKey[0] === "string" && (query.queryKey[0] as string).startsWith("/api/auto-charge") });
  queryClient.invalidateQueries({ queryKey: ["/api/invoices/auto-charge-candidates"] });
}

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AutoChargePreviewLines({ preview, lead }: { preview: AutoChargePreview; lead: string }) {
  return (
    <div className="space-y-1 text-sm" data-testid="block-auto-charge-preview">
      <p data-testid="text-auto-charge-preview">
        {lead} <span className="font-medium">{preview.chargeCount} invoice{preview.chargeCount === 1 ? "" : "s"}</span> for{" "}
        <span className="font-medium">{formatCents(preview.chargeCents)}</span>.
      </p>
      {preview.held.length ? (
        <ul className="space-y-0.5 text-xs text-muted-foreground">
          {preview.held.map((group) => (
            <li key={group.code} data-testid={`text-auto-charge-held-${group.code}`}>
              Held - {group.label}: {group.count} ({formatCents(group.cents)})
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">Nothing is held back.</p>
      )}
    </div>
  );
}

export function AutoChargeSettingsSection({ canManageSettings }: { canManageSettings: boolean }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const canRead = canManageSettings || can(user?.role ?? "", PERMISSIONS.CHARGE_CARD);
  const { data } = useQuery<AutoChargeOverview>({ queryKey: ["/api/auto-charge"], enabled: canRead });
  const [startDate, setStartDate] = useState("");
  const [cap, setCap] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [confirmDate, setConfirmDate] = useState(utcToday());

  useEffect(() => setStartDate(data?.settings.startDate ?? ""), [data?.settings.startDate]);
  useEffect(() => setCap(data?.settings.maxChargeCents ? centsToDollarString(data.settings.maxChargeCents) : ""), [data?.settings.maxChargeCents]);

  const confirmDateValid = /^\d{4}-\d{2}-\d{2}$/.test(confirmDate);
  const { data: confirmPreview, isFetching: previewLoading } = useQuery<AutoChargePreview | null>({
    queryKey: [`/api/auto-charge/preview?startDate=${confirmDate}`],
    enabled: confirming && confirmDateValid,
  });

  const save = useMutation({
    mutationFn: async (patch: Partial<AutoChargeSettings>) => (await apiRequest("PATCH", "/api/auto-charge/settings", patch)).json() as Promise<AutoChargeSettings>,
    onSuccess: (_saved, patch) => {
      invalidateAutoChargeViews();
      invalidateAuditViews();
      setConfirming(false);
      toast({ title: patch.enabled === true ? "Automatic charges are on" : patch.enabled === false ? "Automatic charges are off" : "Automatic charge settings updated" });
    },
    onError: (err: Error) => toast({ title: "Automatic charge settings not updated", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  if (!canRead) return null;

  const settings = data?.settings;
  const on = settings?.enabled ?? false;
  const configured = data?.providerConfigured ?? false;
  const disabled = !canManageSettings || !data || save.isPending;
  const capCents = cap.trim() ? dollarsToCents(cap) : null;
  const capProblem = cap.trim() && (!capCents || capCents <= 0 || capCents > AUTO_CHARGE_CAP_MAX_CENTS) ? "Enter an amount above zero, or leave it blank for no limit" : null;

  return (
    <div className="space-y-3 border-t pt-4" data-testid="block-auto-charge-settings">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium">Automatic charges</p>
        {data?.providerMode === "test" ? <Badge variant="outline" data-testid="badge-auto-charge-test-mode">Test mode - no real card is charged</Badge> : null}
      </div>
      <div className="space-y-0.5">
        <div className="flex items-center gap-3">
          <Switch
            id="auto-charge-enabled"
            checked={on}
            onCheckedChange={(value) => {
              if (value) {
                // Decision 2b: the floor date defaults to the day the switch is turned on, every time it is turned on.
                setConfirmDate(utcToday());
                setConfirming(true);
              } else {
                save.mutate({ enabled: false });
              }
            }}
            disabled={disabled || (!configured && !on)}
            data-testid="switch-auto-charge-enabled"
          />
          <Label htmlFor="auto-charge-enabled" className="font-normal">Charge cards on file automatically each night</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          {configured
            ? "Each night, after the billing run, every open invoice that carries the auto-charge instruction and is due is charged to its card with nobody confirming - when the card has the cardholder's authorization on record. A decline is tried again 3 and 7 days after the first try. Charge cards on file on the Invoices screen keeps working either way."
            : "Connect a payment provider to turn this on."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="auto-charge-start-date">Only invoices issued on or after</Label>
          <div className="flex gap-2">
            <Input id="auto-charge-start-date" type="date" className="max-w-44" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={disabled} data-testid="input-auto-charge-start-date" />
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || startDate === (settings?.startDate ?? "")}
              onClick={() => save.mutate({ startDate })}
              data-testid="button-save-auto-charge-start-date"
            >
              Save
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Older invoices are never charged by the nightly run; they stay in Charge cards on file.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="auto-charge-cap">Largest automatic charge ($)</Label>
          <div className="flex gap-2">
            <Input id="auto-charge-cap" type="number" min="0.01" step="0.01" className="max-w-40" placeholder="No limit" value={cap} onChange={(e) => setCap(e.target.value)} disabled={disabled} data-testid="input-auto-charge-cap" />
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !!capProblem || capCents === (settings?.maxChargeCents ?? null)}
              onClick={() => save.mutate({ maxChargeCents: capCents })}
              data-testid="button-save-auto-charge-cap"
            >
              Save
            </Button>
          </div>
          {capProblem ? <p className="text-xs text-destructive">{capProblem}</p> : null}
          <p className="text-xs text-muted-foreground">An invoice that needs more than this is held for the office. Blank = no limit.</p>
        </div>
      </div>

      {/* Pass 51b (the owner's review, B14): off by default - unattended charging never starts from a default. */}
      <div className="space-y-0.5">
        <div className="flex items-center gap-3">
          <Switch
            id="auto-charge-process-card-authorizes"
            checked={settings?.processCardAuthorizes ?? false}
            onCheckedChange={(value) => save.mutate({ processCardAuthorizes: value })}
            disabled={disabled}
            data-testid="switch-auto-charge-process-card-authorizes"
          />
          <Label htmlFor="auto-charge-process-card-authorizes" className="font-normal">A card saved through Process card is authorized for automatic charges</Label>
        </div>
        <p className="text-xs text-muted-foreground">
          When on, "Also save this card on file" records the cardholder's authorization as given by phone to the person who took the card. It applies to cards saved from then on; a card saved earlier is authorized on its own row.
        </p>
      </div>

      {data?.preview ? (
        <AutoChargePreviewLines preview={data.preview} lead={on ? "Tonight's run would charge" : "If this were on, tonight's run would charge"} />
      ) : null}
      {data?.lastRun ? <p className="text-xs text-muted-foreground" data-testid="text-auto-charge-last-run">Last run: {describeAutoChargeRun(data.lastRun)}. The run log is on the Invoices screen.</p> : null}

      <AlertDialog open={confirming} onOpenChange={(open) => { if (!open) setConfirming(false); }}>
        <AlertDialogContent data-testid="dialog-auto-charge-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Turn automatic charges on?</AlertDialogTitle>
            <AlertDialogDescription>
              Nothing is charged now. From the next nightly run on, cards are charged with nobody confirming.
              {data?.providerMode === "test" ? " The payment provider is in test mode, so no real card is charged." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="auto-charge-confirm-date">Only invoices issued on or after</Label>
              <Input id="auto-charge-confirm-date" type="date" className="max-w-44" value={confirmDate} onChange={(e) => setConfirmDate(e.target.value)} data-testid="input-auto-charge-confirm-date" />
              <p className="text-xs text-muted-foreground">
                Today by default, so older open invoices are not swept up. Pick an earlier date to include them.
                {settings?.startDate && settings.startDate !== confirmDate ? ` It was ${formatDayKey(settings.startDate)} the last time this was on.` : ""}
              </p>
            </div>
            {confirmPreview ? (
              <AutoChargePreviewLines preview={confirmPreview} lead={`With invoices from ${confirmDateValid ? formatDayKey(confirmDate) : "that date"}, tonight's run would charge`} />
            ) : (
              <p className="text-sm text-muted-foreground">{previewLoading ? "Working out tonight's run..." : "Pick a date to see tonight's run."}</p>
            )}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>Leave it off</AlertDialogCancel>
            <AlertDialogAction
              disabled={save.isPending || !confirmDateValid}
              onClick={(event) => {
                event.preventDefault();
                save.mutate({ enabled: true, startDate: confirmDate });
              }}
              data-testid="button-auto-charge-confirm"
            >
              {save.isPending ? "Turning on..." : "Turn on"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
