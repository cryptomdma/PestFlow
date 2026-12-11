import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import { PAY_LINK_TTL_DAYS, type InvoicePayLinkCreated, type InvoicePayLinkRevoked, type InvoicePayLinkStatus } from "@shared/pay-link";
import { Link2 } from "lucide-react";

// Pass 44 (PLAN_ROADMAP_V2.md C6.2d): "Pay link" in the invoice modal's
// HEADER (owner, decision 1a - the footer already carries up to eight
// buttons). A small popover: Copy link, how many links are live and until
// when, Revoke. Each Copy asks the server for a NEW link - the token is
// stored only hashed, so no link can be shown twice - and earlier links keep
// working until they expire; Revoke withdraws every live link of the
// invoice. A copied link is pasted by the office where it likes; to EMAIL
// the invoice with a link, Send (beside this control, Pass 46 - C6.3) mints
// its own. Copying does not mark the invoice Sent.
// The caller renders this only for a role holding SEND_INVOICE on an issued
// invoice.

function formatDay(value: string | Date | null): string {
  return value ? new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "";
}

export function InvoicePayLinkControl({ invoiceId }: { invoiceId: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  // The link just made - held only while the popover is open, for a browser that refuses the clipboard.
  const [madeUrl, setMadeUrl] = useState<string | null>(null);
  const queryKey = ["/api/invoices", invoiceId, "pay-links"];
  const { data: status } = useQuery<InvoicePayLinkStatus>({ queryKey, enabled: open });

  const refresh = (next: InvoicePayLinkStatus) => {
    queryClient.setQueryData<InvoicePayLinkStatus>(queryKey, {
      invoiceId: next.invoiceId,
      liveCount: next.liveCount,
      latestExpiresAt: next.latestExpiresAt,
      blockedReason: next.blockedReason,
    });
    invalidateAuditViews();
  };

  const create = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/invoices/${invoiceId}/pay-links`, {})).json() as Promise<InvoicePayLinkCreated>,
    onSuccess: async (created) => {
      refresh(created);
      setMadeUrl(created.payLinkUrl);
      let copied = false;
      try {
        await navigator.clipboard.writeText(created.payLinkUrl);
        copied = true;
      } catch {
        copied = false;
      }
      toast({
        title: copied ? "Pay link copied" : "Pay link ready",
        description: copied
          ? `Paste it into a message to the customer. It works until ${formatDay(created.expiresAt)} or until it is revoked.`
          : "The browser would not copy it - select it in the box and copy it by hand.",
      });
    },
    onError: (err: Error) => toast({ title: "No pay link was made", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const revoke = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/invoices/${invoiceId}/pay-links/revoke`, {})).json() as Promise<InvoicePayLinkRevoked>,
    onSuccess: (revoked) => {
      refresh(revoked);
      setMadeUrl(null);
      toast({
        title: revoked.revokedCount ? `${revoked.revokedCount} pay link${revoked.revokedCount === 1 ? "" : "s"} revoked` : "No live pay link",
        description: revoked.revokedCount ? "Anyone opening one now is told the link is no longer active." : undefined,
      });
    },
    onError: (err: Error) => toast({ title: "Could not revoke", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const busy = create.isPending || revoke.isPending;
  const liveCount = status?.liveCount ?? 0;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setMadeUrl(null);
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-6 gap-1 px-2 text-xs" data-testid="button-invoice-pay-link">
          <Link2 className="h-3.5 w-3.5" />
          Pay link
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3 text-sm" data-testid="popover-invoice-pay-link">
        <div className="space-y-1">
          <p className="font-medium">Pay this invoice online</p>
          <p className="text-xs text-muted-foreground">
            A link to a page where the customer sees this invoice and pays what is left of it by card. Each copy is a new link, good for {PAY_LINK_TTL_DAYS} days; links
            already sent keep working. Copy pastes into your own message; to email the invoice with a link, use Send.
          </p>
        </div>
        <p className="text-xs" data-testid="text-invoice-pay-link-status">
          {!status
            ? "Checking..."
            : liveCount === 0
              ? "No live link for this invoice."
              : `${liveCount} live link${liveCount === 1 ? "" : "s"}${status.latestExpiresAt ? `, the last expiring ${formatDay(status.latestExpiresAt)}` : ""}.`}
        </p>
        {status?.blockedReason ? (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-invoice-pay-link-blocked">
            {status.blockedReason}
          </p>
        ) : null}
        {madeUrl ? (
          <Input readOnly value={madeUrl} onFocus={(e) => e.currentTarget.select()} className="h-8 font-mono text-xs" data-testid="input-invoice-pay-link-url" />
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          {liveCount > 0 ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => revoke.mutate()} data-testid="button-invoice-pay-link-revoke">
              {revoke.isPending ? "Revoking..." : liveCount === 1 ? "Revoke link" : `Revoke all ${liveCount}`}
            </Button>
          ) : null}
          <Button type="button" size="sm" disabled={busy || !status || !!status.blockedReason} onClick={() => create.mutate()} data-testid="button-invoice-pay-link-copy">
            {create.isPending ? "Making link..." : liveCount > 0 ? "Copy a new link" : "Copy pay link"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
