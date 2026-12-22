// Pass 46 (PLAN_ROADMAP_V2.md C6.3): Settings -> Email - the org's email
// provider account, shaped like the Payments card. The read (GET
// /api/email-provider) answers connected / the sender / whether a webhook
// secret is stored - never a secret; the form is write-only for the API key
// and the webhook signing secret (a blank field keeps the stored one; a
// disconnect clears both) and MANAGE_SETTINGS like every other settings
// write. Under the form: the org's recent messages with a failed-only filter
// (SEND_INVOICE - it lists customer addresses), then the account's audit
// rows (a fingerprint per secret, never a key). The From address must be on
// a domain the org verified at the provider; PestFlow does not check that -
// the provider's refusal shows on the message.

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { AuditLogEntryCard, type AuditLogEntry } from "@/components/audit-log-entry-card";
import { EmailMessageLine } from "@/components/invoice-send-control";
import { InvoiceEmailWordingBlock } from "@/components/invoice-email-wording";
import { EmailOfficeCopyBlock } from "@/components/email-office-copy";
import { can, PERMISSIONS } from "@shared/permissions";
import {
  EMAIL_LOG_DEFAULT_LIMIT,
  EMAIL_WEBHOOK_EVENT_TYPES,
  FAKE_EMAIL_PROVIDER,
  describeEmailProvider,
  type EmailMessageInfo,
  type EmailProviderAccountInput,
  type EmailProviderAccountSummary,
  type PaymentEmailSettings,
  type PaymentEmailSettingsPatch,
  type ReceiptPaymentKind,
  type RefundNoticeRecipient,
  RECEIPT_KIND_SETTINGS,
  RECEIPT_PAYMENT_KINDS,
  REFUND_NOTICE_RECIPIENTS,
  REFUND_NOTICE_RECIPIENT_LABELS,
} from "@shared/email";
import { Mail } from "lucide-react";

const RECENT_PROVIDER_CHANGES_LIMIT = 10;

