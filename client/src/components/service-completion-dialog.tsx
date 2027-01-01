import { useEffect, useMemo, useState } from "react";
import { CardOnFileIndicator } from "@/components/card-on-file-indicator";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { dollarsToCents, centsToDollarString, formatCents } from "@shared/money";
import { ServiceBillingBlock, VisitInitialChargeCallout, useVisitBillingSummary, type VisitBillingDraftPrice } from "@/components/visit-billing-summary";
import { CollectPaymentDialog } from "@/components/collect-payment-dialog";
import { openServiceReportPreviewWindow, showServiceReportPreview } from "@/components/service-report-actions";
import { BillingPlanPill, useBillingPlanById } from "@/components/billing-plan-pill";
import { can, PERMISSIONS, rolesWithPermission } from "@shared/permissions";
import { computeProductionValueCents } from "@shared/production-value";
import { describeTicketLifecycle } from "@shared/ticket-status";
import { applicationAreasOf, deriveTicketTargetPests, formatApplicationAreas, formatTargetPests, matchListEntry, targetPestsOf } from "@shared/material-lists";
import { ListMultiSelect } from "@/components/list-multi-select";
import { DEFAULT_SURCHARGE_LABEL, MAX_SURCHARGE_LABEL_LENGTH, resolveFieldSurchargeGate, surchargeOf } from "@shared/field-surcharge";
import { PesticideRecordGaps, TicketPeopleEditor } from "@/components/pesticide-record";
import { isBaitApplication, isTermiteWork, measurementAskedFor, ticketPeopleOf, type TicketPersonInput } from "@shared/pesticide-record";
import type { AppointmentCrew } from "@shared/appointment-crew";
import { describeBillingProfileTerms } from "@shared/billing-profile-defaults";
import { describeInvoiceTerms } from "@shared/invoice-detail";
import type { Agreement, AgreementTemplate, Appointment, BillingProfile, CustomerNote, MaterialProduct, ProductApplication, Service, ServiceRecord, ServiceType, TargetPest, Technician } from "@shared/schema";

// A material row as the dialog edits it. Pass 20 (C3.4a): `unit` picks from
// the org's unit list and `applicationAreas` from the product's allowed areas
// (the org's area list when the product names none); a value already on the
// row that the list does not name is shown marked, never dropped. The server
// derives areasServiced from every row's areas, so neither body sends that.
// Pass 21 (C3.4b): `targetPests` picks from the org's target-pest list - the
// compliance record of what the product was applied for; the server derives
// the ticket's own targetPests as the ticket-level picks plus every row's,
// and the summary line in the header shows the same union.
interface MaterialLine {
  key: string;
  collapsed: boolean;
  materialProductId: string;
  productName: string;
  amountApplied: string;
  unit: string;
  dilutionLabel: string;
  dilutionRate: string;
  applicationMethod: string;
  device: string;
  applicationAreas: string[];
  targetPests: string[];
  epaRegNumber: string;
  activeIngredientAmount: string;
  /** Pass 62 (C3.9), Pass 64: how much was treated, as typed. */
  areaTreatedSqft: string;
  areaTreatedLinearFt: string;
  notes: string;
}

interface ServiceCompletionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  service: Service | null;
  appointment?: Appointment | null;
  technicians?: Technician[];
  serviceTypes?: ServiceType[];
  defaultTechnicianId?: string | null;
  existingServiceRecord?: ServiceRecord | null;
  onCompleted?: () => void;
  // Pass 18 (PLAN_ROADMAP_V2.md C3.1b; D9): "post" is the technician's flow -
  // finish -> collect -> POST /api/services/:id/complete, the time-out prompt
  // after, a local draft meanwhile. "office-edit" is the review modal's Edit
  // on a posted ticket: the same fields and materials, seeded from
  // existingServiceRecord (required), saved through the gated PATCH
  // /api/service-records/:id (EDIT_TICKET) with the Service's price and type
  // when this user may set them; no collect step, no time-out prompt, no
  // local draft, and the technician and service date editable (the PATCH's
  // content, which a post fixes at start). Defaults to "post".
  mode?: "post" | "office-edit";
}

type DilutionOption = {
  label?: string;
  ratio?: string;
  activeIngredientConcentration?: string | number | null;
};

