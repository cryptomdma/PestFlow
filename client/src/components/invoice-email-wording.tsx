import { addDays } from "@shared/agreement-schedule";
// Pass 54 (PLAN_ROADMAP_V2.md C6.3i part 1; FB-031): Settings -> Email - the
// invoice email's wording. One line on the card ("Built-in wording" or which
// parts are the organization's own) and, for whoever manages settings, an
// "Edit wording" dialog: the subject, the greeting, the opening paragraph
// and an optional closing paragraph on one side, the message as a customer
// would read it on the other. The preview runs the function the server
// sends with (shared/email.ts buildInvoiceEmail) over a sample invoice, so
// what it prints is what leaves. A field shows the built-in wording until it
// is changed; blanking one (or typing the built-in text back) returns it to
// the built-in wording. An unknown placeholder is named under its field and
// Save stays off; the server refuses it too.

import { orgToday } from "@shared/org-time";
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import {
  INVOICE_EMAIL_PLACEHOLDERS,
  INVOICE_EMAIL_PLACEHOLDER_LABELS,
  INVOICE_EMAIL_WORDING_PARTS,
  INVOICE_EMAIL_WORDING_SETTINGS,
  buildInvoiceEmail,
  invoiceEmailPlaceholderToken,
  normalizeInvoiceEmailWordingPart,
  validateInvoiceEmailWordingPart,
  type InvoiceEmailPlaceholder,
  type InvoiceEmailWording,
  type InvoiceEmailWordingPart,
  type InvoiceEmailWordingPatch,
  type InvoiceEmailWordingSettings,
} from "@shared/email";

const WORDING_QUERY_KEY = ["/api/settings/invoice-email-wording"];

type FormState = Record<InvoiceEmailWordingPart, string>;
type PreviewCase = "due" | "paid" | "auto";

const PREVIEW_CASES: Record<PreviewCase, string> = {
  due: "A balance due, with a pay link",
  paid: "Paid in full",
  auto: "The card on file will be charged automatically",
};

/** What each field shows: the organization's own wording, else the built-in. */
function formOf(wording: InvoiceEmailWording): FormState {
  const form = {} as FormState;
  for (const part of INVOICE_EMAIL_WORDING_PARTS) form[part] = wording[part] ?? INVOICE_EMAIL_WORDING_SETTINGS[part].builtIn;
  return form;
}

function wordingOf(form: FormState): InvoiceEmailWording {
  const wording = {} as InvoiceEmailWording;
  for (const part of INVOICE_EMAIL_WORDING_PARTS) wording[part] = normalizeInvoiceEmailWordingPart(part, form[part]);
  return wording;
}

/** A day some days from today, as YYYY-MM-DD - the sample invoice's dates. */
function sampleDay(daysAhead: number): string {
  return addDays(orgToday(), daysAhead);
}

