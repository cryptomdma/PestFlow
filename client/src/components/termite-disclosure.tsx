import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { AddFileButton } from "@/components/stored-files";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useCan } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { centsToDollarString, dollarsToCents, formatCents } from "@shared/money";
import { PERMISSIONS } from "@shared/permissions";
import type { MaterialProduct } from "@shared/schema";
import type { StoredFileInfo } from "@shared/stored-files";
import {
  DISCLOSURE_CONSTRUCTIONS,
  DISCLOSURE_CONSTRUCTION_LABELS,
  DISCLOSURE_TREATMENT_LABELS,
  DISCLOSURE_WORK_KINDS,
  DISCLOSURE_WORK_KIND_LABELS,
  TREATMENTS_BY_WORK_KIND,
  type DisclosureContent,
  type DisclosureDetail,
  type DisclosureSummary,
  type DisclosureWorkKind,
} from "@shared/termite-disclosure";

// The termite disclosure (Pass 66, C3.11b; shared/termite-disclosure.ts): the list on a location's Documents tab and the form behind it.

interface Person { id: string; firstName: string; lastName: string; licenseId?: string | null; status?: string }

const dayLabel = (day: string | null) => (day ? `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}/${day.slice(0, 4)}` : "no date");
const pdfUrl = (id: string) => `/api/disclosures/${id}/pdf`;

export function DisclosuresPanel({ locationId }: { locationId: string }) {
  const { toast } = useToast();
  const allowed = useCan(PERMISSIONS.PREPARE_DISCLOSURES);
  const key = `/api/locations/${locationId}/disclosures`;
  const { data: list, isLoading } = useQuery<DisclosureSummary[]>({ queryKey: [key], enabled: !!locationId && allowed });
  const [openId, setOpenId] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: async (input: { workKind?: DisclosureWorkKind; copyOf?: string }) => (await apiRequest("POST", key, input)).json() as Promise<DisclosureDetail>,
    onSuccess: (created) => {
      queryClient.setQueryData([`/api/disclosures/${created.id}`], created);
      queryClient.invalidateQueries({ queryKey: [key] });
      setOpenId(created.id);
    },
    onError: (error) => toast({ title: "Not started", description: getApiErrorMessage(error), variant: "destructive" }),
  });
  if (!allowed) return null;
  return (
    <Card data-testid="card-disclosures">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base font-semibold">Termite disclosures</CardTitle>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="sm" disabled={create.isPending} data-testid="button-new-disclosure"><Plus className="mr-1 h-3 w-3" /> New disclosure</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {DISCLOSURE_WORK_KINDS.map((kind) => <DropdownMenuItem key={kind} onSelect={() => create.mutate({ workKind: kind })} data-testid={`item-new-disclosure-${kind}`}>{DISCLOSURE_WORK_KIND_LABELS[kind]}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? <Skeleton className="h-12" /> : !list?.length ? <p className="py-4 text-center text-sm text-muted-foreground">No termite estimate for this location yet.</p> : list.map((row) => (
          <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/50 p-3" data-testid={`row-disclosure-${row.id}`}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium">{DISCLOSURE_WORK_KIND_LABELS[row.workKind]} <Badge variant={row.status === "PRINTED" ? "secondary" : "outline"}>{row.status === "PRINTED" ? "Printed" : "Draft"}</Badge></div>
              <p className="text-xs text-muted-foreground">{[dayLabel(row.estimateDate), row.priceCents != null ? formatCents(row.priceCents) : null, row.preparedByName].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="flex gap-1">
              {row.status === "PRINTED" ? (
                <>
                  <Button asChild size="sm" variant="outline"><a href={pdfUrl(row.id)} target="_blank" rel="noreferrer" data-testid={`link-disclosure-pdf-${row.id}`}>Open PDF</a></Button>
                  <Button size="sm" variant="ghost" disabled={create.isPending} onClick={() => create.mutate({ copyOf: row.id })} data-testid={`button-copy-disclosure-${row.id}`}>Copy to a new one</Button>
                </>
              ) : <Button size="sm" variant="outline" onClick={() => setOpenId(row.id)} data-testid={`button-edit-disclosure-${row.id}`}>Continue</Button>}
            </div>
          </div>
        ))}
      </CardContent>
      <Dialog open={!!openId} onOpenChange={(open) => { if (!open) setOpenId(null); }}>
        <DialogContent className="flex max-h-[92vh] max-w-3xl flex-col gap-3 overflow-hidden" aria-describedby={undefined} onInteractOutside={(event) => event.preventDefault()}>
          {openId ? <DisclosureEditor id={openId} listKey={key} onClose={() => setOpenId(null)} /> : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3 border-t pt-3 first:border-t-0 first:pt-0"><h3 className="text-sm font-semibold">{title}</h3>{children}</section>;
}