function createClientKey() {
  return `material-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function emptyMaterial(): MaterialLine {
  return {
    key: createClientKey(),
    collapsed: false,
    materialProductId: "",
    productName: "",
    amountApplied: "",
    unit: "",
    dilutionLabel: "",
    dilutionRate: "",
    applicationMethod: "",
    device: "",
    applicationAreas: [],
    targetPests: [],
    epaRegNumber: "",
    activeIngredientAmount: "",
    areaTreatedSqft: "",
    areaTreatedLinearFt: "",
    notes: "",
  };
}

// A locally saved draft may predate Pass 20 (a single applicationLocation
// string and no applicationAreas); it reads as one area. Pass 21 dropped that
// column and the body field with it, so this restore is the one reader left.
// A draft from before Pass 21 names no row pests.
function materialFromDraft(draft: Partial<MaterialLine> & { applicationLocation?: string | null }): MaterialLine {
  const { applicationLocation, applicationAreas, targetPests, ...rest } = draft;
  return {
    ...emptyMaterial(),
    ...rest,
    applicationAreas: applicationAreasOf({ applicationAreas: Array.isArray(applicationAreas) ? applicationAreas : null, applicationLocation }),
    targetPests: targetPestsOf({ targetPests: Array.isArray(targetPests) ? targetPests : null }),
  };
}

function materialFromApplication(application: ProductApplication): MaterialLine {
  return {
    key: application.id || createClientKey(),
    collapsed: true,
    materialProductId: application.materialProductId || "",
    productName: application.productName || "",
    amountApplied: application.amountApplied || "",
    unit: application.unit || "",
    dilutionLabel: application.dilutionLabel || "",
    dilutionRate: application.dilutionRate || "",
    applicationMethod: application.applicationMethod || "",
    device: application.device || "",
    applicationAreas: applicationAreasOf(application),
    targetPests: targetPestsOf(application),
    epaRegNumber: application.epaRegNumber || "",
    activeIngredientAmount: application.activeIngredientAmount || "",
    areaTreatedSqft: application.areaTreatedSqft != null ? String(application.areaTreatedSqft) : "",
    areaTreatedLinearFt: application.areaTreatedLinearFt != null ? String(application.areaTreatedLinearFt) : "",
    notes: application.notes || "",
  };
}

const FALLBACK_TARGET_PEST_OPTIONS = [
  "Ants",
  "Roaches",
  "Spiders",
  "Rodents",
  "Mosquitoes",
  "Fleas",
  "Ticks",
  "Wasps",
  "Termites",
  "Bed Bugs",
  "Silverfish",
  "Occasional Invaders",
];

function formatDateTimeLocalValue(value: Date | string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function parseDilutionOptions(value: unknown): DilutionOption[] {
  if (!value) return [];
  if (Array.isArray(value)) return value as DilutionOption[];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function uniqueValues(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.map((value) => value?.trim()).filter((value): value is string => !!value)));
}

function getConcentration(product?: MaterialProduct, dilution?: DilutionOption) {
  const dilutionConcentration = Number(dilution?.activeIngredientConcentration ?? "");
  if (Number.isFinite(dilutionConcentration) && dilutionConcentration > 0) return dilutionConcentration;
  const productConcentration = Number(product?.activeIngredientPercent ?? "");
  return Number.isFinite(productConcentration) && productConcentration > 0 ? productConcentration : null;
}

function calculateActiveIngredientAmount(amount: string, concentration: number | null) {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !concentration) return "";
  return (numericAmount * (concentration / 100)).toFixed(4);
}

function getDraftKey(serviceId?: string | null) {
  return serviceId ? `pestflow.service-ticket-draft.${serviceId}` : null;
}

/** "1,200" as 1200; anything that is not a whole number of at least one is not sent. */
function parseFeet(value: string): number | null {
  const feet = Number(value.replace(/,/g, "").trim());
  return Number.isInteger(feet) && feet > 0 ? feet : null;
}

export function ServiceCompletionDialog({
  open,
  onOpenChange,
  service,
  appointment,
  technicians,
  serviceTypes,
  defaultTechnicianId,
  existingServiceRecord,
  onCompleted,
  mode = "post",
}: ServiceCompletionDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const isOfficeEdit = mode === "office-edit";
  const [technicianId, setTechnicianId] = useState("");
  const [serviceDate, setServiceDate] = useState(formatDateTimeLocalValue(new Date()));
  const [notes, setNotes] = useState("");
  // Pass 21 (C3.4b): the ticket-level picks - the "selected" part of the
  // ticket's set; the union with every row's pests is ticketTargetPests below.
  const [targetPests, setTargetPests] = useState<string[]>([]);
  const [conditionsFound, setConditionsFound] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [followUpRequired, setFollowUpRequired] = useState(false);
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [deviceNotes, setDeviceNotes] = useState("");
  const [materials, setMaterials] = useState<MaterialLine[]>([emptyMaterial()]);
  // Pass 62 (C3.9): everybody else on the job. Null until someone changes it: the ticket's own people, else the visit's support crew.
  const [editedPeople, setEditedPeople] = useState<TicketPersonInput[] | null>(null);
  const [ticketServiceTypeId, setTicketServiceTypeId] = useState("");
  const [ticketPrice, setTicketPrice] = useState("");
  // Pass 19 (C3.3): the price as last COMMITTED - seeded with the box, then
  // set when the technician leaves the box - so the billing block and the
  // collect step re-read at the draft price on blur, never on every keystroke.
  const [committedPrice, setCommittedPrice] = useState("");
  // Pass 23 (C3.6): the field surcharge line - the amount as typed, the
  // amount as last committed (the billing read prices it on blur, as the
  // price), and its label (empty = "Cleanout surcharge").
  const [surchargeAmount, setSurchargeAmount] = useState("");
  const [committedSurcharge, setCommittedSurcharge] = useState("");
  const [surchargeLabel, setSurchargeLabel] = useState("");
  // D8: finish -> collect -> post. "Finish & Collect" opens the collection
  // step; "Post Service Ticket" lives there. Office finalization owns
  // "complete", so neither button says it.
  const [collectOpen, setCollectOpen] = useState(false);

  const { data: materialProducts } = useQuery<MaterialProduct[]>({ queryKey: ["/api/material-products"] });
  const { data: productApplications } = useQuery<ProductApplication[]>({ queryKey: ["/api/product-applications"] });
  // Pass 20 (C3.4a): the org's unit list and application-area list
  // (shared/material-lists.ts) - the Unit dropdown's options, and the
  // Application Areas multi-select's when the product names no allowed areas.
  const { data: materialUnitsSetting } = useQuery<{ units: string[] }>({ queryKey: ["/api/settings/material-units"] });
  const { data: applicationAreasSetting } = useQuery<{ areas: string[] }>({ queryKey: ["/api/settings/application-areas"] });
  const unitOptions = materialUnitsSetting?.units ?? [];
  const orgAreaOptions = applicationAreasSetting?.areas ?? [];
  const { data: configuredTargetPests } = useQuery<TargetPest[]>({ queryKey: ["/api/target-pests"] });
  const { data: timeTrackingSetting } = useQuery<{ mode: "AUTO_TIMEOUT_ON_TICKET_POST" | "PROMPT_FOR_TIMEOUT" | "MANUAL_TIMEOUT" }>({
    queryKey: ["/api/settings/service-time-tracking"],
  });
  const { data: agreement } = useQuery<Agreement>({
    queryKey: [`/api/agreements/${service?.agreementId}`],
    enabled: !!service?.agreementId,
  });
  // Pass 23 (C3.6): the agreement's template, whose toggle says whether a
  // surcharge may be added on this ticket - the same rows the server gates on.
  const { data: agreementTemplates } = useQuery<AgreementTemplate[]>({
    queryKey: ["/api/agreement-templates"],
    enabled: open && !!service?.agreementId,
  });
  const agreementTemplate = useMemo(
    () => (agreementTemplates ?? []).find((template) => template.id === agreement?.agreementTemplateId) ?? null,
    [agreement?.agreementTemplateId, agreementTemplates],
  );
  // Pass 19 (C3.3): D6's billing-plan pill on the ticket header for an
  // agreement service.
  const { planById: billingPlanById, isLoading: billingPlansLoading } = useBillingPlanById(open && !!service?.agreementId);
  // Pass 34 (C5.2): the location's resolved billing profile beside the pill
  // - the label, type and terms the visit's invoice will carry, from the
  // same resolver the invoices use (GET /api/locations/:id/billing-profile;
  // a 404 means none resolves, and the line says so).
  const { data: ticketBillingProfile, isError: noTicketBillingProfile } = useQuery<BillingProfile>({
    queryKey: ["/api/locations", service?.locationId, "billing-profile"],
    enabled: open && !!service?.locationId,
    retry: false,
  });
  const ticketBillingProfileTerms = describeBillingProfileTerms(ticketBillingProfile, describeInvoiceTerms);
  // The location's notes for the instructions block (Pass 19): the canonical
  // LOCATION-scope rows in customer_notes, through the read the customer
  // screen's notes panel uses (same query key, so its cache and invalidations
  // are shared). locations.notes is the transitional legacy column - empty
  // everywhere - and is not read here.
  const { data: locationNotes } = useQuery<CustomerNote[]>({
    queryKey: ["/api/notes/location", service?.locationId],
    enabled: open && !!service?.locationId,
  });
  // D6: what this service bills and what is due today, resolved by the
  // server through the same code that prices the visit invoice - not from
  // the agreement row above, which cannot say whether its plan covers the visit.
  const visitAppointmentId = appointment?.id ?? service?.appointmentId ?? null;

  const { data: visitCrew } = useQuery<AppointmentCrew>({
    queryKey: ["/api/appointments", visitAppointmentId, "crew"],
    enabled: open && !!visitAppointmentId && !existingServiceRecord,
  });
  const ticketPeople = (editedPeople
    ?? (existingServiceRecord
      ? ticketPeopleOf(existingServiceRecord).map(({ technicianId: id, role }) => ({ technicianId: id, role }))
      : (visitCrew?.members ?? []).filter((member) => member.role === "SUPPORT").map((member) => ({ technicianId: member.technicianId, role: "APPLIED" as const })))
  ).filter((person) => person.technicianId !== technicianId);
  // Left out while the crew is still loading: the server reads the same crew.
  const peoplePayload = () => (editedPeople || existingServiceRecord || visitCrew || !visitAppointmentId ? { otherPeople: ticketPeople } : {});

  const serviceTypeName = useMemo(() => {
    return serviceTypes?.find((serviceType) => serviceType.id === ticketServiceTypeId || serviceType.id === service?.serviceTypeId)?.name ?? "Service";
  }, [service?.serviceTypeId, serviceTypes, ticketServiceTypeId]);

  const selectedTechnician = useMemo(() => {
    return technicians?.find((technician) => technician.id === technicianId) ?? null;
  }, [technicianId, technicians]);

  // The office's edit never reads or writes the technician's local draft: a
  // stale draft on a shared browser must not seed a posted ticket's edit, and
  // the edit must not overwrite what the technician is drafting.
  const draftKey = isOfficeEdit ? null : getDraftKey(service?.id);
  const existingApplications = useMemo(() => {
    if (!existingServiceRecord) return [];
    return (productApplications ?? []).filter((application) => application.serviceRecordId === existingServiceRecord.id);
  }, [existingServiceRecord, productApplications]);
  const isAgreementGeneratedService = !!service && (!!service.agreementId || service.source === "AGREEMENT_GENERATED");
  const allowServiceOverride = !!service && (!isAgreementGeneratedService || can(user?.role ?? "", PERMISSIONS.ADJUST_PRICE_AGREEMENT));
  // The locked price / type caption: the office is told who may (dev rule 6).
  const agreementLockNote = isOfficeEdit ? `(agreement - ${rolesWithPermission(PERMISSIONS.ADJUST_PRICE_AGREEMENT).join(" or ")} only)` : "(agreement locked)";
  // Pass 23 (C3.6): whether this user may add or change a surcharge here -
  // the server's own gate (shared/field-surcharge.ts), so the input is
  // disabled with the very reason the post would refuse (development rule
  // 6). While an agreement service's agreement and template are loading the
  // input waits rather than guess.
  const storedSurchargeCents = surchargeOf(existingServiceRecord).surchargeCents;
  const surchargeGate = useMemo(() => {
    if (!service) return null;
    const waitingOnAgreement = isAgreementGeneratedService && !!service.agreementId && (!agreement || !agreementTemplates);
    if (waitingOnAgreement) {
      return { code: "LOADING" as const, message: "Checking whether the agreement's template allows a field surcharge..." };
    }
    return resolveFieldSurchargeGate({ actorRole: user?.role ?? "", isAgreementService: isAgreementGeneratedService, template: agreementTemplate, adding: true });
  }, [agreement, agreementTemplate, agreementTemplates, isAgreementGeneratedService, service, user?.role]);
  const surchargeLocked = !!surchargeGate;
  const computedProductionValueCents = useMemo(
    () => computeProductionValueCents(agreement?.priceCents, agreement?.expectedServiceCount),
    [agreement?.priceCents, agreement?.expectedServiceCount],
  );
  const displayPriceCents = service?.priceCents ?? computedProductionValueCents;
  // Pass 19 (C3.3): the draft price the billing read is asked to price -
  // the rule of serviceOverridePayload below, so the figures preview exactly
  // what Post will stamp: only when this user may set the price, only once
  // the committed value differs from what is stored, and for an agreement
  // service never the computed default (which the post leaves unstamped).
  // Null means "the stored figures", the read as it was before this pass.
  // Pass 23 (C3.6): the committed surcharge rides the same draft when it
  // differs from the stored one (an emptied box previews as 0, the removal)
  // and the gate allows - a disabled input never moves the figures.
  const draftPrice = useMemo<VisitBillingDraftPrice | null>(() => {
    if (!service) return null;
    const draft: VisitBillingDraftPrice = { serviceId: service.id };
    if (allowServiceOverride) {
      const cents = dollarsToCents(committedPrice);
      if (cents != null && cents >= 0 && cents !== service.priceCents && !(isAgreementGeneratedService && cents === computedProductionValueCents)) {
        draft.priceCents = cents;
      }
    }
    if (!surchargeLocked) {
      const surchargeCents = dollarsToCents(committedSurcharge) ?? 0;
      if (surchargeCents >= 0 && surchargeCents !== (storedSurchargeCents ?? 0)) {
        draft.surchargeCents = surchargeCents;
      }
    }
    return draft.priceCents === undefined && draft.surchargeCents === undefined ? null : draft;
  }, [allowServiceOverride, committedPrice, committedSurcharge, computedProductionValueCents, isAgreementGeneratedService, service, storedSurchargeCents, surchargeLocked]);
  const { data: visitBilling, isLoading: visitBillingLoading, isError: visitBillingError } = useVisitBillingSummary(open ? visitAppointmentId : null, draftPrice);
  const serviceBilling = visitBilling?.services.find((line) => line.serviceId === service?.id) ?? null;
  const targetPestOptions = useMemo(() => {
    const configured = (configuredTargetPests ?? []).map((pest) => pest.label);
    return configured.length ? configured : FALLBACK_TARGET_PEST_OPTIONS;
  }, [configuredTargetPests]);
  // Pass 21 (C3.4b): the ticket's set as the server will store it - the
  // picks, then every material row's pests, in the list's spelling, deduped
  // (shared/material-lists.ts, the same function storage uses). The header's
  // summary line shows it; the ticket-level control edits only the picks.
  const ticketTargetPests = useMemo(() => deriveTicketTargetPests(targetPestOptions, targetPests, materials), [materials, targetPestOptions, targetPests]);
  const ticketServiceType = serviceTypes?.find((type) => type.id === (ticketServiceTypeId || service?.serviceTypeId));
  const treatedWork = { serviceTypeName: ticketServiceType?.name, serviceTypeCategory: ticketServiceType?.category, targetPests: ticketTargetPests };
  // Pass 64: which measurement this type of service asks for (Settings, Service Types).
  const measurement = measurementAskedFor({ ...treatedWork, treatmentMeasurement: ticketServiceType?.treatmentMeasurement });
  const measuresTreatment = measurement !== "NONE" || isTermiteWork(treatedWork);
  const materialOnlyTargetPests = useMemo(
    () => ticketTargetPests.filter((pest) => !targetPests.some((pick) => matchListEntry([pest], pick) !== null)),
    [targetPests, ticketTargetPests],
  );

  useEffect(() => {
    if (!open || !service) return;
    // An office edit seeds the technician from the ticket alone, so a save
    // with nothing touched sends what the ticket already holds.
    const nextTechnicianId = existingServiceRecord?.technicianId || (isOfficeEdit ? "" : defaultTechnicianId || service.assignedTechnicianId || appointment?.assignedTechnicianId || "");
    const nextServiceDate = formatDateTimeLocalValue(existingServiceRecord?.serviceDate ?? appointment?.scheduledDate ?? new Date());
    // Pass 23: the ticket's surcharge as stored (an office edit, a re-post) seeds the boxes; a locked box keeps it, so a re-post never drops it silently.
    const seededSurcharge = existingServiceRecord?.surchargeCents != null && existingServiceRecord.surchargeCents > 0 ? centsToDollarString(existingServiceRecord.surchargeCents) : "";
    const seededSurchargeLabel = existingServiceRecord?.surchargeLabel ?? "";
    const cachedDraft = draftKey ? localStorage.getItem(draftKey) : null;

    if (cachedDraft) {
      try {
        const parsed = JSON.parse(cachedDraft);
        setTechnicianId(parsed.technicianId || nextTechnicianId);
        setServiceDate(parsed.serviceDate || nextServiceDate);
        setNotes(parsed.notes || "");
        // A draft from before Pass 21 saved the picks comma-joined.
        setTargetPests(Array.isArray(parsed.targetPests)
          ? parsed.targetPests.filter((value: unknown): value is string => typeof value === "string")
          : typeof parsed.targetPests === "string"
            ? parsed.targetPests.split(",").map((value: string) => value.trim()).filter(Boolean)
            : []);
        setConditionsFound(parsed.conditionsFound || "");
        setRecommendations(parsed.recommendations || "");
        setFollowUpRequired(!!parsed.followUpRequired);
        setFollowUpNotes(parsed.followUpNotes || "");
        setDeviceNotes(parsed.deviceNotes || "");
        setEditedPeople(Array.isArray(parsed.otherPeople) ? parsed.otherPeople : null);
        setTicketServiceTypeId(parsed.ticketServiceTypeId || service.serviceTypeId || "");
        const restoredPrice: string = parsed.ticketPrice ?? (service.priceCents != null ? centsToDollarString(service.priceCents) : "");
        setTicketPrice(restoredPrice);
        setCommittedPrice(restoredPrice);
        // A draft from before Pass 23 saved no surcharge; the stored one stands then.
        const restoredSurcharge: string = typeof parsed.surchargeAmount === "string" ? parsed.surchargeAmount : seededSurcharge;
        setSurchargeAmount(restoredSurcharge);
        setCommittedSurcharge(restoredSurcharge);
        setSurchargeLabel(typeof parsed.surchargeLabel === "string" ? parsed.surchargeLabel : seededSurchargeLabel);
        setMaterials(Array.isArray(parsed.materials) && parsed.materials.length ? parsed.materials.map(materialFromDraft) : [emptyMaterial()]);
        return;
      } catch {
        if (draftKey) localStorage.removeItem(draftKey);
      }
    }

    setTechnicianId(nextTechnicianId);
    setServiceDate(nextServiceDate);
    setNotes(existingServiceRecord?.notes || "");
    // The stored set is the union; on an edit it seeds the picks whole, so a
    // pest that arrived through a material stays until someone removes it.
    setTargetPests(existingServiceRecord?.targetPests ?? []);
    setConditionsFound(existingServiceRecord?.conditionsFound || "");
    setRecommendations(existingServiceRecord?.recommendations || "");
    setFollowUpRequired(existingServiceRecord?.followUpRequired ?? false);
    setFollowUpNotes(existingServiceRecord?.followUpNotes || "");
    setDeviceNotes("");
    setEditedPeople(null);
    setTicketServiceTypeId(service.serviceTypeId || "");
    const seededPrice = service.priceCents != null ? centsToDollarString(service.priceCents) : "";
    setTicketPrice(seededPrice);
    setCommittedPrice(seededPrice);
    setSurchargeAmount(seededSurcharge);
    setCommittedSurcharge(seededSurcharge);
    setSurchargeLabel(seededSurchargeLabel);
    setMaterials(existingApplications.length ? existingApplications.map(materialFromApplication) : []);
  }, [appointment?.assignedTechnicianId, appointment?.scheduledDate, defaultTechnicianId, draftKey, existingApplications, existingServiceRecord, isOfficeEdit, open, service]);

  // Agreement-generated services no longer carry a stamped price - prefill
  // the editable field with the live-computed production value once it's
  // available, but only if nothing has set a value yet (a real stamp or a
  // restored draft both win over this).
  useEffect(() => {
    if (!open || !service || service.priceCents != null || ticketPrice.trim() !== "" || computedProductionValueCents == null) return;
    setTicketPrice(centsToDollarString(computedProductionValueCents));
    setCommittedPrice(centsToDollarString(computedProductionValueCents));
  }, [open, service, ticketPrice, computedProductionValueCents]);

  useEffect(() => {
    if (!open) setCollectOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open || !draftKey || !service) return;
    localStorage.setItem(draftKey, JSON.stringify({
      technicianId,
      serviceDate,
      notes,
      targetPests,
      conditionsFound,
      recommendations,
      followUpRequired,
      followUpNotes,
      deviceNotes,
      ticketServiceTypeId,
      ticketPrice,
      surchargeAmount,
      surchargeLabel,
      materials,
      otherPeople: editedPeople,
      savedAt: new Date().toISOString(),
    }));
  }, [conditionsFound, deviceNotes, draftKey, editedPeople, followUpNotes, followUpRequired, materials, notes, open, recommendations, service, serviceDate, surchargeAmount, surchargeLabel, targetPests, technicianId, ticketPrice, ticketServiceTypeId]);

  // The materials as the post and the office edit both send them (the
  // PATCH's replace-all list is the post's shape). Since Pass 20 the server
  // derives areasServiced from these rows' areas, so neither body sends it.
  const materialsPayload = () => materials
    .filter((material) => material.productName.trim())
    .map((material) => ({
      materialProductId: material.materialProductId || null,
      productName: material.productName,
      epaRegNumber: material.epaRegNumber || null,
      dilutionLabel: material.dilutionLabel || null,
      dilutionRate: material.dilutionRate || null,
      amountApplied: material.amountApplied || null,
      unit: material.unit || null,
      activeIngredientAmount: material.activeIngredientAmount || null,
      areaTreatedSqft: parseFeet(material.areaTreatedSqft),
      areaTreatedLinearFt: parseFeet(material.areaTreatedLinearFt),
      applicationMethod: material.applicationMethod || null,
      device: material.device || null,
      applicationAreas: material.applicationAreas.filter((area) => area.trim()),
      // Pass 21: the row's pests; the server folds them into the ticket's set.
      targetPests: material.targetPests.filter((pest) => pest.trim()),
      notes: material.notes || null,
    }));

  // The Service's type and price, under one rule for the post and the office
  // edit: sent only when this user may override them (a manual service, or
  // ADJUST_PRICE_AGREEMENT on an agreement-generated one - the server refuses
  // them otherwise), and an agreement price only if it was deliberately
  // changed from the live-computed default - otherwise left unstamped so
  // production value keeps tracking the agreement (e.g. a later price edit)
  // instead of freezing at whatever the computed value happened to be.
  const serviceOverridePayload = () => ({
    serviceTypeId: allowServiceOverride ? ticketServiceTypeId || null : undefined,
    priceCents: !allowServiceOverride
      ? undefined
      : isAgreementGeneratedService && dollarsToCents(ticketPrice) === computedProductionValueCents
        ? undefined
        : dollarsToCents(ticketPrice),
  });

  // Pass 19 (C3.3): on leaving the price box - dollars.cents formatting, and
  // the committed value the billing read prices from. An empty or unparsable
  // box commits as empty (the stored figures).
  const commitPrice = () => {
    const cents = dollarsToCents(ticketPrice);
    const formatted = cents == null || cents < 0 ? "" : centsToDollarString(cents);
    if (formatted !== ticketPrice) setTicketPrice(formatted);
    setCommittedPrice(formatted);
  };

  // Pass 23 (C3.6): the same on leaving the surcharge box - dollars.cents,
  // and the committed value the billing read prices from; an empty, zero or
  // unparsable box commits as none.
  const commitSurcharge = () => {
    const cents = dollarsToCents(surchargeAmount);
    const formatted = cents == null || cents <= 0 ? "" : centsToDollarString(cents);
    if (formatted !== surchargeAmount) setSurchargeAmount(formatted);
    setCommittedSurcharge(formatted);
  };

  // The surcharge as the post, the office edit and the report preview all
  // send it: the boxes' values, which a locked box holds at what the ticket
  // already carries - unchanged values pass the server's gate untouched, so a
  // template toggled off later never drops a recorded surcharge silently.
  const surchargePayload = () => ({
    surchargeCents: dollarsToCents(surchargeAmount) ?? null,
    surchargeLabel: surchargeLabel.trim() || null,
  });

  // Pass 19 (C3.3): what the technician is told before the work - the
  // agreement's service instructions (defaulted from its template), the
  // service's own notes and the location's notes (pinned first, then newest,
  // one paragraph each) - each labelled, absent when empty. Read from rows
  // the dialog already has or reads; never typed here (instructions are
  // edited where they live).
  const instructions = [
    { label: "Agreement instructions", paragraphs: [agreement?.serviceInstructions ?? ""] },
    { label: "Service notes", paragraphs: [service?.notes ?? ""] },
    {
      label: "Location notes",
      paragraphs: [...(locationNotes ?? [])]
        .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .map((note) => note.body),
    },
  ]
    .map((entry) => ({ ...entry, paragraphs: entry.paragraphs.map((text) => text.trim()).filter((text) => text.length > 0) }))
    .filter((entry) => entry.paragraphs.length > 0);

  const invalidateTicketViews = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/services"] });
    queryClient.invalidateQueries({ queryKey: ["/api/services/by-location"] });
    queryClient.invalidateQueries({ queryKey: ["/api/service-records"] });
    queryClient.invalidateQueries({ queryKey: ["/api/service-records/by-location"] });
    queryClient.invalidateQueries({ queryKey: ["/api/product-applications"] });
    // Prefix-matches the visit billing summary too, so a price edit re-prices
    // the visit wherever it is shown.
    queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
    queryClient.invalidateQueries({ queryKey: ["/api/appointments/by-location"] });
    queryClient.invalidateQueries({ queryKey: ["/api/opportunities"] });
    queryClient.invalidateQueries({ queryKey: ["/api/opportunities/by-location"] });
  };

  const completeMutation = useMutation({
    mutationFn: async () => {
      if (!service) throw new Error("Service is required");
      const response = await apiRequest("POST", `/api/services/${service.id}/complete`, {
        appointmentId: appointment?.id ?? service.appointmentId ?? null,
        technicianId: technicianId || null,
        serviceDate: new Date(serviceDate).toISOString(),
        ...serviceOverridePayload(),
        ...surchargePayload(),
        ...peoplePayload(),
        notes: [notes, deviceNotes ? `Device notes: ${deviceNotes}` : null].filter(Boolean).join("\n\n"),
        targetPests,
        conditionsFound,
        recommendations,
        followUpRequired,
        followUpNotes: followUpRequired ? followUpNotes : null,
        confirmed: false,
        productApplications: materialsPayload(),
      });
      return response.json();
    },
    onSuccess: async () => {
      if (draftKey) localStorage.removeItem(draftKey);
      if (timeTrackingSetting?.mode === "PROMPT_FOR_TIMEOUT" && appointment?.id && !appointment.timeOutAt && window.confirm("Would you like to time out now?")) {
        await apiRequest("POST", `/api/appointments/${appointment.id}/time-out`, {});
      }
      toast({ title: "Service ticket posted", description: "Office review is pending." });
      invalidateTicketViews();
      setCollectOpen(false);
      onCompleted?.();
      onOpenChange(false);
    },
    onError: (error: Error) => toast({ title: "Unable to post service ticket", description: error.message, variant: "destructive" }),
  });

  // Pass 18 (C3.1b): the office's save. The ticket's content through the
  // gated PATCH, the Service's price / type with it when this user may set
  // them; the server refuses a finalized ticket (409, "reopen first") and an
  // agreement price from anyone without ADJUST_PRICE_AGREEMENT (403, naming
  // who may), writes nothing for a save that changes nothing, and logs the
  // rest as `ticket_edited` (the ticket) and `price_overridden` (the Service).
  // No collect step and no time-out prompt: the visit already happened.
  const officeEditMutation = useMutation({
    mutationFn: async () => {
      if (!service || !existingServiceRecord) throw new Error("A posted ticket is required");
      const response = await apiRequest("PATCH", `/api/service-records/${existingServiceRecord.id}`, {
        technicianId: technicianId || null,
        serviceDate: new Date(serviceDate).toISOString(),
        ...serviceOverridePayload(),
        ...surchargePayload(),
        ...peoplePayload(),
        notes: [notes, deviceNotes ? `Device notes: ${deviceNotes}` : null].filter(Boolean).join("\n\n"),
        targetPests,
        conditionsFound,
        recommendations,
        followUpRequired,
        followUpNotes: followUpRequired ? followUpNotes : null,
        productApplications: materialsPayload(),
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Service ticket updated", description: "The change is recorded in the ticket's history." });
      invalidateTicketViews();
      onCompleted?.();
      onOpenChange(false);
    },
    onError: (error: Error) => toast({ title: "Unable to save the ticket", description: getApiErrorMessage(error), variant: "destructive" }),
  });

  // Pass 22 (C3.5): the collect step's "Preview report" - the service report
  // of this ticket as the post would store it, rendered by the server from
  // the same content the post sends (POST /api/service-records/preview-report)
  // and never stored. The tab is opened on the click, before the fetch, so a
  // browser's popup rule sees the gesture; the PDF lands in it when the
  // render answers (a blocked tab falls back to a download).
  const previewReportMutation = useMutation({
    mutationFn: async (target: Window | null) => {
      if (!service) throw new Error("Service is required");
      await showServiceReportPreview(
        {
          serviceId: service.id,
          appointmentId: appointment?.id ?? service.appointmentId ?? null,
          technicianId: technicianId || null,
          serviceDate: new Date(serviceDate).toISOString(),
          serviceTypeId: allowServiceOverride ? ticketServiceTypeId || null : undefined,
          ...surchargePayload(),
          ...peoplePayload(),
          notes: [notes, deviceNotes ? `Device notes: ${deviceNotes}` : null].filter(Boolean).join("\n\n"),
          targetPests,
          conditionsFound,
          recommendations,
          followUpRequired,
          followUpNotes: followUpRequired ? followUpNotes : null,
          productApplications: materialsPayload(),
        },
        target,
      );
    },
    onError: (error: Error) => toast({ title: "Unable to preview the service report", description: getApiErrorMessage(error), variant: "destructive" }),
  });

  const updateMaterial = <K extends keyof MaterialLine>(index: number, key: K, value: MaterialLine[K]) => {
    setMaterials((current) => current.map((material, currentIndex) => {
      if (currentIndex !== index) return material;
      const next = { ...material, [key]: value } as MaterialLine;
      const selectedProduct = materialProducts?.find((product) => product.id === next.materialProductId);
      const dilution = parseDilutionOptions(selectedProduct?.dilutionOptions).find((option) => option.label === next.dilutionLabel);
      return {
        ...next,
        activeIngredientAmount: calculateActiveIngredientAmount(next.amountApplied, getConcentration(selectedProduct, dilution)),
      };
    }));
  };

  const collapseMaterial = (index: number, collapsed: boolean) => {
    setMaterials((current) => current.map((material, currentIndex) => currentIndex === index ? { ...material, collapsed } : material));
  };

  const removeMaterial = (index: number) => {
    setMaterials((current) => current.filter((_, currentIndex) => currentIndex !== index));
  };

  const selectProduct = (index: number, productId: string) => {
    const product = materialProducts?.find((item) => item.id === productId);
    setMaterials((current) => current.map((material, currentIndex) => {
      if (currentIndex !== index || !product) return material;
      const dilution = parseDilutionOptions(product.dilutionOptions).find((option) => option.label === product.defaultDilutionLabel)
        ?? parseDilutionOptions(product.dilutionOptions)[0];
      const next = {
        ...material,
        materialProductId: product.id,
        productName: product.name,
        epaRegNumber: product.epaRegNumber || "",
        dilutionLabel: dilution?.label || product.defaultDilutionLabel || "",
        dilutionRate: dilution?.ratio || "",
        unit: product.defaultUnit || material.unit || "",
        applicationMethod: product.defaultApplicationMethod || "",
        device: product.defaultEquipment || "",
        applicationAreas: product.defaultApplicationArea ? [product.defaultApplicationArea] : [],
      };
      return {
        ...next,
        activeIngredientAmount: calculateActiveIngredientAmount(next.amountApplied, getConcentration(product, dilution)),
      };
    }));
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isOfficeEdit ? "Edit Service Ticket" : existingServiceRecord ? "Service Ticket" : "Create Service Ticket"}</DialogTitle>
        </DialogHeader>
        {service && (
          <div className="space-y-5">
            <div className="rounded-lg border bg-muted/20 p-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{serviceTypeName}</p>
                  {/* Pass 21 (C3.4b): the ticket's target pests - the picks plus every material's - as the server will store them; absent when empty. */}
                  {ticketTargetPests.length > 0 && (
                    <p className="text-sm" data-testid="text-ticket-target-pests"><span className="text-muted-foreground">Target pests:</span> {ticketTargetPests.join(", ")}</p>
                  )}
                  {appointment?.scheduledDate && <p className="text-muted-foreground">Scheduled {new Date(appointment.scheduledDate).toLocaleString()}</p>}
                  <p className="text-xs text-muted-foreground">{isOfficeEdit ? "A saved change is recorded in the ticket's history as Ticket edited." : "Ticket drafts autosave locally on this device."}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge variant="outline" data-testid="badge-ticket-dialog-mode">{isOfficeEdit && existingServiceRecord ? `Office edit - ${describeTicketLifecycle(existingServiceRecord)}` : "Office review pending after post"}</Badge>
                  {/* Pass 19: D6's billing-plan pill - plans attach to agreements, so only an agreement service shows one. */}
                  {agreement && !billingPlansLoading && (
                    <BillingPlanPill agreement={agreement} plan={agreement.billingPlanId ? billingPlanById.get(agreement.billingPlanId) : null} />
                  )}
                  {/* Pass 34 (C5.2): the resolved billing profile - one line, real data or "none". */}
                  {service.locationId && (ticketBillingProfile || noTicketBillingProfile) && (
                    <p className="text-xs text-muted-foreground text-right" data-testid="text-ticket-billing-profile">
                      {ticketBillingProfile
                        ? `Billing profile: ${ticketBillingProfile.label}${ticketBillingProfileTerms ? ` · ${ticketBillingProfileTerms}` : ""} (${ticketBillingProfile.locationId === service.locationId ? "this location" : "account default"})`
                        : "No billing profile resolves for this location"}
                    </p>
                  )}
                  {/* Pass 41 (C6.2a): the card on file - the icon for everyone, the card behind a click. */}
                  <CardOnFileIndicator locationId={service.locationId} idPrefix="ticket" />
                </div>
              </div>
              <div className="mt-3 border-t pt-3">
                {visitAppointmentId ? (
                  <>
                    <ServiceBillingBlock summary={visitBilling} serviceId={service.id} isLoading={visitBillingLoading} isError={visitBillingError} />
                    <VisitInitialChargeCallout summary={visitBilling} className="mt-2" />
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">Not on an appointment - billing is resolved once the visit is scheduled.</p>
                )}
              </div>
            </div>

            {instructions.length > 0 && (
              <div className="space-y-2 rounded-lg border p-3" data-testid="block-ticket-instructions">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Instructions</p>
                {instructions.map((entry) => (
                  <div key={entry.label}>
                    <p className="text-xs font-medium text-muted-foreground">{entry.label}</p>
                    {entry.paragraphs.map((text, index) => (
                      <p key={index} className="mt-0.5 whitespace-pre-wrap text-sm">{text}</p>
                    ))}
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-md border p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Technician</p>
                {isOfficeEdit ? (
                  <>
                    {/* The compliance snapshot (name, license) follows the technician chosen; the server re-copies it. */}
                    <Select value={technicianId || "NONE"} onValueChange={(value) => setTechnicianId(value === "NONE" ? "" : value)}>
                      <SelectTrigger className="mt-1" data-testid="select-edit-technician"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="NONE">Unassigned</SelectItem>
                        {(technicians ?? []).map((technician) => <SelectItem key={technician.id} value={technician.id}>{technician.displayName}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <p className="mt-1 text-xs text-muted-foreground">{selectedTechnician?.licenseId ? `License #${selectedTechnician.licenseId} - copied onto the ticket with the name.` : "The name and license on the ticket follow the technician chosen."}</p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 font-medium">{selectedTechnician?.displayName || "Unassigned"}</p>
                    {selectedTechnician?.licenseId && <p className="text-xs text-muted-foreground">License #{selectedTechnician.licenseId}</p>}
                  </>
                )}
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Service Date / Time</p>
                {isOfficeEdit ? (
                  <>
                    <Input type="datetime-local" className="mt-1" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} data-testid="input-edit-service-date" />
                    <p className="mt-1 text-xs text-muted-foreground">When the work was done.</p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 font-medium">{new Date(serviceDate).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">Locked when ticket is started.</p>
                  </>
                )}
              </div>
            </div>

            <TicketPeopleEditor people={ticketPeople} onChange={setEditedPeople} technicians={technicians ?? []} technicianId={technicianId} recorded={ticketPeopleOf(existingServiceRecord)} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Service Type</Label>
                {allowServiceOverride ? (
                  <Select value={ticketServiceTypeId || "NONE"} onValueChange={(value) => setTicketServiceTypeId(value === "NONE" ? "" : value)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Select service type</SelectItem>
                      {(serviceTypes ?? []).map((serviceType) => <SelectItem key={serviceType.id} value={serviceType.id}>{serviceType.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="rounded-md border bg-muted/20 px-3 py-2 text-sm">{serviceTypeName} <span className="text-xs text-muted-foreground">{agreementLockNote}</span></div>
                )}
              </div>
              <div className="space-y-2">
                <Label>Service Price</Label>
                {allowServiceOverride ? (
                  <Input type="number" inputMode="decimal" min="0" step="0.01" value={ticketPrice} onChange={(event) => setTicketPrice(event.target.value)} onBlur={commitPrice} data-testid="input-ticket-price" />
                ) : (
                  <div className="rounded-md border bg-muted/20 px-3 py-2 text-sm">{displayPriceCents != null ? formatCents(displayPriceCents) : "Not set"} <span className="text-xs text-muted-foreground">{agreementLockNote}</span></div>
                )}
                {serviceBilling?.designation === "PRODUCTION" && (
                  <p className="text-xs text-muted-foreground">Agreement-covered: not billed on this visit. The default shown is the visit's production value.</p>
                )}
              </div>
            </div>

            {/* Pass 23 (C3.6): the field surcharge line - its own BILLABLE line on the visit invoice, never folded
                into the price (D6). Disabled with the reason, never hidden, when the template or the role forbids
                it (development rule 6); a locked box still shows what the ticket carries. */}
            <div className="grid gap-4 sm:grid-cols-2" data-testid="block-ticket-surcharge">
              <div className="space-y-2">
                <Label>Surcharge ($)</Label>
                <Input type="number" inputMode="decimal" min="0" step="0.01" value={surchargeAmount} onChange={(event) => setSurchargeAmount(event.target.value)} onBlur={commitSurcharge} disabled={surchargeLocked} placeholder="0.00" data-testid="input-ticket-surcharge" />
              </div>
              <div className="space-y-2">
                <Label>Surcharge Label</Label>
                <Input value={surchargeLabel} onChange={(event) => setSurchargeLabel(event.target.value.slice(0, MAX_SURCHARGE_LABEL_LENGTH))} disabled={surchargeLocked} placeholder={DEFAULT_SURCHARGE_LABEL} data-testid="input-ticket-surcharge-label" />
              </div>
              <p className={`text-xs sm:col-span-2 ${surchargeGate ? "text-destructive" : "text-muted-foreground"}`} data-testid="text-ticket-surcharge-note">
                {surchargeGate
                  ? surchargeGate.message
                  : "For what scheduling could not see (a larger home, conducive conditions). Charged in addition to the service as its own line on the visit invoice, taxed like the service; leave empty for none."}
              </p>
            </div>

            <div className="space-y-2">
              <Label>Ticket Notes</Label>
              <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What was performed?" />
            </div>

            <div className="space-y-2">
              <Label>Device Notes</Label>
              <Input value={deviceNotes} onChange={(event) => setDeviceNotes(event.target.value)} placeholder="Device IDs/types staged for future tracking" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Conditions Found</Label>
                <Textarea value={conditionsFound} onChange={(event) => setConditionsFound(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Recommendations</Label>
                <Textarea value={recommendations} onChange={(event) => setRecommendations(event.target.value)} />
              </div>
            </div>

            <div className="space-y-3 rounded-lg border p-3">
              <label className="flex items-start gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={followUpRequired}
                  onChange={(event) => setFollowUpRequired(event.target.checked)}
                />
                <span>
                  Follow-up required
                  <span className="block text-xs font-normal text-muted-foreground">Office will use this to contact the customer and schedule next steps.</span>
                </span>
              </label>
              {followUpRequired ? (
                <div className="space-y-1.5">
                  <Label>Follow-up Notes</Label>
                  <Textarea
                    value={followUpNotes}
                    onChange={(event) => setFollowUpNotes(event.target.value)}
                    placeholder="Example: call in 2 weeks, follow up in 30 days, customer wants attic reinspected"
                  />
                </div>
              ) : null}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Structured Materials / Chemicals</Label>
                  <p className="text-xs text-muted-foreground">Areas serviced and the ticket's target pests are derived from every row when the ticket is saved.</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => setMaterials((current) => [emptyMaterial(), ...current])}>
                  Add Material
                </Button>
              </div>
              {/* Pass 21 (C3.4b): the ticket-level target pests, in the Materials
                  section as a searchable multi-select over the org's list (the
                  pill toggles and their search box are gone). These are the
                  picks; the ticket's set is these plus every row's pests, shown
                  in the header. A pick the list does not name (a ticket from
                  before the list, or a deactivated pest) is kept and marked. */}
              <div className="space-y-1.5 rounded-lg border p-3" data-testid="block-ticket-target-pests">
                <Label>Target Pests</Label>
                <ListMultiSelect
                  options={targetPestOptions}
                  value={targetPests}
                  onChange={setTargetPests}
                  placeholder="Select target pests"
                  searchPlaceholder="Search pests"
                  offListCaption="not on the pest list"
                  testId="multiselect-ticket-target-pests"
                />
                <p className="text-xs text-muted-foreground">
                  {materialOnlyTargetPests.length
                    ? `The ticket also records the materials' pests: ${materialOnlyTargetPests.join(", ")}.`
                    : "The ticket records these plus every material's target pests."}
                </p>
              </div>
              {materials.map((material, index) => {
                const selectedProduct = materialProducts?.find((product) => product.id === material.materialProductId);
                const dilutionOptions = parseDilutionOptions(selectedProduct?.dilutionOptions);
                const methodOptions = uniqueValues(selectedProduct?.allowedApplicationMethods ?? []);
                const equipmentOptions = uniqueValues(selectedProduct?.allowedEquipment ?? []);
                // Pass 20: the product's allowed areas, or the org's list when it names none.
                const productAreaOptions = uniqueValues(selectedProduct?.allowedApplicationAreas ?? []);
                const areaOptions = productAreaOptions.length ? productAreaOptions : orgAreaOptions;
                // The Unit dropdown's value: the list's spelling of the row's unit, or the
                // row's own off-list unit, offered as an extra option so it is never dropped.
                const unitOnList = matchListEntry(unitOptions, material.unit);
                const unitValue = unitOnList ?? (material.unit.trim() ? material.unit : "NONE");

                return (
                  <div key={material.key || index} className="space-y-3 rounded-lg border p-3">
                    {material.collapsed ? (
                      <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => collapseMaterial(index, false)}>
                        <span>
                          <span className="block font-medium">{material.productName || "Material"}</span>
                          <span className="block text-xs text-muted-foreground">
                            {[material.amountApplied && `${material.amountApplied} ${material.unit}`.trim(), material.dilutionLabel, formatApplicationAreas(material), formatTargetPests(material) && `for ${formatTargetPests(material)}`, material.activeIngredientAmount && `AI ${material.activeIngredientAmount}`, material.areaTreatedLinearFt && `${material.areaTreatedLinearFt} linear ft`, material.areaTreatedSqft && `${material.areaTreatedSqft} sq ft`].filter(Boolean).join(" - ") || "Tap to edit"}
                          </span>
                        </span>
                        <span className="text-xs text-primary">Edit</span>
                      </button>
                    ) : (
                    <>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label>Product</Label>
                        <Select value={material.materialProductId || "CUSTOM"} onValueChange={(value) => value === "CUSTOM" ? updateMaterial(index, "materialProductId", "") : selectProduct(index, value)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="CUSTOM">Custom / Unlisted</SelectItem>
                            {(materialProducts ?? []).map((product) => (
                              <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Product Name</Label>
                        <Input value={material.productName} onChange={(event) => updateMaterial(index, "productName", event.target.value)} disabled={!!material.materialProductId && !selectedProduct?.allowTechnicianOverride} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>EPA #</Label>
                        <Input value={material.epaRegNumber} onChange={(event) => updateMaterial(index, "epaRegNumber", event.target.value)} disabled={!!material.materialProductId && !selectedProduct?.allowTechnicianOverride} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Dilution</Label>
                        {dilutionOptions.length ? (
                          <Select value={material.dilutionLabel || "NONE"} onValueChange={(value) => {
                            const dilution = dilutionOptions.find((option) => option.label === value);
                            updateMaterial(index, "dilutionLabel", value === "NONE" ? "" : value);
                            updateMaterial(index, "dilutionRate", dilution?.ratio || "");
                          }}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NONE">No dilution</SelectItem>
                              {dilutionOptions.map((option, optionIndex) => {
                                const optionValue = option.label || option.ratio || `Dilution ${optionIndex + 1}`;
                                return <SelectItem key={optionValue} value={optionValue}>{optionValue}</SelectItem>;
                              })}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input value={material.dilutionLabel} onChange={(event) => updateMaterial(index, "dilutionLabel", event.target.value)} placeholder="Label / ratio" />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Amount</Label>
                        <Input value={material.amountApplied} onChange={(event) => updateMaterial(index, "amountApplied", event.target.value)} placeholder="0.5" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>Unit</Label>
                        <Select value={unitValue} onValueChange={(value) => updateMaterial(index, "unit", value === "NONE" ? "" : value)}>
                          <SelectTrigger data-testid={`select-material-unit-${index}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NONE">No unit</SelectItem>
                            {unitOptions.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                            {!unitOnList && material.unit.trim() ? <SelectItem value={material.unit}>{material.unit} (not on the unit list)</SelectItem> : null}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Application Method</Label>
                        {methodOptions.length ? (
                          <Select value={material.applicationMethod || "NONE"} onValueChange={(value) => updateMaterial(index, "applicationMethod", value === "NONE" ? "" : value)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NONE">Select method</SelectItem>
                              {methodOptions.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : <Input value={material.applicationMethod} onChange={(event) => updateMaterial(index, "applicationMethod", event.target.value)} />}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Equipment / Device</Label>
                        {equipmentOptions.length ? (
                          <Select value={material.device || "NONE"} onValueChange={(value) => updateMaterial(index, "device", value === "NONE" ? "" : value)}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NONE">Select equipment</SelectItem>
                              {equipmentOptions.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : <Input value={material.device} onChange={(event) => updateMaterial(index, "device", event.target.value)} />}
                      </div>
                      <div className="space-y-1.5">
                        <Label>Application Areas</Label>
                        <ListMultiSelect
                          options={areaOptions}
                          value={material.applicationAreas}
                          onChange={(areas) => updateMaterial(index, "applicationAreas", areas)}
                          placeholder="Select areas"
                          searchPlaceholder="Search areas"
                          offListCaption={productAreaOptions.length ? "not among this product's areas" : "not on the area list"}
                          testId={`multiselect-material-areas-${index}`}
                        />
                        <p className="text-xs text-muted-foreground">{productAreaOptions.length ? "This product's allowed areas." : "The company's application areas (Settings)."}</p>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Target Pests</Label>
                        <ListMultiSelect
                          options={targetPestOptions}
                          value={material.targetPests}
                          onChange={(pests) => updateMaterial(index, "targetPests", pests)}
                          placeholder="Select pests"
                          searchPlaceholder="Search pests"
                          offListCaption="not on the pest list"
                          testId={`multiselect-material-pests-${index}`}
                        />
                        <p className="text-xs text-muted-foreground">What this product was applied for; added to the ticket's target pests.</p>
                      </div>
                      <div className="space-y-1.5">
                        <Label>Active Ingredient Applied</Label>
                        <Input value={material.activeIngredientAmount} onChange={(event) => updateMaterial(index, "activeIngredientAmount", event.target.value)} placeholder="Calculated" />
                      </div>
                      {/* Pass 62 (C3.9), Pass 64: both on termite work and wherever the service type asks for one, or where a number is already there. */}
                      {(measuresTreatment && !isBaitApplication(material)) || material.areaTreatedLinearFt || material.areaTreatedSqft ? ([
                        { field: "areaTreatedLinearFt", label: "Linear Feet Treated", unit: "linear feet", asked: measurement !== "SQUARE_FT" && measurement !== "NONE", example: "180", testId: "linear-ft" },
                        { field: "areaTreatedSqft", label: "Square Feet Treated", unit: "square feet", asked: measurement !== "LINEAR_FT" && measurement !== "NONE", example: "1200", testId: "sqft" },
                      ] as const).map(({ field, label, unit, asked, example, testId }) => (
                        <div key={field} className="space-y-1.5">
                          <Label>{label}{asked ? null : <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
                          <Input inputMode="numeric" value={material[field]} onChange={(event) => updateMaterial(index, field, event.target.value)} placeholder={example} data-testid={`input-material-${testId}-${index}`} />
                          {material[field].trim() && parseFeet(material[field]) === null ? <p className="text-xs text-destructive">Use a whole number of {unit}.</p> : null}
                        </div>
                      )) : null}
                    </div>
                    <div className="space-y-1.5">
                      <Label>Material Notes</Label>
                      <Input value={material.notes} onChange={(event) => updateMaterial(index, "notes", event.target.value)} />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => removeMaterial(index)}>Remove</Button>
                      <Button type="button" size="sm" onClick={() => collapseMaterial(index, true)}>Done</Button>
                    </div>
                    </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-lg border bg-muted/20 p-3">
              <p className="text-sm font-medium">Future-ready device section</p>
              <p className="text-xs text-muted-foreground">RBS/TBS IDs, GPS locations, and inspection history are staged for a later device-tracking pass.</p>
            </div>

            {/* The business's own number is the office's to fill in, so it is not named here (Ticket Review names it). */}
            <PesticideRecordGaps input={{
              businessLicenseNumber: "the office's",
              technicianName: selectedTechnician?.displayName ?? existingServiceRecord?.technicianName,
              technicianLicenseNumber: existingServiceRecord && existingServiceRecord.technicianId === technicianId ? existingServiceRecord.technicianLicenseNumber ?? selectedTechnician?.licenseId : selectedTechnician?.licenseId,
              otherPeople: ticketPeople.map((person) => {
                const kept = ticketPeopleOf(existingServiceRecord).find((other) => other.technicianId === person.technicianId);
                const profile = technicians?.find((technician) => technician.id === person.technicianId);
                return { ...person, name: kept?.name ?? profile?.displayName ?? "Someone on the job", licenseNumber: kept?.licenseNumber ?? profile?.licenseId ?? null };
              }),
              targetPests: ticketTargetPests,
              measurement,
              materials: materials.map((material) => ({ ...material, areaTreatedSqft: parseFeet(material.areaTreatedSqft), areaTreatedLinearFt: parseFeet(material.areaTreatedLinearFt) })),
            }} />

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              {isOfficeEdit ? (
                <>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={officeEditMutation.isPending}>Cancel</Button>
                  <Button type="button" onClick={() => officeEditMutation.mutate()} disabled={officeEditMutation.isPending || !serviceDate} data-testid="button-save-ticket-edit">
                    {officeEditMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
                  <Button type="button" onClick={() => setCollectOpen(true)} disabled={completeMutation.isPending || !serviceDate} data-testid="button-finish-and-collect">
                    {completeMutation.isPending ? "Posting..." : "Finish & Collect"}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    {service && !isOfficeEdit && (
      <CollectPaymentDialog

        open={open && collectOpen}
        onOpenChange={setCollectOpen}
        appointmentId={visitAppointmentId}
        locationId={appointment?.locationId ?? service.locationId}
        designatedAgreementId={service.agreementId ?? null}
        onPostTicket={() => completeMutation.mutate()}
        postingTicket={completeMutation.isPending}
        draftPrice={draftPrice}
        onPreviewReport={() => previewReportMutation.mutate(openServiceReportPreviewWindow())}
        previewingReport={previewReportMutation.isPending}
      />
    )}
    </>
  );
}