export function InvoiceEmailWordingBlock({ canManageSettings }: { canManageSettings: boolean }) {
  const { toast } = useToast();
  const { data } = useQuery<InvoiceEmailWordingSettings>({ queryKey: WORDING_QUERY_KEY });
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [form, setForm] = useState<FormState>(() => formOf({ subject: null, greeting: null, opening: null, closing: null }));
  const [previewCase, setPreviewCase] = useState<PreviewCase>("due");
  const [active, setActive] = useState<InvoiceEmailWordingPart>("opening");
  const fields = useRef<Partial<Record<InvoiceEmailWordingPart, HTMLInputElement | HTMLTextAreaElement | null>>>({});

  const save = useMutation({
    mutationFn: async (patch: InvoiceEmailWordingPatch) => (await apiRequest("PATCH", "/api/settings/invoice-email-wording", patch)).json() as Promise<InvoiceEmailWordingSettings>,
    onSuccess: (saved) => {
      queryClient.setQueryData(WORDING_QUERY_KEY, saved);
      queryClient.invalidateQueries({ queryKey: WORDING_QUERY_KEY });
      invalidateAuditViews();
      setResetting(false);
      setOpen(false);
      toast({
        title: saved.customized ? "Invoice email wording saved" : "The invoice email uses the built-in wording",
        description: "It applies to every invoice email from now on, including one already queued.",
      });
    },
    onError: (err: Error) => {
      setResetting(false);
      toast({ title: "The wording was not saved", description: getApiErrorMessage(err), variant: "destructive" });
    },
  });

  const openDialog = () => {
    if (!data) return;
    setForm(formOf(data.wording));
    setPreviewCase("due");
    setActive("opening");
    setOpen(true);
  };

  const wording = useMemo(() => wordingOf(form), [form]);
  const problems = useMemo(() => {
    const found = {} as Record<InvoiceEmailWordingPart, string | null>;
    for (const part of INVOICE_EMAIL_WORDING_PARTS) found[part] = wording[part] === null ? null : validateInvoiceEmailWordingPart(part, wording[part]!);
    return found;
  }, [wording]);
  const hasProblem = INVOICE_EMAIL_WORDING_PARTS.some((part) => problems[part]);
  const changed = !!data && INVOICE_EMAIL_WORDING_PARTS.some((part) => wording[part] !== data.wording[part]);
  const customizedParts = data ? INVOICE_EMAIL_WORDING_PARTS.filter((part) => data.wording[part] !== null) : [];

  const preview = useMemo(() => {
    const due = sampleDay(14);
    return buildInvoiceEmail({
      orgName: data?.companyName ?? "Your company",
      billToName: "Jordan Sample",
      invoiceNumber: "INV-000123",
      totalCents: 18500,
      balanceDueCents: previewCase === "paid" ? 0 : 18500,
      dueDate: due,
      payLinkUrl: previewCase === "due" ? "https://pay.example.com/sample-link" : null,
      payLinkExpiresAt: previewCase === "due" ? sampleDay(30) : null,
      remitToPhone: data?.remitToPhone ?? null,
      note: null,
      autoCharge: previewCase === "auto" ? { cardLabel: "Visa ending in 4242", on: due } : null,
      wording,
    });
  }, [data, previewCase, wording]);

  // A chip puts its placeholder where the cursor is in the field last clicked.
  const insert = (name: InvoiceEmailPlaceholder) => {
    const token = invoiceEmailPlaceholderToken(name);
    const element = fields.current[active];
    const value = form[active];
    const start = element?.selectionStart ?? value.length;
    const end = element?.selectionEnd ?? value.length;
    setForm((prev) => ({ ...prev, [active]: `${value.slice(0, start)}${token}${value.slice(end)}` }));
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <div className="space-y-1" data-testid="block-invoice-email-wording">
      <p className="text-sm font-medium">Invoice email wording</p>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-muted-foreground" data-testid="text-invoice-email-wording-state">
          {!data
            ? "Checking..."
            : customizedParts.length
              ? `Customized: ${customizedParts.map((part) => INVOICE_EMAIL_WORDING_SETTINGS[part].label.toLowerCase()).join(", ")}. Everything else is the built-in wording.`
              : "Built-in wording. The subject, the greeting, the opening paragraph and a closing paragraph can be reworded."}
        </p>
        {canManageSettings ? (
          <Button type="button" variant="outline" size="sm" onClick={openDialog} disabled={!data} data-testid="button-invoice-email-wording-edit">Edit wording</Button>
        ) : null}
      </div>

      <Dialog open={open} onOpenChange={(next) => !save.isPending && setOpen(next)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl" data-testid="dialog-invoice-email-wording">
          <DialogHeader>
            <DialogTitle>Invoice email wording</DialogTitle>
            <DialogDescription>
              One wording for every invoice email - Send, Email all, Generate &amp; Send, Email unsent invoices and the nightly send. The balance line, the pay button, the automatic-charge sentence, the "Questions?" line and the company name stay as they are. Plain text only.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              {INVOICE_EMAIL_WORDING_PARTS.map((part) => {
                const setting = INVOICE_EMAIL_WORDING_SETTINGS[part];
                const common = {
                  id: `invoice-email-wording-${part}`,
                  value: form[part],
                  onFocus: () => setActive(part),
                  "data-testid": `input-invoice-email-wording-${part}`,
                };
                return (
                  <div key={part} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Label htmlFor={common.id}>{setting.label}{part === "closing" ? " (optional)" : ""}</Label>
                      <span className="text-xs text-muted-foreground">{form[part].length} / {setting.max}</span>
                    </div>
                    {setting.multiline ? (
                      <Textarea
                        {...common}
                        rows={3}
                        ref={(element) => { fields.current[part] = element; }}
                        onChange={(e) => setForm((prev) => ({ ...prev, [part]: e.target.value }))}
                        placeholder={part === "closing" ? "Printed after the pay button, before the \"Questions?\" line. Blank = no closing paragraph." : undefined}
                      />
                    ) : (
                      <Input
                        {...common}
                        autoComplete="off"
                        ref={(element) => { fields.current[part] = element; }}
                        onChange={(e) => setForm((prev) => ({ ...prev, [part]: e.target.value }))}
                      />
                    )}
                    {problems[part] ? (
                      <p className="text-xs text-destructive" data-testid={`text-invoice-email-wording-problem-${part}`}>{problems[part]}</p>
                    ) : part !== "closing" && wording[part] === null ? (
                      <p className="text-xs text-muted-foreground">The built-in wording.</p>
                    ) : null}
                  </div>
                );
              })}
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Insert into the {INVOICE_EMAIL_WORDING_SETTINGS[active].label.toLowerCase()} - click a field first, then a placeholder:</p>
                <div className="flex flex-wrap gap-1.5">
                  {INVOICE_EMAIL_PLACEHOLDERS.map((name) => (
                    <Button key={name} type="button" variant="outline" size="sm" className="h-6 px-2 text-xs" onClick={() => insert(name)} title={invoiceEmailPlaceholderToken(name)} data-testid={`button-invoice-email-placeholder-${name}`}>
                      {INVOICE_EMAIL_PLACEHOLDER_LABELS[name]}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  A placeholder with nothing to print (no Bill To name, no due date) is left out and the space before it closed - "due {invoiceEmailPlaceholderToken("due_date")}" on an invoice with no due date prints "due". A blank subject, greeting or opening means the built-in wording.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">Preview</p>
                <Select value={previewCase} onValueChange={(value) => setPreviewCase(value as PreviewCase)}>
                  <SelectTrigger className="h-8 w-72" data-testid="select-invoice-email-wording-preview"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PREVIEW_CASES) as PreviewCase[]).map((value) => (
                      <SelectItem key={value} value={value}>{PREVIEW_CASES[value]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-md border bg-muted/30 p-3 text-sm">
                <p className="border-b pb-2 text-xs text-muted-foreground">Subject</p>
                <p className="break-words py-2 font-medium" data-testid="text-invoice-email-wording-preview-subject">{preview.subject}</p>
                <p className="border-b pb-2 text-xs text-muted-foreground">Message</p>
                <div className="whitespace-pre-wrap break-words pt-2" data-testid="text-invoice-email-wording-preview-body">{preview.text}</div>
              </div>
              <p className="text-xs text-muted-foreground">
                A sample invoice, in the plain-text form of the message; the formatted form carries the same words, with "Pay online" as a button. A note typed in the Send dialog is printed after the greeting.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setResetting(true)} disabled={save.isPending || !data?.customized} data-testid="button-invoice-email-wording-reset">
              Reset to the built-in wording
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={save.isPending}>Cancel</Button>
              <Button type="button" onClick={() => save.mutate(wording)} disabled={save.isPending || hasProblem || !changed} data-testid="button-invoice-email-wording-save">
                {save.isPending ? "Saving..." : "Save wording"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={resetting} onOpenChange={(next) => !save.isPending && setResetting(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset to the built-in wording?</AlertDialogTitle>
            <AlertDialogDescription>
              Your subject, greeting, opening and closing are removed and every invoice email goes back to the built-in wording. The change is kept in Recent settings changes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my wording</AlertDialogCancel>
            <AlertDialogAction onClick={() => save.mutate({ subject: null, greeting: null, opening: null, closing: null })} data-testid="button-invoice-email-wording-reset-confirm">Reset</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