export function EmailProviderSettingsCard({ canManageSettings, settingsManagers }: { canManageSettings: boolean; settingsManagers: string }) {
  const { toast } = useToast();
  const { user } = useAuth();
  const canSeeMessages = can(user?.role ?? "", PERMISSIONS.SEND_INVOICE);
  const [problemsOnly, setProblemsOnly] = useState(false);
  const { data: summary, isLoading } = useQuery<EmailProviderAccountSummary>({ queryKey: ["/api/email-provider"] });
  const { data: changes } = useQuery<AuditLogEntry[]>({ queryKey: [`/api/audit-logs?entityType=email_provider_account&limit=${RECENT_PROVIDER_CHANGES_LIMIT}`] });
  const { data: messages } = useQuery<EmailMessageInfo[]>({
    queryKey: [`/api/email-messages?limit=${EMAIL_LOG_DEFAULT_LIMIT}${problemsOnly ? "&problems=1" : ""}`],
    enabled: canSeeMessages,
  });
  const [form, setForm] = useState({ provider: "resend", apiKey: "", webhookSecret: "", fromName: "", fromAddress: "", replyTo: "", redirectTo: "" });
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (summary) {
      setForm((prev) => ({
        ...prev,
        provider: summary.provider ?? "resend",
        fromName: summary.fromName ?? "",
        fromAddress: summary.fromAddress ?? "",
        replyTo: summary.replyTo ?? "",
        redirectTo: summary.redirectTo ?? "",
      }));
    }
  }, [summary]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/email-provider"] });
    invalidateAuditViews();
  };

  const save = useMutation({
    mutationFn: async (data: typeof form) => {
      const payload: EmailProviderAccountInput = {
        provider: data.provider,
        fromName: data.fromName.trim() || null,
        fromAddress: data.fromAddress.trim(),
        replyTo: data.replyTo.trim() || null,
        redirectTo: data.redirectTo.trim() || null,
        ...(data.apiKey.trim() ? { apiKey: data.apiKey.trim() } : {}),
        ...(data.webhookSecret.trim() ? { webhookSecret: data.webhookSecret.trim() } : {}),
      };
      return (await apiRequest("PUT", "/api/email-provider", payload)).json() as Promise<EmailProviderAccountSummary>;
    },
    onSuccess: () => {
      refresh();
      setForm((prev) => ({ ...prev, apiKey: "", webhookSecret: "" }));
      toast({ title: "Email provider saved" });
    },
    onError: (err: Error) => toast({ title: "Email provider not saved", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const disconnect = useMutation({
    mutationFn: async () => (await apiRequest("DELETE", "/api/email-provider")).json() as Promise<EmailProviderAccountSummary>,
    onSuccess: () => {
      refresh();
      setDisconnecting(false);
      toast({ title: "Email provider disconnected", description: "The stored key was cleared. Nothing can be emailed until a provider is connected again; an invoice can still be marked sent by hand." });
    },
    onError: (err: Error) => {
      setDisconnecting(false);
      toast({ title: "Could not disconnect", description: getApiErrorMessage(err), variant: "destructive" });
    },
  });

  // Pass 48 (C6.3c): the two messages nobody clicks - each switch saves at once, off until turned on.
  const { data: automatic } = useQuery<PaymentEmailSettings>({ queryKey: ["/api/settings/payment-emails"] });
  const saveAutomatic = useMutation({
    mutationFn: async (patch: PaymentEmailSettingsPatch) => (await apiRequest("PATCH", "/api/settings/payment-emails", patch)).json() as Promise<PaymentEmailSettings>,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings/payment-emails"] });
      invalidateAuditViews();
      toast({ title: "Automatic emails updated" });
    },
    onError: (err: Error) => toast({ title: "Automatic emails not updated", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const configured = !!summary?.configured;
  const encryptionReady = summary?.encryptionReady ?? true;
  const sameProvider = configured && summary?.provider === form.provider;

  return (
    <Card data-testid="card-email-provider">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base font-semibold flex items-center gap-2"><Mail className="h-4 w-4" /> Email</CardTitle>
        {!canManageSettings && (
          <p className="text-xs text-muted-foreground" data-testid="text-email-provider-admin-only">The email provider is managed by {settingsManagers} (Manage Settings).</p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading || !summary ? (
          <Skeleton className="h-16" />
        ) : (
          <div className="space-y-1" data-testid="block-email-provider-status">
            <div className="flex flex-wrap items-center gap-2">
              {configured ? (
                <Badge variant="secondary" data-testid="badge-email-provider-connected">Connected · {describeEmailProvider(summary.provider)}</Badge>
              ) : (
                <Badge variant="outline" data-testid="badge-email-provider-not-connected">{summary.status === "inactive" ? "Disconnected" : "Not connected"}</Badge>
              )}
              {configured && summary.redirectTo ? (
                <Badge variant="outline" className="border-amber-400 text-amber-800 dark:text-amber-200" data-testid="badge-email-redirect">Test redirect on</Badge>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {configured
                ? "Invoices are emailed from the invoice's Send button, from Batch Invoice's Email all, from Generate & Send and from Email unsent invoices on the Invoices screen; a statement and a service report from the Send button beside each; a payment's receipt and a refund's notice from the payment's row on the location's Invoices tab, or automatically below."
                : "Connect Resend to email invoices to customers. Until then an invoice can only be marked sent by hand."}
            </p>
            {configured && (
              <dl className="grid gap-x-4 gap-y-0.5 text-xs sm:grid-cols-[auto_1fr]">
                <dt className="text-muted-foreground">From</dt>
                <dd className="break-all" data-testid="text-email-provider-from">{summary.fromName ? `${summary.fromName} <${summary.fromAddress}>` : summary.fromAddress}</dd>
                <dt className="text-muted-foreground">Replies go to</dt>
                <dd className="break-all" data-testid="text-email-provider-reply-to">
                  {summary.effectiveReplyTo ? `${summary.effectiveReplyTo}${summary.replyTo ? "" : " (the Remit To email)"}` : "the From address - no Remit To email is set"}
                </dd>
                {summary.redirectTo ? (
                  <>
                    <dt className="text-muted-foreground">Test redirect</dt>
                    <dd className="break-all text-amber-800 dark:text-amber-200" data-testid="text-email-provider-redirect">Every message goes to {summary.redirectTo} instead of its recipients.</dd>
                  </>
                ) : null}
                <dt className="text-muted-foreground">Webhook signing secret</dt>
                <dd data-testid="text-email-provider-webhook">{summary.hasWebhookSecret ? "stored" : "not set - a message stops at Sent; delivered and bounced are not reported"}</dd>
                {summary.webhookPath ? (
                  <>
                    <dt className="text-muted-foreground">Webhook endpoint</dt>
                    <dd data-testid="text-email-provider-webhook-endpoint">
                      <span className="font-mono break-all">{`${window.location.origin}${summary.webhookPath}`}</span>
                      <span className="block text-muted-foreground">
                        Add this address as a webhook in the provider's dashboard for the events {EMAIL_WEBHOOK_EVENT_TYPES.join(", ")}, then paste its signing secret below. It must be an address the provider can reach.
                      </span>
                    </dd>
                  </>
                ) : null}
              </dl>
            )}
          </div>
        )}

        {!encryptionReady && (
          <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200" data-testid="text-email-provider-no-encryption-key">
            The server has no PAYMENT_CREDENTIALS_KEY, so provider keys cannot be stored. Add one to .env (PROJECT_MAP.md says how) and restart the server.
          </p>
        )}

        {canManageSettings && (
          <form onSubmit={(e) => { e.preventDefault(); save.mutate(form); }} className="space-y-3" data-testid="form-email-provider">
            {summary?.fakeAllowed ? (
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="email-provider-provider">Provider</Label>
                <Select value={form.provider} onValueChange={(value) => setForm((prev) => ({ ...prev, provider: value }))}>
                  <SelectTrigger id="email-provider-provider" data-testid="select-email-provider"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="resend">Resend</SelectItem>
                    <SelectItem value={FAKE_EMAIL_PROVIDER}>{describeEmailProvider(FAKE_EMAIL_PROVIDER)} - sends nothing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="email-provider-api-key">API key</Label>
                <Input id="email-provider-api-key" type="password" value={form.apiKey} onChange={(e) => setForm((prev) => ({ ...prev, apiKey: e.target.value }))} placeholder={sameProvider ? "Stored - paste a new key to rotate it" : "re_..."} autoComplete="new-password" data-testid="input-email-provider-api-key" />
                <p className="text-xs text-muted-foreground">Write-only: stored encrypted, never shown again. A key with sending access only is enough.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email-provider-webhook-secret">Webhook signing secret (optional)</Label>
                <Input id="email-provider-webhook-secret" type="password" value={form.webhookSecret} onChange={(e) => setForm((prev) => ({ ...prev, webhookSecret: e.target.value }))} placeholder={summary?.hasWebhookSecret ? "Stored - paste a new one to rotate it" : "whsec_..."} autoComplete="new-password" data-testid="input-email-provider-webhook-secret" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="email-provider-from-name">From name</Label>
                <Input id="email-provider-from-name" value={form.fromName} onChange={(e) => setForm((prev) => ({ ...prev, fromName: e.target.value }))} placeholder="The company's name, as the customer sees the sender" maxLength={100} autoComplete="off" data-testid="input-email-provider-from-name" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email-provider-from-address">From address</Label>
                <Input id="email-provider-from-address" type="email" value={form.fromAddress} onChange={(e) => setForm((prev) => ({ ...prev, fromAddress: e.target.value }))} placeholder="billing@mail.yourdomain.com" autoComplete="off" required data-testid="input-email-provider-from-address" />
                <p className="text-xs text-muted-foreground">Must be on a domain you verified at the provider (its DNS records added). An unverified domain is refused when a message is sent.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="email-provider-reply-to">Reply-To (optional)</Label>
                <Input id="email-provider-reply-to" type="email" value={form.replyTo} onChange={(e) => setForm((prev) => ({ ...prev, replyTo: e.target.value }))} placeholder="Blank = the Remit To email" autoComplete="off" data-testid="input-email-provider-reply-to" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email-provider-redirect-to">Test redirect (optional)</Label>
                <Input id="email-provider-redirect-to" type="email" value={form.redirectTo} onChange={(e) => setForm((prev) => ({ ...prev, redirectTo: e.target.value }))} placeholder="Blank = off" autoComplete="off" data-testid="input-email-provider-redirect-to" />
                <p className="text-xs text-muted-foreground">While set, every message is sent to this address instead of its recipients - for testing without mailing customers.</p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {configured && (
                <Button type="button" variant="outline" onClick={() => setDisconnecting(true)} disabled={disconnect.isPending || save.isPending} data-testid="button-email-provider-disconnect">Disconnect</Button>
              )}
              <Button type="submit" disabled={save.isPending || !encryptionReady} title={encryptionReady ? undefined : "Set PAYMENT_CREDENTIALS_KEY on the server first"} data-testid="button-email-provider-save">
                {save.isPending ? "Saving..." : sameProvider ? "Save changes" : `Connect ${describeEmailProvider(form.provider)}`}
              </Button>
            </div>
          </form>
        )}

        <div className="space-y-2" data-testid="block-automatic-emails">
          <p className="text-sm font-medium">Automatic emails</p>
          {([
            { field: "receipts", label: "Email a receipt when a payment is taken", help: "For the kinds of payment ticked below. Receipt on a payment's row sends one by hand at any time." },
            { field: "refundNotices", label: "Email a notice when a refund is made", help: "For a refund made here, recorded here, or made in the payment provider's dashboard." },
            { field: "declineNotices", label: "Email a notice when an automatic charge is declined", help: "Only for the nightly auto-charge (Settings -> Payments), never for a charge the office makes. It names the invoice, the amount and the card, says whether the card will be tried again and when, and carries a pay link. The bank's reason is left out." },
          ] as const).map(({ field, label, help }) => {
            const on = automatic?.[field] ?? false;
            return (
              <div key={field} className="space-y-0.5">
                <div className="flex items-center gap-3">
                  <Switch
                    id={`automatic-email-${field}`}
                    checked={on}
                    onCheckedChange={(value) => saveAutomatic.mutate({ [field]: value })}
                    disabled={!canManageSettings || !automatic || saveAutomatic.isPending || (!configured && !on)}
                    data-testid={`switch-automatic-email-${field}`}
                  />
                  <Label htmlFor={`automatic-email-${field}`} className="font-normal">{label}</Label>
                </div>
                <p className="text-xs text-muted-foreground">{help}</p>
                {/* Pass 53 (C6.3g, FB-029): which payments send the receipt - shown only while the switch is on; each tick saves at once. */}
                {field === "receipts" && on && automatic ? (
                  <div className="grid gap-x-4 gap-y-1 pt-1 sm:grid-cols-2" data-testid="block-receipt-kinds">
                    {RECEIPT_PAYMENT_KINDS.map((kind) => (
                      <div key={kind} className="flex items-center gap-2">
                        <Checkbox
                          id={`receipt-kind-${kind}`}
                          checked={automatic.receiptKinds?.[kind] ?? RECEIPT_KIND_SETTINGS[kind].defaultOn}
                          onCheckedChange={(checked) => saveAutomatic.mutate({ receiptKinds: { [kind]: checked === true } as Partial<Record<ReceiptPaymentKind, boolean>> })}
                          disabled={!canManageSettings || saveAutomatic.isPending}
                          data-testid={`checkbox-receipt-kind-${kind}`}
                        />
                        <Label htmlFor={`receipt-kind-${kind}`} className="text-xs font-normal">{RECEIPT_KIND_SETTINGS[kind].label}</Label>
                      </div>
                    ))}
                  </div>
                ) : null}
                {/* Pass 53 (C6.3g, FB-030): who the notice goes to when the payer typed an address on the pay page. */}
                {field === "refundNotices" && on && automatic ? (
                  <div className="space-y-1 pt-1" data-testid="block-refund-notice-recipient">
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor="refund-notice-recipient" className="text-xs font-normal text-muted-foreground">For a pay link payment whose payer typed an address, send it to</Label>
                      <Select
                        value={automatic.refundNoticeRecipient ?? "bill_to"}
                        onValueChange={(value) => saveAutomatic.mutate({ refundNoticeRecipient: value as RefundNoticeRecipient })}
                        disabled={!canManageSettings || saveAutomatic.isPending}
                      >
                        <SelectTrigger id="refund-notice-recipient" className="h-8 w-80" data-testid="select-refund-notice-recipient"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {REFUND_NOTICE_RECIPIENTS.map((value) => (
                            <SelectItem key={value} value={value}>{REFUND_NOTICE_RECIPIENT_LABELS[value]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {automatic.refundNoticeRecipient && automatic.refundNoticeRecipient !== "bill_to" ? (
                      <p className="text-xs text-muted-foreground" data-testid="text-refund-notice-recipient-help">
                        The pay page then says the address may be used for a refund notice. When nothing was typed the notice goes to the Bill To address.
                        {automatic.refundNoticeRecipient === "both" ? " With both, each recipient sees the other's address." : ""}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
          {/* Pass 52 (C6.3d): the nightly job emails the billing run's invoices - bill, email, charge. */}
          <div className="space-y-0.5" data-testid="block-automatic-email-nightly-invoices">
            <div className="flex items-center gap-3">
              <Switch
                id="automatic-email-nightlyInvoices"
                checked={automatic?.nightlyInvoices ?? false}
                onCheckedChange={(value) => saveAutomatic.mutate({ nightlyInvoices: value })}
                disabled={!canManageSettings || !automatic || saveAutomatic.isPending || (!configured && !automatic?.nightlyInvoices)}
                data-testid="switch-automatic-email-nightlyInvoices"
              />
              <Label htmlFor="automatic-email-nightlyInvoices" className="font-normal">Email the nightly billing run's invoices</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Each night, after the billing run and before any card is charged, every invoice the run issued is emailed to its Bill To address with its PDF and a pay link - once per invoice. One with no address is not emailed; it stays under Email unsent invoices on the Invoices screen, where a failed one also returns. Invoices from visits and fees are never sent by the night. Turning this on sends nothing by itself.
            </p>
            {automatic?.nightlyInvoices ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Label htmlFor="automatic-email-nightly-start" className="text-xs font-normal text-muted-foreground">Only invoices issued on or after</Label>
                <Input
                  id="automatic-email-nightly-start"
                  type="date"
                  className="h-8 w-40"
                  value={automatic.nightlyInvoicesStartDate ?? ""}
                  onChange={(e) => { if (e.target.value) saveAutomatic.mutate({ nightlyInvoicesStartDate: e.target.value }); }}
                  disabled={!canManageSettings || saveAutomatic.isPending}
                  data-testid="input-automatic-email-nightly-start"
                />
              </div>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {configured
              ? "Each goes once, to the Bill To address unless set otherwise above, and nothing is sent for payments already taken. If your payment provider also emails customers about payments and refunds, turn that off in its dashboard or a card customer gets two."
              : "Connect an email provider to turn these on."}
          </p>
        </div>

        {/* Pass 54 (C6.3i part 1, FB-031): the invoice email's wording - one line here, the fields and the preview in a dialog. */}
        <InvoiceEmailWordingBlock canManageSettings={canManageSettings} />

        {/* Pass 55 (C6.3i part 2): a copy to the office - one line here, the addresses and the ticks in a dialog. */}
        <EmailOfficeCopyBlock canManageSettings={canManageSettings} />

        {canSeeMessages && (
          <div className="space-y-2" data-testid="block-email-messages">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">Recent messages</p>
              <div className="flex items-center gap-2">
                <Checkbox id="email-messages-problems" checked={problemsOnly} onCheckedChange={(checked) => setProblemsOnly(checked === true)} data-testid="checkbox-email-messages-problems" />
                <Label htmlFor="email-messages-problems" className="text-xs font-normal">Failed, bounced and spam only</Label>
              </div>
            </div>
            {!messages?.length ? (
              <p className="text-xs text-muted-foreground" data-testid="text-email-messages-empty">{problemsOnly ? "No failed or bounced message." : "No message has been sent yet."}</p>
            ) : (
              <div className="max-h-72 space-y-1 overflow-y-auto">
                {messages.map((message) => (
                  <EmailMessageLine key={message.id} message={message} showInvoice />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm font-medium">Recent changes</p>
          {!changes?.length ? (
            <p className="text-xs text-muted-foreground" data-testid="text-email-provider-changes-empty">No provider changes recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {changes.map((entry) => (
                <div key={entry.id} data-testid={`row-email-provider-change-${entry.id}`}>
                  <AuditLogEntryCard entry={entry} showEntityType={false} />
                </div>
              ))}
            </div>
          )}
        </div>

        <AlertDialog open={disconnecting} onOpenChange={setDisconnecting}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Disconnect the email provider?</AlertDialogTitle>
              <AlertDialogDescription>
                The stored API key and webhook secret are cleared. Nothing can be emailed until a provider is connected again; messages still queued will fail. The message log is kept.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction onClick={() => disconnect.mutate()} data-testid="button-email-provider-disconnect-confirm">Disconnect</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
