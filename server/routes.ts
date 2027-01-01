import { getOrgTimeZone, isTimeZone, orgDayStart, orgToday } from "@shared/org-time";
import express, { type Express } from "express";
import { LOCATION_FILE_KINDS, MAX_STORED_FILE_BYTES, ORGANIZATION_FILE_KINDS, cleanFileName, describeFileSize, type StoredFileKind } from "@shared/stored-files";
import { DISCLOSURE_WORK_KINDS, disclosureContentSchema } from "@shared/termite-disclosure";
import { StoredFileRefused, checkStoredFile } from "./documents/file-check";
import { createServer, type Server } from "http";
import {
  insertCustomerSchema, insertContactSchema, insertLocationSchema,
  insertServiceTypeSchema, insertAppointmentSchema, insertServiceRecordSchema,
  insertServiceSchema,
  insertProductApplicationSchema, insertMaterialProductSchema, insertInvoiceSchema, insertCommunicationSchema,
  insertBillingProfileSchema,
  insertBillingProfileTemplateSchema,
  insertAgreementSchema,
  insertAgreementTemplateSchema,
  insertAgreementCancellationPolicySchema,
  insertBillingPlanSchema,
  insertTaxRateSchema,
  insertTaxRuleSchema,
  insertTaxExemptionCertificateSchema,
  insertOpportunityDispositionSchema,
  insertTargetPestSchema,
} from "@shared/schema";
import { normalizePhone } from "@shared/phone";
import { OPPORTUNITY_ASSIGNEE_ME, OPPORTUNITY_ASSIGNEE_UNASSIGNED, OPPORTUNITY_SOURCES, OPPORTUNITY_WORK_TYPES } from "@shared/opportunities";
import { MAX_ZONE_NAME_LENGTH } from "@shared/zones";
import {
  AGREEMENT_TYPE_DESCRIPTION_MAX_LENGTH,
  AGREEMENT_TYPE_ERROR_CODES,
  AGREEMENT_TYPE_KEY_MAX_LENGTH,
  AGREEMENT_TYPE_LABEL_MAX_LENGTH,
  AGREEMENT_UNITS,
  SCHEDULING_MODES,
} from "@shared/agreement-types";
import { AUTO_CHARGE_CAP_MAX_CENTS, AUTO_CHARGE_ERROR_CODES, BATCH_CHARGE_MAX_INVOICES } from "@shared/auto-charge";
import { AgreementPaymentMethodError, AutoChargeError } from "./storage";
import type { RequestHandler } from "express";
import { kickOutboxWorker } from "./jobs/outbox-worker";
import { findEmailProviderAccountOrgId } from "./storage";
import { EmailProviderError } from "./integrations/email/index";
import { BATCH_EMAIL_MAX_INVOICES, EMAIL_ADDRESS_MAX, EMAIL_LOG_MAX_LIMIT, EMAIL_MAX_RECIPIENTS, EMAIL_NOTE_MAX, normalizeEmailAddress } from "@shared/email";
import { ZodError, z } from "zod";
import type { Request } from "express";
import { requirePermission } from "./auth";
import { AgreementTypeError, AppointmentCrewError, AppointmentDispositionError, BillingDefaultsError, BillingProfileError, ContactError, DispatchBoardSettingsError, DraftInvoiceDecisionRequiredError, HistoryRevertError, OpportunityAssignmentError, PaymentChargeError, PaymentMethodError, PaymentReturnError, PlacementRefusedError, VisitConflictError, DisclosurePrintedError, PrefinalizationIssueError, RoleProfileError, ServiceCompositionError, ServiceKindError, StatementRefusedError, TechnicianPreferenceError, TicketEditError, TicketLockedError, TicketReopenError, UserError, VisitBillingDraftError, createOrgScopedStorage, findPaymentProviderAccountOrgId } from "./storage";
import { PaymentProviderError } from "./integrations/payments/types";
import { AUTO_CHARGE_AUTHORIZATION_METHODS, AUTO_CHARGE_AUTHORIZATION_NOTE_MAX, PAYMENT_METHOD_CARDHOLDER_NAME_MAX, PAYMENT_METHOD_CONFIGURATION_ID_PATTERN, PAYMENT_METHOD_NICKNAME_MAX, PAYMENT_PROVIDER_MODES } from "@shared/payment-methods";
import { registerPublicPayRoutes } from "./public-pay-routes";
import { registerPublicLoginRoutes } from "./public-login-routes";
import { TECHNICIAN_STATUSES, USER_ERROR_CODES } from "@shared/technicians";
import { USER_STATUSES } from "@shared/users";
import { HISTORY_REVERT_CODES, isBillingAuditEntityType, type RevertableAuditEntityType } from "@shared/audit";
import {
  MAX_EXCLUSION_OVERRIDE_REASON_LENGTH,
  MAX_TECHNICIAN_PREFERENCE_NOTE_LENGTH,
  TECHNICIAN_PREFERENCE_KINDS,
  TECHNICIAN_PREFERENCE_SCOPES,
} from "@shared/technician-preferences";
import { SERVICE_WORK_KINDS } from "@shared/service-kind";
import { isCalendarDay, statementFileName } from "@shared/statements";
import { APPOINTMENT_DISPOSITION_MODES, DISPOSITION_OPPORTUNITY_CHOICES } from "@shared/appointment-disposition";
import { COMPOSITION_ORIGINS } from "@shared/appointment-composition";
import { can, describePermission, describePermissionHolders, PERMISSIONS, type UserRole } from "@shared/permissions";
import { PROCESS_CARD_ERROR_CODES } from "@shared/process-card";
import { PAYMENT_RETURN_NOTE_MAX, PAYMENT_RETURN_REASONS, RETURNED_CHECK_FEE_MAX_CENTS } from "@shared/returned-payments";
import { ROLE_PROFILE_DESCRIPTION_MAX_LENGTH, ROLE_PROFILE_ERROR_CODES, ROLE_PROFILE_KEY_MAX_LENGTH, ROLE_PROFILE_NAME_MAX_LENGTH } from "@shared/role-profiles";
import { INVOICE_ON_FINALIZE_MODES, normalizeInvoiceOnFinalizeMode } from "@shared/invoice-on-finalize";
import { normalizeAttachServiceReport } from "@shared/service-report";
import {
  DISPATCH_BOARD_FIRST_HOUR,
  DISPATCH_BOARD_LAST_HOUR,
  DISPATCH_SNAP_INTERVALS,
  DISPATCH_VIEW_INTERVALS,
  isDispatchSnapInterval,
  isDispatchViewInterval,
  type DispatchBoardSettings,
} from "@shared/dispatch-board";
import { BILLING_PROFILE_STATUSES, BILLING_TYPES, INVOICE_TERMS } from "@shared/billing-profile-defaults";
import { MAX_SURCHARGE_LABEL_LENGTH } from "@shared/field-surcharge";
import { MAX_AREA_TREATED_LINEAR_FT, MAX_AREA_TREATED_SQFT, MAX_BUSINESS_LICENSE_LENGTH, TICKET_PERSON_ROLES, TREATMENT_MEASUREMENTS } from "@shared/pesticide-record";
import {
  INITIAL_CHARGE_AMOUNT_MODES,
  INITIAL_CHARGE_COLLECTORS,
  INITIAL_CHARGE_TYPES,
  initialChargeFromTemplate,
  normalizeInitialCharge,
  validateInitialCharge,
} from "@shared/initial-charge";
import {
  CASH_CONFIRM_AUTHORITY_MESSAGE,
  CREDIT_MEMO_REASON_CODES,
  MANUAL_PAYMENT_METHODS,
  PAYMENT_BATCH_CONFIRM_MAX,
  PAYMENT_LIST_MAX_LIMIT,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
} from "@shared/payments";
import { runBillingCycle, scheduleBillingRun } from "./jobs/billing-run";

function handleZodError(res: any, error: ZodError) {
  const messages = error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
  return res.status(400).json({ message: `Validation error: ${messages}` });
}

function getAuditActor(req: Request) {
  const user = req.user;
  if (!user) {
    return { userId: null, actorLabel: null };
  }

  return {
    userId: user.id,
    actorLabel: `${user.firstName} ${user.lastName}`.trim(),
  };
}

