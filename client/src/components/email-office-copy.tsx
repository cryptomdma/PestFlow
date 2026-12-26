// Pass 55 (PLAN_ROADMAP_V2.md C6.3i part 2; Pass 46's 3d): Settings -> Email -
// a copy to the office. One line on the card ("Off", or who is copied on
// what) and, for whoever manages settings, an "Edit" dialog: up to three
// addresses and a tick per kind of message. A copied message carries the
// office as a BCC on the customer's own message - the customer never sees
// the address. No address = nothing is copied, and the ticks keep their
// values for the next time one is typed. The server validates the same way
// (shared/email.ts validateOfficeCopyAddresses) and refuses by name.

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import {
  OFFICE_COPY_KINDS,
  OFFICE_COPY_KIND_SETTINGS,
  OFFICE_COPY_MAX_ADDRESSES,
  describeOfficeCopyKinds,
  validateOfficeCopyAddresses,
  type OfficeCopyKind,
  type OfficeCopySettings,
  type OfficeCopySettingsPatch,
} from "@shared/email";

const OFFICE_COPY_QUERY_KEY = ["/api/settings/email-office-copy"];

export function EmailOfficeCopyBlock({ canManageSettings }: { canManageSettings: boolean }) {
  const { toast } = useToast();
  const { data } = useQuery<OfficeCopySettings>({ queryKey: OFFICE_COPY_QUERY_KEY });
  const [open, setOpen] = useState(false);
  const [addresses, setAddresses] = useState("");
  const [kinds, setKinds] = useState<Record<OfficeCopyKind, boolean> | null>(null);

  const save = useMutation({
    mutationFn: async (patch: OfficeCopySettingsPatch) => (await apiRequest("PATCH", "/api/settings/email-office-copy", patch)).json() as Promise<OfficeCopySettings>,
    onSuccess: (saved) => {
      queryClient.setQueryData(OFFICE_COPY_QUERY_KEY, saved);
      queryClient.invalidateQueries({ queryKey: OFFICE_COPY_QUERY_KEY });
      invalidateAuditViews();
      setOpen(false);
      toast({
        title: saved.addresses.length ? "The office copy is saved" : "The office is no longer copied",
        description: saved.addresses.length ? "It applies to every message that leaves from now on, including one already queued." : "Nothing is copied until an address is typed again.",
      });
    },
    onError: (err: Error) => toast({ title: "The office copy was not saved", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const openDialog = () => {
    if (!data) return;
    setAddresses(data.addresses.join(", "));
    setKinds({ ...data.kinds });
    setOpen(true);
  };

  const typed = useMemo(() => validateOfficeCopyAddresses(addresses.split(/[\s,;]+/)), [addresses]);
  const changed =
    !!data && !!kinds && (JSON.stringify(typed.addresses) !== JSON.stringify(data.addresses) || OFFICE_COPY_KINDS.some((kind) => kinds[kind] !== data.kinds[kind]));
  const tickedNow = data ? describeOfficeCopyKinds(data.kinds) : "";

  return (
    <div className="space-y-1" data-testid="block-email-office-copy">
      <p className="text-sm font-medium">Office copy</p>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted-foreground" data-testid="text-email-office-copy-state">
          {!data
            ? "Checking..."
            : !data.addresses.length
              ? "Off. The office can be copied on the emails customers receive."
              : tickedNow
                ? `${data.addresses.join(", ")} is copied on: ${tickedNow}.`
                : `${data.addresses.join(", ")} - no kind of message is ticked, so nothing is copied.`}
        </p>
        {canManageSettings ? (
          <Button type="button" variant="outline" size="sm" onClick={openDialog} disabled={!data} data-testid="button-email-office-copy-edit">Edit</Button>
        ) : null}
      </div>

      <Dialog open={open} onOpenChange={(next) => !save.isPending && setOpen(next)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" data-testid="dialog-email-office-copy">
          <DialogHeader>
            <DialogTitle>Office copy</DialogTitle>
            <DialogDescription>
              The office receives the same email the customer does, as a hidden copy (BCC) - the customer does not see the address. Each address counts as one more email with your email provider.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="email-office-copy-addresses">Send the copy to</Label>
              <Input
                id="email-office-copy-addresses"
                value={addresses}
                onChange={(e) => setAddresses(e.target.value)}
                placeholder="office@example.com"
                autoComplete="off"
                data-testid="input-email-office-copy-addresses"
              />
              {typed.problem ? (
                <p className="text-xs text-destructive" data-testid="text-email-office-copy-problem">{typed.problem}</p>
              ) : (
                <p className="text-xs text-muted-foreground">Up to {OFFICE_COPY_MAX_ADDRESSES} addresses, separated by commas. Leave it blank to copy nobody.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Copy the office on</p>
              {kinds
                ? OFFICE_COPY_KINDS.map((kind) => (
                    <div key={kind} className="flex items-center gap-2">
                      <Checkbox
                        id={`email-office-copy-kind-${kind}`}
                        checked={kinds[kind]}
                        onCheckedChange={(checked) => setKinds((prev) => (prev ? { ...prev, [kind]: checked === true } : prev))}
                        data-testid={`checkbox-email-office-copy-kind-${kind}`}
                      />
                      <Label htmlFor={`email-office-copy-kind-${kind}`} className="text-xs font-normal">{OFFICE_COPY_KIND_SETTINGS[kind].label}</Label>
                    </div>
                  ))
                : null}
              <p className="text-xs text-muted-foreground">
                A message already addressed to the office is not copied a second time. While the test redirect is on, no copy is sent.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
            <Button
              type="button"
              onClick={() => kinds && save.mutate({ addresses: typed.addresses, kinds })}
              disabled={save.isPending || !!typed.problem || !changed}
              data-testid="button-email-office-copy-save"
            >
              {save.isPending ? "Saving..." : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