function DisclosureEditor({ id, listKey, onClose }: { id: string; listKey: string; onClose: () => void }) {
  const { toast } = useToast();
  const key = `/api/disclosures/${id}`;
  const { data } = useQuery<DisclosureDetail>({ queryKey: [key] });
  const filesKey = `/api/locations/${data?.locationId}/files`;
  const { data: files } = useQuery<StoredFileInfo[]>({ queryKey: [filesKey], enabled: !!data });
  const { data: products } = useQuery<MaterialProduct[]>({ queryKey: ["/api/material-products"] });
  const { data: labels } = useQuery<StoredFileInfo[]>({ queryKey: ["/api/product-labels"] });
  const { data: people } = useQuery<Person[]>({ queryKey: ["/api/users"] });
  const [content, setContent] = useState<DisclosureContent | null>(null);
  const [preparedByUserId, setPreparedByUserId] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [missing, setMissing] = useState<string[]>([]);
  useEffect(() => {
    if (!data || content) return;
    setContent(data.content);
    setPreparedByUserId(data.preparedByUserId);
    setPrice(centsToDollarString(data.content.priceCents));
    setMissing(data.missing);
  }, [data, content]);

  const save = async () => {
    const saved = (await (await apiRequest("PATCH", key, { content: { ...content!, products: content!.products.filter((product) => product.materialProductId), priceCents: price.trim() ? dollarsToCents(price) : null }, preparedByUserId })).json()) as DisclosureDetail;
    queryClient.setQueryData([key], saved);
    queryClient.invalidateQueries({ queryKey: [listKey] });
    setMissing(saved.missing);
    return saved;
  };
  const fail = (title: string) => (error: unknown) => toast({ title, description: getApiErrorMessage(error), variant: "destructive" });
  const saveOnly = useMutation({ mutationFn: save, onSuccess: () => toast({ title: "Draft saved" }), onError: fail("Not saved") });
  // The window is opened inside the press, so the browser does not block it, and filled once the draft is saved.
  const preview = useMutation({
    mutationFn: async (target: Window | null) => { try { await save(); if (target) target.location.href = pdfUrl(id); } catch (error) { target?.close(); throw error; } },
    onError: fail("Not saved"),
  });
  const print = useMutation({
    mutationFn: async (target: Window | null) => { try { await save(); await apiRequest("POST", `${key}/print`); if (target) target.location.href = pdfUrl(id); } catch (error) { target?.close(); throw error; } },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [key] }); queryClient.invalidateQueries({ queryKey: [listKey] }); onClose(); },
    onError: fail("Not printed"),
  });
  const discard = useMutation({
    mutationFn: () => apiRequest("POST", `${key}/discard`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [listKey] }); onClose(); },
    onError: fail("Not discarded"),
  });
  const [confirm, setConfirm] = useState<"print" | "discard" | null>(null);

  if (!data || !content) return <><DialogHeader><DialogTitle>Termite disclosure</DialogTitle></DialogHeader><Skeleton className="h-64" /></>;
  const kind = data.workKind;
  const set = (patch: Partial<DisclosureContent>) => setContent((current) => ({ ...current!, ...patch }));
  const busy = saveOnly.isPending || preview.isPending || print.isPending || discard.isPending;
  const retreat = kind === "RETREATMENT";

  type TextKey = { [K in keyof DisclosureContent]: DisclosureContent[K] extends string ? K : never }[keyof DisclosureContent];
  const words = (field: TextKey, label: string, options: { rows?: number; placeholder?: string; help?: string } = {}) => (
    <div className="space-y-1">
      <Label htmlFor={`disclosure-${field}`}>{label}</Label>
      {options.rows === 1
        ? <Input id={`disclosure-${field}`} value={content[field] as string} placeholder={options.placeholder} onChange={(event) => set({ [field]: event.target.value })} data-testid={`input-disclosure-${field}`} />
        : <Textarea id={`disclosure-${field}`} rows={options.rows ?? 2} value={content[field] as string} placeholder={options.placeholder} onChange={(event) => set({ [field]: event.target.value })} data-testid={`input-disclosure-${field}`} />}
      {options.help ? <p className="text-xs text-muted-foreground">{options.help}</p> : null}
    </div>
  );
  const whole = (field: "perimeterFt" | "treatedLinearFt" | "treatedSqft" | "baitStations" | "barrierAmount", label: string) => (
    <div className="space-y-1">
      <Label htmlFor={`disclosure-${field}`}>{label}</Label>
      <Input id={`disclosure-${field}`} inputMode="numeric" value={content[field] ?? ""} onChange={(event) => { const digits = event.target.value.replace(/\D/g, "").slice(0, 8); set({ [field]: digits && Number(digits) > 0 ? Number(digits) : null }); }} data-testid={`input-disclosure-${field}`} />
    </div>
  );
  const ticks = <T extends string>(values: readonly T[], labelsOf: Record<T, string>, chosen: readonly T[], onChange: (next: T[]) => void, testId: string) => (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {values.map((value) => <label key={value} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={chosen.includes(value)} onChange={(event) => onChange(event.target.checked ? [...chosen, value] : chosen.filter((entry) => entry !== value))} data-testid={`${testId}-${value}`} /> {labelsOf[value]}</label>)}
    </div>
  );
  const graphs = (files ?? []).filter((file) => file.kind === "LOCATION_DIAGRAM");
  const licensed = (people ?? []).filter((person) => (person.licenseId?.trim() && person.status !== "inactive") || person.id === preparedByUserId);

  return (
    <>
      <DialogHeader><DialogTitle>{DISCLOSURE_WORK_KIND_LABELS[kind]}: {retreat ? "disclosure" : "estimate and disclosure"}</DialogTitle></DialogHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1" data-testid="form-disclosure">
        <Section title="Estimate">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="disclosure-date">{retreat ? "Date" : "Date of the estimate"}</Label><Input id="disclosure-date" type="date" value={content.estimateDate ?? ""} onChange={(event) => set({ estimateDate: event.target.value || null })} data-testid="input-disclosure-date" /></div>
            <div className="space-y-1">
              <Label>Prepared by</Label>
              <Select value={preparedByUserId ?? "NONE"} onValueChange={(value) => setPreparedByUserId(value === "NONE" ? null : value)}>
                <SelectTrigger data-testid="select-disclosure-preparer"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Nobody yet</SelectItem>
                  {licensed.map((person) => <SelectItem key={person.id} value={person.id}>{person.firstName} {person.lastName}{person.licenseId ? ` (License # ${person.licenseId})` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">The state lets only a licensed technician or certified applicator in the termite category write this.</p>
            </div>
          </div>
        </Section>
        <Section title="Graph of the structure">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {graphs.map((file) => <label key={file.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={content.diagramIds.includes(file.id)} onChange={(event) => set({ diagramIds: event.target.checked ? [...content.diagramIds, file.id] : content.diagramIds.filter((entry) => entry !== file.id) })} data-testid={`check-disclosure-graph-${file.id}`} /><a href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" className="max-w-56 truncate text-primary hover:underline">{file.fileName}</a></label>)}
            <AddFileButton url={`${filesKey}?kind=LOCATION_DIAGRAM`} label="Add graph" invalidate={filesKey} onAdded={(file) => setContent((current) => ({ ...current!, diagramIds: [...current!.diagramIds, file.id] }))} testId="button-disclosure-add-graph" />
          </div>
          <p className="text-xs text-muted-foreground">On the graph: the perimeter in feet, termite activity, conducive conditions, and the areas to be treated.</p>
        </Section>
        <Section title="The structure">
          {kind === "PRE_CONSTRUCTION" ? (
            <div className="flex gap-4">{(["SINGLE_FAMILY", "COMMERCIAL"] as const).map((use) => <label key={use} className="flex items-center gap-2 text-sm"><input type="radio" name="disclosure-use" checked={content.propertyUse === use} onChange={() => set({ propertyUse: use })} /> {use === "COMMERCIAL" ? "Commercial" : "Single family"}</label>)}</div>
          ) : null}
          {ticks(DISCLOSURE_CONSTRUCTIONS, DISCLOSURE_CONSTRUCTION_LABELS, content.constructions, (constructions) => set({ constructions }), "check-disclosure-construction")}
          <div className="grid gap-3 sm:grid-cols-2">{whole("perimeterFt", "Perimeter (linear feet)")}{words("structureMeasurements", "Measurements", { rows: 1, placeholder: "60 x 34 ft, attached garage 20 x 20" })}</div>
          {words("constructionDetails", "Construction details", { placeholder: "Brick veneer on slab, two bath traps, expansion joint at the garage" })}
        </Section>
        <Section title="What you found">
          <div className="grid gap-3 sm:grid-cols-2">
            {words("activeActivity", "Active termites", { placeholder: "Where, or none seen" })}
            {words("previousActivity", "Previous activity", { placeholder: "Where, or none seen" })}
            {words("otherInsectActivity", "Other wood destroying insects", { placeholder: "What and where, or none seen" })}
            {words("conduciveConditions", "Conditions that invite them", { placeholder: "Wood touching soil, leaks, or none seen" })}
          </div>
        </Section>
        <Section title="Treatment">
          {ticks(TREATMENTS_BY_WORK_KIND[kind], DISCLOSURE_TREATMENT_LABELS, content.treatments, (treatments) => set({ treatments }), "check-disclosure-treatment")}
          {content.treatments.includes("OTHER") ? words("otherTreatment", "What the other treatment is", { rows: 1 }) : null}
          {words("areasToTreat", "Areas to be treated", { placeholder: "Full perimeter trench and rod, bath traps, garage expansion joint" })}
          <div className="grid gap-3 sm:grid-cols-2">{whole("treatedLinearFt", "Total linear feet to treat")}{whole("treatedSqft", "Total square feet to treat")}</div>
          <div className="space-y-2">
            <Label>Products</Label>
            {content.products.map((entry, index) => {
              const change = (patch: Partial<typeof entry>) => set({ products: content.products.map((product, at) => (at === index ? { ...product, ...patch } : product)) });
              const hasLabel = labels?.some((label) => label.materialProductId === entry.materialProductId);
              return (
                <div key={index} className="flex flex-wrap items-center gap-2">
                  <div className="min-w-48 flex-1">
                    <Select value={entry.materialProductId} onValueChange={(value) => { const mix = (products?.find((product) => product.id === value)?.dilutionOptions as Array<{ label?: string }> | null)?.[0]?.label; change({ materialProductId: value, concentration: entry.concentration || mix || "" }); }}>
                      <SelectTrigger data-testid={`select-disclosure-product-${index}`}><SelectValue placeholder="Choose a product" /></SelectTrigger>
                      <SelectContent>{(products ?? []).map((product) => <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <Input className="w-40" value={entry.concentration} placeholder="Concentration" aria-label="Concentration" onChange={(event) => change({ concentration: event.target.value })} data-testid={`input-disclosure-concentration-${index}`} />
                  {entry.materialProductId ? <span className={hasLabel ? "text-xs text-muted-foreground" : "text-xs text-amber-700 dark:text-amber-300"}>{hasLabel ? "Label goes with it" : "No label yet"}</span> : null}
                  <Button type="button" variant="ghost" size="icon" aria-label="Remove product" onClick={() => set({ products: content.products.filter((_, at) => at !== index) })}><X className="h-4 w-4" /></Button>
                </div>
              );
            })}
            <Button type="button" variant="outline" size="sm" onClick={() => set({ products: [...content.products, { materialProductId: "", concentration: "" }] })} data-testid="button-disclosure-add-product"><Plus className="mr-1 h-3 w-3" /> Add product</Button>
          </div>
          {content.treatments.includes("BAIT") ? <div className="grid gap-3 sm:grid-cols-2">{whole("baitStations", "Bait stations, at least")}</div> : null}
          {content.treatments.includes("BARRIER") ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {whole("barrierAmount", "Size of the physical barrier")}
              <div className="space-y-1"><Label>In</Label><Select value={content.barrierUnit} onValueChange={(value) => set({ barrierUnit: value as DisclosureContent["barrierUnit"] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="SQUARE_FT">Square feet</SelectItem><SelectItem value="LINEAR_FT">Linear feet</SelectItem></SelectContent></Select></div>
            </div>
          ) : null}
        </Section>
        <Section title={retreat ? "Price (if any)" : "Price"}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor="disclosure-price">Price ($)</Label><Input id="disclosure-price" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} data-testid="input-disclosure-price" /></div>
            {words("priceNotes", "About the price", { rows: 1, placeholder: "Plus sales tax; good for 30 days" })}
          </div>
        </Section>
        <Section title="Warranty">
          <div className="flex gap-4">{[true, false].map((provided) => <label key={String(provided)} className="flex items-center gap-2 text-sm"><input type="radio" name="disclosure-warranty" checked={content.warrantyProvided === provided} onChange={() => set({ warrantyProvided: provided })} data-testid={`radio-disclosure-warranty-${provided}`} /> {provided ? "There is a warranty" : "No warranty"}</label>)}</div>
          {content.warrantyProvided ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">{words("warrantyPeriod", "How long", { rows: 1, placeholder: "One year from the treatment" })}{words("warrantyRenewal", "Renewal and its cost", { rows: 1 })}</div>
              <div className="grid gap-3 sm:grid-cols-2">{words("warrantyObligations", "What each side must do")}{words("warrantyVoidConditions", "What would void it")}</div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={content.warrantyWholeStructure} onChange={(event) => set({ warrantyWholeStructure: event.target.checked })} /> It covers the entire structure treated</label>
              {content.warrantyWholeStructure ? null : words("warrantyAreas", "The areas it covers")}
              {words("warrantyDetails", "Further details", { rows: 3, help: "The next disclosure of this kind starts with this warranty's wording." })}
            </>
          ) : null}
        </Section>
        <Section title="Notes">{words("notes", "Printed with the treatment", { rows: 2 })}</Section>
      </div>
      {missing.length ? <p className="max-h-24 overflow-y-auto rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200" data-testid="text-disclosure-missing">Not on this form yet: {missing.join("; ")}.</p> : null}
      {confirm ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" data-testid="block-disclosure-confirm">
          <p className="text-sm">{confirm === "print" ? "Once printed it stays as it is; a change means a new one." : "Discard this draft?"}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirm(null)} disabled={busy}>Go back</Button>
            {confirm === "print"
              ? <Button type="button" disabled={busy} onClick={() => print.mutate(window.open("", "_blank"))} data-testid="button-disclosure-print-confirm">{print.isPending ? "Saving..." : "Save and open the PDF"}</Button>
              : <Button type="button" variant="destructive" disabled={busy} onClick={() => discard.mutate()} data-testid="button-disclosure-discard-confirm">Discard</Button>}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setConfirm("discard")} data-testid="button-disclosure-discard">Discard</Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={() => saveOnly.mutate()} data-testid="button-disclosure-save">{saveOnly.isPending ? "Saving..." : "Save draft"}</Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => preview.mutate(window.open("", "_blank"))} data-testid="button-disclosure-preview">Preview</Button>
            <Button type="button" disabled={busy} onClick={() => setConfirm("print")} data-testid="button-disclosure-print">Print to sign</Button>
          </div>
        </div>
      )}
    </>
  );
}