function toIsoStringOrNull(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

/** A body's date: a YYYY-MM-DD day is noon of that day on the organization's clock (Pass 58), anything else an instant. */
function parseDayOrInstant(value: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(orgDayStart(value).getTime() + 12 * 3_600_000) : new Date(value);
}

function toDateOnlyStringOrNull(value: Date | null | undefined) {
  return value ? value.toISOString().slice(0, 10) : null;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Pass 57 (C5.10): the field's own routes (time in / out, the cancel or reschedule request, adding a service, its
  // type). Schedule work opens every visit; a role that may open another technician's day may work it; anybody else
  // works the visits they lead or support. 403 VISIT_NOT_YOURS.
  const refuseVisitWork = (res: any) =>
    res.status(403).json({
      code: "VISIT_NOT_YOURS",
      message: `You can only do this on your own visits - ${describePermissionHolders(PERMISSIONS.SCHEDULE_WORK)} can do it for you (Schedule work)`,
    });
  const requireOwnVisit: RequestHandler<any> = async (req, res, next) => {
    try {
      const role = req.user?.role ?? "";
      if (can(role, PERMISSIONS.SCHEDULE_WORK) || can(role, PERMISSIONS.VIEW_OTHER_TECHNICIAN_WORK)) return next();
      if (req.user && (await req.storage.isTechnicianOnVisit(req.params.id, req.user.id))) return next();
      return refuseVisitWork(res);
    } catch (error) {
      next(error);
    }
  };

  // Pass 39 (C5.8): the two legacy billing pointers are gone from the schema
  // (and the columns from the DB), so no customer or location body can name
  // one - a `billingProfileId` / `defaultBillingProfileId` in a body is
  // stripped like any unknown key (these schemas are not strict). A new
  // location's account is derived from its customer (storage createLocation
  // resolves it), so `accountId` leaves the two create bodies too.
  const createCustomerWithLocationSchema = z.object({
    customer: insertCustomerSchema,
    location: insertLocationSchema.omit({ customerId: true, accountId: true, isPrimary: true }),
    initialContact: insertContactSchema
      .omit({ customerId: true, locationId: true })
      .optional(),
  });
  const createLocationSchema = insertLocationSchema.omit({ accountId: true });
  const createLocationWithContactSchema = z.object({
    location: createLocationSchema,
    initialContact: insertContactSchema
      .omit({ customerId: true, locationId: true })
      .optional(),
  });
  const updateLocationProfileSchema = z.object({
    location: insertLocationSchema
      .omit({ customerId: true, accountId: true, isPrimary: true })
      .partial(),
    customer: insertCustomerSchema
      .pick({
        firstName: true,
        lastName: true,
        companyName: true,
        email: true,
        phone: true,
        customerType: true,
      })
      .partial()
      .optional(),
  });
  const saveScopedNoteSchema = z.object({
    scope: z.enum(["ACCOUNT", "LOCATION"]),
    customerId: z.string().nullable().optional(),
    locationId: z.string().nullable().optional(),
    body: z.string(),
  }).superRefine((value, ctx) => {
    if (value.scope === "ACCOUNT" && !value.customerId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customerId"],
        message: "customerId is required for account-scoped notes",
      });
    }

    if (value.scope === "LOCATION" && !value.locationId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["locationId"],
        message: "locationId is required for location-scoped notes",
      });
    }
  });
  // Three ways to ask, one route: `locationId` for the location screen's
  // rollup, `customerId` (Pass 33, C5.1b) for the customer screen's - every
  // location of the account plus the account-level rows, each row annotated
  // with its location - and `entityType`+`entityId` for one record's own
  // trail (what passes 3-8 need for an invoice or a payment). Exactly one
  // form per request. entityType stays a free string rather than the
  // AuditEntityType union - it filters rows that predate the union and may
  // hold anything.
  const auditLogQuerySchema = z
    .object({
      locationId: z.string().min(1).optional(),
      customerId: z.string().min(1).optional(),
      entityType: z.string().min(1).optional(),
      entityId: z.string().min(1).optional(),
      limit: z.coerce.number().int().positive().optional(),
    })
    .superRefine((value, ctx) => {
      // Pass 39 (C5.8): entityType alone is a form of its own - every row of
      // the type, org-wide (the Settings page's app_setting list); entityId
      // narrows it and means nothing without it.
      const byEntity = !!value.entityType;
      const forms = [!!value.locationId, !!value.customerId, byEntity].filter(Boolean).length;
      if (forms === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["locationId"],
          message: "Provide locationId, customerId, or entityType (with an optional entityId)",
        });
      }
      if (value.entityId && !value.entityType) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["entityType"], message: "entityId needs an entityType" });
      }
      if (forms > 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["locationId"],
          message: "locationId, customerId and entityType/entityId cannot be combined",
        });
      }
    });
  const updateContactSchema = insertContactSchema
    .pick({
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      phoneType: true,
      role: true,
      isPrimary: true,
    })
    .partial();
  const nullableDateSchema = z.preprocess((value) => {
    if (value === "" || value === null || value === undefined) {
      return null;
    }
    return value;
  }, z.coerce.date().nullable());
  const serviceStatusSchema = z.enum(["DRAFT", "PENDING_SCHEDULING", "SCHEDULED", "COMPLETED", "CANCELLED"]);
  // Single-L CANCELED is intentional and distinct from serviceStatusSchema's
  // CANCELLED - appointments and services keep separate vocabularies.
  const appointmentStatusSchema = z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELED"]);
  const serviceSourceSchema = z.enum(["MANUAL", "AGREEMENT_GENERATED", "AGREEMENT_INITIAL"]);
  // Pass 24 (C3.7): the work kind on a type (its default) and on a service
  // (the instance); the callback link rides the service body. Absent on a
  // service means "the type's default"; storage decides and refuses.
  const serviceWorkKindSchema = z.enum(SERVICE_WORK_KINDS);
  const serviceTypeSchema = insertServiceTypeSchema.extend({
    workKind: serviceWorkKindSchema.optional(),
    treatmentMeasurement: z.enum(TREATMENT_MEASUREMENTS).optional(),
  });
  // Pass 36 (C5.4): one list with the client's labels (shared/agreement-types.ts SCHEDULING_MODES).
  const agreementSchedulingModeSchema = z.enum(SCHEDULING_MODES);
  const serviceSchema = insertServiceSchema.extend({
    status: serviceStatusSchema,
    source: serviceSourceSchema,
    dueDate: z.string().nullable().optional(),
    generatedForDate: z.string().nullable().optional(),
    serviceWindowStart: z.string().nullable().optional(),
    serviceWindowEnd: z.string().nullable().optional(),
    schedulingMode: agreementSchedulingModeSchema.nullable().optional(),
    workKind: serviceWorkKindSchema.optional(),
    answersServiceId: z.string().min(1).nullable().optional(),
  }).superRefine((value, ctx) => {
    if (!value.customerId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customerId"], message: "customerId is required" });
    if (!value.locationId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["locationId"], message: "locationId is required" });
    if (!value.serviceTypeId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["serviceTypeId"], message: "serviceTypeId is required" });
  });
  // Pass 28 (C4.3a): a generic PATCH cannot detach a service (appointmentId
  // null is a 400 here; storage refuses a status move to CANCELLED or from
  // SCHEDULED to PENDING_SCHEDULING with 409 SERVICE_CANCEL_REQUIRED /
  // SERVICE_REMOVE_REQUIRED) - the composition routes below own both, with
  // the reason, the representative, the end date and the audit row. An
  // unchanged status echoed by the customer Edit form still passes.
  const updateServiceSchema = insertServiceSchema.extend({
    status: serviceStatusSchema.optional(),
    source: serviceSourceSchema.optional(),
    appointmentId: z.string().min(1).optional(),
    dueDate: z.string().nullable().optional(),
    generatedForDate: z.string().nullable().optional(),
    serviceWindowStart: z.string().nullable().optional(),
    serviceWindowEnd: z.string().nullable().optional(),
    schedulingMode: agreementSchedulingModeSchema.nullable().optional(),
    workKind: serviceWorkKindSchema.optional(),
    answersServiceId: z.string().min(1).nullable().optional(),
  }).partial();
  // Pass 28 (C4.3a; shared/appointment-composition.ts): the composition of a
  // visit. Strict bodies; storage refuses with a code (400 / 403 / 404 / 409).
  const newPlacedServiceSchema = z.object({
    serviceTypeId: z.string().min(1),
    expectedDurationMinutes: z.number().int().min(0).nullable().optional(),
    priceCents: z.number().int().min(0).nullable().optional(),
    notes: z.string().nullable().optional(),
    timeWindow: z.string().nullable().optional(),
    workKind: serviceWorkKindSchema.optional(),
    answersServiceId: z.string().min(1).nullable().optional(),
  }).strict();
  const appointmentServiceAddSchema = z.object({
    serviceId: z.string().min(1).optional(),
    service: newPlacedServiceSchema.optional(),
    // Pass 29 (C4.3b): OFFICE (default) or FIELD - the technician's
    // Appointment Details. FIELD turns on the one-time-only rule, the
    // flag stamp and the next-stop check in storage.
    origin: z.enum(COMPOSITION_ORIGINS).optional(),
  }).strict().superRefine((value, ctx) => {
    if ((value.serviceId === undefined) === (value.service === undefined)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["serviceId"], message: "Name exactly one of serviceId (a pending service) or service (a new one)" });
    }
  });
  const appointmentServiceUpdateSchema = z.object({
    serviceTypeId: z.string().min(1).optional(),
    expectedDurationMinutes: z.number().int().min(0).nullable().optional(),
    confirmConflicts: z.boolean().optional(),
  }).strict().superRefine((value, ctx) => {
    if (value.serviceTypeId === undefined && value.expectedDurationMinutes === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["serviceTypeId"], message: "Name the type or the duration to change" });
    }
  });
  const serviceCancelSchema = z.object({
    reasonCode: z.string().trim().min(1, "A cancel reason from the settings list is required"),
    notes: z.string().nullable().optional(),
    opportunity: z.enum(DISPOSITION_OPPORTUNITY_CHOICES),
  }).strict();
  const appointmentSchema = insertAppointmentSchema.extend({
    generatedForDate: nullableDateSchema.optional(),
    scheduledDate: z.coerce.date(),
    scheduledEndDate: nullableDateSchema.optional(),
    timeInAt: nullableDateSchema.optional(),
    timeOutAt: nullableDateSchema.optional(),
    // Optional, not required: the column has a SCHEDULED default and internal
    // creators omit it. Present-but-invalid still fails validation.
    status: appointmentStatusSchema.optional(),
  });
  // Pass 27 (C4.2): a status of CANCELED on the PATCH is refused by storage
  // with 409 CANCEL_DISPOSITION_REQUIRED - cancelling is the disposition
  // route's, with its reason, requeue, opportunity choice and audit row. The
  // Q3 voidDraftInvoices answer left with it.
  // Pass 30 (C4.4): `overrideExclusion: { reason }` - a manager placing a
  // technician the customer EXCLUDED (OVERRIDE_TECHNICIAN_EXCLUSION, checked
  // in storage with the exclusion). Taken off the body before the row is
  // written.
  const exclusionOverrideSchema = z.object({
    reason: z.string().max(MAX_EXCLUSION_OVERRIDE_REASON_LENGTH),
  }).strict();
  // Pass 30b: `acknowledgePreference: true` - the user confirmed placing
  // someone other than the customer's preferred technician.
  const createAppointmentSchema = appointmentSchema.extend({
    overrideExclusion: exclusionOverrideSchema.optional(),
    acknowledgePreference: z.boolean().optional(),
    // Pass 63 (C4.6): the user confirmed a double booking (VISIT_SCHEDULE_CONFLICT).
    confirmConflicts: z.boolean().optional(),
  });
  const updateAppointmentSchema = appointmentSchema.partial().extend({
    overrideExclusion: exclusionOverrideSchema.optional(),
    acknowledgePreference: z.boolean().optional(),
    // Pass 63 (C4.6): the user confirmed a double booking (VISIT_SCHEDULE_CONFLICT).
    confirmConflicts: z.boolean().optional(),
  });
  // A bare day is that day here (Pass 58), and a time with no zone is refused: the server's own clock is nobody's.
  const ticketDateSchema = z
    .union([z.date(), z.string().refine((value) => /^\d{4}-\d{2}-\d{2}$|(Z|[+-]\d{2}:?\d{2})$/.test(value), "Send a day or a time with its zone").transform(parseDayOrInstant)])
    .pipe(z.date());
  // Pass 62 (C3.9): who else was on the job, and how much a product was put on. The names, the licenses and the
  // business's number are copied by the server, so no body carries them.
  const ticketPeopleSchema = z.array(z.object({ technicianId: z.string().min(1), role: z.enum(TICKET_PERSON_ROLES) }).strict()).max(20);
  const ticketMaterialSchema = insertProductApplicationSchema.omit({ serviceRecordId: true }).extend({
    areaTreatedSqft: z.number().int().min(1).max(MAX_AREA_TREATED_SQFT).nullable().optional(),
    areaTreatedLinearFt: z.number().int().min(1).max(MAX_AREA_TREATED_LINEAR_FT).nullable().optional(),
  });
  const serviceRecordSchema = insertServiceRecordSchema.omit({ serviceDate: true, otherPeople: true, businessLicenseNumber: true }).extend({
    serviceDate: ticketDateSchema,
  }).superRefine((value, ctx) => {
    if (!value.serviceId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["serviceId"], message: "serviceId is required" });
    }
  });
  // D9 (Pass 16): the office's edit of a posted ticket - its content only.
  // Strict, so a lifecycle column (`confirmed`, `ticketStatus`, the stamps,
  // `readyForBilling`) or an identity column (service, appointment, customer,
  // location) is refused, not silently written: `{ confirmed: true }` was the
  // pre-Phase-1 Service History "Confirm", which completed a Service without
  // finalization. Finalize and reopen are their own routes. Materials are
  // replace-all when sent (the post's shape), untouched when omitted. Pass 18
  // (C3.1b): the Service's type and price ride along in the post's shape,
  // applied to the Service by storage under the post's rule (ADJUST_PRICE_AGREEMENT
  // on an agreement-generated service, 403 otherwise) and the price logged
  // `price_overridden` - never through the ungated PATCH /api/services/:id.
  // Pass 20 (C3.4a): a material row carries applicationAreas[]; when
  // materials are sent, areasServiced is derived from them by storage and
  // the body's areasServiced counts only if no row names an area. Units and
  // areas are put in the org's lists' spelling; an off-list value is kept.
  // Pass 21 (C3.4b): a row carries targetPests[] too (drizzle-zod reads the
  // column into the row schema below), spelled from the target_pests list
  // the same way; the ticket's targetPests as stored are the body's picks
  // (the stored set when omitted) plus every row's pests - the rows sent, or
  // the existing rows when none are. applicationLocation left the row's
  // shape with its column.
  const updateServiceRecordSchema = z.object({
    serviceDate: ticketDateSchema.optional(),
    technicianId: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    targetPests: z.array(z.string()).nullable().optional(),
    areasServiced: z.string().nullable().optional(),
    conditionsFound: z.string().nullable().optional(),
    recommendations: z.string().nullable().optional(),
    followUpRequired: z.boolean().optional(),
    followUpNotes: z.string().nullable().optional(),
    customerSignature: z.boolean().nullable().optional(),
    otherPeople: ticketPeopleSchema.optional(),
    productApplications: z.array(ticketMaterialSchema).optional(),
    serviceTypeId: z.string().nullable().optional(),
    priceCents: z.number().int().nullable().optional(),
    // Pass 23 (C3.6): the field surcharge line - omitted keeps it, null or
    // 0 removes it, a positive amount records or changes it (the label
    // defaulting to "Cleanout surcharge"); gated by ADD_FIELD_SURCHARGE and
    // the agreement template's toggle (403 with a code), logged
    // `surcharge_recorded`. A negative or fractional amount is a 400.
    surchargeCents: z.number().int().min(0).nullable().optional(),
    surchargeLabel: z.string().max(MAX_SURCHARGE_LABEL_LENGTH).nullable().optional(),
  }).strict();
  // The post. Pass 20: the same material rule as the PATCH above -
  // areasServiced derives from the rows' applicationAreas, the body's text
  // only when no row names an area. Pass 21: targetPests as stored are the
  // technician's picks plus every row's targetPests.
  const completeServiceSchema = z.object({
    appointmentId: z.string().nullable().optional(),
    technicianId: z.string().nullable().optional(),
    otherPeople: ticketPeopleSchema.optional(),
    serviceDate: ticketDateSchema,
    serviceTypeId: z.string().nullable().optional(),
    priceCents: z.number().int().nullable().optional(),
    notes: z.string().nullable().optional(),
    targetPests: z.array(z.string()).nullable().optional(),
    areasServiced: z.string().nullable().optional(),
    conditionsFound: z.string().nullable().optional(),
    recommendations: z.string().nullable().optional(),
    followUpRequired: z.boolean().nullable().optional(),
    followUpNotes: z.string().nullable().optional(),
    customerSignature: z.boolean().nullable().optional(),
    confirmed: z.boolean().nullable().optional(),
    productApplications: z.array(ticketMaterialSchema).optional(),
    // Pass 23 (C3.6): the surcharge line; a post writes the ticket whole, so
    // an omitted or zero amount means none. Same gate and audit row as the
    // PATCH's.
    surchargeCents: z.number().int().min(0).nullable().optional(),
    surchargeLabel: z.string().max(MAX_SURCHARGE_LABEL_LENGTH).nullable().optional(),
  });
  // Pass 22 (C3.5): the service report preview of an unposted ticket - the
  // post's content shape plus the service it belongs to; rendered, never stored.
  const previewServiceReportSchema = completeServiceSchema.extend({
    serviceId: z.string().min(1),
  });
  const attachServiceReportSchema = z.object({
    enabled: z.boolean(),
  });
  // Pass 31 (C4.5): a partial change to the dispatch board's settings. Each
  // value present is checked on its own here; the four together (start before
  // end, snap not coarser than the view) in storage against what is stored.
  const dispatchBoardSettingsSchema = z.object({
    viewIntervalMinutes: z.number().int().refine(isDispatchViewInterval, { message: `must be one of ${DISPATCH_VIEW_INTERVALS.join(", ")}` }).optional(),
    snapMinutes: z.number().int().refine(isDispatchSnapInterval, { message: `must be one of ${DISPATCH_SNAP_INTERVALS.join(", ")}` }).optional(),
    defaultStartHour: z.number().int().min(DISPATCH_BOARD_FIRST_HOUR).max(DISPATCH_BOARD_LAST_HOUR - 1).optional(),
    defaultEndHour: z.number().int().min(DISPATCH_BOARD_FIRST_HOUR + 1).max(DISPATCH_BOARD_LAST_HOUR).optional(),
  }).strict().refine((body) => Object.values(body).some((value) => value !== undefined), { message: "nothing to change" });
  const materialProductSchema = insertMaterialProductSchema.extend({
    activeIngredientPercent: z.union([z.string(), z.number()]).nullable().optional()
      .transform((value) => value === undefined || value === null || value === "" ? null : String(value)),
    dilutionOptions: z.any().nullable().optional(),
  });
  const updateMaterialProductSchema = materialProductSchema.partial();
  const targetPestSchema = insertTargetPestSchema.extend({
    label: z.string().min(1),
  });
  const updateTargetPestSchema = targetPestSchema.partial();
  const updateBillingProfileTemplateSchema = insertBillingProfileTemplateSchema.partial();
  // Pass 34 (C5.2): a billing profile instance as a screen writes it - the
  // vocabulary checked (shared/billing-profile-defaults.ts), the card / ACH
  // tokens and the last four never typed (Phase 6's capture, C6.1), unknown
  // keys refused. The rules that span rows (one active override per
  // location, one active default per account, the location in the account,
  // and - since Pass 39 (C5.8) - a `templateId` that names one of the org's
  // templates, 400 BILLING_PROFILE_TEMPLATE_UNKNOWN, since the foreign key
  // would make an unknown id a 500) are storage's, inside the write's
  // transaction.
  const billingProfileWriteSchema = insertBillingProfileSchema
    .omit({ cardOnFileToken: true, achToken: true, lastFour: true })
    .extend({
      label: z.string().trim().min(1, "Label is required"),
      billingType: z.enum(BILLING_TYPES).optional(),
      invoiceTerms: z.enum(INVOICE_TERMS).nullable().optional(),
      status: z.enum(BILLING_PROFILE_STATUSES).optional(),
      // Pass 40 (C6.1): the profile's card - an ACTIVE card of its account
      // (storage refuses any other, 400 BILLING_PROFILE_PAYMENT_METHOD_UNKNOWN);
      // null = the account's default card.
      defaultPaymentMethodId: z.string().trim().min(1).nullable().optional(),
      // Pass 46 (C6.3): where the profile's invoices are emailed - one
      // address, stored lower-cased; blank / null = none.
      billingEmail: z
        .string()
        .trim()
        .max(EMAIL_ADDRESS_MAX)
        .nullable()
        .optional()
        .transform((value, ctx) => {
          if (value === undefined) return undefined;
          if (!value) return null;
          const address = normalizeEmailAddress(value);
          if (!address) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Billing email is not an email address" });
            return z.NEVER;
          }
          return address;
        }),
    })
    .strict();
  const updateBillingProfileSchema = billingProfileWriteSchema.partial();
  const serviceTimeTrackingModeSchema = z.object({
    mode: z.enum(["AUTO_TIMEOUT_ON_TICKET_POST", "PROMPT_FOR_TIMEOUT", "MANUAL_TIMEOUT"]),
  });
  const appointmentCancelReasonsSchema = z.object({
    reasons: z.array(z.string().trim().min(1)).min(1),
  });
  const invoiceOnFinalizeModeSchema = z.object({
    mode: z.enum(INVOICE_ON_FINALIZE_MODES),
  });
  const appointmentCancelRescheduleSchema = z.object({
    reason: z.string().trim().min(1, "Reason is required"),
    notes: z.string().nullable().optional(),
    rescheduleRequested: z.boolean().optional(),
    voidDraftInvoices: z.boolean().optional(),
  });
  // Pass 27 (C4.2): the one cancel / reschedule path. Strict: the mode and
  // the opportunity choice are always stated; the reason is required for
  // CANCEL and checked against the settings list by storage.
  const appointmentDispositionSchema = z.object({
    mode: z.enum(APPOINTMENT_DISPOSITION_MODES),
    reasonCode: z.string().trim().nullable().optional(),
    notes: z.string().nullable().optional(),
    opportunity: z.enum(DISPOSITION_OPPORTUNITY_CHOICES),
    voidDraftInvoices: z.boolean().optional(),
  }).strict();
  // Pass 17 (C3.2): a reason from the settings list, or OTHER with the
  // reason typed - checked by storage (shared/ticket-reopen.ts). Strict: the
  // old { reason } body is refused rather than read as free text.
  const reopenServiceRecordSchema = z.object({
    reasonCode: z.string().trim().min(1, "A reopen reason is required"),
    reason: z.string().trim().nullable().optional(),
  }).strict();
  const ticketReopenReasonsSchema = z.object({
    reasons: z.array(z.string().trim().min(1)).min(1),
  });
  // Pass 20 (C3.4a): the material unit list and the application-area list
  // (shared/material-lists.ts) - sanitized by storage (trimmed, deduped
  // case-insensitively), at least one entry.
  const materialUnitsSchema = z.object({
    units: z.array(z.string().trim().min(1)).min(1),
  });
  const applicationAreasSchema = z.object({
    areas: z.array(z.string().trim().min(1)).min(1),
  });
  const opportunityStatusSchema = z.enum(["OPEN", "CONTACTED", "CONVERTED", "DISMISSED"]);
  // Pass 25 (C4.1), the Pass 16 pattern: the PATCH is content only and
  // strict. It used to be insertOpportunitySchema.partial(), which let any
  // authenticated client rewrite the identity columns (location, agreement,
  // the source service and record, source), the lifecycle (status and the
  // contacted / dismissed / converted stamps - dispositions and Convert own
  // those) and, since April 2026, assignedUserId with no user check, no gate
  // and no audit row. Now: the notes and the two dates, the two taxonomy
  // axes, and the assignee - which the route gates (ASSIGN_OPPORTUNITY) and
  // storage validates and logs.
  const opportunityUpdateSchema = z.object({
    notes: z.string().nullable().optional(),
    dueDate: z.string().min(1).optional(),
    nextActionDate: z.string().nullable().optional(),
    categoryKey: z.string().trim().min(1).optional(),
    workType: z.enum(OPPORTUNITY_WORK_TYPES).optional(),
    assignedUserId: z.string().trim().min(1).nullable().optional(),
  }).strict();
  // Label, order and the active flag; the key is fixed. Strict, so a `key`
  // (or anything else) is refused rather than dropped.
  const opportunityCategoryUpdateSchema = z.object({
    label: z.string().trim().min(1).optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }).strict();
  // Pass 26 (C4.1b): zones and assignment rules - Settings reference data,
  // strict. A zone's ZIP list is normalized by storage (shared/zones.ts); a
  // rule's four matchers are nullable (null = any) and its user required;
  // storage checks the category, the zone and the user against the org.
  const zoneSchema = z.object({
    name: z.string().trim().min(1).max(MAX_ZONE_NAME_LENGTH),
    zipCodes: z.array(z.string().trim()).min(1),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
    notes: z.string().nullable().optional(),
  }).strict();
  const zoneUpdateSchema = zoneSchema.partial();
  const opportunityAssignmentRuleSchema = z.object({
    categoryKey: z.string().trim().min(1).nullable().optional(),
    workType: z.enum(OPPORTUNITY_WORK_TYPES).nullable().optional(),
    zoneId: z.string().trim().min(1).nullable().optional(),
    source: z.enum(OPPORTUNITY_SOURCES).nullable().optional(),
    assignedUserId: z.string().trim().min(1),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }).strict();
  const opportunityAssignmentRuleUpdateSchema = opportunityAssignmentRuleSchema.partial();
  const opportunityAssignmentRuleOrderSchema = z.object({
    ids: z.array(z.string().trim().min(1)).min(1),
  }).strict();
  const opportunityDispositionSchema = insertOpportunityDispositionSchema.extend({
    resultingStatus: opportunityStatusSchema,
  }).superRefine((value, ctx) => {
    if (!value.key?.trim()) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["key"], message: "key is required" });
    if (!value.label?.trim()) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["label"], message: "label is required" });
  });
  const opportunityDispositionUpdateSchema = insertOpportunityDispositionSchema.extend({
    resultingStatus: opportunityStatusSchema.optional(),
  }).partial();
  const applyOpportunityDispositionSchema = z.object({
    dispositionId: z.string(),
    nextActionDate: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
  });
  const agreementStatusSchema = z.enum(["ACTIVE", "PAUSED", "CANCELLED"]);
  // Pass 35 (C5.3): one unit vocabulary for the term and the recurrence on
  // agreements and templates - DAY | WEEK | MONTH | QUARTER | YEAR
  // (shared/agreement-types.ts). CUSTOM, which meant days, is refused since
  // the bootstrap rewrote every row carrying it to DAY.
  const recurrenceUnitSchema = z.enum(AGREEMENT_UNITS);
  // Pass 35: the agreement type on an agreement / template is a KEY of the
  // org's settings-managed list - a string here (the list is the office's,
  // not an enum), checked against the ACTIVE types by the storage writers
  // (400 AGREEMENT_TYPE_UNKNOWN). Null is "no type". The list's own schemas
  // are strict: a `key` on a PATCH (fixed once created) or anything unknown
  // is refused rather than dropped.
  const agreementTypeKeySchema = z.string().trim().min(1).max(AGREEMENT_TYPE_KEY_MAX_LENGTH).nullable().optional();
  const agreementTypeCreateSchema = z.object({
    label: z.string().trim().min(1).max(AGREEMENT_TYPE_LABEL_MAX_LENGTH),
    key: z.string().trim().min(1).max(AGREEMENT_TYPE_KEY_MAX_LENGTH).optional(),
    description: z.string().trim().max(AGREEMENT_TYPE_DESCRIPTION_MAX_LENGTH).nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }).strict();
  const agreementTypeUpdateSchema = z.object({
    label: z.string().trim().min(1).max(AGREEMENT_TYPE_LABEL_MAX_LENGTH).optional(),
    description: z.string().trim().max(AGREEMENT_TYPE_DESCRIPTION_MAX_LENGTH).nullable().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }).strict();
  const agreementTypeMergeSchema = z.object({ intoId: z.string().trim().min(1) }).strict();
  const respondAgreementTypeError = (res: any, e: unknown): boolean => {
    if (!(e instanceof AgreementTypeError)) return false;
    res.status(e.status).json({ code: e.code, message: e.message });
    return true;
  };
  // Pass 37 (C5.6; B16): role profiles (shared/role-profiles.ts). Strict
  // bodies; the key is never in a body (derived from the name on create and
  // clone, fixed after); `permissions` is validated against the list by
  // storage (400 ROLE_PROFILE_PERMISSION_UNKNOWN with the value named). The
  // acting user's own role key and id ride along for the self-lockout rule.
  const roleProfilePermissionListSchema = z.array(z.string().trim().min(1).max(64)).max(200);
  // The name is trimmed and refused blank by storage (400
  // ROLE_PROFILE_NAME_REQUIRED, a code the card can read) rather than by zod.
  const roleProfileCreateSchema = z.object({
    name: z.string().max(ROLE_PROFILE_NAME_MAX_LENGTH),
    description: z.string().trim().max(ROLE_PROFILE_DESCRIPTION_MAX_LENGTH).nullable().optional(),
    permissions: roleProfilePermissionListSchema,
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }).strict();
  const roleProfileUpdateSchema = z.object({
    name: z.string().max(ROLE_PROFILE_NAME_MAX_LENGTH).optional(),
    description: z.string().trim().max(ROLE_PROFILE_DESCRIPTION_MAX_LENGTH).nullable().optional(),
    permissions: roleProfilePermissionListSchema.optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().optional(),
  }).strict();
  const roleProfileCloneSchema = z.object({
    name: z.string().max(ROLE_PROFILE_NAME_MAX_LENGTH),
    description: z.string().trim().max(ROLE_PROFILE_DESCRIPTION_MAX_LENGTH).nullable().optional(),
  }).strict();
  // Pass 38 (C5.7): the users write bodies - strict, so a client cannot
  // slip in a password hash or an id. The technician block rides along;
  // technicianStatus null means "not a technician". The blank-name, email
  // and history rules are storage's (UserError, for the code).
  const technicianStatusSchema = z.enum(TECHNICIAN_STATUSES);
  const userTechnicianFields = {
    phone: z.string().trim().max(40).nullable().optional(),
    licenseId: z.string().trim().max(80).nullable().optional(),
    color: z.string().trim().max(20).nullable().optional(),
    technicianNotes: z.string().trim().max(2000).nullable().optional(),
    technicianStatus: technicianStatusSchema.nullable().optional(),
  };
  const userCreateSchema = z.object({
    firstName: z.string().max(80),
    lastName: z.string().max(80).optional().default(""),
    email: z.string().max(200),
    role: z.string().trim().min(1).max(ROLE_PROFILE_KEY_MAX_LENGTH),
    ...userTechnicianFields,
  }).strict();
  const userUpdateSchema = z.object({
    firstName: z.string().max(80).optional(),
    lastName: z.string().max(80).optional(),
    email: z.string().max(200).optional(),
    role: z.string().trim().min(1).max(ROLE_PROFILE_KEY_MAX_LENGTH).optional(),
    status: z.enum(USER_STATUSES).optional(),
    ...userTechnicianFields,
  }).strict();
  const respondRoleProfileError = (res: any, e: unknown): boolean => {
    if (e instanceof UserError) {
      res.status(e.status).json({ code: e.code, message: e.message });
      return true;
    }
    if (!(e instanceof RoleProfileError)) return false;
    res.status(e.status).json({ code: e.code, message: e.message });
    return true;
  };
  const roleProfileWriteContext = (req: Request) => ({ actor: getAuditActor(req), actorRole: req.user!.role, actorUserId: req.user!.id });
  // Pass 40 (C6.1): a provider-side failure or configuration gap, or a
  // card-on-file rule - both carry a status and a code.
  const respondPaymentError = (res: any, e: unknown): boolean => {
    if (!(e instanceof PaymentProviderError) && !(e instanceof PaymentMethodError) && !(e instanceof PaymentChargeError) && !(e instanceof PaymentReturnError) && !(e instanceof AutoChargeError)) return false;
    res.status(e.status).json({ code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) });
    return true;
  };
  // Pass 46 (C6.3): an email configuration gap, rule refusal or vendor failure - a status and a code.
  const respondEmailError = (res: any, e: unknown): boolean => {
    if (!(e instanceof EmailProviderError)) return false;
    res.status(e.status).json({ code: e.code, message: e.message });
    return true;
  };
  const cancellationFeeTypeSchema = z.enum(["NONE", "FLAT", "PERCENT_CONTRACT", "PERCENT_REMAINING", "MANUAL"]);
  const cancellationEffectiveDateModeSchema = z.enum(["IMMEDIATE", "END_OF_TERM", "CUSTOM"]);
  const agreementCancellationPolicySchema = insertAgreementCancellationPolicySchema.omit({
    cancellationFeeType: true,
    effectiveDateMode: true,
  }).extend({
    cancellationFeeType: cancellationFeeTypeSchema,
    effectiveDateMode: cancellationEffectiveDateModeSchema,
  }).superRefine((value, ctx) => {
    if (!value.name?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["name"], message: "name is required" });
    }
    if ((value.noticeDays || 0) < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["noticeDays"], message: "noticeDays cannot be negative" });
    }
    if ((value.defaultRetentionFollowUpDays ?? 0) < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultRetentionFollowUpDays"], message: "defaultRetentionFollowUpDays cannot be negative" });
    }
  });
  const updateAgreementCancellationPolicySchema = insertAgreementCancellationPolicySchema.omit({
    cancellationFeeType: true,
    effectiveDateMode: true,
  }).extend({
    cancellationFeeType: cancellationFeeTypeSchema.optional(),
    effectiveDateMode: cancellationEffectiveDateModeSchema.optional(),
  }).partial();
  const billingPlanSchema = insertBillingPlanSchema.superRefine((value, ctx) => {
    if (!value.name?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["name"], message: "name is required" });
    }
  });
  const updateBillingPlanSchema = insertBillingPlanSchema.partial();
  const cancelAgreementSchema = z.object({
    reason: z.string().min(1),
    effectiveDate: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    cancelPendingServices: z.boolean().optional(),
    cancelScheduledAppointments: z.boolean().optional(),
    closeOpenOpportunities: z.boolean().optional(),
    createRetentionOpportunity: z.boolean().optional(),
    overrideApplied: z.boolean().optional(),
    overrideReason: z.string().nullable().optional(),
    cancellationFeeAmountCents: z.number().int().nullable().optional(),
    voidDraftInvoices: z.boolean().optional(),
  });
  // Q3: an appointment-cancel path found DRAFT invoices and the caller has not
  // said what to do with them. 409 with the drafts listed; the client prompts
  // and resubmits with voidDraftInvoices true or false.
  const respondDraftInvoiceDecisionRequired = (res: any, err: DraftInvoiceDecisionRequiredError) =>
    res.status(409).json({ message: err.message, code: err.code, draftInvoices: err.draftInvoices });
  // D9 (Pass 16): a ticket edit or re-post its state forbids - 409
  // TICKET_FINALIZED ("reopen first"), 403 TICKET_IN_REVIEW (a technician's
  // re-post on a ticket the office holds).
  const respondTicketLocked = (res: any, err: TicketLockedError) =>
    res.status(err.status).json({ message: err.message, code: err.code });
  // Pass 18 (C3.1b): an office edit the actor may not make - 403
  // PRICE_ADJUSTMENT_FORBIDDEN (an agreement price or type without
  // ADJUST_PRICE_AGREEMENT), 400 SERVICE_NOT_FOUND.
  const respondTicketEditError = (res: any, err: TicketEditError) =>
    res.status(err.status).json({ message: err.message, code: err.code });
  // Pass 27 (C4.2): a disposition the input or the appointment forbids - 400
  // DISPOSITION_REASON_REQUIRED / DISPOSITION_REASON_NOT_ON_LIST, 409
  // APPOINTMENT_NOT_DISPOSITIONABLE - and the status PATCH's 409
  // CANCEL_DISPOSITION_REQUIRED.
  const respondAppointmentDispositionError = (res: any, err: AppointmentDispositionError) =>
    res.status(err.status).json({ message: err.message, code: err.code });
  // Pass 28 (C4.3a): a composition change the visit or the service forbids -
  // 400 / 403 / 404 / 409 with the code from shared/appointment-composition.ts.
  const respondServiceCompositionError = (res: any, err: ServiceCompositionError) =>
    res.status(err.status).json({ message: err.message, code: err.code });
  // Pass 30 (C4.4; B14): a placement of a technician the customer EXCLUDED -
  // 409 TECHNICIAN_EXCLUDED with the technician and the preference row (the
  // client prompts a manager for the override reason and resends), 403
  // EXCLUSION_OVERRIDE_FORBIDDEN, 400 EXCLUSION_OVERRIDE_REASON_REQUIRED.
  const respondPlacementRefused = (res: any, err: PlacementRefusedError) =>
    res.status(err.status).json({
      message: err.message,
      code: err.code,
      technicianId: err.exclusion?.technicianId ?? null,
      technicianName: err.exclusion?.technicianName ?? null,
      preferenceId: err.exclusion?.preferenceId ?? null,
      scopeType: err.exclusion?.scopeType ?? null,
      note: err.exclusion?.note ?? null,
      // Pass 30b: PREFERENCE_NOT_HONORED names the technician chosen and the preferred ones passed over
      // (TECHNICIAN_EXCLUDED lists the passed-over preference too - the override covers it).
      ...(err.technician ? { technicianId: err.technician.id, technicianName: err.technician.name } : {}),
      preferred: err.preferred.map((entry) => ({ technicianId: entry.technicianId, technicianName: entry.technicianName, scopeType: entry.scopeType, note: entry.note })),
    });
  // Pass 30: a preference write or a crew change refused - { code, message };
  // Pass 30b: CREW_SCHEDULE_CONFLICT adds `conflicts`.
  const respondTechnicianPreferenceError = (res: any, err: TechnicianPreferenceError | AppointmentCrewError) =>
    res.status(err.status).json({
      message: err.message,
      code: err.code,
      ...(err instanceof AppointmentCrewError && err.conflicts.length ? { conflicts: err.conflicts } : {}),
    });
  const respondVisitConflict = (res: any, err: VisitConflictError) => res.status(err.status).json({ message: err.message, code: err.code, conflicts: err.conflicts });
  const technicianPreferenceSetSchema = z.object({
    technicianId: z.string().min(1),
    kind: z.enum(TECHNICIAN_PREFERENCE_KINDS),
    note: z.string().max(MAX_TECHNICIAN_PREFERENCE_NOTE_LENGTH).nullable().optional(),
    scope: z.enum(TECHNICIAN_PREFERENCE_SCOPES).optional(),
  }).strict();
  const appointmentCrewAddSchema = z.object({
    technicianId: z.string().min(1),
    overrideExclusion: exclusionOverrideSchema.optional(),
    // Pass 30b: the user confirmed a schedule conflict (CREW_SCHEDULE_CONFLICT).
    confirmConflicts: z.boolean().optional(),
  }).strict();
  // Pass 17 (C3.2): a reopen the reason forbids - 400
  // REOPEN_REASON_NOT_ON_LIST / REOPEN_REASON_TEXT_REQUIRED, 403
  // REOPEN_OTHER_FORBIDDEN.
  const respondTicketReopenError = (res: any, err: TicketReopenError) =>
    res.status(err.status).json({ message: err.message, code: err.code });
  // D4: the initial charge block on agreements (actual) and templates
  // (default). The enums are the shared vocabulary; the cross-field rule - a
  // typed charge must carry a usable amount - is validateInitialCharge(), run
  // on the normalized block so the check sees exactly what will be stored.
  // Because the type decides what the other four fields mean, a request that
  // touches any of them must name the type; an amount-only patch is refused
  // rather than guessed at.
  const initialChargeTypeSchema = z.enum(INITIAL_CHARGE_TYPES).nullable().optional();
  const initialChargeAmountModeSchema = z.enum(INITIAL_CHARGE_AMOUNT_MODES).nullable().optional();
  const initialChargeCollectorSchema = z.enum(INITIAL_CHARGE_COLLECTORS).nullable().optional();
  const initialChargeIntSchema = z.number().int().nullable().optional();
  const initialChargeFlagSchema = z.boolean().optional();
  const AGREEMENT_INITIAL_CHARGE_KEYS = ["initialChargeType", "initialChargeAmountMode", "initialChargeCents", "initialChargePercentBasisPoints", "initialChargeCollectedBy", "initialChargeInAdditionToPrice"] as const;
  const TEMPLATE_INITIAL_CHARGE_KEYS = ["defaultInitialChargeType", "defaultInitialChargeAmountMode", "defaultInitialChargeCents", "defaultInitialChargePercentBasisPoints", "defaultInitialChargeCollectedBy", "defaultInitialChargeInAdditionToPrice"] as const;
  const refineAgreementInitialCharge = (value: Record<string, unknown>, ctx: z.RefinementCtx) => {
    const touched = AGREEMENT_INITIAL_CHARGE_KEYS.some((key) => value[key] !== undefined);
    if (!touched) return;
    if (value.initialChargeType === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["initialChargeType"], message: "initialChargeType is required when changing the initial charge" });
      return;
    }
    const message = validateInitialCharge(normalizeInitialCharge(value));
    if (message) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["initialChargeCents"], message });
    }
  };
  const refineTemplateInitialCharge = (value: Record<string, unknown>, ctx: z.RefinementCtx) => {
    const touched = TEMPLATE_INITIAL_CHARGE_KEYS.some((key) => value[key] !== undefined);
    if (!touched) return;
    if (value.defaultInitialChargeType === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultInitialChargeType"], message: "defaultInitialChargeType is required when changing the initial charge" });
      return;
    }
    const message = validateInitialCharge(initialChargeFromTemplate(value));
    if (message) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultInitialChargeCents"], message });
    }
  };
  const agreementTemplateBaseSchema = insertAgreementTemplateSchema.extend({
    defaultAgreementType: agreementTypeKeySchema,
    defaultInitialChargeType: initialChargeTypeSchema,
    defaultInitialChargeAmountMode: initialChargeAmountModeSchema,
    defaultInitialChargeCents: initialChargeIntSchema,
    defaultInitialChargePercentBasisPoints: initialChargeIntSchema,
    defaultInitialChargeCollectedBy: initialChargeCollectorSchema,
    defaultInitialChargeInAdditionToPrice: initialChargeFlagSchema,
  });
  const agreementTemplateSchema = agreementTemplateBaseSchema.extend({
    defaultTermUnit: recurrenceUnitSchema,
    defaultRecurrenceUnit: recurrenceUnitSchema,
    defaultSchedulingMode: agreementSchedulingModeSchema,
  }).superRefine((value, ctx) => {
    refineTemplateInitialCharge(value, ctx);
    if (!value.name?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["name"], message: "name is required" });
    }
    if ((value.defaultRecurrenceInterval || 0) < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultRecurrenceInterval"], message: "defaultRecurrenceInterval must be at least 1" });
    }
    if ((value.defaultTermInterval || 0) < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultTermInterval"], message: "defaultTermInterval must be at least 1" });
    }
    if ((value.defaultGenerationLeadDays || 0) < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultGenerationLeadDays"], message: "defaultGenerationLeadDays cannot be negative" });
    }
    if (!value.defaultServiceTypeId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["defaultServiceTypeId"], message: "defaultServiceTypeId is required" });
    }
  });
  const updateAgreementTemplateSchema = agreementTemplateBaseSchema.extend({
    defaultTermUnit: recurrenceUnitSchema.optional(),
    defaultRecurrenceUnit: recurrenceUnitSchema.optional(),
    defaultSchedulingMode: agreementSchedulingModeSchema.optional(),
  }).partial().superRefine(refineTemplateInitialCharge);
  const agreementBaseSchema = insertAgreementSchema.extend({
    status: agreementStatusSchema,
    agreementType: agreementTypeKeySchema,
    termUnit: recurrenceUnitSchema,
    recurrenceUnit: recurrenceUnitSchema,
    schedulingMode: agreementSchedulingModeSchema,
    // Pass 12 (PLAN_ROADMAP_V2.md C2.2): every agreement carries a Billing
    // Plan. The column is NOT NULL, so null is refused by the base schema;
    // this refuses the empty string too. On creation the key may be absent
    // (the template's plan propagates) - buildAgreementInsertFromTemplate
    // refuses when neither names one. Sale credit is a users FK; null means
    // "not recorded" and only a manager+ may set it to anything but themselves.
    billingPlanId: z.string().min(1, "a Billing Plan is required"),
    soldByUserId: z.string().min(1).nullable().optional(),
    // Pass 42 (C6.2b; FB-023): the agreement's own card - an ACTIVE card of
    // its location's account (storage refuses any other, 400
    // AGREEMENT_PAYMENT_METHOD_UNKNOWN); null = the billing profile's card.
    paymentMethodId: z.string().trim().min(1).nullable().optional(),
    initialChargeType: initialChargeTypeSchema,
    initialChargeAmountMode: initialChargeAmountModeSchema,
    initialChargeCents: initialChargeIntSchema,
    initialChargePercentBasisPoints: initialChargeIntSchema,
    initialChargeCollectedBy: initialChargeCollectorSchema,
    initialChargeInAdditionToPrice: initialChargeFlagSchema,
  });
  const agreementSchema = agreementBaseSchema.superRefine((value, ctx) => {
    refineAgreementInitialCharge(value, ctx);
    if (!value.locationId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["locationId"], message: "locationId is required" });
    }
    if (!value.customerId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["customerId"], message: "customerId is required" });
    }
    if (!value.agreementName?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["agreementName"], message: "agreementName is required" });
    }
    if (!value.startDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["startDate"], message: "startDate is required" });
    }
    if (!value.nextServiceDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["nextServiceDate"], message: "nextServiceDate is required" });
    }
    if (!value.serviceTypeId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["serviceTypeId"], message: "serviceTypeId is required" });
    }
    if ((value.recurrenceInterval || 0) < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["recurrenceInterval"], message: "recurrenceInterval must be at least 1" });
    }
    if ((value.termInterval || 0) < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["termInterval"], message: "termInterval must be at least 1" });
    }
    if ((value.generationLeadDays || 0) < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["generationLeadDays"], message: "generationLeadDays cannot be negative" });
    }
    if (value.renewalDate && value.startDate && value.renewalDate < value.startDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["renewalDate"], message: "renewalDate cannot be before startDate" });
    }
  });
  const updateAgreementSchema = agreementBaseSchema.partial().superRefine((value, ctx) => {
    refineAgreementInitialCharge(value, ctx);
    if (value.termInterval !== undefined && value.termInterval < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["termInterval"], message: "termInterval must be at least 1" });
    }
    if (value.recurrenceInterval !== undefined && value.recurrenceInterval < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["recurrenceInterval"], message: "recurrenceInterval must be at least 1" });
    }
    if (value.generationLeadDays !== undefined && value.generationLeadDays < 0) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["generationLeadDays"], message: "generationLeadDays cannot be negative" });
    }
    if (value.renewalDate && value.startDate && value.renewalDate < value.startDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["renewalDate"], message: "renewalDate cannot be before startDate" });
    }
  });
  const createAgreementFromTemplateSchema = z.object({
    agreementTemplateId: z.string().nullable().optional(),
    agreement: agreementBaseSchema.partial().extend({
      customerId: z.string(),
      locationId: z.string(),
      status: agreementStatusSchema,
      startDate: z.string(),
      nextServiceDate: z.string(),
    }).superRefine((value, ctx) => {
      refineAgreementInitialCharge(value, ctx);
      if (!value.agreementName?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["agreementName"], message: "agreementName is required" });
      }
      if (value.recurrenceInterval !== undefined && value.recurrenceInterval < 1) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["recurrenceInterval"], message: "recurrenceInterval must be at least 1" });
      }
      if (value.termInterval !== undefined && value.termInterval < 1) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["termInterval"], message: "termInterval must be at least 1" });
      }
      if (value.generationLeadDays !== undefined && value.generationLeadDays < 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["generationLeadDays"], message: "generationLeadDays cannot be negative" });
      }
      if (value.renewalDate && value.startDate && value.renewalDate < value.startDate) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["renewalDate"], message: "renewalDate cannot be before startDate" });
      }
    }),
  });
  const linkAgreementInitialAppointmentSchema = z.object({
    appointmentId: z.string(),
  });

  // Transitional dev-only diagnostics for Phase 1 account/location hardening.
  // TODO(Phase2): gate behind auth/admin controls once user model exists.
  app.get("/api/dev/account-invariants", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    const data = await req.storage.getAccountInvariantSummary();
    res.json(data);
  });

  // Transitional compatibility endpoint for Phase 1 account/location bootstrap.
  app.get("/api/customer-detail-compat/:legacyCustomerId", async (req, res) => {
    const data = await req.storage.getCustomerDetailCompat(
      req.params.legacyCustomerId,
      typeof req.query.locationId === "string" ? req.query.locationId : undefined,
    );
    if (!data) return res.status(404).json({ message: "Customer detail not found" });
    res.json(data);
  });

  // Customers
  app.get("/api/customers", async (req, res) => {
    const data = await req.storage.getCustomers();
    res.json(data);
  });

  app.get("/api/customers/:id", async (req, res) => {
    const data = await req.storage.getCustomer(req.params.id);
    if (!data) return res.status(404).json({ message: "Customer not found" });
    res.json(data);
  });

  // Pass 14 (PLAN_ROADMAP_V2.md C2.4, B20): the customer's aging - per
  // location plus the rollup, Current (0-30) / 31-60 / 61-90 / Over 90
  // days since invoiced, derived from the ledger's stored rollups at read
  // time (shared/aging.ts), nothing stored. VIEW_BALANCES since Pass 61; the
  // invoices behind the figures come only with VIEW_BILLING. 404 outside the org.
  app.get("/api/customers/:id/aging", requirePermission(PERMISSIONS.VIEW_BALANCES), async (req, res) => {
    const data = await req.storage.getCustomerAging(req.params.id);
    if (!data) return res.status(404).json({ message: "Customer not found" });
    res.json(can(req.user!.role, PERMISSIONS.VIEW_BILLING) ? data : { ...data, locations: data.locations.map((location) => ({ ...location, invoices: [] })) });
  });

  app.post("/api/customers", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = insertCustomerSchema.parse(req.body);
      const customerNotesBody = validated.notes?.trim() || "";
      const data = await req.storage.createCustomer({
        ...validated,
        notes: null,
      }, getAuditActor(req));
      if (customerNotesBody) {
        await req.storage.saveScopedNote({
          scope: "ACCOUNT",
          customerId: data.id,
          body: customerNotesBody,
          actor: getAuditActor(req),
        });
      }
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/customers/create-with-primary-location", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = createCustomerWithLocationSchema.parse(req.body);
      const customerNotesBody = validated.customer.notes?.trim() || "";
      const locationNotesBody = validated.location.notes?.trim() || "";
      const isCommercial = validated.customer.customerType === "commercial";
      const isResidential = validated.customer.customerType === "residential";

      if (isCommercial && !validated.customer.companyName?.trim()) {
        return res.status(400).json({ message: "Commercial customers require companyName." });
      }

      if (isResidential && (!validated.customer.firstName?.trim() || !validated.customer.lastName?.trim())) {
        return res.status(400).json({ message: "Residential customers require firstName and lastName." });
      }

      const locationMissing =
        !validated.location.address?.trim() ||
        !validated.location.city?.trim() ||
        !validated.location.state?.trim() ||
        !validated.location.zip?.trim();

      const customerMissing =
        !validated.customer.firstName?.trim() ||
        !validated.customer.lastName?.trim() ||
        !validated.customer.email?.trim() ||
        !validated.customer.phone?.trim();

      if (locationMissing) {
        return res.status(400).json({ message: "Primary location address, city, state, and zip are required." });
      }

      if (customerMissing) {
        return res.status(400).json({ message: "First name, last name, email, and phone are required." });
      }

      if (!validated.location.source?.trim()) {
        return res.status(400).json({ message: "Primary location source is required." });
      }

      const contact = validated.initialContact;
      const hasAnyContactValue =
        !!contact?.firstName?.trim() &&
        !!contact?.lastName?.trim() &&
        !!contact?.email?.trim() &&
        !!contact?.phone?.trim();

      const initialContact = hasAnyContactValue
        ? {
            ...contact!,
            firstName: contact!.firstName.trim(),
            lastName: contact!.lastName.trim(),
            email: contact!.email!.trim(),
            phone: normalizePhone(contact!.phone) || null,
            isPrimary: true,
          }
        : undefined;

      const data = await req.storage.createCustomerWithPrimaryLocation({
        customer: {
          ...validated.customer,
          email: validated.customer.email?.trim() || null,
          phone: normalizePhone(validated.customer.phone) || null,
          notes: null,
        },
        location: {
          ...validated.location,
          notes: null,
        },
        initialContact,
        actor: getAuditActor(req),
      });

      if (customerNotesBody) {
        await req.storage.saveScopedNote({
          scope: "ACCOUNT",
          customerId: data.id,
          body: customerNotesBody,
          actor: getAuditActor(req),
        });
      }

      if (locationNotesBody) {
        const createdLocations = await req.storage.getLocations(data.id);
        const primaryLocation = createdLocations.find((location) => location.isPrimary) ?? createdLocations[0];
        if (primaryLocation) {
          await req.storage.saveScopedNote({
            scope: "LOCATION",
            locationId: primaryLocation.id,
            body: locationNotesBody,
            actor: getAuditActor(req),
          });
        }
      }

      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/customers/:id", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = insertCustomerSchema.partial().parse(req.body);
      const customerNotesBody = validated.notes !== undefined ? (validated.notes?.trim() || "") : undefined;
      const data = await req.storage.updateCustomer(req.params.id, {
        ...validated,
        notes: validated.notes !== undefined ? null : validated.notes,
      }, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Customer not found" });
      if (customerNotesBody !== undefined) {
        await req.storage.saveScopedNote({
          scope: "ACCOUNT",
          customerId: req.params.id,
          body: customerNotesBody,
          actor: getAuditActor(req),
        });
      }
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Contacts
  app.get("/api/contacts/:customerId", async (req, res) => {
    const data = await req.storage.getContacts(req.params.customerId);
    res.json(data);
  });

  app.get("/api/contacts/by-location/:locationId", async (req, res) => {
    const data = await req.storage.getContactsByLocation(req.params.locationId);
    res.json(data);
  });

  app.post("/api/contacts", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = insertContactSchema.parse(req.body);
      const phoneType = validated.phoneType?.trim().toLowerCase();
      if (phoneType && !["mobile", "home", "work", "fax"].includes(phoneType)) {
        return res.status(400).json({ message: "Phone type must be mobile, home, work, or fax." });
      }

      const data = await req.storage.createContact({
        ...validated,
        email: validated.email?.trim() || null,
        phone: normalizePhone(validated.phone) || null,
        phoneType: phoneType || null,
        role: validated.role?.trim() || null,
      }, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/contacts/:id", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = updateContactSchema.parse(req.body);
      const phoneType = validated.phoneType?.trim().toLowerCase();
      if (phoneType && !["mobile", "home", "work", "fax"].includes(phoneType)) {
        return res.status(400).json({ message: "Phone type must be mobile, home, work, or fax." });
      }

      const data = await req.storage.updateContact(req.params.id, {
        ...validated,
        email: validated.email === undefined ? undefined : validated.email?.trim() || null,
        phone: validated.phone === undefined ? undefined : normalizePhone(validated.phone) || null,
        phoneType: validated.phoneType === undefined ? undefined : phoneType || null,
        role: validated.role === undefined ? undefined : validated.role?.trim() || null,
      }, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Contact not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      // Pass 36 (C5.4): the location's only primary contact cannot be demoted or moved (400 CONTACT_PRIMARY_REQUIRED).
      if (e instanceof ContactError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 36 (C5.4): the inline "Make Primary" button that called this left the
  // customer screen (the contact dialog's checkbox promotes through the PATCH
  // above, which demotes the siblings the same way). The route stays for API
  // callers - one call, the same audit rows - and promotes only, so the primary
  // rule above cannot be broken through it.
  app.post("/api/contacts/:id/set-primary", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const data = await req.storage.setPrimaryContact(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Contact not found" });
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Locations
  app.get("/api/locations/:customerId", async (req, res) => {
    const data = await req.storage.getLocations(req.params.customerId);
    res.json(data);
  });

  app.get("/api/all-locations", async (req, res) => {
    const data = await req.storage.getAllLocations();
    res.json(data);
  });

  app.post("/api/locations", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = createLocationWithContactSchema.safeParse(req.body);
      const locationPayload = validated.success ? validated.data.location : createLocationSchema.parse(req.body);
      const rawInitialContact = validated.success ? validated.data.initialContact : undefined;
      const locationNotesBody = locationPayload.notes?.trim() || "";
      const initialContact =
        rawInitialContact && (
          rawInitialContact.firstName?.trim() ||
          rawInitialContact.lastName?.trim() ||
          rawInitialContact.email?.trim() ||
          rawInitialContact.phone?.trim()
        )
          ? {
              ...rawInitialContact,
              firstName: rawInitialContact.firstName.trim(),
              lastName: rawInitialContact.lastName.trim(),
              email: rawInitialContact.email?.trim() || null,
              phone: normalizePhone(rawInitialContact.phone) || null,
              role: rawInitialContact.role?.trim() || "primary",
              isPrimary: true,
            }
          : undefined;

      const data = initialContact
        ? await req.storage.createLocationWithPrimaryContact({
            location: {
              ...locationPayload,
              notes: null,
            },
            initialContact,
            actor: getAuditActor(req),
          })
        : await req.storage.createLocation({
            ...locationPayload,
            notes: null,
          }, getAuditActor(req));
      if (locationNotesBody) {
        await req.storage.saveScopedNote({
          scope: "LOCATION",
          locationId: data.id,
          body: locationNotesBody,
          actor: getAuditActor(req),
        });
      }
      if (locationPayload.isPrimary) {
        await req.storage.setPrimaryLocation(data.customerId, data.id, getAuditActor(req));
      }
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/locations/:id", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = insertLocationSchema.partial().parse(req.body);
      const data = await req.storage.updateLocation(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Location not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/customers/:customerId/locations/:locationId/profile", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = updateLocationProfileSchema.parse(req.body);
      const existingLocation = await req.storage.getLocation(req.params.locationId);
      if (!existingLocation || existingLocation.customerId !== req.params.customerId) {
        return res.status(404).json({ message: "Location not found" });
      }

      if (validated.customer && !existingLocation.isPrimary) {
        return res.status(400).json({ message: "Customer identity fields can only be edited from the primary location." });
      }

      const nextCustomerType = validated.customer?.customerType;
      if (
        nextCustomerType &&
        nextCustomerType !== existingLocation.propertyType &&
        nextCustomerType !== "commercial" &&
        nextCustomerType !== "residential"
      ) {
        return res.status(400).json({ message: "Customer type must be residential or commercial." });
      }

      if (nextCustomerType === "commercial" && !validated.customer?.companyName?.trim()) {
        return res.status(400).json({ message: "Commercial customers require companyName." });
      }

      const nextLocationType = validated.location.propertyType;
      if (
        nextLocationType &&
        nextLocationType !== existingLocation.propertyType &&
        nextLocationType !== "commercial" &&
        nextLocationType !== "residential"
      ) {
        return res.status(400).json({ message: "Location type must be residential or commercial." });
      }

      if (existingLocation.isPrimary && validated.customer) {
        const customerMissing =
          !validated.customer.firstName?.trim() ||
          !validated.customer.lastName?.trim() ||
          !validated.customer.email?.trim() ||
          !validated.customer.phone?.trim();

        if (customerMissing) {
          return res.status(400).json({ message: "Primary location edits require first name, last name, email, and phone." });
        }
      }

      const result = await req.storage.updateLocationProfile({
        customerId: req.params.customerId,
        locationId: req.params.locationId,
        actor: getAuditActor(req),
        customer: validated.customer
          ? {
              ...validated.customer,
              firstName: validated.customer.firstName?.trim(),
              lastName: validated.customer.lastName?.trim(),
              companyName: validated.customer.companyName?.trim() || null,
              email: validated.customer.email?.trim() || null,
              phone: normalizePhone(validated.customer.phone) || null,
            }
          : undefined,
        location: {
          ...validated.location,
          name: validated.location.name?.trim(),
          address: validated.location.address?.trim(),
          city: validated.location.city?.trim(),
          state: validated.location.state?.trim(),
          zip: validated.location.zip?.trim(),
          propertyType: validated.location.propertyType,
          source: validated.location.source?.trim(),
          gateCode: validated.location.gateCode?.trim() || null,
          notes: null,
          lotSize: validated.location.lotSize?.trim() || null,
        },
      });

      if (!result) return res.status(404).json({ message: "Location not found" });
      if (validated.location.notes !== undefined) {
        await req.storage.saveScopedNote({
          scope: "LOCATION",
          locationId: req.params.locationId,
          body: validated.location.notes?.trim() || "",
          actor: getAuditActor(req),
        });
      }
      res.json(result);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/locations/:id/set-primary", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const loc = await req.storage.getLocation(req.params.id);
      if (!loc) return res.status(404).json({ message: "Location not found" });
      await req.storage.setPrimaryLocation(loc.customerId, loc.id, getAuditActor(req));
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Billing Profile Templates
  app.get("/api/billing-profile-templates", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getBillingProfileTemplates(includeInactive);
    res.json(data);
  });

  // Pass 34 (C5.2): the templates are Settings reference data, so their
  // writes are MANAGE_SETTINGS like every other settings write (the card's
  // Add / Edit disable for everyone else). The instances below stay open to
  // every role, like the location PATCH they sit beside - they are customer
  // data; who may edit customer data is listed, undecided, under
  // PLAN_ROADMAP_V2.md C5.10 (Pass 39 gated the Settings reference data only).
  app.post("/api/billing-profile-templates", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = insertBillingProfileTemplateSchema.parse(req.body);
      const data = await req.storage.createBillingProfileTemplate(validated, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/billing-profile-templates/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = updateBillingProfileTemplateSchema.parse(req.body);
      const data = await req.storage.updateBillingProfileTemplate(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Billing profile template not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Billing Profiles (instances - account-level default or a location-level override)
  app.get("/api/accounts/:accountId/billing-profiles", async (req, res) => {
    const data = await req.storage.getBillingProfilesForAccount(req.params.accountId);
    res.json(data);
  });

  app.get("/api/locations/:locationId/billing-profile", async (req, res) => {
    const data = await req.storage.resolveBillingProfileForLocation(req.params.locationId);
    if (!data) return res.status(404).json({ message: "No billing profile resolved for this location" });
    res.json(data);
  });

  // Pass 41 (C6.2a): the "card on file" icon on the ticket, the dispatch
  // sheet and the technician's Appointment Details. The first read is open
  // like every read here and answers only whether a card resolves for the
  // location and its brand; the card itself (last four, expiry, nickname) is
  // behind a click and VIEW_CARD_ON_FILE (every built-in profile by default).
  app.get("/api/locations/:locationId/card-on-file", async (req, res) => {
    const data = await req.storage.getLocationCardOnFile(req.params.locationId);
    if (!data) return res.status(404).json({ message: "Location not found" });
    res.json(data);
  });

  app.get("/api/locations/:locationId/card-on-file/details", requirePermission(PERMISSIONS.VIEW_CARD_ON_FILE), async (req, res) => {
    const data = await req.storage.getLocationCardOnFileDetails(req.params.locationId);
    if (!data) return res.status(404).json({ message: "Location not found" });
    res.json(data);
  });

  app.post("/api/billing-profiles", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = billingProfileWriteSchema.parse(req.body);
      const data = await req.storage.createBillingProfile(validated, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof BillingProfileError) return res.status(400).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  // Retiring an override is PATCH { status: "inactive" } - never a DELETE:
  // invoices carry the profile's id in their snapshot, and the resolver
  // already filters on active.
  app.patch("/api/billing-profiles/:id", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = updateBillingProfileSchema.parse(req.body);
      const data = await req.storage.updateBillingProfile(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Billing profile not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof BillingProfileError) return res.status(400).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 40 (PLAN_ROADMAP_V2.md C6.1): the payment provider account and the
  // cards on file. The provider account is Settings reference data
  // (MANAGE_SETTINGS, write-only: the read answers configured / mode /
  // publishable key / connected account, never a secret); a card is added
  // in two steps - a SetupIntent session the client's card form consumes,
  // then the confirm with the intent id, which the server reads back from
  // the provider (never the body's word) - and made default or removed,
  // all MANAGE_PAYMENT_METHODS (support, manager, admin by default). Reads
  // are open: the last four is visible to every role (B18). Codes:
  // shared/payment-methods.ts.
  const paymentMethodConfigurationIdSchema = z
    .string()
    .trim()
    .refine((value) => value === "" || PAYMENT_METHOD_CONFIGURATION_ID_PATTERN.test(value), "A Payment Method Configuration id starts with pmc_ (copy it from the provider's dashboard)")
    .nullable()
    .optional();
  const paymentProviderAccountSchema = z
    .object({
      provider: z.string().trim().min(1),
      mode: z.enum(PAYMENT_PROVIDER_MODES),
      publishableKey: z.string().trim().nullable().optional(),
      secretKey: z.string().trim().min(1).optional(),
      webhookSecret: z.string().trim().nullable().optional(),
      connectedAccountId: z.string().trim().nullable().optional(),
      // Pass 44 (C6.2d): the provider's Payment Method Configuration id per form; null or "" clears it.
      payLinkConfigurationId: paymentMethodConfigurationIdSchema,
      processCardConfigurationId: paymentMethodConfigurationIdSchema,
    })
    .strict();
  const confirmPaymentMethodSchema = z
    .object({
      setupIntentId: z.string().trim().min(1),
      makeDefault: z.boolean().optional(),
      billingProfileId: z.string().trim().min(1).nullable().optional(),
      locationId: z.string().trim().min(1).nullable().optional(),
      nickname: z.string().trim().max(PAYMENT_METHOD_NICKNAME_MAX).nullable().optional(),
      cardholderName: z.string().trim().max(PAYMENT_METHOD_CARDHOLDER_NAME_MAX).nullable().optional(),
      // Pass 51 (C6.6): record the cardholder's authorization for automatic charges with the card.
      autoChargeAuthorization: z
        .object({ method: z.enum(AUTO_CHARGE_AUTHORIZATION_METHODS), note: z.string().trim().max(AUTO_CHARGE_AUTHORIZATION_NOTE_MAX).nullable().optional() })
        .strict()
        .nullable()
        .optional(),
    })
    .strict();
  const autoChargeAuthorizationSchema = z
    .object({ method: z.enum(AUTO_CHARGE_AUTHORIZATION_METHODS), note: z.string().trim().max(AUTO_CHARGE_AUTHORIZATION_NOTE_MAX).nullable().optional() })
    .strict();
  // Pass 40b (FB-025): the one field a card on file's PATCH takes.
  const paymentMethodNicknameSchema = z.object({ nickname: z.string().trim().max(PAYMENT_METHOD_NICKNAME_MAX).nullable() }).strict();

  // Pass 41 (C6.2a): the provider's webhook - the ONE route outside /api.
  // It cannot sit under /api (every /api route is behind requireAuth and the
  // provider has no session); it is registered here, before the SPA
  // catch-all. Its credential is the signature: the provider-account id in
  // the URL names the row whose signing secret verifies the raw body, and
  // nothing in the body is trusted before that check. Unknown id 404, a bad
  // signature 400, no signing secret stored 409; a verified delivery is
  // answered 200 whatever it did (settled / failed / refunded / ignored /
  // unmatched / duplicate), so the provider stops redelivering it.
  app.post("/webhooks/payments/:providerAccountId", async (req, res) => {
    try {
      const orgId = await findPaymentProviderAccountOrgId(req.params.providerAccountId);
      if (!orgId) return res.status(404).json({ message: "Unknown payment provider account" });
      const rawBody = req.rawBody;
      if (!Buffer.isBuffer(rawBody)) return res.status(400).json({ message: "A JSON body is required" });
      const header = req.headers["stripe-signature"] ?? req.headers["x-pestflow-signature"];
      const signature = Array.isArray(header) ? header[0] : header;
      if (!signature) return res.status(400).json({ message: "The signature header is missing" });
      const result = await createOrgScopedStorage(orgId).handlePaymentProviderWebhook(req.params.providerAccountId, rawBody, signature);
      res.json({ received: true, ...result });
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      console.error("Payment webhook error:", e);
      res.status(500).json({ message: "The webhook could not be processed" });
    }
  });

  // Pass 46 (C6.3): the email vendor's webhook - delivered / bounced /
  // complained / failed for a message PestFlow sent. Outside /api for the
  // same reason as the payments one above, and answered the same way: its
  // credential is the signature, verified against that account's stored
  // signing secret over the RAW body. Unknown id 404, a bad signature 400,
  // no signing secret stored 409; a verified delivery is answered 200
  // whatever it did (moved a message, a duplicate, ignored, unmatched).
  app.post("/webhooks/email/:providerAccountId", async (req, res) => {
    try {
      const orgId = await findEmailProviderAccountOrgId(req.params.providerAccountId);
      if (!orgId) return res.status(404).json({ message: "Unknown email provider account" });
      const rawBody = req.rawBody;
      if (!Buffer.isBuffer(rawBody)) return res.status(400).json({ message: "A JSON body is required" });
      const result = await createOrgScopedStorage(orgId).handleEmailProviderWebhook(req.params.providerAccountId, rawBody, req.headers);
      res.json({ received: true, ...result });
    } catch (e: any) {
      if (respondEmailError(res, e)) return;
      if (respondPaymentError(res, e)) return;
      console.error("Email webhook error:", e);
      res.status(500).json({ message: "The webhook could not be processed" });
    }
  });

  // Pass 46 (C6.3): Settings -> Email. The read is open like the payment
  // provider's (it answers no secret - connected, the sender, whether a
  // webhook secret is stored); the writes are MANAGE_SETTINGS.
  const emailProviderAccountSchema = z
    .object({
      provider: z.string().trim().min(1),
      apiKey: z.string().trim().max(500).optional(),
      webhookSecret: z.string().trim().max(500).nullable().optional(),
      fromName: z.string().trim().max(100).nullable().optional(),
      fromAddress: z.string().trim().min(1, "A From address is required").max(EMAIL_ADDRESS_MAX),
      replyTo: z.string().trim().max(EMAIL_ADDRESS_MAX).nullable().optional(),
      redirectTo: z.string().trim().max(EMAIL_ADDRESS_MAX).nullable().optional(),
    })
    .strict();

  app.get("/api/email-provider", async (req, res) => {
    res.json(await req.storage.getEmailProviderAccount());
  });

  app.put("/api/email-provider", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = emailProviderAccountSchema.parse(req.body);
      res.json(await req.storage.setEmailProviderAccount(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/email-provider", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      res.json(await req.storage.disconnectEmailProviderAccount(getAuditActor(req)));
    } catch (e: any) {
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // The org's recent messages (decision 8c) - SEND_INVOICE, since it lists
  // customer addresses beside what was sent. ?problems=1 keeps the bounced,
  // complained and failed ones.
  app.get("/api/email-messages", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const limit = Number(req.query.limit);
    res.json(
      await req.storage.listEmailMessages({
        problemsOnly: req.query.problems === "1",
        limit: Number.isFinite(limit) && limit > 0 ? Math.min(limit, EMAIL_LOG_MAX_LIMIT) : undefined,
      }),
    );
  });

  // Who a location's invoices are emailed to by default - what the finalize
  // prompt names before the invoice exists (decision 6b).
  app.get("/api/locations/:locationId/invoice-email-recipient", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getLocationInvoiceEmailRecipient(req.params.locationId);
    if (!data) return res.status(404).json({ message: "Location not found" });
    res.json(data);
  });

  // Pass 44 (C6.2d): the pay link's page headers and its four public data
  // routes (/public/pay/:token...) - the other routes outside /api.
  registerPublicPayRoutes(app);

  // Pass 56 (C5.9): the page an invite or a password reset opens.
  registerPublicLoginRoutes(app);

  app.get("/api/payment-provider", async (req, res) => {
    res.json(await req.storage.getPaymentProviderAccount());
  });

  app.put("/api/payment-provider", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = paymentProviderAccountSchema.parse(req.body);
      res.json(await req.storage.setPaymentProviderAccount(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/payment-provider", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      res.json(await req.storage.disconnectPaymentProviderAccount(getAuditActor(req)));
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/accounts/:accountId/payment-methods", async (req, res) => {
    const includeRemoved = req.query.includeRemoved === "true";
    res.json(await req.storage.getPaymentMethodsForAccount(req.params.accountId, includeRemoved));
  });

  app.post("/api/accounts/:accountId/setup-intents", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      res.status(201).json(await req.storage.createSetupIntentForAccount(req.params.accountId, getAuditActor(req)));
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/accounts/:accountId/payment-methods", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      const validated = confirmPaymentMethodSchema.parse(req.body);
      res.status(201).json(await req.storage.confirmSetupIntentForAccount(req.params.accountId, validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      if (e instanceof BillingProfileError) return res.status(400).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/payment-methods/:id/make-default", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      res.json(await req.storage.setDefaultPaymentMethod(req.params.id, getAuditActor(req)));
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 40b (FB-025): name or rename a card - the nickname only (strict).
  app.patch("/api/payment-methods/:id", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      const validated = paymentMethodNicknameSchema.parse(req.body);
      res.json(await req.storage.setPaymentMethodNickname(req.params.id, validated.nickname, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 51 (C6.6, decision 4): the cardholder's authorization for automatic
  // charges - record (or replace) it, and withdraw it. On the card.
  app.post("/api/payment-methods/:id/auto-charge-authorization", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      const validated = autoChargeAuthorizationSchema.parse(req.body ?? {});
      res.json(await req.storage.setPaymentMethodAutoChargeAuthorization(req.params.id, validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/payment-methods/:id/auto-charge-authorization/withdraw", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      res.json(await req.storage.setPaymentMethodAutoChargeAuthorization(req.params.id, null, getAuditActor(req)));
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Remove is a POST, never a DELETE: the row stays (status removed) after
  // the provider detaches the token.
  app.post("/api/payment-methods/:id/remove", requirePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS), async (req, res) => {
    try {
      res.json(await req.storage.removePaymentMethod(req.params.id, getAuditActor(req)));
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Canonical Notes
  app.get("/api/notes/shared/:customerId", async (req, res) => {
    const data = await req.storage.getSharedNotes(req.params.customerId);
    res.json(data);
  });

  app.get("/api/notes/location/:locationId", async (req, res) => {
    const data = await req.storage.getNotesByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/notes/:noteId/revisions", async (req, res) => {
    const data = await req.storage.getNoteRevisions(req.params.noteId);
    res.json(data);
  });

  app.put("/api/notes/scoped", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = saveScopedNoteSchema.parse(req.body);
      const data = await req.storage.saveScopedNote({
        ...validated,
        actor: getAuditActor(req),
      });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Audit history (D7). This is the whole API surface for audit_logs and it is
  // read-only on purpose: the table is append-only, so no POST/PATCH/DELETE
  // counterpart may be added here. Rows are written only inside storage-layer
  // transactions (recordAuditLogTx), from the session actor, never from a
  // request body. Pass 32 (C5.1a): the org-wide templates have no location,
  // so their rows are read here by entityType (agreement_template,
  // billing_profile_template) + entityId; everything else a location owns is
  // in the locationId read. Pass 33 (C5.1b): the customerId read is the
  // customer screen's rollup - every location of the account plus the
  // account-level rows, each row carrying locationId / locationName (null =
  // the account). Revert lives under /api/history below, not here: it never
  // writes this table directly.
  //
  // Open to every role, but the money's rows (invoice, line, payment, credit
  // memo) come only to a role with VIEW_BILLING (Pass 57, C5.10).
  app.get("/api/audit-logs", async (req, res) => {
    try {
      const query = auditLogQuerySchema.parse(req.query);
      const data = query.locationId
        ? await req.storage.getAuditLogsForLocation(query.locationId, query.limit)
        : query.customerId
          ? await req.storage.getAuditLogsForCustomer(query.customerId, query.limit)
          : await req.storage.getAuditLogsForEntity(query.entityType!, query.entityId ?? null, query.limit);
      // Pass 57 (C5.10): the work's history is open, the money's needs VIEW_BILLING.
      res.json(can(req.user!.role, PERMISSIONS.VIEW_BILLING) ? data : data.filter((row) => !isBillingAuditEntityType(row.entityType)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 33 (C5.1b; PLAN_BILLING_V1_1.md D7, B21): Revert a History row. Not
  // under /api/audit-logs - the table's API stays read-only, and this writes
  // nothing to it directly: the storage replays the row's `before` for the
  // fields the row changed through the entity's own update method, and that
  // method records the `reverted` row the way any edit records its `update`.
  // The storage plans it first (shared/audit.ts describeAuditRevertability
  // says which rows may be reverted; the entity must still exist and those
  // fields must still hold the row's after values - 409 HISTORY_STALE with
  // the current row otherwise). This route then validates the planned
  // payload with the SAME zod schema the entity's PATCH uses, so a rule added
  // since the row was written refuses the replay as a 400 the way the PATCH
  // would, and applies the PATCH's own permission rule (an agreement's sale
  // credit needs ASSIGN_SALE_CREDIT). The write path's refusals pass through
  // unchanged (the agreement's CANCELLED, the plan requirement, the sold-by
  // user check). A profile holding REVERT_HISTORY (the built-in manager and
  // admin; any profile since Pass 37's role profiles - Part E answer 8); the
  // client shows Revert only to a session that holds it.
  const revertPayloadSchemas: Record<RevertableAuditEntityType, z.ZodTypeAny> = {
    customer: insertCustomerSchema.partial(),
    location: insertLocationSchema.partial(),
    contact: updateContactSchema,
    billing_profile: updateBillingProfileSchema,
    billing_profile_template: updateBillingProfileTemplateSchema,
    agreement_template: updateAgreementTemplateSchema,
    agreement: updateAgreementSchema,
  };
  const respondHistoryRevertError = (res: any, err: HistoryRevertError) =>
    res.status(err.status).json({
      message: err.message,
      code: err.code,
      ...(err.code === HISTORY_REVERT_CODES.STALE ? { current: err.current, drift: err.drift } : {}),
    });
  app.post("/api/history/:auditLogId/revert", requirePermission(PERMISSIONS.REVERT_HISTORY), async (req, res) => {
    try {
      const plan = await req.storage.planAuditLogRevert(req.params.auditLogId);
      const payload = revertPayloadSchemas[plan.entityType].parse(plan.payload) as Record<string, unknown>;
      if (plan.entityType === "agreement" && payload.soldByUserId !== undefined) {
        const currentSoldBy = (plan.current as { soldByUserId?: string | null }).soldByUserId ?? null;
        if ((payload.soldByUserId ?? null) !== currentSoldBy && !can(req.user!.role, PERMISSIONS.ASSIGN_SALE_CREDIT)) {
          return res.status(403).json({ message: `Only ${describePermissionHolders(PERMISSIONS.ASSIGN_SALE_CREDIT)} can change who gets credit for this sale` });
        }
      }
      const result = await req.storage.revertAuditLogEntry({
        auditLogId: req.params.auditLogId,
        payload,
        actor: getAuditActor(req),
      });
      res.json(result);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof HistoryRevertError) return respondHistoryRevertError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      // Pass 36 (C5.4): a revert that would leave a location with no primary contact is refused like the PATCH.
      if (e instanceof ContactError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  // Location-scoped counts
  app.get("/api/location-counts/:locationId", async (req, res) => {
    await req.storage.generateAgreementServicesForLocation(req.params.locationId);
    const data = await req.storage.getLocationScopedCounts(req.params.locationId);
    res.json(data);
  });

  // Location-scoped data endpoints
  app.get("/api/appointments/by-location/:locationId", async (req, res) => {
    await req.storage.generateAgreementServicesForLocation(req.params.locationId);
    const data = await req.storage.getAppointmentsByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/service-records/by-location/:locationId", async (req, res) => {
    const data = await req.storage.getServiceRecordsByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/invoices/by-location/:locationId", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getInvoicesByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/location-balances/:customerId", requirePermission(PERMISSIONS.VIEW_BALANCES), async (req, res) => {
    const data = await req.storage.getLocationBalancesByCustomer(req.params.customerId);
    // Pass 61: what was ever invoiced is billing, not a balance.
    res.json(can(req.user!.role, PERMISSIONS.VIEW_BILLING) ? data : data.map(({ totalInvoicedCents: _billing, ...balance }) => balance));
  });

  app.get("/api/communications/by-location/:locationId", async (req, res) => {
    const data = await req.storage.getCommunicationsByLocation(req.params.locationId);
    res.json(data);
  });

  // Service Types. Reads are open; since Pass 24 (C3.7) the writes are
  // MANAGE_SETTINGS (admin), as the other Settings cards are: a type's work
  // kind decides what every service created from it credits and bills, and
  // the routes carried no gate at all before.
  app.get("/api/service-types", async (req, res) => {
    const data = await req.storage.getServiceTypes();
    res.json(data);
  });

  app.post("/api/service-types", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = serviceTypeSchema.parse(req.body);
      const data = await req.storage.createServiceType(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/service-types/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = serviceTypeSchema.partial().parse(req.body);
      const data = await req.storage.updateServiceType(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Service type not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Users (Pass 12): the org's people, for the sold-by selector on the
  // agreement form and the Users card. Names, roles, status and - since Pass
  // 38 - the technician block; the password hash never leaves the storage.
  app.get("/api/users", async (req, res) => {
    res.json(await req.storage.getUsers());
  });

  // Pass 38 (C5.7): create a user - a person, their role (an ACTIVE profile
  // key, 400 ROLE_PROFILE_UNKNOWN) and, when technicianStatus is set, their
  // technician block. MANAGE_SETTINGS. The row is created with status
  // 'inactive' and NO password (an unusable hash) until they accept an invite
  // (below); a field-only technician never needs one. 400
  // USER_NAME_REQUIRED / USER_EMAIL_INVALID / USER_EMAIL_TAKEN /
  // USER_STATUS_INVALID. Audited `user` created.
  app.post("/api/users", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = userCreateSchema.parse(req.body);
      const data = await req.storage.createUser(validated, roleProfileWriteContext(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondRoleProfileError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 37 (C5.6) added this for the role alone; since Pass 38 (C5.7) it
  // is the users write: name, email, login status, role and the technician
  // block, each optional and strict. MANAGE_SETTINGS; the role must be an
  // ACTIVE profile key of the org (400 ROLE_PROFILE_UNKNOWN); the acting
  // user cannot move THEMSELVES to a profile without Manage Settings (409
  // ROLE_PROFILE_SELF_LOCKOUT) or turn their own login off (409
  // USER_SELF_DEACTIVATE); a user with field history cannot be made "not a
  // technician" (409 TECHNICIAN_HAS_HISTORY - Terminated retires them).
  // Takes effect on the user's next request (deserializeUser re-reads the
  // row). Turning a login off also ends its sessions and withdraws its link;
  // a password is never part of this body (Pass 56).
  app.patch("/api/users/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = userUpdateSchema.parse(req.body);
      const data = await req.storage.updateUser(req.params.id, validated, roleProfileWriteContext(req));
      if (!data) return res.status(404).json({ code: USER_ERROR_CODES.NOT_FOUND, message: "User not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondRoleProfileError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 56 (C5.9; shared/user-login.ts): a user's invite or password-reset
  // link, all MANAGE_SETTINGS. GET /api/users/login-links lists the live ones
  // (the Users card's badges); GET .../login-link is what the office's dialog
  // opens with; POST makes a NEW link and is the only answer that carries its
  // address (redacted in the response log); POST .../email queues a message
  // with one; DELETE withdraws the live one. Which kind it is follows from
  // the user: never had a password = an invite. 409 USER_LOGIN_OFF /
  // USER_LOGIN_LINK_NO_BASE_URL / EMAIL_PROVIDER_NOT_CONFIGURED.
  const respondLoginLinkError = (res: any, e: any) => {
    if (e instanceof ZodError) return handleZodError(res, e);
    if (respondRoleProfileError(res, e) || respondEmailError(res, e)) return;
    res.status(400).json({ message: e.message });
  };
  const userNotFound = (res: any) => res.status(404).json({ code: USER_ERROR_CODES.NOT_FOUND, message: "User not found" });

  app.get("/api/users/login-links", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    res.json(await req.storage.listUserLoginLinks());
  });

  app.get("/api/users/:id/login-link", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    const data = await req.storage.getUserLoginLinkOptions(req.params.id);
    if (!data) return userNotFound(res);
    res.json(data);
  });

  app.post("/api/users/:id/login-link", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const data = await req.storage.createUserLoginLink(req.params.id, getAuditActor(req));
      if (!data) return userNotFound(res);
      res.setHeader("Cache-Control", "no-store");
      res.status(201).json(data);
    } catch (e: any) {
      respondLoginLinkError(res, e);
    }
  });

  app.delete("/api/users/:id/login-link", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    const data = await req.storage.revokeUserLoginLink(req.params.id, getAuditActor(req));
    if (!data) return userNotFound(res);
    res.json(data);
  });

  app.post("/api/users/:id/login-link/email", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const { idempotencyKey } = z.object({ idempotencyKey: z.string().uuid() }).strict().parse(req.body ?? {});
      const data = await req.storage.sendUserLoginLinkEmail(req.params.id, idempotencyKey, getAuditActor(req));
      if (!data) return userNotFound(res);
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      respondLoginLinkError(res, e);
    }
  });

  // Pass 37 (C5.6; B16): the org's role profiles. Read by everyone (the
  // Users card's select and the refusal copy need the names; every read is
  // open); every write MANAGE_SETTINGS. Storage's refusals carry a code:
  // ROLE_PROFILE_NAME_REQUIRED / _KEY_INVALID / _KEY_TAKEN /
  // _PERMISSION_UNKNOWN (400), _IN_USE / _SELF_LOCKOUT /
  // _LAST_SETTINGS_MANAGER (409), _NOT_FOUND (404). No DELETE: a profile is
  // made inactive once no user holds it, and a built-in is never removed
  // (405 says so). Every write refreshes the server's permission registry,
  // and the client re-reads /api/auth/me for its own.
  app.get("/api/role-profiles", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    res.json(await req.storage.getRoleProfiles(includeInactive));
  });

  app.post("/api/role-profiles", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = roleProfileCreateSchema.parse(req.body);
      const data = await req.storage.createRoleProfile(validated, roleProfileWriteContext(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondRoleProfileError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/role-profiles/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = roleProfileUpdateSchema.parse(req.body);
      const data = await req.storage.updateRoleProfile(req.params.id, validated, roleProfileWriteContext(req));
      if (!data) return res.status(404).json({ code: ROLE_PROFILE_ERROR_CODES.NOT_FOUND, message: "Role profile not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondRoleProfileError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/role-profiles/:id/clone", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = roleProfileCloneSchema.parse(req.body);
      const data = await req.storage.cloneRoleProfile(req.params.id, validated, roleProfileWriteContext(req));
      if (!data) return res.status(404).json({ code: ROLE_PROFILE_ERROR_CODES.NOT_FOUND, message: "Role profile not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondRoleProfileError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/role-profiles/:id", (_req, res) => {
    res.status(405).json({
      message: "Role profiles are never deleted - make the profile inactive instead (move its users first); the four built-in profiles can be renamed and edited but not removed",
    });
  });

  // Technicians (Pass 38, C5.7): a technician is a users row with a
  // technician status; this read is the facade over users in the old row
  // shape (shared/technicians.ts TechnicianSummary), open to every role as
  // every read is. The writes POST / PATCH /api/technicians are GONE - a
  // technician is created and edited through POST / PATCH /api/users above
  // (MANAGE_SETTINGS; the old routes were open to every role).
  app.get("/api/technicians", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getTechnicians(includeInactive);
    res.json(data);
  });

  // The technician's day. Pass 38 (C5.7): the session user reads their own;
  // another technician's needs VIEW_OTHER_TECHNICIAN_WORK (support, manager
  // and admin by default) - 403 TECHNICIAN_WORK_FORBIDDEN otherwise. The
  // Tech View defaults to the session user and shows the picker only to a
  // role holding it.
  app.get("/api/technicians/:id/work", async (req, res) => {
    try {
      if (req.params.id !== req.user!.id && !can(req.user!.role, PERMISSIONS.VIEW_OTHER_TECHNICIAN_WORK)) {
        return res.status(403).json({
          code: "TECHNICIAN_WORK_FORBIDDEN",
          message: `Only your own day is yours to open - another technician's needs ${describePermissionHolders(PERMISSIONS.VIEW_OTHER_TECHNICIAN_WORK)} (View another technician's day)`,
        });
      }
      const date = typeof req.query.date === "string" && req.query.date
        ? req.query.date
        : orgToday();
      const data = await req.storage.getTechnicianWork(req.params.id, date);
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 30 (PLAN_ROADMAP_V2.md C4.4; B14; D8): technician preferences. Open
  // to every role like the location profile - it is the customer's word, not
  // a setting; only overriding an EXCLUDED technician at placement is gated
  // (OVERRIDE_TECHNICIAN_EXCLUSION). The read returns the location's rows,
  // its account's ("all locations") and the resolve rule applied; a set
  // with scope ACCOUNT is the primary location's "Apply to all locations".
  app.get("/api/locations/:id/technician-preferences", async (req, res) => {
    const data = await req.storage.getLocationTechnicianPreferences(req.params.id);
    if (!data) return res.status(404).json({ message: "Location not found" });
    res.json(data);
  });

  app.put("/api/locations/:id/technician-preferences", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = technicianPreferenceSetSchema.parse(req.body);
      const data = await req.storage.setTechnicianPreference({
        locationId: req.params.id,
        technicianId: validated.technicianId,
        kind: validated.kind,
        note: validated.note ?? null,
        scope: validated.scope ?? "LOCATION",
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Location not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof TechnicianPreferenceError) return respondTechnicianPreferenceError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/locations/:id/technician-preferences/:preferenceId", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const data = await req.storage.clearTechnicianPreference({
        locationId: req.params.id,
        preferenceId: req.params.preferenceId,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Location not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof TechnicianPreferenceError) return respondTechnicianPreferenceError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // The dispatch board's read: { [locationId]: effective preferences } for
  // the comma-separated locationIds (the queue's and the sheet's locations).
  app.get("/api/technician-preferences/effective", async (req, res) => {
    const raw = typeof req.query.locationIds === "string" ? req.query.locationIds : "";
    const locationIds = raw.split(",").map((id) => id.trim()).filter(Boolean).slice(0, 500);
    res.json(await req.storage.getEffectiveTechnicianPreferences(locationIds));
  });

  // Services
  app.get("/api/services", async (req, res) => {
    const data = await req.storage.getServices();
    res.json(data);
  });

  app.get("/api/services/by-location/:locationId", async (req, res) => {
    const data = await req.storage.getServicesByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/services/pending", async (req, res) => {
    const data = await req.storage.getPendingServices({
      dateFrom: typeof req.query.dateFrom === "string" ? req.query.dateFrom : "",
      dateTo: typeof req.query.dateTo === "string" ? req.query.dateTo : "",
    });
    res.json(data);
  });

  app.get("/api/services/:id", async (req, res) => {
    const data = await req.storage.getService(req.params.id);
    if (!data) return res.status(404).json({ message: "Service not found" });
    res.json(data);
  });

  // Pass 25 (C4.1): the queue's search. `assignee` is a user id, "me" (the
  // session user, resolved here so storage never sees the alias) or
  // "unassigned"; `zip` is a prefix on the location's zip; `location` is
  // free text over the location's name / address / city and its customer's
  // name. "ALL" and an empty value mean "not filtered", as the status and
  // service-type filters already read. An open read like every read here.
  app.get("/api/opportunities", async (req, res) => {
    const text = (name: string) => {
      const value = req.query[name];
      const trimmed = typeof value === "string" ? value.trim() : "";
      return trimmed && trimmed !== "ALL" ? trimmed : undefined;
    };
    const workType = text("workType");
    if (workType && !(OPPORTUNITY_WORK_TYPES as ReadonlyArray<string>).includes(workType)) {
      return res.status(400).json({ message: `workType must be one of ${OPPORTUNITY_WORK_TYPES.join(", ")}` });
    }
    const assignee = text("assignee");
    const data = await req.storage.getOpportunities({
      status: text("status"),
      dueFrom: text("dueFrom"),
      dueTo: text("dueTo"),
      serviceTypeId: text("serviceTypeId"),
      categoryKey: text("categoryKey"),
      workType,
      source: text("source"),
      assignedUserId: assignee === OPPORTUNITY_ASSIGNEE_ME ? req.user!.id : assignee === OPPORTUNITY_ASSIGNEE_UNASSIGNED ? null : assignee,
      zip: text("zip"),
      location: text("location"),
    });
    res.json(data);
  });

  app.get("/api/opportunities/by-location/:locationId", async (req, res) => {
    const data = await req.storage.getOpportunitiesByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/opportunity-dispositions", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getOpportunityDispositions(includeInactive);
    res.json(data);
  });

  // Pass 39 (C5.8): the dispositions and the categories are Settings
  // reference data, so their writes are MANAGE_SETTINGS like every other
  // Settings list (the cards' Add / Edit disable for everyone else); reads
  // stay open - the opportunity dialogs fill from them.
  app.post("/api/opportunity-dispositions", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = opportunityDispositionSchema.parse(req.body);
      const data = await req.storage.createOpportunityDisposition(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/opportunity-dispositions/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = opportunityDispositionUpdateSchema.parse(req.body);
      const data = await req.storage.updateOpportunityDisposition(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Opportunity disposition not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 25 (C4.1): the settings-managed category list. Read by everyone
  // (the queue's filters and chips need it); edited on the dispositions
  // pattern - MANAGE_SETTINGS since Pass 39 (C5.8), like every Settings
  // reference list. No create and no delete: the six keys are the
  // list (owner, second review of 2026-09-19), so POST and DELETE answer 405
  // with the reason rather than falling through to the client catch-all.
  app.get("/api/opportunity-categories", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    res.json(await req.storage.getOpportunityCategories(includeInactive));
  });

  app.patch("/api/opportunity-categories/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = opportunityCategoryUpdateSchema.parse(req.body);
      const data = await req.storage.updateOpportunityCategory(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Opportunity category not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/opportunity-categories", (_req, res) => {
    res.status(405).json({
      message: "Opportunity categories are a fixed list of six (NEW_SALE, SERVICE_DUE, RESCHEDULE, WINBACK, RETENTION, BILLING); edit a label, its order or its active flag instead",
    });
  });

  app.delete("/api/opportunity-categories/:id", (_req, res) => {
    res.status(405).json({ message: "Opportunity categories cannot be deleted; deactivate the category instead" });
  });

  // Pass 26 (C4.1b): zones and opportunity assignment rules. Read by
  // everyone (the Settings cards and the chips need the lists); every write
  // is MANAGE_SETTINGS (admin) as the other Settings cards are since Pass 24
  // - a rule is the office's standing dispatch instruction, not a person's
  // assignment (that stays ASSIGN_OPPORTUNITY on the opportunity PATCH).
  // Storage's refusals carry a code: ZIP_CODES_INVALID / ZIP_CODES_REQUIRED
  // / ZONE_NAME_REQUIRED / ZONE_NAME_TAKEN / ZONE_IN_USE on a zone,
  // RULE_CATEGORY_UNKNOWN / RULE_ZONE_UNKNOWN / RULE_ASSIGNEE_INVALID /
  // RULE_IN_USE / RULE_ORDER_INVALID on a rule.
  const respondOpportunityAssignmentError = (res: any, e: unknown): boolean => {
    if (e instanceof OpportunityAssignmentError) {
      res.status(e.status).json({ code: e.code, message: e.message });
      return true;
    }
    return false;
  };

  app.get("/api/zones", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    res.json(await req.storage.getZones(includeInactive));
  });

  app.post("/api/zones", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = zoneSchema.parse(req.body);
      res.status(201).json(await req.storage.createZone(validated));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/zones/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = zoneUpdateSchema.parse(req.body);
      const data = await req.storage.updateZone(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Zone not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/zones/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const deleted = await req.storage.deleteZone(req.params.id);
      if (!deleted) return res.status(404).json({ message: "Zone not found" });
      res.status(204).send();
    } catch (e: any) {
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/opportunity-assignment-rules", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    res.json(await req.storage.getOpportunityAssignmentRules(includeInactive));
  });

  app.post("/api/opportunity-assignment-rules", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = opportunityAssignmentRuleSchema.parse(req.body);
      res.status(201).json(await req.storage.createOpportunityAssignmentRule(validated));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // The whole order at once - every rule of the org, exactly once - so a
  // Move up / Move down on the card is one write and the order can never be
  // half-applied.
  app.post("/api/opportunity-assignment-rules/reorder", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = opportunityAssignmentRuleOrderSchema.parse(req.body);
      res.json(await req.storage.reorderOpportunityAssignmentRules(validated.ids));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/opportunity-assignment-rules/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = opportunityAssignmentRuleUpdateSchema.parse(req.body);
      const data = await req.storage.updateOpportunityAssignmentRule(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Assignment rule not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/opportunity-assignment-rules/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const deleted = await req.storage.deleteOpportunityAssignmentRule(req.params.id);
      if (!deleted) return res.status(404).json({ message: "Assignment rule not found" });
      res.status(204).send();
    } catch (e: any) {
      if (respondOpportunityAssignmentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/opportunities/:id/activities", async (req, res) => {
    const data = await req.storage.getOpportunityActivitiesByOpportunity(req.params.id);
    res.json(data);
  });

  // Pass 25: content, the taxonomy and the assignee (opportunityUpdateSchema
  // above). Assigning is the gate: a changed assignee needs
  // ASSIGN_OPPORTUNITY (support+); an unchanged one sent back by a form is
  // not an assignment - the Pass 12 sold-by rule. Storage validates the user
  // and the category and writes the audit row when something actually moves.
  app.patch("/api/opportunities/:id", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const validated = opportunityUpdateSchema.parse(req.body);
      if (validated.assignedUserId !== undefined) {
        const existing = await req.storage.getOpportunity(req.params.id);
        if (!existing) return res.status(404).json({ message: "Opportunity not found" });
        if ((validated.assignedUserId ?? null) !== (existing.assignedUserId ?? null) && !can(req.user!.role, PERMISSIONS.ASSIGN_OPPORTUNITY)) {
          return res.status(403).json({ message: `Only ${describePermissionHolders(PERMISSIONS.ASSIGN_OPPORTUNITY)} can assign an opportunity` });
        }
      }
      const data = await req.storage.updateOpportunity(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Opportunity not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/opportunities/:id/disposition", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const validated = applyOpportunityDispositionSchema.parse(req.body);
      const data = await req.storage.applyOpportunityDisposition({
        opportunityId: req.params.id,
        dispositionId: validated.dispositionId,
        nextActionDate: validated.nextActionDate,
        notes: validated.notes,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Opportunity not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/opportunities/:id/convert", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const data = await req.storage.convertOpportunityToService(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Opportunity not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ServiceKindError) return res.status(e.status).json({ code: e.code, message: e.message });
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 24 (C3.7): the body may name a work kind (else the type's default)
  // and, on a callback, the service it answers; storage refuses with a code
  // (400 the link, 403 WORK_KIND_FORBIDDEN, 409 SERVICE_KIND_LOCKED). The
  // session's role is the gate's input and the actor signs the audit row;
  // the rest of the PATCH is SCHEDULE_WORK since Pass 57 (C5.10), except a
  // technician's instructions on their own visit.
  app.post("/api/services", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const validated = serviceSchema.parse(req.body);
      const data = await req.storage.createService(validated, { actorRole: req.user!.role as UserRole, actor: getAuditActor(req) });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof ServiceKindError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/services/:id", async (req, res) => {
    try {
      const validated = updateServiceSchema.parse(req.body);
      // Pass 57 (C5.10): the Tech View saves a service's instructions here - all a role without Schedule work may
      // change, on its own visit (whose service it added is storage's rule, SERVICE_INSTRUCTIONS_LOCKED).
      if (!can(req.user!.role, PERMISSIONS.SCHEDULE_WORK)) {
        const onlyInstructions = Object.keys(validated).every((key) => key === "notes");
        const ownVisit = onlyInstructions && (can(req.user!.role, PERMISSIONS.VIEW_OTHER_TECHNICIAN_WORK) || await req.storage.isServiceOnTechnicianVisit(req.params.id, req.user!.id));
        if (!ownVisit) return refuseVisitWork(res);
      }
      const data = await req.storage.updateService(req.params.id, validated, { actorRole: req.user!.role as UserRole, actor: getAuditActor(req) });
      if (!data) return res.status(404).json({ message: "Service not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof ServiceKindError) return res.status(e.status).json({ code: e.code, message: e.message });
      // Pass 28: SERVICE_CANCEL_REQUIRED / SERVICE_REMOVE_REQUIRED (409), SERVICE_TYPE_LOCKED (403).
      if (e instanceof ServiceCompositionError) return respondServiceCompositionError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 28 (C4.3a; the owner's review of 2026-09-25, finding 5): cancel ONE
  // service outright - pending, from the queue or the location's Services
  // tab, or placed, from the dispatch sheet - with the disposition's CANCEL
  // semantics for that service: a reason from the settings list, a one-time
  // service CANCELLED and taken off its visit, an agreement service recycled
  // with its window reset from today, the opportunity choice, one
  // service_cancelled audit row. A COMPLETED / CANCELLED service, one with a
  // posted ticket and the last active service on a live visit are refused
  // with their codes. SCHEDULE_WORK since Pass 57 (C5.10),
  // like the disposition.
  app.post("/api/services/:id/cancel", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const validated = serviceCancelSchema.parse(req.body);
      const data = await req.storage.cancelService({
        serviceId: req.params.id,
        reasonCode: validated.reasonCode,
        notes: validated.notes ?? null,
        opportunity: validated.opportunity,
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Service not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof ServiceCompositionError) return respondServiceCompositionError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 29 (C4.3b; Part E answer 7): the office marks a service a
  // technician added from the field as reviewed - the review stamp and one
  // field_service_reviewed row. FINALIZE_TICKET (support+), the office's
  // review permission, so a technician cannot clear their own flag. 409
  // SERVICE_NOT_FIELD_ADDED / SERVICE_FIELD_REVIEWED.
  app.post("/api/services/:id/field-review", requirePermission(PERMISSIONS.FINALIZE_TICKET), async (req, res) => {
    try {
      const data = await req.storage.markServiceFieldReviewed({ serviceId: req.params.id, actor: getAuditActor(req) });
      if (!data) return res.status(404).json({ message: "Service not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ServiceCompositionError) return respondServiceCompositionError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/services/:id", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const deleted = await req.storage.deleteService(req.params.id, getAuditActor(req));
      if (!deleted) return res.status(404).json({ message: "Service not found" });
      res.status(204).send();
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 39 (C5.8): POST_SERVICE_TICKET, seeded since Phase 0 and read by
  // nothing until now, gates the two ticket-creating routes - this one (the
  // technician's post, and the office's re-post on a ticket in review) and
  // POST /api/service-records below. Every built-in profile holds it, so no
  // existing user changes; a profile the office strips it from is refused.
  app.post("/api/services/:id/complete", requirePermission(PERMISSIONS.POST_SERVICE_TICKET), async (req, res) => {
    try {
      const validated = completeServiceSchema.parse(req.body);
      const data = await req.storage.completeService({
        serviceId: req.params.id,
        actorRole: req.user!.role as UserRole,
        ...validated,
        // After the spread: the actor is the session's, never the body's (D7).
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Service not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof TicketLockedError) return respondTicketLocked(res, e);
      // Pass 23 (C3.6): a surcharge the actor or the template forbids - 403
      // SURCHARGE_FORBIDDEN / SURCHARGE_NOT_ALLOWED, before anything is written.
      if (e instanceof TicketEditError) return respondTicketEditError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Agreement Cancellation Policies - Pass 39 (C5.8): the writes are
  // MANAGE_SETTINGS like every Settings reference list; reads stay open.
  app.get("/api/agreement-cancellation-policies", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getAgreementCancellationPolicies(includeInactive);
    res.json(data);
  });

  app.post("/api/agreement-cancellation-policies", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = agreementCancellationPolicySchema.parse(req.body);
      const data = await req.storage.createAgreementCancellationPolicy(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/agreement-cancellation-policies/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = updateAgreementCancellationPolicySchema.parse(req.body);
      const data = await req.storage.updateAgreementCancellationPolicy(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Cancellation policy not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Billing Plans - Pass 39 (C5.8): the writes are MANAGE_SETTINGS like every
  // Settings reference list; reads stay open (the agreement forms fill from them).
  app.get("/api/billing-plans", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getBillingPlans(includeInactive);
    res.json(data);
  });

  app.post("/api/billing-plans", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = billingPlanSchema.parse(req.body);
      const data = await req.storage.createBillingPlan(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/billing-plans/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = updateBillingPlanSchema.parse(req.body);
      const data = await req.storage.updateBillingPlan(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Billing plan not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/agreements/:id/billing-plan-snapshot", async (req, res) => {
    const data = await req.storage.resolveAgreementBillingPlanSnapshot(req.params.id);
    if (data === null) return res.status(404).json({ message: "Agreement not found" });
    res.json(data);
  });

  // Pass 35 (C5.3): agreement types - Settings reference data
  // (shared/agreement-types.ts). The read is open (the two dropdowns and the
  // agreement card read it, inactive included so a row carrying a retired key
  // still names itself); the writes are MANAGE_SETTINGS like every other
  // settings write (the card's controls hide for everyone else). No DELETE:
  // retire (PATCH isActive false - 409 AGREEMENT_TYPE_IN_USE while any
  // agreement or template carries the key) or merge (every agreement and
  // template on the source moves to the target, each with its own audit row,
  // the source retired).
  app.get("/api/agreement-types", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    res.json(await req.storage.getAgreementTypes(includeInactive));
  });

  app.post("/api/agreement-types", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = agreementTypeCreateSchema.parse(req.body);
      const data = await req.storage.createAgreementType(validated, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/agreement-types/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = agreementTypeUpdateSchema.parse(req.body);
      const data = await req.storage.updateAgreementType(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ code: AGREEMENT_TYPE_ERROR_CODES.NOT_FOUND, message: "Agreement type not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/agreement-types/:id/merge", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = agreementTypeMergeSchema.parse(req.body);
      const data = await req.storage.mergeAgreementTypes(req.params.id, validated.intoId, getAuditActor(req));
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.delete("/api/agreement-types/:id", (_req, res) => {
    res.status(405).json({ message: "Agreement types are not deleted; retire the type, or merge it into another" });
  });

  // Agreement Templates - Pass 39 (C5.8): the writes are MANAGE_SETTINGS like
  // every Settings reference list (open to every role from Phase 0 until
  // then; the card's Add / Edit disable for everyone else); reads stay open.
  app.get("/api/agreement-templates", async (req, res) => {
    const data = await req.storage.getAgreementTemplates();
    res.json(data);
  });

  app.post("/api/agreement-templates", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = agreementTemplateSchema.parse(req.body);
      const data = await req.storage.createAgreementTemplate(validated, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/agreement-templates/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = updateAgreementTemplateSchema.parse(req.body);
      const data = await req.storage.updateAgreementTemplate(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Agreement template not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Agreements
  app.get("/api/agreements/location/:locationId", async (req, res) => {
    await req.storage.generateAgreementServicesForLocation(req.params.locationId);
    const data = await req.storage.getAgreementsByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/agreements/:id", async (req, res) => {
    const data = await req.storage.getAgreement(req.params.id);
    if (!data) return res.status(404).json({ message: "Agreement not found" });
    res.json(data);
  });

  app.post("/api/agreements", requirePermission(PERMISSIONS.MANAGE_AGREEMENTS), async (req, res) => {
    try {
      const validated = createAgreementFromTemplateSchema.parse(req.body);
      // Pass 12: sale credit defaults to the session user (the storage fills
      // it in); naming anyone else - or nobody - at creation is an
      // assignment, and needs ASSIGN_SALE_CREDIT like a later change does.
      const requestedSoldBy = validated.agreement.soldByUserId;
      if (requestedSoldBy !== undefined && requestedSoldBy !== req.user!.id && !can(req.user!.role, PERMISSIONS.ASSIGN_SALE_CREDIT)) {
        return res.status(403).json({ message: `Only ${describePermissionHolders(PERMISSIONS.ASSIGN_SALE_CREDIT)} can credit a sale to someone else` });
      }
      const data = await req.storage.createAgreementFromTemplate({
        agreementTemplateId: validated.agreementTemplateId ?? null,
        agreement: validated.agreement,
        actor: getAuditActor(req),
      });
      // Pass 11d: the office's prompt at signing - "Collect the $X down
      // payment now?" - when the sale carries one the office may collect.
      const initialChargeDue = (await req.storage.getInitialChargeDueForAgreement(data.id)) ?? null;
      res.status(201).json({ ...data, initialChargeDue });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      if (e instanceof AgreementPaymentMethodError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/agreements/:id", requirePermission(PERMISSIONS.MANAGE_AGREEMENTS), async (req, res) => {
    try {
      const validated = updateAgreementSchema.parse(req.body);
      // Pass 12: the form sends the whole row, so an unchanged sold-by is
      // not an assignment; a changed one is, and needs ASSIGN_SALE_CREDIT.
      // The storage writes the audit row when the value actually moves.
      if (validated.soldByUserId !== undefined) {
        const existing = await req.storage.getAgreement(req.params.id);
        if (!existing) return res.status(404).json({ message: "Agreement not found" });
        if ((validated.soldByUserId ?? null) !== (existing.soldByUserId ?? null) && !can(req.user!.role, PERMISSIONS.ASSIGN_SALE_CREDIT)) {
          return res.status(403).json({ message: `Only ${describePermissionHolders(PERMISSIONS.ASSIGN_SALE_CREDIT)} can change who gets credit for this sale` });
        }
      }
      const data = await req.storage.updateAgreement(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Agreement not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondAgreementTypeError(res, e)) return;
      if (e instanceof AgreementPaymentMethodError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/agreements/:id/cancel", requirePermission(PERMISSIONS.MANAGE_AGREEMENTS), async (req, res) => {
    try {
      const validated = cancelAgreementSchema.parse(req.body);
      // The override path (overrideApplied + a caller-supplied
      // cancellationFeeAmountCents) is what actually waives or changes the
      // policy's cancellation fee - previously reachable by any
      // authenticated user with no role check at all, despite the RBAC
      // matrix marking "Waive cancellation fee" manager/admin only. A plain
      // cancellation (no override) stays open to any office role.
      if (validated.overrideApplied && !can(req.user!.role, PERMISSIONS.WAIVE_CANCELLATION_FEE)) {
        return res.status(403).json({ message: "You don't have permission to override the cancellation fee" });
      }
      const data = await req.storage.cancelAgreement({
        agreementId: req.params.id,
        ...validated,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Agreement not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof DraftInvoiceDecisionRequiredError) return respondDraftInvoiceDecisionRequired(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/agreements/:id/link-initial-appointment", requirePermission(PERMISSIONS.MANAGE_AGREEMENTS), async (req, res) => {
    try {
      const validated = linkAgreementInitialAppointmentSchema.parse(req.body);
      const data = await req.storage.linkAgreementInitialAppointment({
        agreementId: req.params.id,
        appointmentId: validated.appointmentId,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Agreement not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // The agreement's initial charge (D4, corrected 2026-09-21 - Pass 11d). The
  // GET answers where it stands: PENDING (a down payment rides the next visit
  // invoice; any other type waits for the button), ISSUED as which invoice -
  // a visit's or the standalone - or SETTLED_OUTSIDE_LEDGER. The POST is the
  // explicit up-front path: a standalone invoice now, refused once the charge
  // is live anywhere. Same permission as generating any invoice - it IS one.
  app.get("/api/agreements/:id/initial-charge-status", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getAgreementInitialChargeStatus(req.params.id);
    if (!data) return res.status(404).json({ message: "Agreement not found" });
    res.json(data);
  });

  app.post("/api/agreements/:id/issue-initial-charge", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const data = await req.storage.issueInitialChargeInvoice(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Agreement not found" });
      res.status(201).json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Appointments
  app.get("/api/appointments", async (req, res) => {
    const data = await req.storage.getAppointments();
    res.json(data);
  });

  // D6: Price / COA applied / Due today for one visit, per service and summed,
  // with each service's BILLABLE vs PRODUCTION designation - resolved server-
  // side through the same code that prices the visit invoice. A read like
  // every other read; the technician's ticket and the dispatch board both use it.
  //
  // Pass 19 (PLAN_ROADMAP_V2.md C3.3): ?serviceId=&priceCents= - together or
  // not at all - prices THAT service at the draft price the technician has
  // typed but not posted, through the same resolver and tax engine, writing
  // nothing. The post's rule applies with the session's role: an agreement
  // price the role may not stamp is ignored and echoed as such in `draft`
  // (never refused - the read previews what Post will do, and Post ignores it
  // too); a service not on the visit is 400 DRAFT_SERVICE_NOT_ON_VISIT.
  // priceCents is whole cents, digits only, so an empty or fractional value
  // is a 400 rather than a $0 preview. Pass 23 (C3.6): surchargeCents rides
  // the same draft, alone or beside priceCents (0 previews the surcharge's
  // removal), priced under the post's gate (shared/field-surcharge.ts).
  const wholeCentsParam = (name: string) => z
    .string()
    .regex(/^\d+$/, `${name} must be a whole number of cents`)
    .transform((value) => Number(value))
    .refine((value) => Number.isSafeInteger(value), `${name} is out of range`)
    .optional();
  const billingSummaryQuerySchema = z
    .object({
      serviceId: z.string().min(1).optional(),
      priceCents: wholeCentsParam("priceCents"),
      surchargeCents: wholeCentsParam("surchargeCents"),
    })
    .superRefine((value, ctx) => {
      const hasDraft = value.priceCents !== undefined || value.surchargeCents !== undefined;
      if ((value.serviceId === undefined) !== !hasDraft) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["serviceId"], message: "serviceId goes with priceCents and/or surchargeCents" });
      }
    });
  app.get("/api/appointments/:id/billing-summary", async (req, res) => {
    try {
      const query = billingSummaryQuerySchema.parse(req.query);
      const draft = query.serviceId !== undefined && (query.priceCents !== undefined || query.surchargeCents !== undefined)
        ? { serviceId: query.serviceId, priceCents: query.priceCents, surchargeCents: query.surchargeCents, actorRole: req.user!.role as UserRole }
        : null;
      const data = await req.storage.getVisitBillingSummary(req.params.id, draft);
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof VisitBillingDraftError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });


  app.post("/api/appointments", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const { overrideExclusion, acknowledgePreference, confirmConflicts, ...validated } = createAppointmentSchema.parse(req.body);
      const data = await req.storage.createAppointment({
        ...validated,
        scheduledDate: validated.scheduledDate,
        scheduledEndDate: validated.scheduledEndDate,
        generatedForDate: toDateOnlyStringOrNull(validated.generatedForDate),
      }, {
        overrideExclusion: overrideExclusion ?? null,
        acknowledgePreference: acknowledgePreference === true,
        confirmConflicts: confirmConflicts === true,
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      // Pass 11d: the office's prompt at scheduling (D4 step 1) - a down
      // payment behind this visit's services that the office may collect,
      // still owed and not covered by money designated to the agreement.
      const initialChargeDue = (await req.storage.getInitialChargeDueForAppointment(data.id)) ?? null;
      res.status(201).json({ ...data, initialChargeDue });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof PlacementRefusedError) return respondPlacementRefused(res, e);
      if (e instanceof VisitConflictError) return respondVisitConflict(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/appointments/:id", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const { overrideExclusion, acknowledgePreference, confirmConflicts, ...validated } = updateAppointmentSchema.parse(req.body);
      // Pass 28: the actor signs the appointment_composition_changed row a
      // change of the visit's instructions (notes) writes. Pass 30: a change
      // of technician runs the exclusion check (the override and the role).
      const data = await req.storage.updateAppointment(req.params.id, {
        ...validated,
        scheduledDate: validated.scheduledDate,
        scheduledEndDate: validated.scheduledEndDate,
        generatedForDate: validated.generatedForDate === undefined ? undefined : toDateOnlyStringOrNull(validated.generatedForDate),
      }, getAuditActor(req), {
        overrideExclusion: overrideExclusion ?? null,
        acknowledgePreference: acknowledgePreference === true,
        confirmConflicts: confirmConflicts === true,
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof AppointmentDispositionError) return respondAppointmentDispositionError(res, e);
      if (e instanceof PlacementRefusedError) return respondPlacementRefused(res, e);
      if (e instanceof VisitConflictError) return respondVisitConflict(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 30 (C4.4; CURRENT_FOCUS "Crew."): the visit's crew - the LEAD (the
  // visit's technician, moved by the PATCH above) and SUPPORT technicians
  // added and removed from the dispatch sheet, one appointment_crew_changed
  // row each. SCHEDULE_WORK like every office write on a visit (Pass 57); a SUPPORT
  // technician the customer excluded is refused like a placement, with the
  // same manager override.
  app.get("/api/appointments/:id/crew", async (req, res) => {
    const data = await req.storage.getAppointmentCrew(req.params.id);
    if (!data) return res.status(404).json({ message: "Appointment not found" });
    res.json(data);
  });

  app.post("/api/appointments/:id/crew", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const validated = appointmentCrewAddSchema.parse(req.body);
      const data = await req.storage.addAppointmentCrewMember({
        appointmentId: req.params.id,
        technicianId: validated.technicianId,
        overrideExclusion: validated.overrideExclusion ?? null,
        confirmConflicts: validated.confirmConflicts === true,
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof PlacementRefusedError) return respondPlacementRefused(res, e);
      if (e instanceof AppointmentCrewError) return respondTechnicianPreferenceError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 30b (owner, 2026-10-03): the board shows a support technician's copy
  // of each visit they are crewed on - the SUPPORT rows of live visits that
  // start in [from, to).
  app.get("/api/appointment-crews/support", async (req, res) => {
    const from = new Date(typeof req.query.from === "string" ? req.query.from : "");
    const to = new Date(typeof req.query.to === "string" ? req.query.to : "");
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) {
      return res.status(400).json({ message: "from and to must be ISO dates, from before to" });
    }
    res.json(await req.storage.getSupportAssignments(from, to));
  });

  app.delete("/api/appointments/:id/crew/:technicianId", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const data = await req.storage.removeAppointmentCrewMember({
        appointmentId: req.params.id,
        technicianId: req.params.technicianId,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof AppointmentCrewError) return respondTechnicianPreferenceError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 28 (C4.3a; B13 "Appointment Details"): the composition of a visit,
  // from the dispatch sheet - and the board's attach-from-queue and grouped
  // placement, which used to PATCH the service directly. Each is one
  // transaction through getLinkedServicesForAppointmentTx and one
  // appointment_composition_changed row. SCHEDULE_WORK for the office; the
  // add and the type also open to the visit's own technician (Pass 57,
  // requireOwnVisit), and an agreement service's type is ADJUST_PRICE_AGREEMENT
  // (403 SERVICE_TYPE_LOCKED) - the price's rule. Refusals carry a code:
  // LAST_SERVICE_ON_APPOINTMENT (the disposition owns taking a visit off the
  // board), SERVICE_HAS_TICKET, SERVICE_SETTLED, VISIT_INVOICED,
  // APPOINTMENT_NOT_COMPOSABLE, SERVICE_NOT_PENDING, SERVICE_LOCATION_MISMATCH.
  // Pass 29 (C4.3b): with `origin: "FIELD"` (the technician's Appointment
  // Details) the add is one-time work only (400 FIELD_ADD_NEW_ONLY on a
  // queued service), stamped with the session user and flagged for office
  // review, and refused when the visit would run into the technician's next
  // stop (409 NEXT_STOP_OVERLAP, the message naming both times). Since
  // Pass 57 a role without SCHEDULE_WORK always adds as FIELD.
  app.post("/api/appointments/:id/services", requireOwnVisit, async (req, res) => {
    try {
      const validated = appointmentServiceAddSchema.parse(req.body);
      const data = await req.storage.addServiceToAppointment({
        appointmentId: req.params.id,
        serviceId: validated.serviceId ?? null,
        service: validated.service ?? null,
        // Pass 57 (C5.10): without Schedule work an add is always the field's - one-time, flagged for the office.
        origin: can(req.user!.role, PERMISSIONS.SCHEDULE_WORK) ? validated.origin ?? "OFFICE" : "FIELD",
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof ServiceCompositionError) return respondServiceCompositionError(res, e);
      // A new service's kind or callback link (Pass 24's rules).
      if (e instanceof ServiceKindError) return res.status(e.status).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/appointments/:id/services/:serviceId/remove", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const data = await req.storage.removeServiceFromAppointment({
        appointmentId: req.params.id,
        serviceId: req.params.serviceId,
        actor: getAuditActor(req),
      });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ServiceCompositionError) return respondServiceCompositionError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/appointments/:id/services/:serviceId", requireOwnVisit, async (req, res) => {
    try {
      const validated = appointmentServiceUpdateSchema.parse(req.body);
      const data = await req.storage.updateAppointmentService({
        appointmentId: req.params.id,
        serviceId: req.params.serviceId,
        serviceTypeId: validated.serviceTypeId,
        expectedDurationMinutes: validated.expectedDurationMinutes,
        // Pass 63: only the office may book over another visit; the field is refused, as its add is (NEXT_STOP_OVERLAP).
        confirmConflicts: validated.confirmConflicts === true && can(req.user!.role, PERMISSIONS.SCHEDULE_WORK),
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof ServiceCompositionError) return respondServiceCompositionError(res, e);
      if (e instanceof VisitConflictError) return respondVisitConflict(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/appointments/:id/time-in", requireOwnVisit, async (req, res) => {
    try {
      const data = await req.storage.timeInAppointment(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/appointments/:id/time-out", requireOwnVisit, async (req, res) => {
    try {
      const data = await req.storage.timeOutAppointment(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 27 (C4.2): the one cancel / reschedule path. The board's Cancel
  // appointment and Reschedule both post here; the technician's route below
  // is an alias with origin FIELD. Ungated like the status PATCH it replaces
  // and every other appointment write; who may cancel is listed, undecided,
  // under PLAN_ROADMAP_V2.md C5.10.
  app.post("/api/appointments/:id/disposition", requirePermission(PERMISSIONS.SCHEDULE_WORK), async (req, res) => {
    try {
      const validated = appointmentDispositionSchema.parse(req.body);
      const data = await req.storage.dispositionAppointment({
        appointmentId: req.params.id,
        mode: validated.mode,
        origin: "OFFICE",
        reasonCode: validated.reasonCode ?? null,
        notes: validated.notes ?? null,
        opportunity: validated.opportunity,
        voidDraftInvoices: validated.voidDraftInvoices,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof DraftInvoiceDecisionRequiredError) return respondDraftInvoiceDecisionRequired(res, e);
      if (e instanceof AppointmentDispositionError) return respondAppointmentDispositionError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // The technician's cancel / reschedule request (canon §9: an office
  // handoff, never disposal of the work) - since Pass 27 a thin alias of the
  // disposition with origin FIELD: every service returns to the queue
  // whatever the mode, and the open office-handoff opportunity on each
  // service is re-dated, or created when none is open. The dialog and its
  // body { reason, notes, rescheduleRequested, voidDraftInvoices } are
  // unchanged.
  app.post("/api/appointments/:id/cancel-reschedule", requireOwnVisit, async (req, res) => {
    try {
      const validated = appointmentCancelRescheduleSchema.parse(req.body);
      const data = await req.storage.dispositionAppointment({
        appointmentId: req.params.id,
        mode: validated.rescheduleRequested ? "RESCHEDULE" : "CANCEL",
        origin: "FIELD",
        reasonCode: validated.reason,
        notes: validated.notes ?? null,
        opportunity: "UPDATE_EXISTING",
        voidDraftInvoices: validated.voidDraftInvoices,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Appointment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof DraftInvoiceDecisionRequiredError) return respondDraftInvoiceDecisionRequired(res, e);
      if (e instanceof AppointmentDispositionError) return respondAppointmentDispositionError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Service Records
  app.get("/api/service-records", async (req, res) => {
    const data = await req.storage.getServiceRecords();
    res.json(data);
  });

  app.get("/api/service-records/:id", async (req, res) => {
    const data = await req.storage.getServiceRecord(req.params.id);
    if (!data) return res.status(404).json({ message: "Service record not found" });
    res.json(data);
  });

  app.post("/api/service-records", requirePermission(PERMISSIONS.POST_SERVICE_TICKET), async (req, res) => {
    try {
      const validated = serviceRecordSchema.parse(req.body);
      const data = await req.storage.createServiceRecord(validated, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // D9 (Pass 16): the office edit. EDIT_TICKET (support+); a FINALIZED
  // ticket answers 409 TICKET_FINALIZED; an edit that changes nothing writes
  // nothing; one that does writes `ticket_edited`. Pass 18 (C3.1b): a price
  // or type on an agreement-generated service needs ADJUST_PRICE_AGREEMENT
  // (403 PRICE_ADJUSTMENT_FORBIDDEN, checked before anything is written); a
  // price that moved is logged `price_overridden` on the Service. The actor
  // and the role are the session's.
  app.patch("/api/service-records/:id", requirePermission(PERMISSIONS.EDIT_TICKET), async (req, res) => {
    try {
      const validated = updateServiceRecordSchema.parse(req.body);
      const data = await req.storage.updateServiceRecord(req.params.id, {
        ...validated,
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Service record not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof TicketLockedError) return respondTicketLocked(res, e);
      if (e instanceof TicketEditError) return respondTicketEditError(res, e);
      res.status(400).json({ message: e.message });
    }
  });


  app.post("/api/service-records/:id/finalize", requirePermission(PERMISSIONS.FINALIZE_TICKET), async (req, res) => {
    try {
      const data = await req.storage.finalizeServiceRecord(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Service record not found" });
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/service-records/:id/reopen", requirePermission(PERMISSIONS.REOPEN_TICKET), async (req, res) => {
    try {
      const validated = reopenServiceRecordSchema.parse(req.body);
      const data = await req.storage.reopenServiceRecord({
        id: req.params.id,
        reasonCode: validated.reasonCode,
        reason: validated.reason ?? null,
        // The role and the actor are the session's, never the body's (D7).
        actorRole: req.user!.role as UserRole,
        actor: getAuditActor(req),
      });
      if (!data) return res.status(404).json({ message: "Service record not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof TicketReopenError) return respondTicketReopenError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Service report (PLAN_ROADMAP_V2.md C3.5, Pass 22; B11) - the customer-
  // facing document of a posted ticket, the invoice document's routes:
  // rendered and stored on the first request, the stored bytes after that
  // until a write to the ticket retires them; inline by default, an
  // attachment with ?download=1, named service-report-<date>-<location>.pdf.
  // A read, so no gate beyond the session, like every document read here.
  app.get("/api/service-records/:id/report", async (req, res) => {
    try {
      const result = await req.storage.getOrCreateServiceReportDocument(req.params.id);
      if (!result) return res.status(404).json({ message: "Service record not found" });
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Type", result.document.mimeType);
      res.setHeader("Content-Disposition", `${disposition}; filename="${result.fileName}"`);
      res.send(Buffer.from(result.document.contentBase64, "base64"));
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/service-records/:id/report-info", async (req, res) => {
    try {
      const result = await req.storage.getOrCreateServiceReportDocument(req.params.id);
      if (!result) return res.status(404).json({ message: "Service record not found" });
      const { contentBase64, ...info } = result.document;
      res.json({ ...info, fileName: result.fileName });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // The collect step's "Preview report": the report of an UNPOSTED ticket,
  // from the post's content shape plus the service, answered as the PDF and
  // stored nowhere. Any session role - it is the technician's preview (B13:
  // a route, so a native client gets the same document).
  app.post("/api/service-records/preview-report", async (req, res) => {
    try {
      const validated = previewServiceReportSchema.parse(req.body);
      const result = await req.storage.renderServiceReportPreview(validated);
      if (!result) return res.status(404).json({ message: "Service not found" });
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${result.fileName}"`);
      res.send(result.pdf);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/settings/service-time-tracking", async (req, res) => {
    const mode = await req.storage.getServiceTimeTrackingMode();
    res.json({ mode });
  });

  // Pass 39 (C5.8): MANAGE_SETTINGS like its eight siblings below (it was the
  // one ungated settings write; the dev DB's PROMPT_FOR_TIMEOUT came through
  // it). Every settings PATCH passes the actor so the write's `app_setting`
  // audit row names who changed it.
  app.patch("/api/settings/service-time-tracking", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = serviceTimeTrackingModeSchema.parse(req.body);
      const data = await req.storage.setServiceTimeTrackingMode(validated.mode, getAuditActor(req));
      res.json({ mode: data.value });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/settings/appointment-cancel-reasons", async (req, res) => {
    const reasons = await req.storage.getAppointmentCancelReasons();
    res.json({ reasons });
  });

  // Pass 28 (decision 9): the list is read by two flows now - the appointment
  // disposition and the per-service cancel - so changing it is
  // MANAGE_SETTINGS like the reopen reasons below (it was ungated since
  // before Pass 17). Reads stay open: every dialog fills its dropdown from it.
  app.patch("/api/settings/appointment-cancel-reasons", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = appointmentCancelReasonsSchema.parse(req.body);
      const data = await req.storage.setAppointmentCancelReasons(validated.reasons, getAuditActor(req));
      res.json({ reasons: JSON.parse(data.value) });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 17 (C3.2): the ticket reopen reasons list. Readable by anyone (the
  // review modal's pop-up fills its dropdown from it); changing it decides
  // what every reviewer may name, so the PATCH is MANAGE_SETTINGS like
  // invoice-on-finalize (and, since Pass 28, like the cancel list above).
  app.get("/api/settings/ticket-reopen-reasons", async (req, res) => {
    const reasons = await req.storage.getTicketReopenReasons();
    res.json({ reasons });
  });

  app.patch("/api/settings/ticket-reopen-reasons", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = ticketReopenReasonsSchema.parse(req.body);
      const data = await req.storage.setTicketReopenReasons(validated.reasons, getAuditActor(req));
      res.json({ reasons: JSON.parse(data.value) });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 20 (C3.4a): the material unit list and the application-area list.
  // Readable by anyone (the ticket dialog's Unit dropdown and Application
  // Area multi-select and the product form fill from them); the PATCH is
  // MANAGE_SETTINGS like the reopen list. A value outside either list is
  // kept on the row that carries it, never refused (shared/material-lists.ts).
  app.get("/api/settings/material-units", async (req, res) => {
    const units = await req.storage.getMaterialUnits();
    res.json({ units });
  });

  app.patch("/api/settings/material-units", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = materialUnitsSchema.parse(req.body);
      const data = await req.storage.setMaterialUnits(validated.units, getAuditActor(req));
      res.json({ units: JSON.parse(data.value) });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/settings/application-areas", async (req, res) => {
    const areas = await req.storage.getApplicationAreas();
    res.json({ areas });
  });

  app.patch("/api/settings/application-areas", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = applicationAreasSchema.parse(req.body);
      const data = await req.storage.setApplicationAreas(validated.areas, getAuditActor(req));
      res.json({ areas: JSON.parse(data.value) });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // D2: invoiceOnFinalize = PROMPT | AUTO_DRAFT | OFF. Readable by anyone
  // (the Settings page shows it); changing it decides how the office bills
  // every visit, so it is MANAGE_SETTINGS like tax rates and the billing run.
  app.get("/api/settings/invoice-on-finalize", async (req, res) => {
    const mode = await req.storage.getInvoiceOnFinalizeMode();
    res.json({ mode });
  });

  app.patch("/api/settings/invoice-on-finalize", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = invoiceOnFinalizeModeSchema.parse(req.body);
      const data = await req.storage.setInvoiceOnFinalizeMode(validated.mode, getAuditActor(req));
      res.json({ mode: normalizeInvoiceOnFinalizeMode(data.value) });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 22 (C3.5; B11): "Attach service report to visit invoices". Readable
  // by anyone (the Settings page shows it); changing it decides what every
  // visit invoice's PDF carries from then on, so the PATCH is MANAGE_SETTINGS
  // like invoice-on-finalize. Since Pass 50 the invoice PDF is rendered at
  // every request, so the change shows at once; a copy already sent to a
  // customer keeps what it was sent with.
  app.get("/api/settings/attach-service-report", async (req, res) => {
    const enabled = await req.storage.getAttachServiceReportToInvoices();
    res.json({ enabled });
  });

  app.patch("/api/settings/attach-service-report", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = attachServiceReportSchema.parse(req.body);
      const data = await req.storage.setAttachServiceReportToInvoices(validated.enabled, getAuditActor(req));
      res.json({ enabled: normalizeAttachServiceReport(data.value) });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 48 (C6.3c): the two automatic messages - a receipt when a payment is
  // taken, a notice when a refund is made. Readable by anyone; the PATCH is
  // MANAGE_SETTINGS, takes either switch or both, and refuses to turn one on
  // while no email provider is connected (409).
  // Pass 52 (C6.3d): a fourth switch, `nightlyInvoices` - the nightly job emails
  // the billing run's invoices - with its floor date (a real YYYY-MM-DD day).
  const paymentEmailSettingsSchema = z
    .object({
      receipts: z.boolean().optional(),
      refundNotices: z.boolean().optional(),
      declineNotices: z.boolean().optional(),
      // Pass 53 (C6.3g): the receipt ticks, one per kind of payment, and who a refund's notice goes to.
      receiptKinds: z
        .object({
          CARD_ON_FILE: z.boolean().optional(),
          AUTO_CHARGE: z.boolean().optional(),
          PAY_LINK: z.boolean().optional(),
          PROCESS_CARD: z.boolean().optional(),
          OFFICE_INVOICE: z.boolean().optional(),
          VISIT: z.boolean().optional(),
          ON_ACCOUNT: z.boolean().optional(),
        })
        .strict()
        .optional(),
      refundNoticeRecipient: z.enum(["bill_to", "typed", "both"]).optional(),
      nightlyInvoices: z.boolean().optional(),
      nightlyInvoicesStartDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date as YYYY-MM-DD")
        .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value, "Enter a real date")
        .optional(),
    })
    .strict();

  app.get("/api/settings/payment-emails", async (req, res) => {
    res.json(await req.storage.getPaymentEmailSettings());
  });

  app.patch("/api/settings/payment-emails", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = paymentEmailSettingsSchema.parse(req.body ?? {});
      res.json(await req.storage.setPaymentEmailSettings(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 54 (C6.3i part 1; FB-031): the invoice email's wording - the
  // subject, the greeting, the opening and a closing paragraph. Readable by
  // anyone signed in (it is what a customer receives); the PATCH is
  // MANAGE_SETTINGS. The body is partial and strict; null or a blank string
  // puts a part back to the built-in wording, and all four null is the
  // reset. A part the shared rules refuse (an unknown placeholder, too long,
  // a second line in the subject or greeting) is 400 EMAIL_WORDING_INVALID
  // with the reason, and nothing is written.
  const invoiceEmailWordingSchema = z
    .object({
      subject: z.string().nullable().optional(),
      greeting: z.string().nullable().optional(),
      opening: z.string().nullable().optional(),
      closing: z.string().nullable().optional(),
    })
    .strict();

  app.get("/api/settings/invoice-email-wording", async (req, res) => {
    res.json(await req.storage.getInvoiceEmailWording());
  });

  app.patch("/api/settings/invoice-email-wording", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = invoiceEmailWordingSchema.parse(req.body ?? {});
      res.json(await req.storage.setInvoiceEmailWording(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 55 (C6.3i part 2): a copy to the office on the emails that leave -
  // up to three addresses and a tick per kind of message. Readable by anyone
  // signed in; the PATCH is MANAGE_SETTINGS. The body is partial and strict:
  // `addresses` is the whole list (empty removes it - nothing is copied and
  // the ticks keep their values), `kinds` any of the ticks. Something that
  // is not an address, or a fourth address, is 400 EMAIL_OFFICE_COPY_INVALID
  // by name, and nothing is written. It needs no connected provider.
  const officeCopySettingsSchema = z
    .object({
      addresses: z.array(z.string()).max(20).optional(),
      kinds: z
        .object({
          invoice: z.boolean().optional(),
          invoiceBulk: z.boolean().optional(),
          statement: z.boolean().optional(),
          serviceReport: z.boolean().optional(),
          receipt: z.boolean().optional(),
          refundNotice: z.boolean().optional(),
          returnNotice: z.boolean().optional(),
          declineNotice: z.boolean().optional(),
        })
        .strict()
        .optional(),
    })
    .strict();

  app.get("/api/settings/email-office-copy", async (req, res) => {
    res.json(await req.storage.getOfficeCopySettings());
  });

  app.patch("/api/settings/email-office-copy", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = officeCopySettingsSchema.parse(req.body ?? {});
      res.json(await req.storage.setOfficeCopySettings(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 58 (C5.5): the organization's time zone (shared/org-time.ts) - what "today" and every other day in PestFlow
  // mean. Read by anyone; the write moves the nightly job to 3 AM there.
  app.get("/api/settings/time-zone", (_req, res) => {
    res.json({ timeZone: getOrgTimeZone() });
  });
  app.patch("/api/settings/time-zone", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const { timeZone } = z.object({ timeZone: z.string().refine(isTimeZone, "Not a time zone") }).strict().parse(req.body);
      await req.storage.setOrgTimeZoneSetting(timeZone, getAuditActor(req));
      scheduleBillingRun();
      res.json({ timeZone: getOrgTimeZone() });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 31 (C4.5): Settings -> Dispatch Board - the view interval, the snap
  // interval and the default visible hours (shared/dispatch-board.ts).
  // Readable by anyone (the board seeds its window from it); the PATCH is
  // MANAGE_SETTINGS like every settings write. The body is partial; a change
  // the shared rules refuse is 400 DISPATCH_BOARD_SETTINGS_INVALID with the
  // reason, and nothing is written. No seed row: the read answers the
  // defaults (today's board) until the office changes something. The snap is
  // stored here and applied by the board - the server never rounds a time an
  // API caller asked for.
  app.get("/api/settings/dispatch-board", async (req, res) => {
    const settings = await req.storage.getDispatchBoardSettings();
    res.json(settings);
  });

  app.patch("/api/settings/dispatch-board", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = dispatchBoardSettingsSchema.parse(req.body);
      const settings = await req.storage.setDispatchBoardSettings(validated as Partial<DispatchBoardSettings>, getAuditActor(req));
      res.json(settings);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof DispatchBoardSettingsError) return res.status(400).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 34 (C5.2): the org default billing profile template
  // (shared/billing-profile-defaults.ts) - the template a new customer's
  // account-default profile is created from. Read by anyone (the location
  // dialogs say what a new account starts with); the PATCH is MANAGE_SETTINGS
  // like every settings write. The body is the whole setting, one value: the
  // id of an active template, or null for none (400 BILLING_DEFAULTS_INVALID
  // for an unknown or inactive template).
  const billingDefaultsSchema = z.object({
    defaultBillingProfileTemplateId: z.string().trim().min(1).nullable(),
  }).strict();

  app.get("/api/settings/billing-defaults", async (req, res) => {
    const settings = await req.storage.getBillingDefaults();
    res.json(settings);
  });

  app.patch("/api/settings/billing-defaults", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = billingDefaultsSchema.parse(req.body);
      const settings = await req.storage.setBillingDefaults(validated, getAuditActor(req));
      res.json(settings);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof BillingDefaultsError) return res.status(400).json({ code: e.code, message: e.message });
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 49 (PLAN_ROADMAP_V2.md C6.5): returned payments - the default fee
  // (null = none) and whether an unconfirmed payment can be marked returned.
  // Read by anyone; the PATCH takes either or both.
  const returnedPaymentSettingsSchema = z
    .object({ feeCents: z.number().int().positive().max(RETURNED_CHECK_FEE_MAX_CENTS).nullable().optional(), allowPending: z.boolean().optional() })
    .strict();

  app.get("/api/settings/returned-payments", async (req, res) => {
    res.json(await req.storage.getReturnedPaymentSettings());
  });

  app.patch("/api/settings/returned-payments", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = returnedPaymentSettingsSchema.parse(req.body ?? {});
      res.json(await req.storage.setReturnedPaymentSettings(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Material Products - Pass 39 (C5.8): the writes are MANAGE_SETTINGS like
  // every Settings reference list; reads stay open (the ticket fills from them).
  app.get("/api/material-products", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getMaterialProducts(includeInactive);
    res.json(data);
  });

  // ---- Files (Pass 65, C3.11a; shared/stored-files.ts). The body is the file itself; everybody who can sign in may open one, as
  // they may open the customer. Checked for what it is, not for what it is called.
  const rawFile = express.raw({ type: () => true, limit: MAX_STORED_FILE_BYTES });
  const takeFile: RequestHandler<any> = (req, res, next) => rawFile(req, res, (error?: any) => {
    if (error?.type === "entity.too.large") return res.status(413).json({ message: `The file is too big. The most PestFlow keeps is ${describeFileSize(MAX_STORED_FILE_BYTES)}.` });
    next(error);
  });
  const storeFile = async (req: Request, res: any, target: { kind: StoredFileKind; locationId?: string; materialProductId?: string }) => {
    try {
      const content = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const checked = await checkStoredFile(content);
      const row = await req.storage.addStoredFile({ ...target, ...checked, content, fileName: cleanFileName(typeof req.query.fileName === "string" ? req.query.fileName : null) }, getAuditActor(req));
      if (!row) return res.status(404).json({ message: "Not found" });
      res.status(201).json(row);
    } catch (e: any) {
      if (e instanceof StoredFileRefused) return res.status(400).json({ code: "FILE_REFUSED", message: e.message });
      throw e;
    }
  };

  app.get("/api/locations/:id/files", async (req, res) => {
    res.json(await req.storage.getStoredFiles({ locationId: req.params.id, kinds: LOCATION_FILE_KINDS }));
  });

  app.post("/api/locations/:id/files", requirePermission(PERMISSIONS.PREPARE_DISCLOSURES), takeFile, async (req, res, next) => {
    const kind = z.enum(LOCATION_FILE_KINDS).safeParse(req.query.kind);
    if (!kind.success) return res.status(400).json({ message: "Say whether it is a graph or a photo" });
    await storeFile(req, res, { kind: kind.data, locationId: req.params.id }).catch(next);
  });

  // ---- Termite disclosures (Pass 66, C3.11b; shared/termite-disclosure.ts). A draft is changed and discarded; a printed one is neither.
  const canDisclose = requirePermission(PERMISSIONS.PREPARE_DISCLOSURES);
  const answerDisclosure = (handler: (req: Request<any>, res: any) => Promise<unknown>): RequestHandler<any> => async (req, res, next) => {
    try {
      const result = await handler(req, res);
      if (res.headersSent) return;
      if (!result) return res.status(404).json({ message: "Disclosure not found" });
      res.json(result);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof DisclosurePrintedError) return res.status(e.status).json({ code: e.code, message: e.message });
      next(e);
    }
  };
  app.get("/api/locations/:id/disclosures", canDisclose, answerDisclosure((req) => req.storage.getDisclosures(req.params.id)));
  app.post("/api/locations/:id/disclosures", canDisclose, answerDisclosure(async (req, res) => {
    const body = z.object({ workKind: z.enum(DISCLOSURE_WORK_KINDS).optional(), copyOf: z.string().min(1).optional() }).strict().parse(req.body);
    const created = await req.storage.createDisclosure(req.params.id, body, getAuditActor(req));
    if (created) res.status(201).json(created);
    return created;
  }));
  app.get("/api/disclosures/:id", canDisclose, answerDisclosure((req) => req.storage.getDisclosure(req.params.id)));
  app.patch("/api/disclosures/:id", canDisclose, answerDisclosure((req) => req.storage.updateDisclosure(req.params.id, z.object({ content: disclosureContentSchema, preparedByUserId: z.string().min(1).nullable() }).strict().parse(req.body))));
  app.post("/api/disclosures/:id/print", canDisclose, answerDisclosure((req) => req.storage.printDisclosure(req.params.id, getAuditActor(req))));
  app.post("/api/disclosures/:id/discard", canDisclose, answerDisclosure(async (req) => (await req.storage.discardDisclosure(req.params.id)) && { discarded: true }));
  app.get("/api/disclosures/:id/pdf", canDisclose, answerDisclosure(async (req, res) => {
    const pdf = await req.storage.getDisclosurePdf(req.params.id);
    if (pdf) {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `${req.query.download === "1" ? "attachment" : "inline"}; filename="${pdf.fileName}"`);
      res.send(pdf.content);
    }
    return pdf;
  }));

  app.get("/api/product-labels", async (req, res) => {
    res.json(await req.storage.getStoredFiles({ kinds: ["PRODUCT_LABEL"] }));
  });

  app.post("/api/material-products/:id/label", requirePermission(PERMISSIONS.MANAGE_SETTINGS), takeFile, async (req, res, next) => {
    await storeFile(req, res, { kind: "PRODUCT_LABEL", materialProductId: req.params.id }).catch(next);
  });

  app.get("/api/organization/files", async (req, res) => {
    res.json(await req.storage.getStoredFiles({ kinds: ORGANIZATION_FILE_KINDS }));
  });

  app.post("/api/organization/files", requirePermission(PERMISSIONS.MANAGE_SETTINGS), takeFile, async (req, res, next) => {
    const kind = z.enum(ORGANIZATION_FILE_KINDS).safeParse(req.query.kind);
    if (!kind.success) return res.status(400).json({ message: "Say which document it is" });
    await storeFile(req, res, { kind: kind.data }).catch(next);
  });

  app.get("/api/files/:id", async (req, res) => {
    const file = await req.storage.getStoredFile(req.params.id);
    if (!file) return res.status(404).json({ message: "File not found" });
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.setHeader("Content-Disposition", `${req.query.download === "1" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
    res.send(Buffer.from(file.contentBase64, "base64"));
  });

  // Put away, not deleted: what was printed with it can still be shown.
  app.post("/api/files/:id/remove", requirePermission(PERMISSIONS.PREPARE_DISCLOSURES), async (req, res) => {
    const file = await req.storage.getStoredFile(req.params.id);
    if (!file || file.archivedAt) return res.status(404).json({ message: "File not found" });
    if (!file.locationId && !can(req.user!.role, PERMISSIONS.MANAGE_SETTINGS)) return res.status(403).json({ message: `Only ${describePermissionHolders(PERMISSIONS.MANAGE_SETTINGS)} can remove this (Manage Settings)` });
    res.json(await req.storage.archiveStoredFile(file.id, getAuditActor(req)));
  });

  app.post("/api/material-products", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = materialProductSchema.parse(req.body);
      const data = await req.storage.createMaterialProduct(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/material-products/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = updateMaterialProductSchema.parse(req.body);
      const data = await req.storage.updateMaterialProduct(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Material product not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Target Pests - Pass 39 (C5.8): the writes are MANAGE_SETTINGS like every
  // Settings reference list; reads stay open (the ticket's pest picker).
  app.get("/api/target-pests", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getTargetPests(includeInactive);
    res.json(data);
  });

  app.post("/api/target-pests", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = targetPestSchema.parse(req.body);
      const data = await req.storage.createTargetPest(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/target-pests/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = updateTargetPestSchema.parse(req.body);
      const data = await req.storage.updateTargetPest(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Target pest not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Product Applications
  app.get("/api/product-applications", async (req, res) => {
    const data = await req.storage.getProductApplications();
    res.json(data);
  });

  app.post("/api/product-applications", requirePermission(PERMISSIONS.POST_SERVICE_TICKET), async (req, res) => {
    try {
      const validated = insertProductApplicationSchema.parse(req.body);
      const data = await req.storage.createProductApplication(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Organization branding (feeds the invoice/statement document renderer)
  const organizationBrandingSchema = z.object({
    logoUrl: z.string().nullable().optional(),
    primaryColorHex: z.string().nullable().optional(),
    remitToName: z.string().nullable().optional(),
    remitToAddress: z.string().nullable().optional(),
    remitToEmail: z.string().nullable().optional(),
    remitToPhone: z.string().nullable().optional(),
    businessLicenseNumber: z.string().trim().max(MAX_BUSINESS_LICENSE_LENGTH).nullable().optional(),
  });

  app.get("/api/organization", async (req, res) => {
    const data = await req.storage.getOrganization();
    if (!data) return res.status(404).json({ message: "Organization not found" });
    res.json(data);
  });

  app.patch("/api/organization/branding", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = organizationBrandingSchema.parse(req.body);
      const data = await req.storage.updateOrganizationBranding(validated);
      if (!data) return res.status(404).json({ message: "Organization not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Production Value Ledger (PLAN_BILLING_V1.md §1.6.2) - append-only,
  // read-only from the API; entries are only ever created internally by
  // finalizeServiceRecord.
  app.get("/api/agreements/:agreementId/production-value-entries", requirePermission(PERMISSIONS.VIEW_PRODUCTION_VALUE), async (req, res) => {
    const data = await req.storage.getProductionValueEntriesByAgreement(req.params.agreementId);
    res.json(data);
  });

  app.get("/api/technicians/:technicianId/production-value-entries", requirePermission(PERMISSIONS.VIEW_PRODUCTION_VALUE), async (req, res) => {
    const data = await req.storage.getProductionValueEntriesByTechnician(req.params.technicianId);
    res.json(data);
  });

  // Invoices
  // The manual invoice - one ADJUSTMENT line, no service behind it. Since
  // Pass 13 (PLAN_ROADMAP_V2.md B6 / C2.3) its only client is "Add fee /
  // adjustment" on the location ledger panel, where the location is already
  // known; the Invoices screen's New Invoice is gone, and a charge for work
  // performed is a visit invoice (Draft invoice for a visit, or generation).
  const manualInvoiceSchema = z.object({
    customerId: z.string(),
    // Required (Pass 10): a manual invoice is billed to one of the
    // customer's locations, or refused. Storage checks it belongs to them.
    locationId: z.string().min(1),
    description: z.string().nullable().optional(),
    amountCents: z.number().int().nonnegative(),
    taxCents: z.number().int().nonnegative().nullable().optional(),
    dueDate: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
  });

  app.get("/api/invoices", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getInvoices();
    res.json(data);
  });

  app.get("/api/invoices/ready-for-billing", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getServiceRecordsReadyForBilling();
    res.json(data);
  });

  // Pass 11b (PLAN_ROADMAP_V2.md C2.1b): where one visit stands with
  // invoicing - the Service Ticket Review modal's invoice badge, and its
  // Generate for a finalized, un-invoiced visit (the finalize prompt's
  // "Later"). Open read like every invoice read here; 404 outside the org.
  // A fixed path, kept with the other fixed paths above the bare :id reads.
  app.get("/api/invoices/by-appointment/:appointmentId", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getAppointmentInvoiceStatus(req.params.appointmentId);
    if (!data) return res.status(404).json({ message: "Appointment not found" });
    res.json(data);
  });

  app.get("/api/invoices/:id/line-items", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getInvoiceLineItems(req.params.id);
    res.json(data);
  });

  app.post("/api/invoices", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const validated = manualInvoiceSchema.parse(req.body);
      const data = await req.storage.createManualInvoice({
        ...validated,
        dueDate: validated.dueDate ? parseDayOrInstant(validated.dueDate) : null,
        actor: getAuditActor(req),
      });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/invoices/generate-from-service-record/:serviceRecordId", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const data = await req.storage.generateInvoiceFromServiceRecord(req.params.serviceRecordId, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // D3: a DRAFT against an appointment whose tickets may not be finalized yet.
  // Same permission as generation - it is office prep, not an override.
  app.post("/api/invoices/draft-for-appointment/:appointmentId", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const data = await req.storage.createDraftInvoiceForAppointment(req.params.appointmentId, getAuditActor(req));
      res.status(201).json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // D3: DRAFT -> issued. The override needs BOTH the role
  // (ISSUE_INVOICE_PREFINALIZATION, manager+) and an explicit confirmation in
  // the body, so the flow is: issue -> 409 listing the unfinalized tickets ->
  // the client asks -> issue again with confirmPrefinalization. A role that
  // cannot override gets 403 with the same list, so the office knows who to
  // ask. Either way the storage layer is what refuses; the route only decides
  // which mode to request.
  const issueInvoiceSchema = z.object({
    confirmPrefinalization: z.boolean().optional(),
  });

  app.post("/api/invoices/:id/issue", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const validated = issueInvoiceSchema.parse(req.body ?? {});
      const mayOverride = can(req.user!.role, PERMISSIONS.ISSUE_INVOICE_PREFINALIZATION);
      const data = await req.storage.issueInvoice(req.params.id, {
        actor: getAuditActor(req),
        prefinalization: mayOverride && validated.confirmPrefinalization ? "OVERRIDE" : "REFUSE",
      });
      if (!data) return res.status(404).json({ message: "Invoice not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (e instanceof PrefinalizationIssueError) {
        const mayOverride = can(req.user!.role, PERMISSIONS.ISSUE_INVOICE_PREFINALIZATION);
        return res.status(mayOverride ? 409 : 403).json({
          message: mayOverride ? e.message : `${e.message}. You don't have permission to issue before finalization.`,
          code: mayOverride ? e.code : "PREFINALIZATION_ISSUE_FORBIDDEN",
          unfinalizedTickets: e.unfinalizedTickets,
        });
      }
      res.status(400).json({ message: e.message });
    }
  });

  // Batch Invoicing - PLAN_BILLING_V1.md §1.6.1, on the Invoices screen
  // since Pass 13 (PLAN_ROADMAP_V2.md C2.3; it is an invoicing action, not a
  // review-queue one): finalized, billing-ready tickets POSTED inside the
  // window - the server filters postedAt falling back to serviceDate, so the
  // dialog says "posted between" - optionally one technician's, -> preview
  // (grouped by technician then service date on the client) -> generate ->
  // optionally bulk-send. Preview and generate parse the same filters
  // (shared/batch-invoice.ts BatchInvoiceFilters): a query string on the GET,
  // a body on the POST. No technician means every technician.
  const batchInvoiceFiltersSchema = z.object({
    dateFrom: z.string().min(1),
    dateTo: z.string().min(1),
    technicianId: z.string().min(1).optional(),
  });

  app.get("/api/invoices/batch-preview", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const filters = batchInvoiceFiltersSchema.parse(req.query);
      const data = await req.storage.getBatchInvoicePreviewForDateRange(filters);
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/invoices/batch-generate", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const filters = batchInvoiceFiltersSchema.parse(req.body);
      const data = await req.storage.batchGenerateInvoicesForDateRange(filters, getAuditActor(req));
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/invoices/batch-send", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const invoiceIds = z.array(z.string()).min(1).parse(req.body.invoiceIds);
      const data = await req.storage.batchSendInvoices(invoiceIds, getAuditActor(req));
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 46 (PLAN_ROADMAP_V2.md C6.3): email delivery for invoices, all
  // SEND_INVOICE. /batch-send above is now the MANUAL stamp only ("Mark as
  // sent without emailing"). The batch POST names invoices only - the server
  // resolves each one's address - writes one message and one outbox job per
  // invoice that has an address and answers at once; the worker sends them.
  // The GET is that batch's progress, polled by the dialog. Registered
  // before /api/invoices/:id.
  const batchEmailSchema = z
    .object({
      batchKey: z.string().uuid(),
      invoiceIds: z.array(z.string().trim().min(1)).min(1).max(BATCH_EMAIL_MAX_INVOICES),
    })
    .strict();
  const sendInvoiceEmailSchema = z
    .object({
      to: z.array(z.string().trim().min(1).max(EMAIL_ADDRESS_MAX)).min(1, "Enter at least one address to send to").max(EMAIL_MAX_RECIPIENTS),
      cc: z.array(z.string().trim().min(1).max(EMAIL_ADDRESS_MAX)).max(EMAIL_MAX_RECIPIENTS).optional(),
      note: z.string().max(EMAIL_NOTE_MAX).nullable().optional(),
      includePayLink: z.boolean().optional(),
      idempotencyKey: z.string().uuid(),
    })
    .strict();

  app.post("/api/invoices/batch-email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = batchEmailSchema.parse(req.body ?? {});
      const data = await req.storage.enqueueBatchEmail(validated, getAuditActor(req));
      if (data.queued > 0) kickOutboxWorker();
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/invoices/batch-email/:batchKey", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getBatchEmailProgress(req.params.batchKey);
    if (!data) return res.status(404).json({ message: "Batch email not found" });
    res.json(data);
  });

  // Pass 52 (PLAN_ROADMAP_V2.md C6.3d): "Email unsent invoices" on the
  // Invoices screen, all SEND_INVOICE. The list is every issued invoice that
  // is still owed and has no Sent stamp, with its address or the lack of one;
  // the count is the number on the button. The POST emails the ones named -
  // the batch above with each invoice looked at again under a lock, so one
  // that was sent, paid or queued in the meantime is skipped by name; its
  // progress is GET /api/invoices/batch-email/:batchKey. Stamping without an
  // email is /api/invoices/batch-send. Registered before /api/invoices/:id.
  app.get("/api/invoices/unsent/count", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    res.json(await req.storage.countUnsentInvoices());
  });

  app.get("/api/invoices/unsent", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    res.json(await req.storage.listUnsentInvoices());
  });

  app.post("/api/invoices/unsent/email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = batchEmailSchema.parse(req.body ?? {});
      const data = await req.storage.enqueueBatchEmail({ ...validated, onlyUnsent: true }, getAuditActor(req));
      if (data.queued > 0) kickOutboxWorker();
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/invoices/:id/email-options", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getInvoiceEmailOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Invoice not found" });
    res.json(data);
  });

  // 202: the message is queued, not sent - the dialog reads its state back.
  app.post("/api/invoices/:id/email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = sendInvoiceEmailSchema.parse(req.body ?? {});
      const data = await req.storage.sendInvoiceEmail(req.params.id, validated, getAuditActor(req));
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 47 (PLAN_ROADMAP_V2.md C6.3b): a statement and a service report by
  // email, all SEND_INVOICE (decision 7 - generating a statement stays
  // GENERATE_INVOICE, and opening a report stays open to every role). The
  // GET is what the Send dialog opens with - the default recipient (a
  // statement: the Bill To rule; a report: the service location's primary
  // contact), the attachment's name and what was already sent. The POST
  // writes the message queued with its outbox job and answers 202; nothing is
  // stamped on either document.
  const sendDocumentEmailSchema = z
    .object({
      to: z.array(z.string().trim().min(1).max(EMAIL_ADDRESS_MAX)).min(1, "Enter at least one address to send to").max(EMAIL_MAX_RECIPIENTS),
      cc: z.array(z.string().trim().min(1).max(EMAIL_ADDRESS_MAX)).max(EMAIL_MAX_RECIPIENTS).optional(),
      note: z.string().max(EMAIL_NOTE_MAX).nullable().optional(),
      idempotencyKey: z.string().uuid(),
    })
    .strict();

  app.get("/api/statements/:id/email-options", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getStatementEmailOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Statement not found" });
    res.json(data);
  });

  app.post("/api/statements/:id/email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = sendDocumentEmailSchema.parse(req.body ?? {});
      const data = await req.storage.sendStatementEmail(req.params.id, validated, getAuditActor(req));
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/service-records/:id/report-email-options", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getServiceReportEmailOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Service record not found" });
    res.json(data);
  });

  app.post("/api/service-records/:id/report-email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = sendDocumentEmailSchema.parse(req.body ?? {});
      const data = await req.storage.sendServiceReportEmail(req.params.id, validated, getAuditActor(req));
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 48 (PLAN_ROADMAP_V2.md C6.3c): a payment's receipt and a refund's
  // notice by email, SEND_INVOICE like every other message (decision 9a). The
  // list is what the ledger panel prints beside each payment and refund.
  app.get("/api/payments/emails/by-location/:locationId", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    res.json(await req.storage.getPaymentEmailMessagesByLocation(req.params.locationId));
  });

  app.get("/api/payments/:id/receipt-email-options", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getPaymentReceiptEmailOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Payment not found" });
    res.json(data);
  });

  app.post("/api/payments/:id/receipt-email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = sendDocumentEmailSchema.parse(req.body ?? {});
      const data = await req.storage.sendPaymentReceiptEmail(req.params.id, validated, getAuditActor(req));
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 49 (C6.5): the notice of a payment the bank returned - the same
  // dialog, plus a box for the invoices' PDFs and one for their pay links.
  app.get("/api/payments/:id/return-notice-email-options", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getReturnNoticeEmailOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Payment not found" });
    res.json(data);
  });

  const sendReturnNoticeEmailSchema = sendDocumentEmailSchema.extend({ attachInvoices: z.boolean().optional(), includePayLinks: z.boolean().optional() }).strict();

  app.post("/api/payments/:id/return-notice-email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = sendReturnNoticeEmailSchema.parse(req.body ?? {});
      const data = await req.storage.sendReturnNoticeEmail(req.params.id, validated, getAuditActor(req));
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/payment-refunds/:id/notice-email-options", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const data = await req.storage.getRefundNoticeEmailOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Refund not found" });
    res.json(data);
  });

  app.post("/api/payment-refunds/:id/notice-email", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = sendDocumentEmailSchema.parse(req.body ?? {});
      const data = await req.storage.sendRefundNoticeEmail(req.params.id, validated, getAuditActor(req));
      kickOutboxWorker();
      res.status(202).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondEmailError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 42 (PLAN_ROADMAP_V2.md C6.2b; B19): the batch card charge, all three
  // CHARGE_CARD. The read lists every open invoice with auto-charge on (its
  // billing profile at issue, or an agreement that names a card), a card and
  // something left to pay. The POST is the office's confirmation: it names
  // invoices only - the server re-resolves each one's card and amount -
  // enqueues one outbox job per eligible invoice and answers at once; the
  // worker charges them. The second GET is that confirmation's progress,
  // polled by the dialog. Registered before /api/invoices/:id.
  const batchChargeSchema = z
    .object({
      batchKey: z.string().uuid(),
      invoiceIds: z.array(z.string().trim().min(1)).min(1).max(BATCH_CHARGE_MAX_INVOICES),
    })
    .strict();

  app.get("/api/invoices/auto-charge-candidates", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    res.json(await req.storage.getAutoChargeCandidates());
  });

  app.post("/api/invoices/batch-charge", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    try {
      const validated = batchChargeSchema.parse(req.body ?? {});
      const data = await req.storage.enqueueBatchCharge(validated, getAuditActor(req));
      if (data.queued > 0) kickOutboxWorker();
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/invoices/batch-charge/:batchKey", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    const data = await req.storage.getBatchChargeProgress(req.params.batchKey);
    if (!data) return res.status(404).json({ message: "Batch charge not found" });
    res.json(data);
  });

  // Pass 51 (PLAN_ROADMAP_V2.md C6.6): the nightly auto-charge. The overview
  // (settings, the dry-run preview, the last run) and the preview with other
  // values are read by whoever may charge a card OR manage settings; the
  // switch, the floor date and the cap are MANAGE_SETTINGS, as is "Run now";
  // the run log is CHARGE_CARD. Nothing here answers a provider id.
  const requireAutoChargeReader: RequestHandler = (req, res, next) => {
    const role = req.user?.role ?? "";
    if (!can(role, PERMISSIONS.CHARGE_CARD) && !can(role, PERMISSIONS.MANAGE_SETTINGS)) {
      return res.status(403).json({ message: "You don't have permission to perform this action" });
    }
    next();
  };
  const autoChargeSettingsSchema = z
    .object({
      enabled: z.boolean().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      maxChargeCents: z.number().int().positive().max(AUTO_CHARGE_CAP_MAX_CENTS).nullable().optional(),
      processCardAuthorizes: z.boolean().optional(),
    })
    .strict();

  app.get("/api/auto-charge", requireAutoChargeReader, async (req, res) => {
    res.json(await req.storage.getAutoChargeOverview());
  });

  app.get("/api/auto-charge/preview", requireAutoChargeReader, async (req, res) => {
    const startDate = typeof req.query.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.query.startDate) ? req.query.startDate : undefined;
    const rawCap = typeof req.query.maxChargeCents === "string" ? req.query.maxChargeCents : undefined;
    const maxChargeCents = rawCap === undefined ? undefined : /^\d+$/.test(rawCap) && Number(rawCap) > 0 ? Number(rawCap) : null;
    res.json(await req.storage.previewAutoCharge({ startDate, maxChargeCents }));
  });

  app.patch("/api/auto-charge/settings", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = autoChargeSettingsSchema.parse(req.body ?? {});
      res.json(await req.storage.setAutoChargeSettings(validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/auto-charge/run", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const run = await req.storage.runAutoCharge("manual", getAuditActor(req));
      if (run && run.queued > 0) kickOutboxWorker();
      res.json(run);
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/auto-charge/runs", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    res.json(await req.storage.listAutoChargeRuns());
  });

  app.get("/api/auto-charge/runs/:id", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    const data = await req.storage.getAutoChargeRun(req.params.id);
    if (!data) return res.status(404).json({ code: AUTO_CHARGE_ERROR_CODES.RUN_NOT_FOUND, message: "Auto-charge run not found" });
    res.json(data);
  });

  // Deliberately narrow: this used to accept insertInvoiceSchema.partial(),
  // which let any authenticated user rewrite amountCents/taxCents/
  // totalAmountCents/customerId/serviceRecordId/billingProfileSnapshot/
  // taxSnapshot on an already-issued invoice with no permission check at
  // all, and set status: "VOID" directly - completely bypassing
  // VOID_INVOICE and the immutable-snapshot guarantee unit 11's tax engine
  // and unit 10's invoice model are built on. Since Pass 6 (D5) status and
  // paidDate are derived from the ledger and are not accepted here either -
  // "Mark Paid" is gone; recording a payment is what marks an invoice paid.
  // Voiding still requires the dedicated, VOID_INVOICE-gated /void route.
  const updateInvoiceSchema = z.object({
    dueDate: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
  }).strict();

  app.patch("/api/invoices/:id", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      const validated = updateInvoiceSchema.parse(req.body);
      const data = await req.storage.updateInvoice(req.params.id, {
        notes: validated.notes,
        dueDate: validated.dueDate === undefined ? undefined : validated.dueDate ? parseDayOrInstant(validated.dueDate) : null,
      }, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Invoice not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/invoices/:id/void", requirePermission(PERMISSIONS.VOID_INVOICE), async (req, res) => {
    try {
      const data = await req.storage.voidInvoice(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Invoice not found" });
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 11b (PLAN_ROADMAP_V2.md C2.1b): put a location on an invoice that
  // has none - the repair for the rows created before a manual invoice
  // required one (INV-000001, INV-000072). Manager+ through
  // ASSIGN_INVOICE_LOCATION; storage refuses a VOID invoice, one that already
  // has a location (this is not a transfer) and another customer's location,
  // and records an `update` on the invoice. The actor is the session's.
  const assignInvoiceLocationSchema = z.object({
    locationId: z.string().min(1),
  }).strict();

  app.post("/api/invoices/:id/assign-location", requirePermission(PERMISSIONS.ASSIGN_INVOICE_LOCATION), async (req, res) => {
    try {
      const { locationId } = assignInvoiceLocationSchema.parse(req.body ?? {});
      const data = await req.storage.assignInvoiceLocation(req.params.id, locationId, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Invoice not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // ---------------------------------------------------------------------------
  // Payments ledger (PLAN_BILLING_V1_1.md D5) and D4's location balance.
  // Reads are open like every other read here; every mutation is gated by the
  // permission named in shared/permissions.ts. The actor is always the
  // session's, never the body's.
  // ---------------------------------------------------------------------------

  const centsSchema = z.number().int().positive();
  const ledgerReasonSchema = z.object({ reason: z.string().trim().min(1, "reason is required") });
  const refundPaymentSchema = z.object({
    reason: z.string().trim().min(1, "reason is required"),
    amountCents: centsSchema.nullable().optional(),
    releaseFromInvoiceIds: z.array(z.string().min(1)).max(50).optional(),
    idempotencyKey: z.string().trim().min(8).max(200).nullable().optional(),
  });
  const applySchema = z.object({
    invoiceId: z.string().min(1),
    amountCents: centsSchema.nullable().optional(),
  });
  const releaseSchema = z.object({
    applicationId: z.string().min(1),
    reason: z.string().trim().min(1, "reason is required"),
  });
  const recordPaymentSchema = z.object({
    locationId: z.string().min(1),
    method: z.enum(MANUAL_PAYMENT_METHODS),
    amountCents: centsSchema,
    receivedAt: z.string().nullable().optional(),
    checkNumber: z.string().nullable().optional(),
    referenceNumber: z.string().nullable().optional(),
    memo: z.string().nullable().optional(),
    designatedAgreementId: z.string().nullable().optional(),
    // The visit the money was collected at - the field's collect dialog sets
    // it; the office's Record Payment dialog never does. Validated in storage.
    appointmentId: z.string().nullable().optional(),
    applyToInvoiceId: z.string().nullable().optional(),
  });
  const issueCreditMemoSchema = z.object({
    locationId: z.string().min(1),
    invoiceId: z.string().nullable().optional(),
    reasonCode: z.enum(CREDIT_MEMO_REASON_CODES),
    reason: z.string().trim().min(1, "reason is required"),
    amountCents: centsSchema,
    applyToInvoiceId: z.string().nullable().optional(),
  });

  // The invoice modal's read (PLAN_ROADMAP_V2.md Part D, Pass 11a): the row,
  // its lines, and the customer / location / visit, in one response. Kept
  // BELOW the fixed-path GETs under /api/invoices (ready-for-billing,
  // batch-preview): Express matches in registration order, and a bare :id
  // registered above them would swallow both. Open read like every other
  // invoice read here; an id outside the org is a 404, like the ledger.
  app.get("/api/invoices/:id", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getInvoiceDetail(req.params.id);
    if (!data) return res.status(404).json({ message: "Invoice not found" });
    res.json(data);
  });

  app.get("/api/invoices/:id/ledger", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getInvoiceLedger(req.params.id);
    if (!data) return res.status(404).json({ message: "Invoice not found" });
    res.json(data);
  });

  // D4's "Apply $X location balance to this invoice?" - the numbers, then the act.
  app.get("/api/invoices/:id/location-balance", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getInvoiceLocationBalance(req.params.id);
    if (!data) return res.status(404).json({ message: "Invoice not found" });
    res.json(data);
  });

  app.post("/api/invoices/:id/apply-location-balance", requirePermission(PERMISSIONS.APPLY_PAYMENT), async (req, res) => {
    try {
      const data = await req.storage.applyLocationBalanceToInvoice(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Invoice not found" });
      res.json(data);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 41 (PLAN_ROADMAP_V2.md C6.2a): charge the invoice to a card on file.
  // CHARGE_CARD (support, manager, admin by default). The options read is
  // what the dialog opens with - the account's cards, the one preselected,
  // what the invoice can take; the POST asks the provider for the money and
  // answers the outcome: captured (CAPTURED, counted at once, applied),
  // failed (a decline, or the bank wanting the cardholder - a FAILED row,
  // nothing charged) or pending. A decline is a 200 with outcome "failed",
  // not an error: the request was carried out and the bank said no. The
  // amount may exceed the balance (the rest stays on the location's
  // account). `idempotencyKey` makes a repeated request one charge.
  const chargeInvoiceSchema = z
    .object({
      amountCents: centsSchema,
      paymentMethodId: z.string().trim().min(1).nullable().optional(),
      idempotencyKey: z.string().trim().min(8).max(100),
    })
    .strict();

  app.get("/api/invoices/:id/charge-options", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    const data = await req.storage.getInvoiceChargeOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Invoice not found" });
    res.json(data);
  });

  app.post("/api/invoices/:id/charge", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    try {
      const validated = chargeInvoiceSchema.parse(req.body ?? {});
      res.json(await req.storage.chargeInvoiceWithStoredCard(req.params.id, validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 43 (PLAN_ROADMAP_V2.md C6.2c): "Process card" - a card keyed in for
  // one payment, from the Balance card of the location's Invoices tab. The
  // first route creates the provider's on-session intent when the office
  // clicks Charge (nothing is written to PestFlow); the browser confirms it
  // with the provider's own form; the second reads the intent BACK from the
  // provider and records the payment, unapplied on the location's account.
  // Both are CHARGE_CARD; "also save this card on file" needs
  // MANAGE_PAYMENT_METHODS too (the owner's decision 5d). Strict bodies: an
  // invoice, a card id or anything else is a 400, and the complete body
  // carries nothing about the money.
  const processCardIntentSchema = z
    .object({
      amountCents: z.number().int().positive(),
      saveCard: z.boolean().optional(),
      designatedAgreementId: z.string().trim().min(1).nullable().optional(),
    })
    .strict();
  const processCardCompleteSchema = z
    .object({
      paymentIntentId: z.string().trim().min(3).max(255),
      nickname: z.string().max(PAYMENT_METHOD_NICKNAME_MAX).nullable().optional(),
      cardholderName: z.string().max(PAYMENT_METHOD_CARDHOLDER_NAME_MAX).nullable().optional(),
    })
    .strict();

  app.post("/api/locations/:locationId/card-payments/intent", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    try {
      const validated = processCardIntentSchema.parse(req.body ?? {});
      if (validated.saveCard && !can(req.user!.role, PERMISSIONS.MANAGE_PAYMENT_METHODS)) {
        return res.status(403).json({
          code: PROCESS_CARD_ERROR_CODES.SAVE_FORBIDDEN,
          message: `Saving a card on file needs the "${describePermission(PERMISSIONS.MANAGE_PAYMENT_METHODS)}" permission (${describePermissionHolders(PERMISSIONS.MANAGE_PAYMENT_METHODS)})`,
        });
      }
      res.status(201).json(await req.storage.createProcessCardIntent(req.params.locationId, validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/locations/:locationId/card-payments/complete", requirePermission(PERMISSIONS.CHARGE_CARD), async (req, res) => {
    try {
      const validated = processCardCompleteSchema.parse(req.body ?? {});
      res.json(await req.storage.completeProcessCardPayment(req.params.locationId, validated, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the "pay this invoice" link, the
  // office side - the invoice modal's "Pay link" control. SEND_INVOICE for
  // all three (handing a customer a way to pay is sending the invoice;
  // support / manager / admin by default). The POST is the ONE answer that
  // carries the link (`payLinkUrl` - the response log prints it redacted);
  // each call mints a new one, earlier ones keep working; revoke withdraws
  // every live link of the invoice. Codes: shared/pay-link.ts. The page and
  // its data routes are public: server/public-pay-routes.ts.
  app.get("/api/invoices/:id/pay-links", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const status = await req.storage.getInvoicePayLinkStatus(req.params.id);
    if (!status) return res.status(404).json({ message: "Invoice not found" });
    res.json(status);
  });

  app.post("/api/invoices/:id/pay-links", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      z.object({}).strict().parse(req.body ?? {});
      res.status(201).json(await req.storage.createInvoicePayLink(req.params.id, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/invoices/:id/pay-links/revoke", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    try {
      z.object({}).strict().parse(req.body ?? {});
      res.json(await req.storage.revokeInvoicePayLinks(req.params.id, getAuditActor(req)));
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/payments/by-location/:locationId", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getPaymentsByLocation(req.params.locationId);
    res.json(data);
  });

  // What the field collected at one visit - the Service Ticket Review modal's
  // "Collected in the field" list. Reads payments.appointmentId, never the
  // billing summary: once the visit is invoiced the summary reads
  // applications only, so an unapplied field collection would vanish from it.
  app.get("/api/payments/by-appointment/:appointmentId", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getPaymentsByAppointment(req.params.appointmentId);
    res.json(data);
  });

  // The Payments screen (D5 owner review of Pass 7.5, item 4). Reads are open
  // like every other read in this file. The query keys are the
  // PaymentListFilters names (shared/payments.ts); dates are YYYY-MM-DD
  // calendar days, inclusive, validated here and applied in SQL in storage.
  const dateOnlySchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD")
    .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "not a calendar date");
  const csvListSchema = z.string().transform((value) => value.split(",").map((part) => part.trim()).filter(Boolean));
  const paymentListQuerySchema = z
    .object({
      status: csvListSchema.pipe(z.array(z.enum(PAYMENT_STATUSES)).min(1)).optional(),
      method: csvListSchema.pipe(z.array(z.enum(PAYMENT_METHODS)).min(1)).optional(),
      receivedFrom: dateOnlySchema.optional(),
      receivedTo: dateOnlySchema.optional(),
      collectedByUserId: z.string().min(1).optional(),
      search: z.string().trim().max(200).optional(),
      limit: z.coerce.number().int().positive().max(PAYMENT_LIST_MAX_LIMIT).optional(),
    })
    .refine((value) => !value.receivedFrom || !value.receivedTo || value.receivedFrom <= value.receivedTo, {
      message: "receivedFrom is after receivedTo",
      path: ["receivedTo"],
    });
  const collectionsRangeSchema = z
    .object({ receivedFrom: dateOnlySchema, receivedTo: dateOnlySchema })
    .refine((value) => value.receivedFrom <= value.receivedTo, { message: "receivedFrom is after receivedTo", path: ["receivedTo"] });
  const confirmBatchSchema = z.object({
    paymentIds: z.array(z.string().min(1)).min(1, "paymentIds is required").max(PAYMENT_BATCH_CONFIRM_MAX),
  });

  app.get("/api/payments", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    try {
      const filters = paymentListQuerySchema.parse(req.query);
      const data = await req.storage.listPayments(filters);
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // The deposit-slip view: collections in a range by day / collector /
  // method, pending against confirmed. Derived, nothing stored.
  app.get("/api/payments/collections", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    try {
      const range = collectionsRangeSchema.parse(req.query);
      const data = await req.storage.getCollectionsReport(range);
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 14 (PLAN_ROADMAP_V2.md C2.4): the org-wide aging report - per
  // customer and per location, the same buckets and figures as
  // GET /api/customers/:id/aging summed, so the two can never disagree.
  // Derived, nothing stored. The first /api/reports route, and open like the
  // collections report above and every other read here: GET /api/invoices
  // already lists every balance in the org to any authenticated role, the
  // RBAC matrix (PLAN_BILLING_V1.md 0.3) gates cost / margin / LTV and not
  // receivables, and a real read gate is a per-route decision listed under
  // PLAN_ROADMAP_V2.md C5.10 (Pass 39).
  app.get("/api/reports/aging", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getAgingReport();
    res.json(data);
  });

  app.get("/api/credit-memos/by-location/:locationId", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getCreditMemosByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/locations/:locationId/ledger-summary", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getLocationLedgerSummary(req.params.locationId);
    res.json(data);
  });

  // Record: TAKE_PAYMENT_FIELD (technician, support, manager, admin). Posts
  // PENDING; optionally applies to one invoice in the same transaction, which
  // additionally needs APPLY_PAYMENT - a technician records the collection
  // and the office applies it.
  app.post("/api/payments", requirePermission(PERMISSIONS.TAKE_PAYMENT_FIELD), async (req, res) => {
    try {
      const validated = recordPaymentSchema.parse(req.body);
      if (validated.applyToInvoiceId && !can(req.user!.role, PERMISSIONS.APPLY_PAYMENT)) {
        return res.status(403).json({ message: "You don't have permission to apply payments to invoices; record it unapplied and the office will apply it" });
      }
      const data = await req.storage.recordPayment({
        ...validated,
        receivedAt: validated.receivedAt ? parseDayOrInstant(validated.receivedAt) : null,
        actor: getAuditActor(req),
      });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Confirm: a check or "other" needs CONFIRM_PAYMENT (support+); cash needs
  // CONFIRM_CASH_PAYMENT (manager+) - D5's cash-handling authority.
  app.post("/api/payments/:id/confirm", requirePermission(PERMISSIONS.CONFIRM_PAYMENT), async (req, res) => {
    try {
      const payment = await req.storage.getPayment(req.params.id);
      if (!payment) return res.status(404).json({ message: "Payment not found" });
      if (payment.method === "CASH" && !can(req.user!.role, PERMISSIONS.CONFIRM_CASH_PAYMENT)) {
        return res.status(403).json({ message: CASH_CONFIRM_AUTHORITY_MESSAGE });
      }
      const data = await req.storage.confirmPayment(req.params.id, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Payment not found" });
      res.json(data);
    } catch (e: any) {
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Batch confirmation from the Payments screen's queue. The route gate is
  // CONFIRM_PAYMENT (a technician gets the 403); cash authority is decided
  // here once and applied PER PAYMENT in storage, so a support user's cash is
  // skipped and reported while their checks confirm. One transaction and one
  // payment_confirmed audit row per confirmed payment - confirmPayment's body.
  app.post("/api/payments/confirm-batch", requirePermission(PERMISSIONS.CONFIRM_PAYMENT), async (req, res) => {
    try {
      const { paymentIds } = confirmBatchSchema.parse(req.body ?? {});
      const data = await req.storage.confirmPayments(paymentIds, {
        actor: getAuditActor(req),
        allowCash: can(req.user!.role, PERMISSIONS.CONFIRM_CASH_PAYMENT),
      });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/payments/:id/void", requirePermission(PERMISSIONS.VOID_PAYMENT), async (req, res) => {
    try {
      const { reason } = ledgerReasonSchema.parse(req.body ?? {});
      const data = await req.storage.voidPayment(req.params.id, reason, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Payment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 49 (PLAN_ROADMAP_V2.md C6.5): the payment modal's read, the bank's
  // return and the follow-up. The reads are open like the payments list.
  // Returning is VOID_PAYMENT (the owner: "manager/admin for now"); a fee is
  // an invoice, so it also needs GENERATE_INVOICE; resolving the follow-up by
  // hand is APPLY_PAYMENT, the office role that works the ledger.
  app.get("/api/payments/returned", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const customerId = typeof req.query.customerId === "string" && req.query.customerId ? req.query.customerId : undefined;
    res.json(await req.storage.getReturnedPaymentAlerts(customerId));
  });

  // Pass 51b (6d): how many declined automatic charges still need follow-up - the sidebar's count. Open like the list above.
  app.get("/api/payments/declined-alerts", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    res.json({ count: await req.storage.countOpenAutoChargeAlerts() });
  });

  app.get("/api/payments/:id/details", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getPaymentDetails(req.params.id);
    if (!data) return res.status(404).json({ message: "Payment not found" });
    res.json(data);
  });

  const returnPaymentSchema = z
    .object({
      reason: z.enum(PAYMENT_RETURN_REASONS),
      note: z.string().trim().max(PAYMENT_RETURN_NOTE_MAX).nullable().optional(),
      returnedOn: dateOnlySchema,
      feeCents: z.number().int().positive().max(RETURNED_CHECK_FEE_MAX_CENTS).nullable().optional(),
    })
    .strict();

  app.post("/api/payments/:id/return", requirePermission(PERMISSIONS.VOID_PAYMENT), async (req, res) => {
    try {
      const validated = returnPaymentSchema.parse(req.body ?? {});
      if (validated.feeCents && !can(req.user!.role, PERMISSIONS.GENERATE_INVOICE)) {
        return res.status(403).json({ message: `Only ${describePermissionHolders(PERMISSIONS.GENERATE_INVOICE)} can bill a returned-check fee` });
      }
      const data = await req.storage.returnPayment(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Payment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/payments/:id/return/resolve", requirePermission(PERMISSIONS.APPLY_PAYMENT), async (req, res) => {
    try {
      const { note } = z.object({ note: z.string().trim().max(PAYMENT_RETURN_NOTE_MAX).nullable().optional() }).strict().parse(req.body ?? {});
      await req.storage.resolveReturnedPayment(req.params.id, note ?? null, getAuditActor(req));
      res.json({ resolved: true });
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 45 (C6.2e): what the Refund dialog opens with - how much of the
  // payment is refundable, how much of that is unapplied, and the invoices a
  // larger refund is taken from. Gated like the refund itself.
  app.get("/api/payments/:id/refund-options", requirePermission(PERMISSIONS.REFUND_PAYMENT), async (req, res) => {
    const data = await req.storage.getPaymentRefundOptions(req.params.id);
    if (!data) return res.status(404).json({ message: "Payment not found" });
    res.json(data);
  });

  // The completed refunds of a location's payments, listed under each
  // payment's row. Open like the payments read beside it.
  app.get("/api/payment-refunds/by-location/:locationId", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getPaymentRefundsByLocation(req.params.locationId);
    res.json(data);
  });

  // Pass 41 (C6.2a): a CARD payment is refunded through the provider (back
  // to the card); cash, check and other stay a record of a refund made
  // outside the app. Same gate, same reason. Pass 45 (C6.2e): the refund may
  // be PART of the payment (`amountCents`; omitted = everything refundable),
  // any number of times, and when it is more than the payment's unapplied
  // part the body names the invoice(s) to take the rest from.
  app.post("/api/payments/:id/refund", requirePermission(PERMISSIONS.REFUND_PAYMENT), async (req, res) => {
    try {
      const validated = refundPaymentSchema.parse(req.body ?? {});
      const data = await req.storage.refundPayment(req.params.id, validated, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Payment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      if (respondPaymentError(res, e)) return;
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/payments/:id/apply", requirePermission(PERMISSIONS.APPLY_PAYMENT), async (req, res) => {
    try {
      const validated = applySchema.parse(req.body);
      const data = await req.storage.applyPayment(req.params.id, { ...validated, actor: getAuditActor(req) });
      if (!data) return res.status(404).json({ message: "Payment not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/payment-applications/release", requirePermission(PERMISSIONS.APPLY_PAYMENT), async (req, res) => {
    try {
      const validated = releaseSchema.parse(req.body);
      const data = await req.storage.releasePaymentApplication({ ...validated, actor: getAuditActor(req) });
      if (!data) return res.status(404).json({ message: "Payment application not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/credit-memos", requirePermission(PERMISSIONS.ISSUE_CREDIT_MEMO), async (req, res) => {
    try {
      const validated = issueCreditMemoSchema.parse(req.body);
      const data = await req.storage.issueCreditMemo({ ...validated, actor: getAuditActor(req) });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/credit-memos/:id/void", requirePermission(PERMISSIONS.ISSUE_CREDIT_MEMO), async (req, res) => {
    try {
      const { reason } = ledgerReasonSchema.parse(req.body ?? {});
      const data = await req.storage.voidCreditMemo(req.params.id, reason, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Credit memo not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/credit-memos/:id/apply", requirePermission(PERMISSIONS.APPLY_PAYMENT), async (req, res) => {
    try {
      const validated = applySchema.parse(req.body);
      const data = await req.storage.applyCreditMemo(req.params.id, { ...validated, actor: getAuditActor(req) });
      if (!data) return res.status(404).json({ message: "Credit memo not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/credit-applications/release", requirePermission(PERMISSIONS.APPLY_PAYMENT), async (req, res) => {
    try {
      const validated = releaseSchema.parse(req.body);
      const data = await req.storage.releaseCreditApplication({ ...validated, actor: getAuditActor(req) });
      if (!data) return res.status(404).json({ message: "Credit application not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // The invoice PDF (Pass 50, PLAN_ROADMAP_V2.md C6.3h): rendered at the
  // moment of the request from the frozen bill and the ledger as it stands,
  // and stored nowhere - Open PDF and Download write nothing. A copy is
  // kept only for what goes to a customer (an email, a returned payment's
  // notice, the manual Sent stamp), once per checksum. Inline by default (the
  // browser shows it in a tab); ?download=1 asks for an attachment so the
  // Invoices screens' Download button saves it. A read, so no permission
  // gate beyond the session, like every other invoice read here.
  app.get("/api/invoices/:id/document", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    try {
      const rendered = await req.storage.renderInvoiceDocument(req.params.id);
      if (!rendered) return res.status(404).json({ message: "Invoice not found" });
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Type", rendered.mimeType);
      res.setHeader("Content-Disposition", `${disposition}; filename="invoice-${rendered.context.invoiceNumber}.pdf"`);
      res.send(rendered.buffer);
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // The checksum of the PDF as it would render now - nothing is stored and
  // no document id exists for it (Pass 50). balanceAsOf is the date it prints.
  app.get("/api/invoices/:id/document-info", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    try {
      const rendered = await req.storage.renderInvoiceDocument(req.params.id);
      if (!rendered) return res.status(404).json({ message: "Invoice not found" });
      res.json({ kind: "INVOICE", invoiceId: req.params.id, contentHash: rendered.contentHash, mimeType: rendered.mimeType, balanceAsOf: rendered.context.balanceAsOf, stored: false });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Pass 50 (decision 5): a copy that went to a customer - "Open copy" on a
  // message's line and on the manual stamp's. The stored bytes, never a
  // render. SEND_INVOICE, like the lists that link here.
  app.get("/api/invoices/:id/copies/:documentId", requirePermission(PERMISSIONS.SEND_INVOICE), async (req, res) => {
    const copy = await req.storage.getInvoiceDocumentCopy(req.params.id, req.params.documentId);
    const invoice = copy ? await req.storage.getInvoice(req.params.id) : undefined;
    if (!copy || !invoice) return res.status(404).json({ message: "Copy not found" });
    res.setHeader("Content-Type", copy.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="invoice-${invoice.invoiceNumber}-sent-copy.pdf"`);
    res.send(Buffer.from(copy.contentBase64, "base64"));
  });

  // Statements (PLAN_ROADMAP_V2.md C2.5, Pass 15; B5). One generate route
  // per variant - a location's period statement, the customer's account
  // statement across every location, and a location's paid-in-full letter -
  // each rendering and storing one STATEMENT document on request and
  // answering its info plus the figures it printed. The gate is
  // GENERATE_INVOICE (support+): a statement is a customer-facing billing
  // document the office produces, the same act as "Add fee / adjustment",
  // and no closer permission exists (SEND_INVOICE is sending - an invoice by
  // email since Pass 46, a stored statement since Pass 47). The reads -
  // the lists, the info and the bytes - are open like every document and
  // ledger read here. The period is two inclusive calendar days, like
  // every other date-only value in this repo.
  const statementPeriodSchema = z
    .object({
      periodFrom: z.string().refine(isCalendarDay, "periodFrom must be a YYYY-MM-DD day"),
      periodTo: z.string().refine(isCalendarDay, "periodTo must be a YYYY-MM-DD day"),
    })
    .refine((period) => period.periodFrom <= period.periodTo, { message: "periodFrom must not be after periodTo", path: ["periodFrom"] });
  const respondStatementRefused = (res: any, err: StatementRefusedError) =>
    res.status(409).json({ code: err.code, message: err.message, balanceDueCents: err.balanceDueCents });

  app.post("/api/locations/:locationId/statements", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const period = statementPeriodSchema.parse(req.body ?? {});
      const data = await req.storage.generateLocationStatement(req.params.locationId, { from: period.periodFrom, to: period.periodTo }, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Location not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.post("/api/customers/:customerId/statements", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const period = statementPeriodSchema.parse(req.body ?? {});
      const data = await req.storage.generateAccountStatement(req.params.customerId, { from: period.periodFrom, to: period.periodTo }, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Customer not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // 409 LOCATION_HAS_BALANCE when the location still owes something: the
  // letter is refused, never reworded as a balance-due statement.
  app.post("/api/locations/:locationId/zero-balance-letter", requirePermission(PERMISSIONS.GENERATE_INVOICE), async (req, res) => {
    try {
      const data = await req.storage.generateZeroBalanceLetter(req.params.locationId, getAuditActor(req));
      if (!data) return res.status(404).json({ message: "Location not found" });
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof StatementRefusedError) return respondStatementRefused(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.get("/api/locations/:locationId/statements", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.listStatementsByLocation(req.params.locationId);
    res.json(data);
  });

  app.get("/api/customers/:customerId/statements", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.listStatementsByCustomer(req.params.customerId);
    res.json(data);
  });

  app.get("/api/statements/:id", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    const data = await req.storage.getStatement(req.params.id);
    if (!data) return res.status(404).json({ message: "Statement not found" });
    res.json(data);
  });

  // The stored bytes, exactly as generated - inline by default, an
  // attachment with ?download=1, like the invoice's document read.
  app.get("/api/statements/:id/document", requirePermission(PERMISSIONS.VIEW_BILLING), async (req, res) => {
    try {
      const document = await req.storage.getStatementDocument(req.params.id);
      if (!document) return res.status(404).json({ message: "Statement not found" });
      const info = await req.storage.getStatement(req.params.id);
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      res.setHeader("Content-Type", document.mimeType);
      res.setHeader("Content-Disposition", `${disposition}; filename="${info ? statementFileName(info) : `statement-${document.id}.pdf`}"`);
      res.send(Buffer.from(document.contentBase64, "base64"));
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // Tax Rates
  app.get("/api/tax-rates", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getTaxRates(includeInactive);
    res.json(data);
  });

  app.post("/api/tax-rates", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = insertTaxRateSchema.parse(req.body);
      const data = await req.storage.createTaxRate(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/tax-rates/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = insertTaxRateSchema.partial().parse(req.body);
      const data = await req.storage.updateTaxRate(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Tax rate not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Tax Rules
  app.get("/api/tax-rules", async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const data = await req.storage.getTaxRules(includeInactive);
    res.json(data);
  });

  app.post("/api/tax-rules", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = insertTaxRuleSchema.parse(req.body);
      const data = await req.storage.createTaxRule(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  app.patch("/api/tax-rules/:id", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = insertTaxRuleSchema.partial().parse(req.body);
      const data = await req.storage.updateTaxRule(req.params.id, validated);
      if (!data) return res.status(404).json({ message: "Tax rule not found" });
      res.json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Tax Exemption Certificates
  app.get("/api/accounts/:accountId/tax-exemption-certificates", async (req, res) => {
    const data = await req.storage.getTaxExemptionCertificates(req.params.accountId);
    res.json(data);
  });

  app.post("/api/tax-exemption-certificates", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      const validated = insertTaxExemptionCertificateSchema.parse(req.body);
      const data = await req.storage.createTaxExemptionCertificate(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  // Billing Run - manual trigger for ops/catch-up. The real trigger is the
  // nightly cron (server/jobs/billing-run.ts); this exists so an admin
  // isn't stuck waiting for 2am to force a run or verify one worked.
  app.post("/api/billing-run", requirePermission(PERMISSIONS.MANAGE_SETTINGS), async (req, res) => {
    try {
      // Pass 51 (C6.6, decision 8c): by hand this still writes invoices only -
      // the charges have their own "Run now" (POST /api/auto-charge/run).
      const result = await runBillingCycle();
      res.json(result);
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // Communications
  app.get("/api/communications/:customerId", async (req, res) => {
    const data = await req.storage.getCommunications(req.params.customerId);
    res.json(data);
  });

  app.get("/api/all-communications", async (req, res) => {
    const data = await req.storage.getAllCommunications();
    res.json(data);
  });

  app.post("/api/communications", requirePermission(PERMISSIONS.EDIT_CUSTOMERS), async (req, res) => {
    try {
      const validated = insertCommunicationSchema.parse(req.body);
      const data = await req.storage.createCommunication(validated);
      res.status(201).json(data);
    } catch (e: any) {
      if (e instanceof ZodError) return handleZodError(res, e);
      res.status(400).json({ message: e.message });
    }
  });

  return httpServer;
}
