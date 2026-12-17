import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";
import { RETURNED_CHECK_FEE_MAX_CENTS, type ReturnedPaymentSettings } from "@shared/returned-payments";

// Pass 49 (PLAN_ROADMAP_V2.md C6.5): the Returned payments part of Settings ->
// Billing Defaults - the fee the Returned dialog is filled with (blank = none)
// and whether a payment can be marked returned before it is confirmed.
export function ReturnedPaymentSettingsFields({ canManageSettings }: { canManageSettings: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data } = useQuery<ReturnedPaymentSettings>({ queryKey: ["/api/settings/returned-payments"] });
  const [fee, setFee] = useState("");
  useEffect(() => setFee(data?.feeCents ? centsToDollarString(data.feeCents) : ""), [data?.feeCents]);

  const mutation = useMutation({
    mutationFn: async (patch: Partial<ReturnedPaymentSettings>) => (await apiRequest("PATCH", "/api/settings/returned-payments", patch)).json() as Promise<ReturnedPaymentSettings>,
    onSuccess: (saved) => {
      queryClient.setQueryData(["/api/settings/returned-payments"], saved);
      // An open payment's details carry the fee and the rule.
      queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === "/api/payments" && query.queryKey.includes("details") });
      invalidateAuditViews();
      toast({ title: "Returned payment settings updated" });
    },
    onError: (error: Error) => toast({ title: "Unable to update the returned payment settings", description: getApiErrorMessage(error), variant: "destructive" }),
  });

  const feeCents = fee.trim() ? dollarsToCents(fee) : null;
  const feeProblem = fee.trim() && (feeCents == null || feeCents <= 0 || feeCents > RETURNED_CHECK_FEE_MAX_CENTS)
    ? `Enter more than $0.00 and at most ${formatCents(RETURNED_CHECK_FEE_MAX_CENTS)}, or leave it blank.`
    : null;
  const disabled = !canManageSettings || !data || mutation.isPending;

  return (
    <div className="max-w-xl space-y-3 border-t pt-3">
      <div className="space-y-2">
        <Label htmlFor="returned-check-fee">Returned-check fee ($)</Label>
        <div className="flex gap-2">
          <Input id="returned-check-fee" type="number" min="0.01" step="0.01" className="max-w-40" placeholder="None" value={fee} onChange={(e) => setFee(e.target.value)} disabled={disabled} data-testid="input-returned-check-fee" />
          <Button type="button" variant="outline" disabled={disabled || !!feeProblem || feeCents === (data?.feeCents ?? null)} onClick={() => mutation.mutate({ feeCents })} data-testid="button-save-returned-check-fee">Save</Button>
        </div>
        {feeProblem ? <p className="text-xs text-destructive">{feeProblem}</p> : null}
        <p className="text-xs text-muted-foreground">Filled in when a fee is added to a returned check; it can be changed each time, and no fee is ever added on its own. Many states cap this fee.</p>
      </div>
      <div className="flex items-start gap-2">
        <Checkbox id="return-pending" className="mt-0.5" checked={data?.allowPending ?? false} disabled={disabled} onCheckedChange={(checked) => mutation.mutate({ allowPending: checked === true })} data-testid="checkbox-return-pending" />
        <Label htmlFor="return-pending" className="space-y-0.5 font-normal">
          <span className="block font-medium">Allow unconfirmed payments to be marked returned</span>
          <span className="block text-xs text-muted-foreground">Off: a check is confirmed first, then marked returned. Turn this on if your office deposits checks before confirming them here.</span>
        </Label>
      </div>
    </div>
  );
}
