import {
  auditLogs,
  accounts,
  customers, contacts, locations, serviceTypes, appointments,
  services,
  opportunities,
  opportunityActivities,
  opportunityDispositions,
  opportunityCategories,
  zones,
  opportunityAssignmentRules,
  technicianPreferences,
  appointmentTechnicians,
  agreements,
  agreementTemplates,
  agreementTypes,
  roleProfiles,
  roleProfilePermissions,
  agreementCancellationPolicies,
  billingPlans,
  appSettings,
  serviceRecords, productApplications, materialProducts, targetPests, invoices, invoiceLineItems, invoiceCounters, communications,
  payments, paymentApplications, creditMemos, creditApplications,
  billingProfiles, billingProfileTemplates, customerNotes,
  taxRates, taxRules, taxExemptionCertificates,
  billingEvents,
  documents, organizations,
  productionValueEntries,
  noteRevisions,
  users,
  paymentProviderAccounts,
  paymentProviderCustomers,
  paymentMethods,
  paymentProviderCharges,
  paymentRefunds,
  paymentProviderRefunds,
  type PaymentRefund,
  paymentProviderEvents,
  accessTokens,
  type AccessToken,
  type User, type InsertUser, type UserSummary,
  type Account,
  type Customer, type InsertCustomer,
  type Contact, type InsertContact,
  type Location, type InsertLocation,
  type ServiceType, type InsertServiceType,
  type Technician,
  type Service, type InsertService,
  type Appointment, type InsertAppointment,
  type AgreementCancellationPolicy, type InsertAgreementCancellationPolicy,
  type BillingPlan, type InsertBillingPlan,
  type Agreement, type InsertAgreement,
  type AgreementTemplate, type InsertAgreementTemplate,
  type AgreementType, type InsertAgreementType,
  type RoleProfile, type InsertRoleProfile,
  type ServiceRecord, type InsertServiceRecord,
  type AppSetting,
  type Opportunity, type InsertOpportunity,
  type OpportunityActivity, type InsertOpportunityActivity,
  type OpportunityDisposition, type InsertOpportunityDisposition,
  type OpportunityCategory, type InsertOpportunityCategory,
  type Zone, type InsertZone,
  type OpportunityAssignmentRule, type InsertOpportunityAssignmentRule,
  type TechnicianPreference,
  type ProductApplication, type InsertProductApplication,
  type MaterialProduct, type InsertMaterialProduct,
  type TargetPest, type InsertTargetPest,
  type Invoice, type InsertInvoice,
  type InvoiceLineItem,
  type Payment, type PaymentApplication, type CreditMemo, type CreditApplication,
  type Communication, type InsertCommunication,
  type BillingProfile, type InsertBillingProfile,
  type BillingProfileTemplate, type InsertBillingProfileTemplate,
  type PaymentProviderAccount, type PaymentProviderCustomer, type StoredPaymentMethod,
  type TaxRate, type InsertTaxRate,
  type TaxRule, type InsertTaxRule,
  type TaxExemptionCertificate, type InsertTaxExemptionCertificate,
  type BillingEvent,
  type Document,
  type Organization, type InsertOrganization,
  type ProductionValueEntry,
  type CustomerNote,
  type NoteRevision,
  type AuditLog,
} from "@shared/schema";
import { db } from "./db";
import {
  FAKE_PAYMENT_PROVIDER,
  PAYMENT_METHOD_ERROR_CODES,
  PAYMENT_PROVIDER_ERROR_CODES,
  describeCardBrand,
  describeStoredPaymentMethod,
  describeStoredPaymentMethodShort,
  normalizeCardholderName,
  pickDefaultPaymentMethod,
  normalizePaymentMethodNickname,
  resolveProfilePaymentMethod,
  stripePublishableKeyMode,
  stripeSecretKeyMode,
  type ConfirmPaymentMethodInput,
  type PaymentMethodDisplay,
  type PaymentMethodErrorCode,
  type PaymentProviderAccountInput,
  type PaymentProviderAccountSummary,
  type PaymentProviderMode,
  type PaymentProviderName,
  type SetupIntentSession,
  type StoredPaymentMethodSummary,
} from "@shared/payment-methods";
import { createPaymentProvider, isSupportedPaymentProvider } from "./integrations/payments/index";
import { credentialsEncryptionReady, decryptCredential, encryptCredential, fingerprintCredential } from "./integrations/payments/credentials";
import { PaymentProviderError, type ChargeResult, type RefundResult, type PaymentIntentResult, type PaymentProvider, type PaymentProviderCredentials } from "./integrations/payments/types";
import {
  PROCESS_CARD_ERROR_CODES,
  PROCESS_CARD_FLOW,
  type ProcessCardCompleteInput,
  type ProcessCardErrorCode,
  type ProcessCardIntentInput,
  type ProcessCardResult,
  type ProcessCardSession,
} from "@shared/process-card";
import { eq, and, or, inArray, notInArray, sql, gt, gte, lte, lt, asc, desc, ne, isNull, isNotNull, ilike, like, count, sum, max, type SQL } from "drizzle-orm";
import {
  AUDIT_LOG_DEFAULT_LIMIT,
  AUDIT_LOG_MAX_LIMIT,
  AUDIT_REVERTED_MARKER,
  auditChangeAction,
  auditSnapshotDrift,
  describeAuditEntityType,
  describeAuditRevertability,
  HISTORY_REVERT_CODES,
  type AuditAction,
  type AuditEntityType,
  type AuditRevertedRef,
  type HistoryRevertCode,
  type RevertableAuditEntityType,
} from "@shared/audit";
import {
  AGREEMENT_TYPE_ERROR_CODES,
  AGREEMENT_TYPE_LABEL_MAX_LENGTH,
  NO_AGREEMENT_TYPE_USAGE,
  deriveAgreementTypeKey,
  describeAgreementTypeUsage,
  isValidAgreementTypeKey,
  normalizeLegacyAgreementUnit,
  type AgreementTypeErrorCode,
  type AgreementTypeUsage,
} from "@shared/agreement-types";
import {
  ROLE_PROFILE_ERROR_CODES,
  ROLE_PROFILE_NAME_MAX_LENGTH,
  deriveRoleProfileKey,
  describeRoleProfileUsage,
  holdsManageSettings,
  isValidRoleProfileKey,
  type RoleProfileErrorCode,
  type RoleProfileSummary,
} from "@shared/role-profiles";
import { loadPermissionRegistry } from "./role-profile-bootstrap";
import { CONTACT_ERROR_CODES, CONTACT_PRIMARY_REQUIRED_MESSAGE, type ContactErrorCode } from "@shared/contacts";
import { PLACEHOLDER_LOCATION_NAME, PLACEHOLDER_LOCATION_NOTE } from "./account-bootstrap";
import { createHash } from "crypto";
import type { InvoiceDocumentBranding, InvoiceDocumentContext, ServiceReportDocumentContext, ServiceReportMaterialLine, StatementDocumentContext, StatementDocumentParty } from "./documents/types";
import { renderInvoicePdf } from "./documents/invoice-pdf";
import { renderStatementPdf } from "./documents/statement-pdf";
import { renderServiceReportPdf } from "./documents/service-report-pdf";
import {
  buildZeroBalanceLetter,
  describeStatementPeriod,
  LOCATION_HAS_BALANCE,
  STATEMENT_VARIANT_LABELS,
  statementFileName,
  summarizeAccountStatement,
  summarizeLocationStatement,
  zeroBalanceLetterRefusal,
  type AccountStatement,
  type LocationStatement,
  type StatementGenerateResult,
  type StatementInfo,
  type StatementLedgerInput,
  type StatementPeriod,
  type StatementVariant,
  type ZeroBalanceLetter,
  type ZeroBalanceLetterAgreement,
} from "@shared/statements";
import { can, isPermission, PERMISSIONS, rolesWithPermission, sortPermissions, type Permission, type UserRole } from "@shared/permissions";
import {
  ACCOUNT_SCOPE_PRIMARY_ONLY,
  EXCLUSION_OVERRIDE_FORBIDDEN,
  EXCLUSION_OVERRIDE_REASON_REQUIRED,
  LOCATION_HAS_NO_ACCOUNT,
  PREFERENCE_NOT_FOUND,
  PREFERENCE_NOT_HONORED,
  TECHNICIAN_EXCLUDED,
  TECHNICIAN_NOT_FOUND,
  describeExclusionRefusal,
  describePreferenceBypass,
  findExclusion,
  preferredTechnicians,
  resolveEffectivePreferences,
  type EffectiveTechnicianPreference,
  type ExclusionOverrideRequest,
  type LocationTechnicianPreferences,
  type TechnicianPreferenceKind,
  type TechnicianPreferenceScope,
  type TechnicianPreferenceView,
} from "@shared/technician-preferences";
import {
  CREW_LEAD_NOT_REMOVABLE,
  CREW_LEAD_REQUIRED,
  CREW_MEMBER_EXISTS,
  CREW_MEMBER_NOT_FOUND,
  CREW_NOT_EDITABLE,
  CREW_SCHEDULE_CONFLICT,
  describeCrewConflicts,
  plannedWindow,
  windowsOverlap,
  type AppointmentCrew,
  type AppointmentCrewMember,
  type AppointmentCrewRole,
  type CrewScheduleConflict,
  type SupportAssignment,
} from "@shared/appointment-crew";
import { isTicketFinalized, isTicketInOfficeReview } from "@shared/ticket-status";
import {
  REOPEN_OTHER_FORBIDDEN,
  REOPEN_REASON_NOT_ON_LIST,
  REOPEN_REASON_OTHER,
  REOPEN_REASON_TEXT_REQUIRED,
  TICKET_REOPEN_REASONS_SETTING_KEY,
  isOtherReopenReason,
  normalizeTicketReopenReasons,
  sanitizeTicketReopenReasons,
} from "@shared/ticket-reopen";
import {
  APPLICATION_AREAS_SETTING_KEY,
  MATERIAL_UNITS_SETTING_KEY,
  applicationAreasOf,
  deriveAreasServiced,
  deriveTicketTargetPests,
  targetPestsOf,
  type MaterialRowPests,
  normalizeApplicationAreas,
  normalizeMaterialUnits,
  sanitizeMaterialList,
  toListSpelling,
  toListSpellings,
} from "@shared/material-lists";
import { computeProductionValueCents } from "@shared/production-value";
import {
  defaultWorkKindForService,
  isCallbackKind,
  normalizeServiceWorkKind,
  productionBasisForService,
  resolveCallbackLinkShape,
  resolveCallbackLinkTarget,
  resolveWorkKindOverrideGate,
  type ServiceWorkKind,
} from "@shared/service-kind";
import { formatCents } from "@shared/money";
import { buildBillingPlanSnapshot as buildSharedBillingPlanSnapshot, isScheduleBilledPlan } from "@shared/billing-plan";
import { isPlausibleUserEmail, isUserStatus, normalizeUserEmail, sortUsersByName, userDisplayName } from "@shared/users";
import { USER_ERROR_CODES, describeTechnicianHistory, isTechnicianStatus, technicianSummariesFromUsers, type UserErrorCode } from "@shared/technicians";
import { hashPassword } from "./password";
import { randomBytes } from "crypto";
import {
  PAY_LINK_COLLECTOR_LABEL,
  PAY_LINK_ERROR_CODES,
  PAY_LINK_FLOW,
  PAY_LINK_GENERIC_MESSAGE,
  PAY_LINK_PAGE_PREFIX,
  PAY_LINK_PAYER_NAME_MAX,
  PAY_LINK_PURPOSE,
  PAY_LINK_RECEIPT_EMAIL_KEY,
  PAY_LINK_TTL_DAYS,
  PAY_LINK_CURRENCY,
  type InvoicePayLinkCreated,
  type InvoicePayLinkRevoked,
  type InvoicePayLinkStatus,
  type PayLinkErrorCode,
  type PublicPayCompleteInput,
  type PublicPayIntentInput,
  type PublicPayResult,
  type PublicPaySession,
  type PublicPayView,
} from "@shared/pay-link";
import { getAppBaseUrl, APP_BASE_URL_ENV } from "./app-base-url";
import { mintPayLinkToken } from "./pay-link-token";
import { taxonomyForSource, type OpportunityWorkType } from "@shared/opportunities";
import { describeAssignmentRule, resolveAssignmentRule, sortAssignmentRules } from "@shared/opportunity-assignment";
import { normalizeZipCodes } from "@shared/zones";
import {
  APPOINTMENT_NOT_DISPOSITIONABLE,
  CANCEL_DISPOSITION_REQUIRED,
  DISPOSITION_REASON_NOT_ON_LIST,
  DISPOSITION_REASON_REQUIRED,
  opportunitySourceForDisposition,
  type AppointmentDispositionMode,
  type AppointmentDispositionOrigin,
  type AppointmentDispositionOutcome,
  type DispositionOpportunityChoice,
  type DispositionOpportunityOutcome,
  type DispositionServiceEffect,
  type DispositionServiceOutcome,
} from "@shared/appointment-disposition";
import {
  ADD_SERVICE_TARGET_REQUIRED,
  APPOINTMENT_NOT_COMPOSABLE,
  LAST_SERVICE_ON_APPOINTMENT,
  SERVICE_CANCEL_REQUIRED,
  SERVICE_HAS_TICKET,
  SERVICE_LOCATION_MISMATCH,
  SERVICE_NOT_ON_APPOINTMENT,
  SERVICE_NOT_PENDING,
  SERVICE_REMOVE_REQUIRED,
  SERVICE_SETTLED,
  SERVICE_TYPE_LOCKED,
  SERVICE_TYPE_UNKNOWN,
  VISIT_INVOICED,
  FIELD_ACTOR_REQUIRED,
  FIELD_ADD_NEW_ONLY,
  NEXT_STOP_OVERLAP,
  SERVICE_FIELD_REVIEWED,
  SERVICE_INSTRUCTIONS_LOCKED,
  SERVICE_NOT_FIELD_ADDED,
  describeNextStopOverlap,
  extendPlannedEnd,
  isActiveOnVisit,
  overlapsNextStop,
  pickRepresentative,
  type AppointmentCompositionResult,
  type CompositionOrigin,
  type NewPlacedServiceRequest,
  type NextStopRef,
  type ServiceCancelEffect,
  type ServiceCancelResult,
} from "@shared/appointment-composition";
import { addDays, advanceAgreementDate, computeExpectedServiceCount } from "@shared/agreement-schedule";
// Transitional re-export (Pass 7): the calendar arithmetic moved to
// shared/agreement-schedule.ts so the client's billing-plan pill and the
// nightly run compute a per-period amount the same way. server/jobs/billing-run.ts
// and server/production-value-backfill.ts still import it from here.
export { advanceAgreementDate, computeExpectedServiceCount };
import type { VisitBillingDraft, VisitBillingSummary, VisitChargeBilling, VisitServiceBilling } from "@shared/visit-billing";
import type { AppointmentInvoiceStatus, InvoiceBillToSnapshot, InvoiceDetail, InvoiceServiceLocationSnapshot } from "@shared/invoice-detail";
import type { BatchGenerateResult, BatchInvoiceFilters, BatchInvoicePreview, BatchInvoicePreviewCharge, BatchInvoicePreviewTicket } from "@shared/batch-invoice";
import {
  formatInitialChargeType,
  initialChargeFromTemplate,
  initialChargeSkipsFirstPeriod,
  initialChargeToTemplate,
  normalizeInitialCharge,
  resolveInitialChargeCents,
  resolveRemainingContractPriceCents,
  initialChargeRidesFirstVisit,
  officeMayCollectInitialCharge,
  type AgreementInitialChargeStatus,
  type InitialChargeDue,
  type InitialChargeFields,
  type InitialChargeInvoiceRef,
} from "@shared/initial-charge";
import { computeInvoiceRollup, deriveInvoiceStatus, isFullyAgreementCovered, isInvoiceIssued } from "@shared/invoice-status";
import {
  DEFAULT_SURCHARGE_LABEL,
  SURCHARGE_CREDIT_RULE,
  normalizeSurcharge,
  resolveFieldSurchargeGate,
  surchargeChanged,
  surchargeLineDescription,
  surchargeOf,
  type FieldSurchargeRefusal,
} from "@shared/field-surcharge";
import {
  CASH_CONFIRM_AUTHORITY_MESSAGE,
  describeReceiptBlock,
  isCreditMemoReasonCode,
  isManualPaymentMethod,
  isProviderBackedPaymentMethod,
  PAYMENT_LIST_DEFAULT_LIMIT,
  PAYMENT_LIST_MAX_LIMIT,
  paymentCountsAsPaid,
  paymentHoldsValue,
  paymentNetCents,
  planRefundRelease,
  refundHoldsAmount,
  summarizeCollections,
  utcDayRange,
  type PaymentRefundInfo,
  type PaymentRefundOptions,
  type RefundPaymentInput,
  type BatchConfirmResult,
  type CollectionsReport,
  type InvoiceLocationBalance,
  type LocationLedgerSummary,
  type PaymentCollectorOption,
  type PaymentListFilters,
  type PaymentListResult,
  type PaymentListRow,
  type PaymentListSummary,
  type UnappliedSource,
} from "@shared/payments";
import {
  CHARGE_AUTHENTICATION_REQUIRED_MESSAGE,
  CHARGE_FAILURE_AUTHENTICATION_REQUIRED,
  CHARGE_FAILURE_PROVIDER_ERROR,
  PAYMENT_CHARGE_ERROR_CODES,
  type ChargeInvoiceInput,
  type ChargeInvoiceResult,
  type InvoiceChargeOptions,
  type LocationCardOnFile,
  type LocationCardOnFileDetails,
  type PaymentChargeErrorCode,
} from "@shared/payment-charges";
import {
  AGREEMENT_PAYMENT_METHOD_UNKNOWN,
  CHARGE_INVOICE_EVENT_TYPE,
  resolveInvoiceAgreementId,
  type AutoChargeCandidate,
  type AutoChargeCandidates,
  type BatchChargeEnqueueResult,
  type BatchChargeInput,
  type BatchChargeItem,
  type BatchChargeItemState,
  type BatchChargeProgress,
  type ChargeCardSource,
  type ChargeInvoiceJobPayload,
  type ChargeInvoiceJobResult,
} from "@shared/auto-charge";
import { outboxEvents } from "@shared/schema";
import { emailMessages, emailProviderAccounts, emailProviderMessages, type EmailMessageRow, type EmailProviderAccount } from "@shared/schema";
import {
  BATCH_EMAIL_MAX_INVOICES,
  EMAIL_ERROR_CODES,
  EMAIL_LOG_DEFAULT_LIMIT,
  EMAIL_LOG_MAX_LIMIT,
  EMAIL_MAX_RECIPIENTS,
  EMAIL_MESSAGE_STATUSES,
  EMAIL_NO_ADDRESS_MESSAGE,
  EMAIL_NOTE_MAX,
  EMAIL_OUTBOX_PORT,
  EMAIL_SEND_EVENT_TYPE,
  FAKE_EMAIL_PROVIDER,
  PAYMENT_EMAIL_SETTING_KEYS,
  batchEmailItemState,
  buildInvoiceEmail,
  buildPaymentReceiptEmail,
  buildRefundNoticeEmail,
  buildServiceReportEmail,
  buildStatementEmail,
  describePaymentInstrument,
  emailMessageHasProblem,
  invoiceEmailSubject,
  normalizeEmailAddress,
  normalizePaymentEmailSetting,
  paymentReceiptEmailSubject,
  refundNoticeEmailSubject,
  serviceReportEmailSubject,
  statementEmailSubject,
  type BuiltEmail,
  type DocumentEmailOptions,
  type SendDocumentEmailInput,
  type BatchEmailEnqueueResult,
  type BatchEmailInput,
  type BatchEmailItem,
  type BatchEmailProgress,
  type BatchEmailSkipped,
  type EmailMessageInfo,
  type EmailMessageStatus,
  type EmailProviderAccountInput,
  type EmailProviderAccountSummary,
  type InvoiceEmailOptions,
  type InvoiceEmailRecipient,
  type PaymentEmailSettings,
  type SendEmailJobPayload,
  type SendEmailJobResult,
  type SendInvoiceEmailInput,
} from "@shared/email";
import {
  EMAIL_PROVIDER_FAKE_ALLOWED_ENV,
  EmailProviderError,
  createEmailProvider,
  fakeEmailProviderAllowed,
  isResendApiKey,
  isSupportedEmailProvider,
  type EmailProvider,
  type EmailSendResult,
  type EmailWebhookHeaders,
} from "./integrations/email/index";
import { readBillingProfileSnapshot } from "@shared/invoice-detail";
import { recordOutboxEvent } from "./integrations/outbox/index";
import {
  INVOICE_ON_FINALIZE_SETTING_KEY,
  normalizeInvoiceOnFinalizeMode,
  type FinalizationInvoicingOutcome,
  type InvoiceOnFinalizeMode,
} from "@shared/invoice-on-finalize";
import {
  ATTACH_SERVICE_REPORT_SETTING_KEY,
  normalizeAttachServiceReport,
  serializeAttachServiceReport,
  serviceReportDay,
  serviceReportFileName,
} from "@shared/service-report";
import {
  DISPATCH_BOARD_SETTINGS_INVALID,
  DISPATCH_BOARD_SETTING_FIELDS,
  DISPATCH_BOARD_SETTING_KEYS,
  DISPATCH_BOARD_SETTING_KEY_LIST,
  describeDispatchBoardProblem,
  normalizeDispatchBoardSettings,
  serializeDispatchBoardSetting,
  type DispatchBoardSettings,
} from "@shared/dispatch-board";
import {
  BILLING_DEFAULTS_INVALID,
  BILLING_PROFILE_ERROR_CODES,
  DEFAULT_BILLING_PROFILE_TEMPLATE_SETTING_KEY,
  normalizeBillingDefaults,
  projectLocationBilling,
  type BillingDefaults,
  type BillingProfileErrorCode,
  type BillingProfileSummary,
  type LocationBillingProjection,
} from "@shared/billing-profile-defaults";
import {
  agingAsOf,
  agingFiguresOf,
  compareLocationAging,
  rollupAging,
  summarizeAgingByLocation,
  type AgingOnAccountInput,
  type AgingReport,
  type AgingReportCustomer,
  type AgingReportLocation,
  type CustomerAging,
} from "@shared/aging";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
// A helper that only reads can run inside a transaction or straight off the
// pool (the document render, which is outside any transaction).
type DbReader = DbTransaction | typeof db;

// One line, the way every customer-facing document prints a location:
// "1100 W Pipeline Rd, Hurst, TX, 76053". Null when the row has no address
// text at all rather than an empty string, so renderers can skip the line.
function formatLocationAddress(location: Pick<Location, "address" | "city" | "state" | "zip">): string | null {
  const line = [location.address, location.city, location.state, location.zip]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(", ");
  return line || null;
}

// The Service Location party as a document prints it: the location's name
// and its one-line address, both trimmed (one dev-DB row carries trailing
// spaces in its name and city, and a frozen snapshot should not).
function describeServiceLocation(location: Pick<Location, "name" | "address" | "city" | "state" | "zip">): InvoiceServiceLocationSnapshot {
  return { name: location.name.trim(), address: formatLocationAddress(location) };
}

export interface CustomerDetailCompatProjection {
  legacyCustomer: Customer;
  account: Account;
  primaryLocation: Location;
  selectedLocation: Location;
  relatedLocations: Location[];
  /** Pass 34 (C5.2): the selected location's resolved billing - the resolver's own answer, so the header chip reads real data. */
  billing: LocationBillingProjection;
  /** The active account-level default the resolver falls back to; null when the account has none. */
  accountDefault: BillingProfileSummary | null;
  /** Every location of the account with an active override row (the forward pointer, billing_profiles.location_id). */
  billingOverrideLocationIds: string[];
}

// The resolver's account-level choice: the active default, else the first
// active account-level row (the order resolveBillingProfileForLocation has
// always used).
function pickAccountDefaultProfile(profiles: BillingProfile[]): BillingProfile | undefined {
  const accountLevel = profiles.filter((profile) => !profile.locationId && profile.status === "active");
  return accountLevel.find((profile) => profile.isDefault) ?? accountLevel[0];
}

function summarizeBillingProfile(profile: BillingProfile, paymentMethod: PaymentMethodDisplay | null = null): BillingProfileSummary {
  return { profileId: profile.id, label: profile.label, billingType: profile.billingType, invoiceTerms: profile.invoiceTerms, paymentMethod };
}

// Pass 40 (C6.1): the card on file as every read answers it - the display
// fields and the row's own ids, never the provider's (the tokens stay here).
function summarizeStoredPaymentMethod(row: StoredPaymentMethod): StoredPaymentMethodSummary {
  return {
    id: row.id,
    accountId: row.accountId,
    locationId: row.locationId,
    type: row.type === "ach" ? "ach" : "card",
    brand: row.brand,
    last4: row.last4,
    expMonth: row.expMonth,
    expYear: row.expYear,
    isDefault: row.isDefault,
    status: row.status === "removed" ? "removed" : "active",
    livemode: row.livemode,
    nickname: row.nickname,
    cardholderName: row.cardholderName,
    addedByLabel: row.addedByLabel,
    createdAt: row.createdAt,
    removedAt: row.removedAt,
  };
}

/** The audit snapshot of a card: the display fields; never providerCustomerId / providerPaymentMethodId (canon §17, shared/audit.ts). */
function paymentMethodAuditSnapshot(row: StoredPaymentMethod): Record<string, unknown> {
  return {
    accountId: row.accountId,
    locationId: row.locationId,
    type: row.type,
    brand: row.brand,
    last4: row.last4,
    expMonth: row.expMonth,
    expYear: row.expYear,
    isDefault: row.isDefault,
    status: row.status,
    livemode: row.livemode,
    nickname: row.nickname,
    cardholderName: row.cardholderName,
    addedByLabel: row.addedByLabel,
    removedAt: row.removedAt,
  };
}

/** The audit snapshot of the provider account: never a key - the fingerprints say a secret moved. */
function paymentProviderAccountAuditSnapshot(row: PaymentProviderAccount): Record<string, unknown> {
  return {
    provider: row.provider,
    mode: row.mode,
    publishableKey: row.publishableKey,
    connectedAccountId: row.connectedAccountId,
    status: row.status,
    secretKeyFingerprint: row.secretKeyFingerprint,
    webhookSecretFingerprint: row.webhookSecretFingerprint,
    payLinkConfigurationId: row.payLinkConfigurationId,
    processCardConfigurationId: row.processCardConfigurationId,
  };
}

/** Pass 46 (C6.3): the audit snapshot of the email provider account - the sender fields and a fingerprint per secret, never a key. */
function emailProviderAccountAuditSnapshot(row: EmailProviderAccount): Record<string, unknown> {
  return {
    provider: row.provider,
    status: row.status,
    fromName: row.fromName,
    fromAddress: row.fromAddress,
    replyTo: row.replyTo,
    redirectTo: row.redirectTo,
    apiKeyFingerprint: row.apiKeyFingerprint,
    webhookSecretFingerprint: row.webhookSecretFingerprint,
  };
}

/** Pass 46: the From header - "Name <address>", or the bare address when the account has no name. */
function formatEmailSender(fromName: string | null, fromAddress: string): string {
  return fromName?.trim() ? `${fromName.trim()} <${fromAddress}>` : fromAddress;
}

export interface AccountInvariantSummary {
  orphanedLocations: number;
  accountsWithMultiplePrimaries: number;
  accountsMissingPrimary: number;
  accountPrimaryLocationMismatch: number;
}

export interface LocationBalanceSummary {
  locationId: string;
  /** Sum of balanceDueCents across the location's issued invoices (D5: from the ledger, DRAFT excluded). */
  openBalanceCents: number;
  totalInvoicedCents: number;
  invoiceCount: number;
  /** Confirmed payments and issued credit memos with value not yet applied to any invoice (D4: at the location). */
  unappliedBalanceCents: number;
}

export interface AuditActor {
  userId?: string | null;
  actorLabel?: string | null;
}

// Canon §17: the explicit form of a system-driven write - no user, the label
// "System" the History tab prints. Pass 26 (C4.1b): the assignment rules stamp
// an opportunity's assignee under this actor - a rule is the office's standing
// instruction, not a person's act or permission. Pass 32 (C5.1a, the same
// reasoning): an agreement's own schedule executing - the service it
// generates, the recurrence advancing nextServiceDate, the billing run's
// nextBillingDate - signs as System, whichever request happened to run it;
// everything else a request causes, derived writes included (the primary
// flag the location invariant flips, the agreement dates a placement
// re-derives), is signed by that request's user.
export const SYSTEM_AUDIT_ACTOR: AuditActor = { userId: null, actorLabel: "System" };

// One audit row. `before`/`after` are whole-row snapshots (or the relevant
// subset of one) written straight to jsonb; the client diffs them at read time
// via diffAuditSnapshots(), so callers should not pre-flatten them into prose.
export interface AuditLogEntry {
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  actor?: AuditActor | null;
  /** State before the mutation. Omit for a create. */
  before?: unknown;
  /** State after the mutation. Omit for a delete. */
  after?: unknown;
}

// Structural minimum recordAuditLogTx() needs from its caller: satisfied by both
// `db` and a transaction handle, so a caller already inside db.transaction()
// passes its `tx` and gets the audit row committed atomically with the
// mutation it describes.
type AuditLogWriter = Pick<typeof db, "insert">;

// Pass 33 (C5.1b): what a revert asks of an entity's write path - write the
// change as `reverted` naming the source row instead of the generic `update`
// / `status_changed` (one row per revert), and refuse inside the transaction
// when the fields it puts back no longer hold the source row's after values
// (409 HISTORY_STALE; the update rolls back with the throw). Every update
// method a revert replays through takes this as its last, optional argument
// and hands it to auditChangeTx; an ordinary edit never passes it.
export interface AuditChangeOptions {
  action?: "reverted";
  reverted?: AuditRevertedRef;
  /** The source row's after values for the fields being put back, checked against the row the update replaced. */
  expectFields?: Record<string, unknown>;
}

// One entity's trail in the log, with the location it belongs to (null =
// account level). The two History reads collect refs through one helper.
interface AuditRef {
  entityType: AuditEntityType;
  entityId: string;
  locationId: string | null;
}

// Pass 33: a row of the customer-level History (getAuditLogsForCustomer),
// annotated with the location it belongs to - null for the account-level
// rows (the customer's own, the account-default billing profiles, a contact
// with no location).
export type AuditLogWithLocation = AuditLog & { locationId: string | null; locationName: string | null };

export interface RevertAuditLogInput {
  auditLogId: string;
  /** The plan's payload after the route validated it with the entity's own schema; the plan's own when absent. */
  payload?: Record<string, unknown>;
  actor?: AuditActor | null;
}

export interface AuditLogRevertPlan {
  row: AuditLog;
  entityType: RevertableAuditEntityType;
  entityId: string;
  /** The fields the source row changed that the revert puts back. */
  fields: string[];
  /** before's values for those fields, coerced for the write path (timestamps back to Dates). */
  payload: Record<string, unknown>;
  /** after's values for those fields - what the entity must still hold. */
  expectFields: Record<string, unknown>;
  /** The entity's row now. */
  current: Record<string, unknown>;
  source: AuditRevertedRef;
}

export interface AuditLogRevertResult {
  entityType: RevertableAuditEntityType;
  entityId: string;
  entity: unknown;
  source: AuditRevertedRef;
  /** The `reverted` row the write path wrote. */
  revertedAuditLogId: string | null;
}

// Pass 33: what a revert never puts back, whatever the row's diff shows.
// Base: the identity, the timestamps and the actor stamps (the write path
// stamps them afresh) and the `reverted` marker itself. Per entity: the
// ownership keys (a revert is a field change, not a transfer - canon rule 10
// is its own workflow; updateLocation re-resolves accountId anyway) and the
// agreement's derived fields: billingPlanSnapshot and nextBillingDate are
// rebuilt by resolveBillingPlanChangeTx when the plan moves and belong to
// the billing run otherwise, contractUploadedAt follows contractUrl,
// expectedServiceCount is snapshotted once at creation and never recomputed,
// soldBy is the snapshot's label for soldByUserId.
const REVERT_STRIPPED_FIELDS = ["id", "orgId", "createdAt", "updatedAt", "updatedByUserId", "createdByUserId", AUDIT_REVERTED_MARKER];
const REVERT_ENTITY_STRIPPED_FIELDS: Record<RevertableAuditEntityType, string[]> = {
  // Pass 39 (C5.8): the two legacy billing pointers are DROPPED columns. The
  // snapshots written before the drop still carry them, and a revert of such
  // a row puts back nothing for them - there is no column to put it in.
  customer: ["defaultBillingProfileId"],
  // Pass 34 (C5.2) / Pass 39: the location's pointer was a mirror the profile
  // write path kept and is gone; a profile's card / ACH tokens and last four
  // are Phase 6's capture, never a replay.
  location: ["customerId", "accountId", "billingProfileId"],
  contact: ["customerId", "locationId"],
  // Pass 40 (C6.1): the card pointer is managed by the card buttons (a
  // removed card clears it inside the removal), never by a History replay.
  billing_profile: ["accountId", "cardOnFileToken", "achToken", "lastFour", "defaultPaymentMethodId"],
  billing_profile_template: [],
  agreement_template: [],
  // Pass 42 (C6.2b): the agreement's card pointer is managed by the form and
  // cleared inside a card's removal, never by a History replay (the profile
  // pointer's rule); paymentMethod is the snapshot's label for it.
  agreement: ["customerId", "locationId", "soldBy", "billingPlanSnapshot", "nextBillingDate", "contractUploadedAt", "expectedServiceCount", "paymentMethodId", "paymentMethod"],
};
// jsonb turned these Dates into ISO strings; the write path (and the route's
// zod) wants Dates back.
const REVERT_TIMESTAMP_FIELDS: Partial<Record<RevertableAuditEntityType, string[]>> = {
  agreement: ["contractSignedAt", "cancelledAt", "cancellationOverrideAt"],
};
// The agreement's initial charge is one block: the type decides what the
// other fields mean (the route refuses an amount-only patch), so a revert
// touching any of them puts back all of them.
const AGREEMENT_INITIAL_CHARGE_FIELDS = ["initialChargeType", "initialChargeAmountMode", "initialChargeCents", "initialChargePercentBasisPoints", "initialChargeCollectedBy", "initialChargeInAdditionToPrice"];

// Pass 35 (C5.3): a History row written before the unit migration may hold
// the retired CUSTOM unit in its before; the route's enum would refuse the
// replay as a 400, so the payload maps it the way the migration mapped the
// rows (CUSTOM -> DAY, the same number of days). The stale check is
// untouched: a row whose AFTER holds CUSTOM is stale anyway once the
// migration rewrote the current row to DAY.
const REVERT_UNIT_FIELDS: Partial<Record<RevertableAuditEntityType, string[]>> = {
  agreement: ["termUnit", "recurrenceUnit"],
  agreement_template: ["defaultTermUnit", "defaultRecurrenceUnit"],
};

function coerceRevertValue(entityType: RevertableAuditEntityType, field: string, value: unknown): unknown {
  if ((REVERT_TIMESTAMP_FIELDS[entityType] ?? []).includes(field)) {
    return value == null || value === "" ? null : new Date(String(value));
  }
  if ((REVERT_UNIT_FIELDS[entityType] ?? []).includes(field)) {
    return normalizeLegacyAgreementUnit(value);
  }
  return value;
}

// Callers may ask for more, but a history panel that renders thousands of rows
// helps nobody and the table only grows from here.


export interface CreateCustomerWithPrimaryLocationInput {
  customer: InsertCustomer;
  location: Omit<InsertLocation, "customerId" | "accountId" | "isPrimary">;
  initialContact?: Omit<InsertContact, "customerId" | "locationId">;
  actor?: AuditActor | null;
}

export interface CreateLocationWithPrimaryContactInput {
  location: InsertLocation;
  initialContact?: Omit<InsertContact, "customerId" | "locationId">;
  actor?: AuditActor | null;
}

export interface UpdateLocationProfileInput {
  customerId: string;
  locationId: string;
  location: Partial<Omit<InsertLocation, "customerId" | "accountId" | "isPrimary">>;
  customer?: Partial<InsertCustomer>;
  actor?: AuditActor;
}

export interface GenerateAgreementServicesResult {
  createdServices: Service[];
}

export interface DispatchBoardWindow {
  dateFrom: string;
  dateTo: string;
}

export interface CreateAgreementFromTemplateInput {
  agreementTemplateId?: string | null;
  agreement: Partial<InsertAgreement> & Pick<InsertAgreement, "customerId" | "locationId" | "status" | "startDate" | "nextServiceDate">;
  actor?: AuditActor;
}

export interface LinkAgreementInitialAppointmentInput {
  agreementId: string;
  appointmentId: string;
  actor?: AuditActor;
}

export interface CancelAgreementInput {
  agreementId: string;
  reason: string;
  effectiveDate?: string | null;
  notes?: string | null;
  cancelPendingServices?: boolean;
  cancelScheduledAppointments?: boolean;
  closeOpenOpportunities?: boolean;
  createRetentionOpportunity?: boolean;
  overrideApplied?: boolean;
  overrideReason?: string | null;
  cancellationFeeAmountCents?: number | null;
  // Q3 (PLAN_BILLING_V1_1_EXECUTION.md §5): what to do with DRAFT invoices on
  // the appointments this cancellation cancels. Undefined means the caller has
  // not decided yet - the cancel refuses with DraftInvoiceDecisionRequiredError
  // so the UI can ask, rather than auto-voiding or silently orphaning them.
  voidDraftInvoices?: boolean;
  actor?: AuditActor;
}

// D9 (Pass 16): a ticket edit or re-post that the ticket's state forbids.
// Routes send `status` straight through: 409 when the ticket is FINALIZED
// (anyone - "reopen first"), 403 when a technician re-posts a ticket the
// office holds in review (EDIT_TICKET would let the office do it).
export class TicketLockedError extends Error {
  constructor(
    readonly code: "TICKET_FINALIZED" | "TICKET_IN_REVIEW",
    readonly status: 403 | 409,
    message: string,
  ) {
    super(message);
    this.name = "TicketLockedError";
  }
}

// Pass 17 (PLAN_ROADMAP_V2.md C3.2): a reopen the reason forbids - 400
// REOPEN_REASON_NOT_ON_LIST / REOPEN_REASON_TEXT_REQUIRED, 403
// REOPEN_OTHER_FORBIDDEN (shared/ticket-reopen.ts). Routes answer `status`
// with { code, message } so the pop-up can tell the refusals apart.
export class TicketReopenError extends Error {
  constructor(readonly status: 400 | 403, readonly code: string, message: string) {
    super(message);
    this.name = "TicketReopenError";
  }
}

// Pass 18 (PLAN_ROADMAP_V2.md C3.1b): an office edit the actor may not make -
// 403 PRICE_ADJUSTMENT_FORBIDDEN when the body carries a price or type for an
// agreement-generated service without ADJUST_PRICE_AGREEMENT (told who may,
// the Pass 17 pattern), 400 SERVICE_NOT_FOUND when the ticket has no service
// to price. Routes answer `status` with { code, message }.
export class TicketEditError extends Error {
  constructor(readonly status: 400 | 403, readonly code: string, message: string) {
    super(message);
    this.name = "TicketEditError";
  }
}

// Pass 19 (PLAN_ROADMAP_V2.md C3.3): the billing-summary read was asked to
// price a draft for a service that is not on the visit - 400
// DRAFT_SERVICE_NOT_ON_VISIT (a stale ticket, never a silent no-op). Routes
// answer `status` with { code, message }.
export class VisitBillingDraftError extends Error {
  constructor(readonly status: 400, readonly code: string, message: string) {
    super(message);
    this.name = "VisitBillingDraftError";
  }
}

// Pass 24 (PLAN_ROADMAP_V2.md C3.7): a Service's work kind or its callback
// link refused - 400 for the link's shape or target (shared/service-kind.ts
// CallbackLinkRefusalCode), 403 WORK_KIND_FORBIDDEN for a role that may not
// set the kind away from the type's default or change it later (the price's
// permission), 409 SERVICE_KIND_LOCKED once the ticket is finalized or the
// visit invoiced. The routes answer { code, message }.
export class ServiceKindError extends Error {
  constructor(readonly status: 400 | 403 | 409, readonly code: string, message: string) {
    super(message);
    this.name = "ServiceKindError";
  }
}

// Pass 24: who is writing a Service - the session's role decides whether a
// kind override is allowed, the actor signs the `work_kind_changed` audit
// row. Absent on a server-driven write (generation, the seed).
export interface ServiceWriteContext {
  actorRole?: UserRole | null;
  actor?: AuditActor | null;
}

// Pass 19 (C3.3): the price typed on the technician's ticket but not yet
// posted, priced on the read and written nowhere. Pass 23 (C3.6): the
// surcharge typed on the ticket rides the same read, alone or beside the
// price (0 previews its removal), under the post's gate.
export interface VisitBillingDraftInput {
  serviceId: string;
  priceCents?: number;
  surchargeCents?: number;
  /** The session's role: the post's rule (ADJUST_PRICE_AGREEMENT) decides whether an agreement-generated service is re-priced; ADD_FIELD_SURCHARGE and the template's toggle whether the surcharge is priced. */
  actorRole: UserRole | string;
}

export interface ReopenServiceRecordInput {
  id: string;
  /** A reason on the settings list, as written there, or OTHER. */
  reasonCode: string;
  /** Required for OTHER; optional detail beside a listed reason. */
  reason?: string | null;
  /** The session user's role (routes.ts) - OTHER needs REOPEN_TICKET_OTHER. */
  actorRole: UserRole;
  actor?: AuditActor | null;
}

// The office's edit of a posted ticket (PATCH /api/service-records/:id,
// EDIT_TICKET). Content only: the lifecycle columns (confirmed, ticketStatus,
// the posted / finalized / reopened / flagged stamps, readyForBilling) belong
// to post / finalize / reopen, and the identity columns (service, appointment,
// customer, location) never move. Materials are replace-all when sent,
// untouched when omitted. Since Pass 18 (C3.1b) the Service's price and type
// ride along: applied to the Service under the post's rule (a manual service,
// or ADJUST_PRICE_AGREEMENT on an agreement-generated one - 403 for anyone
// else), the ticket's serviceTypeId following the Service's as a post copies
// it, and a price that moved logged `price_overridden` on the Service exactly
// as a post's is - in the one transaction with the ticket edit.
export interface UpdateServiceRecordInput {
  serviceDate?: Date;
  technicianId?: string | null;
  notes?: string | null;
  targetPests?: string[] | null;
  areasServiced?: string | null;
  conditionsFound?: string | null;
  recommendations?: string | null;
  followUpRequired?: boolean;
  followUpNotes?: string | null;
  customerSignature?: boolean | null;
  productApplications?: Array<Omit<InsertProductApplication, "serviceRecordId">>;
  /** The Service's type; null keeps the current one (the post's rule). */
  serviceTypeId?: string | null;
  /** The Service's stamped price; null clears the stamp (an agreement service back to its derived amount). */
  priceCents?: number | null;
  /**
   * Pass 23 (C3.6): the ticket's field surcharge. Omitted, it stays as
   * stored; null or 0 removes it; a positive amount records or changes it
   * (the label defaulting to "Cleanout surcharge"). A change is gated by
   * ADD_FIELD_SURCHARGE and, for an agreement service, the template's toggle
   * (403 SURCHARGE_FORBIDDEN / SURCHARGE_NOT_ALLOWED before anything is
   * written) and logged `surcharge_recorded`.
   */
  surchargeCents?: number | null;
  surchargeLabel?: string | null;
  /** The session user's role (routes.ts) - a price or type on an agreement-generated service needs ADJUST_PRICE_AGREEMENT. */
  actorRole?: UserRole;
  actor?: AuditActor | null;
}

// The org's material vocabularies (Pass 20, C3.4a; shared/material-lists.ts):
// the two app_settings lists, the defaults when the org has not saved one,
// and (Pass 21, C3.4b) the target-pest list - the target_pests table's
// active rows, in the order GET /api/target-pests offers them.
export interface MaterialVocabulary {
  units: string[];
  areas: string[];
  pests: string[];
}

// What a post and an edit both do to the materials they were sent: trim the
// name, drop nameless rows, trim the notes to null, and put the row's
// vocabulary in the org's spelling (Pass 20) - the unit, each application
// area and (Pass 21, C3.4b) each target pest rewritten to the list's entry
// where they match one apart from casing or whitespace, kept as written
// otherwise (never refused; see shared/material-lists.ts for why).
// applicationAreas and targetPests are each deduped, order kept, null when
// there are none. The single applicationLocation the rows carried before
// Pass 20 is gone (Pass 21 dropped the column); a body naming it is not read.
function normalizeProductApplicationInputs(
  list: Array<Omit<InsertProductApplication, "serviceRecordId">> | null | undefined,
  vocabulary: MaterialVocabulary,
): Array<Omit<InsertProductApplication, "serviceRecordId">> {
  return (list ?? [])
    .map((application) => {
      const areas = toListSpellings(vocabulary.areas, applicationAreasOf(application));
      const pests = toListSpellings(vocabulary.pests, targetPestsOf(application));
      return {
        ...application,
        productName: application.productName?.trim() ?? "",
        unit: toListSpelling(vocabulary.units, application.unit),
        applicationAreas: areas.length ? areas : null,
        targetPests: pests.length ? pests : null,
        notes: application.notes?.trim() || null,
      };
    })
    .filter((application) => application.productName);
}

// The ticket-level target pests as stored (Pass 21, C3.4b): the ticket's own
// picks - the body's, or the stored set when the body omits them - plus every
// material row's pests, in the list's spelling (shared/material-lists.ts
// deriveTicketTargetPests). The rows are the ones the ticket ends up with:
// the body's when materials are sent, the existing rows otherwise, so the
// set never names fewer pests than the rows do. An empty union keeps the
// picks' own shape (null stays null, [] stays []), so a re-save changes nothing.
function deriveStoredTargetPests(
  list: readonly string[],
  selected: readonly string[] | null | undefined,
  rows: readonly MaterialRowPests[],
): string[] | null {
  const union = deriveTicketTargetPests(list, selected, rows);
  if (union.length) return union;
  return selected == null ? null : [];
}

// The `ticket_edited` snapshot (D9, Pass 16): the ticket row plus its
// materials as content, without the per-row ids - a post deletes and
// reinserts the materials, so with ids two identical lists would never
// compare equal and every re-post would show its materials as changed.
const PRODUCT_APPLICATION_SNAPSHOT_FIELDS = [
  "materialProductId",
  "productName",
  "epaRegNumber",
  "dilutionLabel",
  "dilutionRate",
  "amountApplied",
  "unit",
  "activeIngredientAmount",
  "applicationMethod",
  "device",
  "applicationAreas",
  "targetPests",
  "notes",
] as const;
type ProductApplicationSnapshot = Record<(typeof PRODUCT_APPLICATION_SNAPSHOT_FIELDS)[number], string | string[] | null>;

function snapshotProductApplication(row: Partial<Omit<InsertProductApplication, "serviceRecordId">>): ProductApplicationSnapshot {
  const snapshot = {} as ProductApplicationSnapshot;
  for (const field of PRODUCT_APPLICATION_SNAPSHOT_FIELDS) {
    snapshot[field] = row[field] ?? null;
  }
  return snapshot;
}

function snapshotTicketForAudit(record: ServiceRecord, applications: Array<Partial<Omit<InsertProductApplication, "serviceRecordId">>>) {
  return { ...record, productApplications: applications.map(snapshotProductApplication) };
}

// Structural equality for a ticket field: Dates, arrays and nulls compare by
// value, the way diffAuditSnapshots() compares the stored snapshots.
function ticketFieldsEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

export interface CompleteServiceInput {
  serviceId: string;
  actorRole: UserRole;
  /** Session actor (routes.ts getAuditActor) for the D7 price-override row. */
  actor?: AuditActor | null;
  appointmentId?: string | null;
  technicianId?: string | null;
  serviceDate: Date;
  serviceTypeId?: string | null;
  priceCents?: number | null;
  notes?: string | null;
  targetPests?: string[] | null;
  areasServiced?: string | null;
  conditionsFound?: string | null;
  recommendations?: string | null;
  followUpRequired?: boolean | null;
  followUpNotes?: string | null;
  customerSignature?: boolean | null;
  confirmed?: boolean | null;
  productApplications?: Array<Omit<InsertProductApplication, "serviceRecordId">>;
  /**
   * Pass 23 (C3.6): the field surcharge line. A post writes the ticket
   * whole, so an omitted or zero amount means none (a re-post without it
   * removes one the ticket carried). Gated as the office edit's is when it
   * records, changes or removes one; logged `surcharge_recorded`.
   */
  surchargeCents?: number | null;
  surchargeLabel?: string | null;
}

export interface CompleteServiceResult {
  service: Service;
  appointment?: Appointment | null;
  serviceRecord: ServiceRecord;
  productApplications: ProductApplication[];
  // service.priceCents if a real override was stamped (manual service, or a
  // manager/admin override on an agreement-generated one); otherwise the
  // live-computed value from the related agreement. See
  // shared/production-value.ts.
  productionValueCents: number | null;
}

// The service report (PLAN_ROADMAP_V2.md C3.5, Pass 22): a stored report is
// its `documents` row plus the file name the document route sends
// (service-report-<service day>-<location>.pdf, shared/service-report.ts).
export interface ServiceReportDocumentResult {
  document: Document;
  fileName: string;
}

// The collect step's preview of an UNPOSTED ticket: the post's content shape
// (completeServiceSchema in routes.ts) plus the service it belongs to. The
// report is rendered from this exactly as a post would store it - the same
// vocabulary rule for the materials, the same target-pest union, the same
// technician snapshot resolution - and nothing is written.
export interface ServiceReportPreviewInput {
  serviceId: string;
  appointmentId?: string | null;
  technicianId?: string | null;
  serviceDate: Date;
  serviceTypeId?: string | null;
  notes?: string | null;
  targetPests?: string[] | null;
  areasServiced?: string | null;
  conditionsFound?: string | null;
  recommendations?: string | null;
  followUpRequired?: boolean | null;
  followUpNotes?: string | null;
  customerSignature?: boolean | null;
  productApplications?: Array<Omit<InsertProductApplication, "serviceRecordId">>;
  /** Pass 23 (C3.6): the surcharge as typed, printed as the post would store it; nothing is gated here because nothing is written. */
  surchargeCents?: number | null;
  surchargeLabel?: string | null;
}

export interface ServiceReportPreviewResult {
  pdf: Buffer;
  fileName: string;
}

export type ServiceTimeTrackingMode = "AUTO_TIMEOUT_ON_TICKET_POST" | "PROMPT_FOR_TIMEOUT" | "MANUAL_TIMEOUT";

// D2: finalization's answer. `invoicing` is null unless THIS finalization
// completed the visit (every active service on the appointment now finalized)
// - only then is there an invoicing decision to report. Appointment-less
// tickets never carry one: they bill through the ready-for-billing list.
export interface FinalizeServiceRecordResult {
  record: ServiceRecord;
  invoicing: FinalizationInvoicingOutcome<Invoice> | null;
}

export const DEFAULT_APPOINTMENT_CANCEL_REASONS = [
  "Weather",
  "Gates locked",
  "Schedule conflict",
  "Customer not home",
  "Canceled by company",
  "Customer requested reschedule",
  "Access issue",
  "Other",
];

// Pass 27 (PLAN_ROADMAP_V2.md C4.2): the one cancel / reschedule path. The
// vocabulary is shared/appointment-disposition.ts.
export interface AppointmentDispositionInput {
  appointmentId: string;
  mode: AppointmentDispositionMode;
  // OFFICE is the board's route; FIELD is the technician alias - a handoff,
  // not disposal (canon §9): every service returns to the queue whatever the
  // mode, none is cancelled.
  origin: AppointmentDispositionOrigin;
  // Required for CANCEL, optional for RESCHEDULE (the technician's request
  // carries one, the office's board reschedule does not); when given it must
  // be on the settings list.
  reasonCode?: string | null;
  notes?: string | null;
  opportunity: DispositionOpportunityChoice;
  // See CancelAgreementInput.voidDraftInvoices - same Q3 prompt, same
  // three-way meaning (undefined = ask, true = void, false = keep).
  voidDraftInvoices?: boolean;
  actor?: AuditActor | null;
}

export interface AppointmentDispositionResult extends AppointmentDispositionOutcome {
  appointment: Appointment;
}

// A disposition the input or the appointment's state forbids, and the status
// PATCH's attempt to cancel. Routes answer `status` with { code, message } so
// the client can tell the reasons apart.
export class AppointmentDispositionError extends Error {
  constructor(readonly status: 400 | 409, readonly code: string, message: string) {
    super(message);
    this.name = "AppointmentDispositionError";
  }
}

// Pass 28 (PLAN_ROADMAP_V2.md C4.3a): the composition of a visit - a service
// added, returned to the queue, re-typed or re-timed - and ONE service
// cancelled outright. The vocabulary is shared/appointment-composition.ts;
// the routes answer `status` with { code, message }.
export class ServiceCompositionError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409, readonly code: string, message: string) {
    super(message);
    this.name = "ServiceCompositionError";
  }
}

export interface AddServiceToAppointmentInput {
  appointmentId: string;
  /** A PENDING_SCHEDULING service at the visit's location. Refused with origin FIELD. */
  serviceId?: string | null;
  /** Or a new one-time service, created placed. */
  service?: NewPlacedServiceRequest | null;
  /** Pass 29 (C4.3b): OFFICE (default) or FIELD - the technician's Appointment Details. */
  origin?: CompositionOrigin | null;
  actorRole?: UserRole | null;
  actor?: AuditActor | null;
}

export interface RemoveServiceFromAppointmentInput {
  appointmentId: string;
  serviceId: string;
  actor?: AuditActor | null;
}

export interface UpdateAppointmentServiceInput {
  appointmentId: string;
  serviceId: string;
  serviceTypeId?: string;
  expectedDurationMinutes?: number | null;
  actorRole?: UserRole | null;
  actor?: AuditActor | null;
}

export interface CancelServiceInput {
  serviceId: string;
  /** Required, from the settings list. */
  reasonCode: string;
  notes?: string | null;
  opportunity: DispositionOpportunityChoice;
  actorRole?: UserRole | null;
  actor?: AuditActor | null;
}

/** Pass 29 (C4.3b): the office marks a field-added service reviewed. */
export interface FieldReviewServiceInput {
  serviceId: string;
  actor?: AuditActor | null;
}

// Pass 30 (PLAN_ROADMAP_V2.md C4.4; B14): a placement of a technician the
// customer EXCLUDED - 409 TECHNICIAN_EXCLUDED (the body names the technician,
// the preference row and its scope, so the client can prompt a manager for
// the override), 403 EXCLUSION_OVERRIDE_FORBIDDEN, 400
// EXCLUSION_OVERRIDE_REASON_REQUIRED. Nothing is written before it is thrown.
export class PlacementRefusedError extends Error {
  constructor(
    readonly status: 400 | 403 | 409,
    readonly code: string,
    message: string,
    readonly exclusion: EffectiveTechnicianPreference | null = null,
    // Pass 30b: the PREFERRED technicians the placement passes over (PREFERENCE_NOT_HONORED, and named on TECHNICIAN_EXCLUDED).
    readonly preferred: EffectiveTechnicianPreference[] = [],
    readonly technician: { id: string; name: string } | null = null,
  ) {
    super(message);
    this.name = "PlacementRefusedError";
  }
}

// Pass 33 (C5.1b): a revert the row, the entity or its state refuses - 404
// HISTORY_ROW_NOT_FOUND, 409 with a code from shared/audit.ts
// (HISTORY_REVERT_CODES); HISTORY_STALE carries the entity's current row and
// the fields that moved since the source row. Thrown before anything is
// written, or inside the entity's transaction (the re-check) so the update
// rolls back with it. The route answers { code, message, current?, drift? }.
export class HistoryRevertError extends Error {
  constructor(readonly status: 404 | 409, readonly code: HistoryRevertCode, message: string, readonly current: unknown = null, readonly drift: string[] = []) {
    super(message);
    this.name = "HistoryRevertError";
  }
}

// Pass 30: a preference write the location forbids (an account-wide row off
// the primary location, a location with no account) or names nothing.
export class TechnicianPreferenceError extends Error {
  constructor(readonly status: 404 | 409, readonly code: string, message: string) {
    super(message);
    this.name = "TechnicianPreferenceError";
  }
}

// Pass 31 (C4.5): a dispatch board setting the shared rules refuse - start
// not before end, a snap coarser than the view interval, an hour off the
// board (shared/dispatch-board.ts). The route answers 400 with the code.
export class DispatchBoardSettingsError extends Error {
  readonly code = DISPATCH_BOARD_SETTINGS_INVALID;
  constructor(message: string) {
    super(message);
    this.name = "DispatchBoardSettingsError";
  }
}

// Pass 34 (C5.2): a billing-defaults PATCH naming a template that does not
// exist in the org or is inactive (400).
export class BillingDefaultsError extends Error {
  readonly code = BILLING_DEFAULTS_INVALID;
  constructor(message: string) {
    super(message);
    this.name = "BillingDefaultsError";
  }
}

// Pass 35 (C5.3): an agreement-type write the rules refuse - 404 an unknown
// id, 400 a blank label / a bad or taken key / a bad merge target / a key on
// an agreement or template that is not an active type, 409 retiring a type
// in use (shared/agreement-types.ts AGREEMENT_TYPE_ERROR_CODES). The route
// answers { code, message }.
export class AgreementTypeError extends Error {
  constructor(readonly status: 400 | 404 | 409, readonly code: AgreementTypeErrorCode, message: string) {
    super(message);
    this.name = "AgreementTypeError";
  }
}

// Pass 37 (C5.6): a role-profile or user-role write the rules refuse - 404
// an unknown profile or user, 400 a blank name / a bad or taken key / an
// unknown permission / a user assigned a key that is not an active profile,
// 409 retiring a profile users hold, the acting user locking themselves out
// of Settings, or a write that would leave no active profile with Manage
// Settings (shared/role-profiles.ts ROLE_PROFILE_ERROR_CODES). The route
// answers { code, message }.
export class RoleProfileError extends Error {
  constructor(readonly status: 400 | 404 | 409, readonly code: RoleProfileErrorCode, message: string) {
    super(message);
    this.name = "RoleProfileError";
  }
}

// Pass 38 (C5.7): a users write the rules refuse - a blank name, a bad or
// taken email, a status outside its list, the acting user turning their own
// login off, or a technician with field history made "not a technician"
// (shared/technicians.ts USER_ERROR_CODES). The role's own refusals stay
// RoleProfileError. The route answers { code, message }.
export class UserError extends Error {
  constructor(readonly status: 400 | 404 | 409, readonly code: UserErrorCode, message: string) {
    super(message);
    this.name = "UserError";
  }
}

// Pass 34 (C5.2): a billing profile write the rules refuse (400 with the
// code from shared/billing-profile-defaults.ts).
export class BillingProfileError extends Error {
  constructor(readonly code: BillingProfileErrorCode, message: string) {
    super(message);
    this.name = "BillingProfileError";
  }
}

// Pass 40 (C6.1): a card-on-file write the rules refuse (the codes in
// shared/payment-methods.ts PAYMENT_METHOD_ERROR_CODES). The route answers
// { code, message, details? } under `status`. A provider-side failure or a
// configuration gap is PaymentProviderError (integrations/payments/types.ts).
export class PaymentMethodError extends Error {
  constructor(readonly status: 400 | 404 | 409, readonly code: PaymentMethodErrorCode, message: string, readonly details?: Record<string, unknown>) {
    super(message);
    this.name = "PaymentMethodError";
  }
}

// Pass 41 (C6.2a): a card charge or refund the rules refuse (the codes in
// shared/payment-charges.ts). A DECLINE is not one of these - it is an
// answer, recorded as a FAILED payment; these are the requests that never
// reach the provider, plus a refund the provider did not complete.
export class PaymentChargeError extends Error {
  // Pass 43 (C6.2c): "Process card" refuses through the same class with its own codes (shared/process-card.ts).
  // Pass 44 (C6.2d): so does the pay link (shared/pay-link.ts).
  constructor(readonly status: 400 | 403 | 404 | 409 | 502, readonly code: PaymentChargeErrorCode | ProcessCardErrorCode | PayLinkErrorCode, message: string, readonly details?: Record<string, unknown>) {
    super(message);
    this.name = "PaymentChargeError";
  }
}

/** Pass 44 (C6.2d): who a pay-link payment is collected and signed by - no user. */
const PAY_LINK_AUDIT_ACTOR: AuditActor = { userId: null, actorLabel: PAY_LINK_COLLECTOR_LABEL };

/**
 * Pass 44: the org a pay-link token belongs to - the public routes' only
 * unscoped read (the request carries no session), by the token's hash. It
 * answers for any row, live or not: liveness is judged by the org's own
 * storage, which answers every dead link the same way.
 */
export async function findAccessTokenOrgId(tokenHash: string): Promise<string | null> {
  const [row] = await db.select({ orgId: accessTokens.orgId }).from(accessTokens).where(eq(accessTokens.tokenHash, tokenHash));
  return row?.orgId ?? null;
}

/** Pass 43: the bank's 3-D Secure prompt opened in the office browser and was not completed - the intent is cancelled, the attempt kept as FAILED. */
const PROCESS_CARD_AUTHENTICATION_INCOMPLETE_MESSAGE =
  "The bank asked the cardholder to authenticate this payment and that was not completed. The card was not charged.";

// Pass 42 (C6.2b; FB-023): an agreement write naming a card that is not an
// ACTIVE card of the agreement location's account. The route answers 400
// { code, message }.
export class AgreementPaymentMethodError extends Error {
  readonly status = 400;
  readonly code = AGREEMENT_PAYMENT_METHOD_UNKNOWN;
  constructor(message: string) {
    super(message);
    this.name = "AgreementPaymentMethodError";
  }
}

/** The org a payment provider account row belongs to - the webhook route's only unscoped read (the request carries no session). */
export async function findPaymentProviderAccountOrgId(providerAccountId: string): Promise<string | null> {
  const [row] = await db.select({ orgId: paymentProviderAccounts.orgId }).from(paymentProviderAccounts).where(eq(paymentProviderAccounts.id, providerAccountId));
  return row?.orgId ?? null;
}

/** Pass 46 (C6.3): the org an email provider account row belongs to - the email webhook route's only unscoped read (the request carries no session). */
export async function findEmailProviderAccountOrgId(providerAccountId: string): Promise<string | null> {
  const [row] = await db.select({ orgId: emailProviderAccounts.orgId }).from(emailProviderAccounts).where(eq(emailProviderAccounts.id, providerAccountId));
  return row?.orgId ?? null;
}

// Pass 36 (C5.4): a contact write the primary rule refuses (400 with the code
// from shared/contacts.ts) - the location's only primary contact made
// non-primary, or moved to another location.
export class ContactError extends Error {
  readonly status = 400;
  constructor(readonly code: ContactErrorCode, message: string) {
    super(message);
    this.name = "ContactError";
  }
}

// Pass 30: a crew change the visit forbids (shared/appointment-crew.ts codes).
export class AppointmentCrewError extends Error {
  constructor(readonly status: 404 | 409, readonly code: string, message: string, readonly conflicts: CrewScheduleConflict[] = []) {
    super(message);
    this.name = "AppointmentCrewError";
  }
}

/** Pass 30: what a placement carries for the exclusion check - the manager's override and who asks. */
export interface PlacementOptions {
  overrideExclusion?: ExclusionOverrideRequest | null;
  /** Pass 30b: the user confirmed placing someone other than the customer's preferred technician. */
  acknowledgePreference?: boolean;
  actorRole?: UserRole | null;
  actor?: AuditActor | null;
}

/** Pass 30: set (create or change) one technician's preference at a location or, from the primary location, for all locations. */
export interface TechnicianPreferenceSetInput {
  locationId: string;
  technicianId: string;
  kind: TechnicianPreferenceKind;
  note?: string | null;
  scope: TechnicianPreferenceScope;
  actor?: AuditActor | null;
}

export interface TechnicianPreferenceClearInput {
  locationId: string;
  preferenceId: string;
  actor?: AuditActor | null;
}

export interface AppointmentCrewAddInput extends PlacementOptions {
  appointmentId: string;
  technicianId: string;
  /** Pass 30b: the user confirmed adding a technician who is already booked during the visit. */
  confirmConflicts?: boolean;
}

export interface AppointmentCrewRemoveInput {
  appointmentId: string;
  technicianId: string;
  actor?: AuditActor | null;
}

interface ExclusionOverrideApplied {
  exclusion: EffectiveTechnicianPreference;
  reason: string;
  /** Pass 30b: the preferred technicians the override also passed over. */
  preferredBypassed: EffectiveTechnicianPreference[];
}

/** Pass 30b: what the placement checks let through, to be recorded once the write is done. */
interface PlacementChecksApplied {
  override: ExclusionOverrideApplied | null;
  preferenceBypassed: EffectiveTechnicianPreference[] | null;
}

function preferenceAuditList(entries: EffectiveTechnicianPreference[]) {
  return entries.map((entry) => ({ technicianId: entry.technicianId, technicianName: entry.technicianName, scopeType: entry.scopeType, note: entry.note }));
}


function technicianPreferenceAuditSnapshot(row: TechnicianPreference, technicianName: string) {
  return {
    id: row.id,
    scopeType: row.scopeType,
    accountId: row.accountId,
    locationId: row.locationId,
    technicianId: row.technicianId,
    technicianName,
    kind: row.kind,
    note: row.note,
  };
}

function crewAuditSnapshot(members: AppointmentCrewMember[]) {
  return members.map((member) => ({ technicianId: member.technicianId, technicianName: member.technicianName, role: member.role }));
}

// Pass 15 (PLAN_ROADMAP_V2.md C2.5): a paid-in-full letter asked of a
// location that still owes something. The route answers 409 with the code
// and the balance; the office generates a location statement instead.
export class StatementRefusedError extends Error {
  constructor(readonly code: string, message: string, readonly balanceDueCents: number) {
    super(message);
    this.name = "StatementRefusedError";
  }
}

export interface DraftInvoiceRef {
  id: string;
  invoiceNumber: string;
  appointmentId: string | null;
  totalAmountCents: number;
}

// Q3: an appointment being cancelled carries a DRAFT invoice and the caller
// has not said whether to void it. Routes map this to 409 with the drafts
// listed, so the client can show "Void the draft invoice on this appointment?"
// and resubmit with voidDraftInvoices set either way.
export class DraftInvoiceDecisionRequiredError extends Error {
  readonly code = "DRAFT_INVOICE_DECISION_REQUIRED" as const;

  constructor(readonly draftInvoices: DraftInvoiceRef[]) {
    super(
      draftInvoices.length === 1
        ? `Appointment has draft invoice ${draftInvoices[0].invoiceNumber}; decide whether to void it before cancelling`
        : `Appointments have ${draftInvoices.length} draft invoices; decide whether to void them before cancelling`,
    );
    this.name = "DraftInvoiceDecisionRequiredError";
  }
}

export interface UnfinalizedTicketRef {
  serviceId: string;
  serviceRecordId: string | null;
  ticketStatus: string | null;
  description: string;
}

// D3: a DRAFT cannot be issued while any ticket on its visit is unfinalized,
// unless the caller holds ISSUE_INVOICE_PREFINALIZATION and explicitly asks
// for the override. Routes map this to 403 (no permission) or 409 (permission,
// no confirmation yet) with the tickets listed.
export class PrefinalizationIssueError extends Error {
  readonly code = "PREFINALIZATION_ISSUE_REQUIRED" as const;

  constructor(readonly unfinalizedTickets: UnfinalizedTicketRef[]) {
    super(
      `${unfinalizedTickets.length} of the services on this visit ${unfinalizedTickets.length === 1 ? "is" : "are"} not finalized; issuing before finalization requires a manager override and flags those tickets for review`,
    );
    this.name = "PrefinalizationIssueError";
  }
}

export interface IssueInvoiceInput {
  actor?: AuditActor | null;
  // REFUSE: throw PrefinalizationIssueError if anything on the visit is
  // unfinalized. OVERRIDE: issue anyway and flag those tickets. The route
  // decides which from the caller's role AND an explicit confirmation - a
  // manager never overrides by accident.
  prefinalization: "REFUSE" | "OVERRIDE";
}

// One line's worth of a visit invoice: a Service paired with its Service
// Record when one exists. Generation only ever passes finalized records with
// their services; the DRAFT path passes every active service on the
// appointment with whatever record it has, possibly none.
interface VisitBillingUnit {
  service: Service | undefined;
  record: ServiceRecord | undefined;
  serviceDate: Date;
}

interface VisitInvoiceLine {
  serviceId: string | null;
  serviceRecordId: string | null;
  lineType: "SERVICE" | "AGREEMENT_COVERED" | "INITIAL_CHARGE" | "SURCHARGE";
  description: string;
  unitPriceCents: number;
  amountCents: number;
  taxable: boolean;
  taxCents: number;
}

interface PricedVisitInvoice {
  lines: VisitInvoiceLine[];
  amountCents: number;
  taxCents: number;
  taxSnapshot: Record<string, unknown>;
  /** The agreements whose down payment rides this invoice (Pass 11d): the INITIAL_CHARGE events the issuing paths attach. */
  initialCharges: Array<{ agreementId: string; amountCents: number }>;
}

/** A down payment with no live INITIAL_CHARGE event yet, priced as the next visit invoice will carry it (Pass 11d). */
interface PendingInitialCharge {
  agreement: Agreement;
  description: string;
  amountCents: number;
  taxDecision: { taxable: boolean; taxCents: number; snapshot: Record<string, unknown> };
}

export interface TechnicianWorkService {
  service: Service;
  serviceRecord?: ServiceRecord | null;
}

export interface TechnicianWorkVisit {
  appointment: Appointment;
  customer?: Customer | null;
  location?: Location | null;
  services: TechnicianWorkService[];
  /** Pass 30 (C4.4): LEAD when the visit is this technician's (assignedTechnicianId); SUPPORT when they are on its crew - listed read-only, the ticket stays the lead's. */
  crewRole: AppointmentCrewRole;
  /** Pass 30: the visit's crew, the lead first. */
  crew: AppointmentCrewMember[];
}

export interface OpportunityFilters {
  status?: string;
  dueFrom?: string;
  dueTo?: string;
  serviceTypeId?: string;
  // Pass 25 (C4.1): the taxonomy and search filters, applied in SQL.
  categoryKey?: string;
  workType?: string;
  /** A user id, or null for "unassigned"; undefined leaves the assignee out. The route resolves "me". */
  assignedUserId?: string | null;
  source?: string;
  /** A prefix on the opportunity's location zip: "760" matches 76053 and 76102. */
  zip?: string;
  /** Free text over the location's name / address / city and its customer's name. */
  location?: string;
}

// Pass 25: what the PATCH may change. Content (notes, the two dates), the
// taxonomy, and the assignee; everything else on the row is identity or
// lifecycle and has its own path (dispositions, Convert) or none.
export interface OpportunityUpdateInput {
  notes?: string | null;
  dueDate?: string | null;
  nextActionDate?: string | null;
  categoryKey?: string;
  workType?: OpportunityWorkType;
  /** A user id to assign, null to unassign; undefined leaves the assignee alone. */
  assignedUserId?: string | null;
}

export interface OpportunityCategoryUpdateInput {
  label?: string;
  isActive?: boolean;
  sortOrder?: number;
}

// Pass 35 (C5.3): the agreement types' writes (shared/agreement-types.ts).
export interface AgreementTypeInput {
  label: string;
  /** Upper snake case; derived from the label when absent. Fixed once created (the PATCH has no key). */
  key?: string | null;
  description?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

export interface AgreementTypeUpdateInput {
  label?: string;
  description?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

/** A list row with how many agreements and templates carry its key. */
export type AgreementTypeWithUsage = AgreementType & AgreementTypeUsage;

// Pass 37 (C5.6): the role profiles' writes (shared/role-profiles.ts). The
// key is derived from the name on create and clone, never given and never
// changed; `permissions` holds PERMISSIONS values (an unknown one is a 400).
export interface RoleProfileInput {
  name: string;
  description?: string | null;
  permissions: string[];
  isActive?: boolean;
  sortOrder?: number;
}

export interface RoleProfileUpdateInput {
  name?: string;
  description?: string | null;
  permissions?: string[];
  isActive?: boolean;
  sortOrder?: number;
}

export interface RoleProfileCloneInput {
  name: string;
  /** Absent: the source's description is copied. */
  description?: string | null;
}

/** Who is writing: the audit actor plus the acting user's own role key and id, for the self-lockout rule. */
export interface RoleProfileWriteContext {
  actor?: AuditActor | null;
  actorRole?: string | null;
  actorUserId?: string | null;
}

// Pass 38 (C5.7): the users write surface - a person and, when
// technicianStatus is set, their technician block (shared/technicians.ts).
// A created user has NO password (status 'inactive', an unusable hash): a
// password / invite flow is a later pass; a field-only technician never
// needs one.
export interface UserCreateInput {
  firstName: string;
  lastName: string;
  email: string;
  /** An ACTIVE role profile key of the org. */
  role: string;
  phone?: string | null;
  licenseId?: string | null;
  color?: string | null;
  technicianNotes?: string | null;
  technicianStatus?: string | null;
}

export interface UserUpdateInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  /** The LOGIN flag: active | inactive. */
  status?: string;
  phone?: string | null;
  licenseId?: string | null;
  color?: string | null;
  technicianNotes?: string | null;
  /** The FIELD flag: ACTIVE | INACTIVE | TERMINATED, or null for "not a technician" (refused while the user has field history). */
  technicianStatus?: string | null;
}

export interface AgreementTypeMergeResult {
  /** The source, retired. */
  source: AgreementType;
  target: AgreementType;
  agreementsMoved: number;
  templatesMoved: number;
}

// Pass 26 (C4.1b): zones and assignment rules - Settings reference data on
// the target_pests / opportunity_categories pattern, validated here and
// gated MANAGE_SETTINGS at the route.
export interface ZoneInput {
  name: string;
  /** As typed; normalized to unique five-digit ZIPs (shared/zones.ts), an invalid entry refused by name. */
  zipCodes: string[];
  isActive?: boolean;
  sortOrder?: number;
  notes?: string | null;
}
export type ZoneUpdateInput = Partial<ZoneInput>;

export interface OpportunityAssignmentRuleInput {
  /** A key of the org's category list, or null for any. */
  categoryKey?: string | null;
  workType?: OpportunityWorkType | null;
  /** One of the org's zones, or null for any. */
  zoneId?: string | null;
  /** One of OPPORTUNITY_SOURCES (checked by the route), or null for any. */
  source?: string | null;
  /** An active user of the org - required. */
  assignedUserId: string;
  isActive?: boolean;
  /** Appended after the last rule when omitted. */
  sortOrder?: number;
}
export type OpportunityAssignmentRuleUpdateInput = Partial<OpportunityAssignmentRuleInput>;

export class OpportunityAssignmentError extends Error {
  constructor(readonly status: 400 | 404 | 409, readonly code: string, message: string) {
    super(message);
    this.name = "OpportunityAssignmentError";
  }
}

// What the assignment rules need at an opportunity's creation, loaded once
// per transaction (insertOpportunityTx): the active rules in order, every
// zone (an inactive one makes its rules skip), every user (an inactive one
// makes its rules skip) and the category labels for the audit row's text.
interface OpportunityAssignmentContext {
  rules: OpportunityAssignmentRule[];
  zones: Zone[];
  users: Array<{ id: string; firstName: string; lastName: string; status: string }>;
  categories: Array<{ key: string; label: string }>;
}

export interface ApplyOpportunityDispositionInput {
  opportunityId: string;
  dispositionId: string;
  nextActionDate?: string | null;
  notes?: string | null;
  actor?: AuditActor;
}

export interface CreateManualInvoiceInput {
  customerId: string;
  // Required since Pass 10 (canon rule 1: the location is the customer
  // record). A manual invoice without one showed on the global Invoices list
  // but on no location Invoices tab and in no location balance - an
  // invisible receivable. Validated in createManualInvoice: it must exist
  // in the org and belong to customerId.
  locationId: string;
  description?: string | null;
  amountCents: number;
  taxCents?: number | null;
  dueDate?: Date | null;
  notes?: string | null;
  actor?: AuditActor | null;
}

export interface GenerateScheduleDrivenInvoiceInput {
  agreementId: string;
  periodKey: string;
  amountCents: number;
  // Set on the agreement in the same transaction as the invoice, so the
  // charge and the schedule advance atomically - never out of sync even
  // across a crash between the two.
  nextBillingDate: string | null;
}

// PLAN_BILLING_V1_1.md D5 - the payments ledger's write surface. Every
// mutation is a new row or a lifecycle stamp; nothing edits a recorded amount.
// `actor` always comes from the session (routes.ts getAuditActor).

export interface RecordPaymentInput {
  locationId: string;
  method: string;
  amountCents: number;
  /** When the money changed hands. Defaults to now. */
  receivedAt?: Date | null;
  checkNumber?: string | null;
  referenceNumber?: string | null;
  memo?: string | null;
  /** Intent: the agreement this money is meant for. Application is the fact. */
  designatedAgreementId?: string | null;
  /**
   * Intent of the same kind: the visit the money was collected at, set by the
   * field's collect dialog and never by the office (D5 owner review of Pass
   * 7.5). Must be an appointment at the payment's location.
   */
  appointmentId?: string | null;
  /**
   * Apply to this invoice in the same transaction - the "collect against this
   * bill" path. Capped by what the invoice can still take; any remainder
   * stays unapplied at the location.
   */
  applyToInvoiceId?: string | null;
  actor?: AuditActor | null;
}

export interface RecordPaymentResult {
  payment: Payment;
  application: PaymentApplication | null;
  invoice: Invoice | null;
}

export interface ApplyLedgerSourceInput {
  invoiceId: string;
  /** Null / omitted = as much as the source has and the invoice can take. */
  amountCents?: number | null;
  actor?: AuditActor | null;
}

export interface ReleaseApplicationInput {
  applicationId: string;
  /** Required (D5): a release is a correction and the reason is part of the record. */
  reason: string;
  actor?: AuditActor | null;
}

export interface IssueCreditMemoInput {
  locationId: string;
  /** The invoice the memo corrects, when there is one. Informational. */
  invoiceId?: string | null;
  reasonCode: string;
  reason: string;
  amountCents: number;
  /** Apply to this invoice in the same transaction (usually the one it corrects). */
  applyToInvoiceId?: string | null;
  actor?: AuditActor | null;
}

export interface IssueCreditMemoResult {
  creditMemo: CreditMemo;
  application: CreditApplication | null;
  invoice: Invoice | null;
}

/** Everything applied to one invoice, with the source each application came from. */
export interface InvoiceLedger {
  invoice: Invoice;
  paymentApplications: Array<{ application: PaymentApplication; payment: Payment }>;
  creditApplications: Array<{ application: CreditApplication; creditMemo: CreditMemo }>;
}

export interface ApplyLocationBalanceResult {
  invoice: Invoice;
  applied: Array<{ kind: "payment" | "credit_memo"; sourceId: string; amountCents: number }>;
  appliedCents: number;
}

/** billing_events.periodKey for the one INITIAL_CHARGE event an agreement can carry (D4). */
export const INITIAL_CHARGE_PERIOD_KEY = "INITIAL_CHARGE";

/** What happened to an agreement's initial-charge receivable at creation (D4). */
export interface InitialChargeReceivableOutcome {
  action: "ISSUED" | "ALREADY_ISSUED" | "NO_CHARGE" | "REFUSED";
  invoice: Invoice | null;
  message?: string;
}

// The batch's shapes (Pass 13, PLAN_ROADMAP_V2.md C2.3) live in
// shared/batch-invoice.ts so the Invoices screen reads exactly what the
// server writes: the filters (a POSTING window plus an optional technician),
// the preview (each eligible ticket with what it will actually bill, resolved
// here through the same code generation uses, plus the down payments the
// visit invoices will carry) and the generate result. The result is reported
// per visit, not per ticket (PLAN_BILLING_V1_1_EXECUTION.md §2.3): two
// finalized tickets on one appointment are one invoice, so `totalEligible`
// counts tickets and `totalVisits` is how many invoices the run can produce.
export type BatchInvoicePreviewRow = BatchInvoicePreviewTicket;
export type { BatchGenerateResult, BatchInvoiceFilters, BatchInvoicePreview, BatchInvoicePreviewCharge };

export interface SaveScopedNoteInput {
  scope: "ACCOUNT" | "LOCATION";
  accountId?: string | null;
  customerId?: string | null;
  locationId?: string | null;
  body: string;
  actor?: AuditActor;
}

export interface IStorage {
  getCustomers(): Promise<Customer[]>;
  getCustomer(id: string): Promise<Customer | undefined>;
  // Pass 32 (C5.1a): every create / update / status change below writes
  // audit_logs inside its transaction, signed by the actor the route passes
  // (routes.ts getAuditActor); the methods that took no actor gained one.
  createCustomer(data: InsertCustomer, actor?: AuditActor | null): Promise<Customer>;
  updateCustomer(id: string, data: Partial<InsertCustomer>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<Customer | undefined>;
  getCustomerDetailCompat(legacyCustomerId: string, selectedLocationId?: string): Promise<CustomerDetailCompatProjection | undefined>;
  getAccountInvariantSummary(): Promise<AccountInvariantSummary>;
  createCustomerWithPrimaryLocation(input: CreateCustomerWithPrimaryLocationInput): Promise<Customer>;
  updateLocationProfile(input: UpdateLocationProfileInput): Promise<{ customer?: Customer; location: Location } | undefined>;

  getContacts(customerId: string): Promise<Contact[]>;
  getContactsByLocation(locationId: string): Promise<Contact[]>;
  createContact(data: InsertContact, actor?: AuditActor | null): Promise<Contact>;
  updateContact(id: string, data: Partial<InsertContact>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<Contact | undefined>;
  setPrimaryContact(contactId: string, actor?: AuditActor | null): Promise<Contact | undefined>;

  getLocations(customerId: string): Promise<Location[]>;
  getAllLocations(): Promise<Location[]>;
  getLocation(id: string): Promise<Location | undefined>;
  createLocation(data: InsertLocation, actor?: AuditActor | null): Promise<Location>;
  createLocationWithPrimaryContact(input: CreateLocationWithPrimaryContactInput): Promise<Location>;
  updateLocation(id: string, data: Partial<InsertLocation>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<Location | undefined>;
  setPrimaryLocation(customerId: string, locationId: string, actor?: AuditActor | null): Promise<void>;

  getBillingProfileTemplates(includeInactive?: boolean): Promise<BillingProfileTemplate[]>;
  createBillingProfileTemplate(data: InsertBillingProfileTemplate, actor?: AuditActor | null): Promise<BillingProfileTemplate>;
  updateBillingProfileTemplate(id: string, data: Partial<InsertBillingProfileTemplate>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<BillingProfileTemplate | undefined>;

  getBillingProfilesForAccount(accountId: string): Promise<BillingProfile[]>;
  createBillingProfile(data: InsertBillingProfile, actor?: AuditActor | null): Promise<BillingProfile>;
  updateBillingProfile(id: string, data: Partial<InsertBillingProfile>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<BillingProfile | undefined>;
  resolveBillingProfileForLocation(locationId: string): Promise<BillingProfile | undefined>;

  // Pass 40 (C6.1): the payment provider account (Settings -> Payments; the
  // read never carries a secret), the SetupIntent session and its confirm,
  // and the cards on file (display fields only - the provider ids never
  // leave storage). Every write takes the session's actor.
  getPaymentProviderAccount(): Promise<PaymentProviderAccountSummary>;
  setPaymentProviderAccount(input: PaymentProviderAccountInput, actor?: AuditActor | null): Promise<PaymentProviderAccountSummary>;
  disconnectPaymentProviderAccount(actor?: AuditActor | null): Promise<PaymentProviderAccountSummary>;
  getPaymentMethodsForAccount(accountId: string, includeRemoved?: boolean): Promise<StoredPaymentMethodSummary[]>;
  createSetupIntentForAccount(accountId: string, actor?: AuditActor | null): Promise<SetupIntentSession>;
  confirmSetupIntentForAccount(accountId: string, input: ConfirmPaymentMethodInput, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary>;
  setDefaultPaymentMethod(paymentMethodId: string, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary>;
  setPaymentMethodNickname(paymentMethodId: string, nickname: string | null, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary>;
  removePaymentMethod(paymentMethodId: string, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary>;
  // Pass 41 (C6.2a): charge an invoice to a card on file, the provider's
  // webhook, and the card behind the "card on file" icon. No answer carries
  // a provider id.
  getInvoiceChargeOptions(invoiceId: string): Promise<InvoiceChargeOptions | undefined>;
  chargeInvoiceWithStoredCard(invoiceId: string, input: ChargeInvoiceInput, actor?: AuditActor | null): Promise<ChargeInvoiceResult>;
  // Pass 43 (C6.2c): "Process card" - a card keyed in for one payment on the location's account.
  createProcessCardIntent(locationId: string, input: ProcessCardIntentInput, actor?: AuditActor | null): Promise<ProcessCardSession>;
  completeProcessCardPayment(locationId: string, input: ProcessCardCompleteInput, actor?: AuditActor | null): Promise<ProcessCardResult>;
  // Pass 44 (C6.2d): the "pay this invoice" link. The office side (the
  // invoice modal) by invoice id; the public side by the token's HASH - the
  // token itself never reaches storage. A dead link is `undefined` or a 404
  // PAY_LINK_NOT_FOUND, never told apart from an unknown one.
  getInvoicePayLinkStatus(invoiceId: string): Promise<InvoicePayLinkStatus | undefined>;
  createInvoicePayLink(invoiceId: string, actor?: AuditActor | null): Promise<InvoicePayLinkCreated>;
  revokeInvoicePayLinks(invoiceId: string, actor?: AuditActor | null): Promise<InvoicePayLinkRevoked>;
  getPublicPayView(tokenHash: string): Promise<PublicPayView | undefined>;
  getPublicPayDocument(tokenHash: string): Promise<{ document: Document; invoiceNumber: string } | undefined>;
  createPayLinkIntent(tokenHash: string, input: PublicPayIntentInput): Promise<PublicPaySession>;
  completePayLinkPayment(tokenHash: string, input: PublicPayCompleteInput): Promise<PublicPayResult>;
  // Pass 42 (C6.2b): the batch card charge - the candidates, the confirmation
  // that enqueues the jobs, its progress, and the worker's handler.
  getAutoChargeCandidates(): Promise<AutoChargeCandidates>;
  enqueueBatchCharge(input: BatchChargeInput, actor?: AuditActor | null): Promise<BatchChargeEnqueueResult>;
  getBatchChargeProgress(batchKey: string): Promise<BatchChargeProgress | undefined>;
  runChargeInvoiceJob(eventId: string, payload: ChargeInvoiceJobPayload): Promise<ChargeInvoiceJobResult>;
  /** Verify and process one webhook delivery for this org's provider account; a redelivered event answers `duplicate`. */
  handlePaymentProviderWebhook(providerAccountId: string, rawBody: Buffer, signature: string): Promise<{ outcome: string; duplicate: boolean }>;
  getLocationCardOnFile(locationId: string): Promise<LocationCardOnFile | undefined>;
  getLocationCardOnFileDetails(locationId: string): Promise<LocationCardOnFileDetails | undefined>;

  getNotesByLocation(locationId: string): Promise<CustomerNote[]>;
  getSharedNotes(customerId: string): Promise<CustomerNote[]>;
  saveScopedNote(data: SaveScopedNoteInput): Promise<CustomerNote | null>;
  getNoteRevisions(noteId: string): Promise<NoteRevision[]>;

  getServiceTypes(): Promise<ServiceType[]>;
  createServiceType(data: InsertServiceType): Promise<ServiceType>;

  // Pass 38 (C5.7): the technicians facade - the org's users with a
  // technician status, projected to the old row shape (ACTIVE only unless asked).
  getTechnicians(includeInactive?: boolean): Promise<Technician[]>;
  // Pass 12: the org's users, sanitized - for the sold-by selector and the
  // Users card. Never the password hash.
  getUsers(): Promise<UserSummary[]>;
  // Pass 38 (C5.7): the users writes - a person with their technician block;
  // the role through the Pass 37 rules. Audited `user` created / update.
  createUser(data: UserCreateInput, context?: RoleProfileWriteContext): Promise<UserSummary>;
  updateUser(userId: string, data: UserUpdateInput, context?: RoleProfileWriteContext): Promise<UserSummary | undefined>;

  getServices(): Promise<Service[]>;
  getServicesByLocation(locationId: string): Promise<Service[]>;
  getPendingServices(window?: DispatchBoardWindow): Promise<Service[]>;
  getService(id: string): Promise<Service | undefined>;
  createService(data: InsertService, context?: ServiceWriteContext): Promise<Service>;
  updateService(id: string, data: Partial<InsertService>, context?: ServiceWriteContext): Promise<Service | undefined>;
  updateServiceType(id: string, data: Partial<InsertServiceType>): Promise<ServiceType | undefined>;
  deleteService(id: string, actor?: AuditActor | null): Promise<boolean>;
  getOpportunities(filters?: OpportunityFilters): Promise<Opportunity[]>;
  getOpportunity(id: string): Promise<Opportunity | undefined>;
  getOpportunitiesByLocation(locationId: string): Promise<Opportunity[]>;

  updateOpportunity(id: string, data: OpportunityUpdateInput, actor?: AuditActor): Promise<Opportunity | undefined>;
  convertOpportunityToService(id: string, actor?: AuditActor): Promise<{ opportunity: Opportunity; service: Service } | undefined>;
  getOpportunityDispositions(includeInactive?: boolean): Promise<OpportunityDisposition[]>;
  createOpportunityDisposition(data: InsertOpportunityDisposition): Promise<OpportunityDisposition>;
  updateOpportunityDisposition(id: string, data: Partial<InsertOpportunityDisposition>): Promise<OpportunityDisposition | undefined>;
  getOpportunityActivitiesByOpportunity(opportunityId: string): Promise<OpportunityActivity[]>;
  applyOpportunityDisposition(input: ApplyOpportunityDispositionInput): Promise<Opportunity | undefined>;
  getOpportunityCategories(includeInactive?: boolean): Promise<OpportunityCategory[]>;
  updateOpportunityCategory(id: string, data: OpportunityCategoryUpdateInput): Promise<OpportunityCategory | undefined>;
  getZones(includeInactive?: boolean): Promise<Zone[]>;
  createZone(data: ZoneInput): Promise<Zone>;
  updateZone(id: string, data: ZoneUpdateInput): Promise<Zone | undefined>;
  deleteZone(id: string): Promise<boolean>;
  getOpportunityAssignmentRules(includeInactive?: boolean): Promise<OpportunityAssignmentRule[]>;
  createOpportunityAssignmentRule(data: OpportunityAssignmentRuleInput): Promise<OpportunityAssignmentRule>;
  updateOpportunityAssignmentRule(id: string, data: OpportunityAssignmentRuleUpdateInput): Promise<OpportunityAssignmentRule | undefined>;
  deleteOpportunityAssignmentRule(id: string): Promise<boolean>;
  reorderOpportunityAssignmentRules(ids: string[]): Promise<OpportunityAssignmentRule[]>;

  getAgreementCancellationPolicies(includeInactive?: boolean): Promise<AgreementCancellationPolicy[]>;
  getAgreementCancellationPolicy(id: string): Promise<AgreementCancellationPolicy | undefined>;
  createAgreementCancellationPolicy(data: InsertAgreementCancellationPolicy): Promise<AgreementCancellationPolicy>;
  updateAgreementCancellationPolicy(id: string, data: Partial<InsertAgreementCancellationPolicy>): Promise<AgreementCancellationPolicy | undefined>;

  getBillingPlans(includeInactive?: boolean): Promise<BillingPlan[]>;
  getBillingPlan(id: string): Promise<BillingPlan | undefined>;
  createBillingPlan(data: InsertBillingPlan): Promise<BillingPlan>;
  updateBillingPlan(id: string, data: Partial<InsertBillingPlan>): Promise<BillingPlan | undefined>;
  resolveAgreementBillingPlanSnapshot(agreementId: string): Promise<Record<string, unknown> | null>;

  getAgreementTypes(includeInactive?: boolean): Promise<AgreementTypeWithUsage[]>;
  createAgreementType(data: AgreementTypeInput, actor?: AuditActor | null): Promise<AgreementType>;
  updateAgreementType(id: string, data: AgreementTypeUpdateInput, actor?: AuditActor | null): Promise<AgreementType | undefined>;
  mergeAgreementTypes(sourceId: string, targetId: string, actor?: AuditActor | null): Promise<AgreementTypeMergeResult>;

  // Pass 37 (C5.6): role profiles and the one users write (the profile assignment).
  getRoleProfiles(includeInactive?: boolean): Promise<RoleProfileSummary[]>;
  createRoleProfile(data: RoleProfileInput, context?: RoleProfileWriteContext): Promise<RoleProfileSummary>;
  updateRoleProfile(id: string, data: RoleProfileUpdateInput, context?: RoleProfileWriteContext): Promise<RoleProfileSummary | undefined>;
  cloneRoleProfile(id: string, data: RoleProfileCloneInput, context?: RoleProfileWriteContext): Promise<RoleProfileSummary | undefined>;

  getAgreementTemplates(): Promise<AgreementTemplate[]>;
  getAgreementTemplate(id: string): Promise<AgreementTemplate | undefined>;
  createAgreementTemplate(data: InsertAgreementTemplate, actor?: AuditActor | null): Promise<AgreementTemplate>;
  updateAgreementTemplate(id: string, data: Partial<InsertAgreementTemplate>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<AgreementTemplate | undefined>;

  getAgreementsByLocation(locationId: string): Promise<Agreement[]>;
  getAgreement(id: string): Promise<Agreement | undefined>;
  createAgreementFromTemplate(input: CreateAgreementFromTemplateInput): Promise<Agreement>;
  createAgreement(data: InsertAgreement, actor?: AuditActor): Promise<Agreement>;
  updateAgreement(id: string, data: Partial<InsertAgreement>, actor?: AuditActor, audit?: AuditChangeOptions): Promise<Agreement | undefined>;
  cancelAgreement(input: CancelAgreementInput): Promise<Agreement | undefined>;
  linkAgreementInitialAppointment(input: LinkAgreementInitialAppointmentInput): Promise<Agreement | undefined>;
  generateAgreementServicesForLocation(locationId: string): Promise<GenerateAgreementServicesResult>;

  getAppointments(): Promise<Appointment[]>;
  getAppointmentsByLocation(locationId: string): Promise<Appointment[]>;
  getAppointment(id: string): Promise<Appointment | undefined>;
  // Pass 30 (C4.4): `options` carries the exclusion override and who asks;
  // an EXCLUDED technician is refused (PlacementRefusedError) without it.
  createAppointment(data: InsertAppointment, options?: PlacementOptions): Promise<Appointment>;
  // Pass 28: the actor signs the appointment_composition_changed row a
  // change of the visit's instructions (notes) writes. Pass 30: a change of
  // technician runs the exclusion check and moves the crew's LEAD.
  updateAppointment(id: string, data: Partial<InsertAppointment>, actor?: AuditActor | null, options?: PlacementOptions): Promise<Appointment | undefined>;
  // Pass 27 (C4.2): the one cancel / reschedule path; a status PATCH to
  // CANCELED is refused by updateAppointment.
  dispositionAppointment(input: AppointmentDispositionInput): Promise<AppointmentDispositionResult | undefined>;
  // Pass 28 (C4.3a): the composition of a visit, each one transaction through
  // getLinkedServicesForAppointmentTx and one audit row; the LAST active
  // service is refused (LAST_SERVICE_ON_APPOINTMENT) - the disposition owns
  // taking a visit off the board.
  addServiceToAppointment(input: AddServiceToAppointmentInput): Promise<AppointmentCompositionResult>;
  removeServiceFromAppointment(input: RemoveServiceFromAppointmentInput): Promise<AppointmentCompositionResult>;
  updateAppointmentService(input: UpdateAppointmentServiceInput): Promise<AppointmentCompositionResult>;
  // Pass 28: ONE service cancelled outright, placed or pending, with the
  // disposition's CANCEL semantics for that service.
  cancelService(input: CancelServiceInput): Promise<ServiceCancelResult | undefined>;
  // Pass 29 (C4.3b): the office's review of a service a technician added
  // from the field - the review stamp, one field_service_reviewed row.
  markServiceFieldReviewed(input: FieldReviewServiceInput): Promise<Service | undefined>;
  timeInAppointment(id: string, actor?: AuditActor | null): Promise<Appointment | undefined>;
  timeOutAppointment(id: string, actor?: AuditActor | null): Promise<Appointment | undefined>;
  getTechnicianWork(technicianId: string, date: string): Promise<TechnicianWorkVisit[]>;
  // Pass 30 (C4.4; B14): technician preferences - the location's and its
  // account's rows and the resolve rule; the effective map for the dispatch
  // board; set / clear, one audit row each.
  getLocationTechnicianPreferences(locationId: string): Promise<LocationTechnicianPreferences | undefined>;
  getEffectiveTechnicianPreferences(locationIds: string[]): Promise<Record<string, EffectiveTechnicianPreference[]>>;
  setTechnicianPreference(input: TechnicianPreferenceSetInput): Promise<LocationTechnicianPreferences | undefined>;
  clearTechnicianPreference(input: TechnicianPreferenceClearInput): Promise<LocationTechnicianPreferences | undefined>;
  // Pass 30: the visit's crew (appointment_technicians) - read, add / remove a SUPPORT technician.
  getAppointmentCrew(appointmentId: string): Promise<AppointmentCrew | undefined>;
  // Pass 30b: the board's support cards for a time range.
  getSupportAssignments(from: Date, to: Date): Promise<SupportAssignment[]>;
  addAppointmentCrewMember(input: AppointmentCrewAddInput): Promise<AppointmentCrew | undefined>;
  removeAppointmentCrewMember(input: AppointmentCrewRemoveInput): Promise<AppointmentCrew | undefined>;
  // D6: Price / COA applied / Due today for one visit, per service and summed.
  // Pass 19: with a draft, that service is priced at the draft price (nothing written).
  getVisitBillingSummary(appointmentId: string, draft?: VisitBillingDraftInput | null): Promise<VisitBillingSummary | undefined>;

  getServiceRecords(): Promise<ServiceRecord[]>;
  getServiceRecordsByLocation(locationId: string): Promise<ServiceRecord[]>;
  getServiceRecord(id: string): Promise<ServiceRecord | undefined>;
  createServiceRecord(data: InsertServiceRecord, actor?: AuditActor | null): Promise<ServiceRecord>;
  updateServiceRecord(id: string, input: UpdateServiceRecordInput): Promise<ServiceRecord | undefined>;
  completeService(input: CompleteServiceInput): Promise<CompleteServiceResult | undefined>;
  finalizeServiceRecord(id: string, actor?: AuditActor): Promise<FinalizeServiceRecordResult | undefined>;
  reopenServiceRecord(input: ReopenServiceRecordInput): Promise<ServiceRecord | undefined>;
  getServiceTimeTrackingMode(): Promise<ServiceTimeTrackingMode>;
  // Pass 39 (C5.8): every set* writer below takes the session's actor and
  // records an `app_setting` audit row on the key (nothing on an unchanged
  // save) - see upsertSettingTx.
  setServiceTimeTrackingMode(mode: ServiceTimeTrackingMode, actor?: AuditActor | null): Promise<AppSetting>;
  getAppointmentCancelReasons(): Promise<string[]>;
  setAppointmentCancelReasons(reasons: string[], actor?: AuditActor | null): Promise<AppSetting>;
  getTicketReopenReasons(): Promise<string[]>;
  setTicketReopenReasons(reasons: string[], actor?: AuditActor | null): Promise<AppSetting>;
  getMaterialUnits(): Promise<string[]>;
  setMaterialUnits(units: string[], actor?: AuditActor | null): Promise<AppSetting>;
  getApplicationAreas(): Promise<string[]>;
  setApplicationAreas(areas: string[], actor?: AuditActor | null): Promise<AppSetting>;
  getInvoiceOnFinalizeMode(): Promise<InvoiceOnFinalizeMode>;
  setInvoiceOnFinalizeMode(mode: InvoiceOnFinalizeMode, actor?: AuditActor | null): Promise<AppSetting>;
  // Pass 22 (C3.5; B11): "Attach service report to visit invoices" - one
  // boolean app_settings row (shared/service-report.ts), default off, read
  // by getInvoiceDocumentContext when an invoice PDF is first rendered.
  getAttachServiceReportToInvoices(): Promise<boolean>;
  setAttachServiceReportToInvoices(enabled: boolean, actor?: AuditActor | null): Promise<AppSetting>;
  // Pass 31 (C4.5): Settings -> Dispatch Board - the view interval, the snap
  // interval and the default visible hours (shared/dispatch-board.ts), one
  // app_settings row per value and no seed row: a missing or unrecognised
  // row reads as its default. The write takes a partial, validates the four
  // together and upserts only the values given.
  getDispatchBoardSettings(): Promise<DispatchBoardSettings>;
  setDispatchBoardSettings(patch: Partial<DispatchBoardSettings>, actor?: AuditActor | null): Promise<DispatchBoardSettings>;
  // Pass 34 (C5.2): the org default template a new customer's account-default
  // billing profile is created from - one app_settings row, no seed row
  // (null = none). The write refuses an unknown or inactive template; null
  // deletes the row.
  getBillingDefaults(): Promise<BillingDefaults>;
  setBillingDefaults(next: BillingDefaults, actor?: AuditActor | null): Promise<BillingDefaults>;

  getMaterialProducts(includeInactive?: boolean): Promise<MaterialProduct[]>;
  createMaterialProduct(data: InsertMaterialProduct): Promise<MaterialProduct>;
  updateMaterialProduct(id: string, data: Partial<InsertMaterialProduct>): Promise<MaterialProduct | undefined>;
  getTargetPests(includeInactive?: boolean): Promise<TargetPest[]>;
  createTargetPest(data: InsertTargetPest): Promise<TargetPest>;
  updateTargetPest(id: string, data: Partial<InsertTargetPest>): Promise<TargetPest | undefined>;
  getProductApplications(): Promise<ProductApplication[]>;
  getProductApplicationsByServiceRecord(serviceRecordId: string): Promise<ProductApplication[]>;
  createProductApplication(data: InsertProductApplication): Promise<ProductApplication>;

  getOrganization(): Promise<Organization | undefined>;
  updateOrganizationBranding(data: Partial<InsertOrganization>): Promise<Organization | undefined>;

  getProductionValueEntriesByAgreement(agreementId: string): Promise<ProductionValueEntry[]>;
  getProductionValueEntriesByTechnician(technicianId: string): Promise<ProductionValueEntry[]>;

  getInvoices(): Promise<Invoice[]>;
  getInvoicesByLocation(locationId: string): Promise<Invoice[]>;
  getLocationBalancesByCustomer(customerId: string): Promise<LocationBalanceSummary[]>;
  /** Pass 14 (C2.4): the customer's aging - per location plus the rollup, derived at read time; undefined outside the org. */
  getCustomerAging(customerId: string): Promise<CustomerAging | undefined>;
  /** Pass 14 (C2.4): the org-wide aging report - per customer and per location, the customer read's figures summed. */
  getAgingReport(): Promise<AgingReport>;
  getInvoice(id: string): Promise<Invoice | undefined>;
  getInvoiceLineItems(invoiceId: string): Promise<InvoiceLineItem[]>;
  /** The invoice modal's read (Pass 11a): row + lines + customer / location / visit. Undefined outside the org. */
  getInvoiceDetail(id: string): Promise<InvoiceDetail | undefined>;
  /** Where one visit stands with invoicing (Pass 11b): its non-void invoice through either anchor, and whether every ticket is finalized. Undefined outside the org. */
  getAppointmentInvoiceStatus(appointmentId: string): Promise<AppointmentInvoiceStatus | undefined>;
  getServiceRecordsReadyForBilling(): Promise<ServiceRecord[]>;
  getServiceRecordsReadyForBillingInRange(filters: BatchInvoiceFilters): Promise<ServiceRecord[]>;
  getBatchInvoicePreviewForDateRange(filters: BatchInvoiceFilters): Promise<BatchInvoicePreview>;
  createManualInvoice(input: CreateManualInvoiceInput): Promise<Invoice>;
  generateInvoiceFromServiceRecord(serviceRecordId: string, actor?: AuditActor | null): Promise<Invoice>;
  createDraftInvoiceForAppointment(appointmentId: string, actor?: AuditActor | null): Promise<Invoice>;
  issueInvoice(id: string, input: IssueInvoiceInput): Promise<Invoice | undefined>;
  generateScheduleDrivenInvoice(input: GenerateScheduleDrivenInvoiceInput): Promise<Invoice>;
  batchGenerateInvoicesForDateRange(filters: BatchInvoiceFilters, actor?: AuditActor | null): Promise<BatchGenerateResult>;
  /** The manual Sent stamp ("Mark as sent without emailing"): pins the PDF, stamps sentAt once, audit `invoice_marked_sent` when it stamps. */
  batchSendInvoices(invoiceIds: string[], actor?: AuditActor | null): Promise<Invoice[]>;
  // Pass 46 (C6.3): email delivery - see the block above runSendEmailJob.
  getEmailProviderAccount(): Promise<EmailProviderAccountSummary>;
  setEmailProviderAccount(input: EmailProviderAccountInput, actor?: AuditActor | null): Promise<EmailProviderAccountSummary>;
  disconnectEmailProviderAccount(actor?: AuditActor | null): Promise<EmailProviderAccountSummary>;
  getLocationInvoiceEmailRecipient(locationId: string): Promise<InvoiceEmailRecipient | undefined>;
  getInvoiceEmailOptions(invoiceId: string): Promise<InvoiceEmailOptions | undefined>;
  sendInvoiceEmail(invoiceId: string, input: SendInvoiceEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo>;
  enqueueBatchEmail(input: BatchEmailInput, actor?: AuditActor | null): Promise<BatchEmailEnqueueResult>;
  getBatchEmailProgress(batchKey: string): Promise<BatchEmailProgress | undefined>;
  listEmailMessages(options?: { problemsOnly?: boolean; limit?: number }): Promise<EmailMessageInfo[]>;
  // Pass 47 (C6.3b): a statement and a service report by email - the same row, job and port as an invoice's.
  getStatementEmailOptions(statementId: string): Promise<DocumentEmailOptions | undefined>;
  sendStatementEmail(statementId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo>;
  getServiceReportEmailOptions(serviceRecordId: string): Promise<DocumentEmailOptions | undefined>;
  sendServiceReportEmail(serviceRecordId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo>;
  // Pass 48 (C6.3c): payment receipts and refund notices - two org switches for the automatic ones, and one by hand.
  getPaymentEmailSettings(): Promise<PaymentEmailSettings>;
  setPaymentEmailSettings(patch: Partial<PaymentEmailSettings>, actor?: AuditActor | null): Promise<PaymentEmailSettings>;
  /** Every receipt and refund notice about a location's payments, newest first. */
  getPaymentEmailMessagesByLocation(locationId: string): Promise<EmailMessageInfo[]>;
  getPaymentReceiptEmailOptions(paymentId: string): Promise<DocumentEmailOptions | undefined>;
  sendPaymentReceiptEmail(paymentId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo>;
  getRefundNoticeEmailOptions(refundId: string): Promise<DocumentEmailOptions | undefined>;
  sendRefundNoticeEmail(refundId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo>;
  runSendEmailJob(payload: SendEmailJobPayload, lastAttempt: boolean): Promise<SendEmailJobResult>;
  handleEmailProviderWebhook(providerAccountId: string, rawBody: Buffer, headers: EmailWebhookHeaders): Promise<{ outcome: string }>;
  updateInvoice(id: string, data: Partial<InsertInvoice>, actor?: AuditActor | null): Promise<Invoice | undefined>;
  /** Pass 11b: put a location on an invoice that has none. Refuses a VOID invoice, one that already has a location, and another customer's location. Audit `update`. */
  assignInvoiceLocation(id: string, locationId: string, actor?: AuditActor | null): Promise<Invoice | undefined>;
  voidInvoice(id: string, actor?: AuditActor | null): Promise<Invoice | undefined>;

  // D5 payments ledger. Append-only: payments, applications and credit memos
  // have creates and lifecycle transitions (confirm / void / refund / release,
  // each stamped and audit-logged), never an update or delete of what was
  // recorded. Invoice rollups (amountPaidCents / balanceDueCents / status) are
  // recomputed from the ledger inside every one of these transactions.
  getPaymentsByLocation(locationId: string): Promise<Payment[]>;
  /** What the field collected at one visit (payments.appointmentId) - the review modal's "Collected in the field" list. */
  getPaymentsByAppointment(appointmentId: string): Promise<Payment[]>;
  /** The Payments screen's org-wide list: filters applied in SQL, a capped page with the total, tiles over the whole filtered set, the collector options. */
  listPayments(filters: PaymentListFilters): Promise<PaymentListResult>;
  /** Collections by day / collector / method for an inclusive range of UTC days, pending against confirmed. Derived, nothing stored. */
  getCollectionsReport(range: { receivedFrom: string; receivedTo: string }): Promise<CollectionsReport>;
  getPayment(id: string): Promise<Payment | undefined>;
  recordPayment(input: RecordPaymentInput): Promise<RecordPaymentResult>;
  confirmPayment(id: string, actor?: AuditActor | null): Promise<Payment | undefined>;
  /** Confirm several, each in its own transaction; a refusal is reported per payment, never fatal to the batch. `allowCash` is the route's CONFIRM_CASH_PAYMENT decision. */
  confirmPayments(paymentIds: string[], input: { actor?: AuditActor | null; allowCash: boolean }): Promise<BatchConfirmResult>;
  voidPayment(id: string, reason: string, actor?: AuditActor | null): Promise<Payment | undefined>;
  /** Pass 45 (C6.2e): refund all or PART of a payment - a card through the provider, cash / check / other as a record. Each refund is its own payment_refunds row. */
  refundPayment(id: string, input: RefundPaymentInput, actor?: AuditActor | null): Promise<Payment | undefined>;
  /** What the Refund dialog opens with: how much is refundable, how much of it is unapplied, and the applications a larger refund is taken from. */
  getPaymentRefundOptions(id: string): Promise<PaymentRefundOptions | undefined>;
  /** The completed refunds of a location's payments, newest first - listed under each payment's row. */
  getPaymentRefundsByLocation(locationId: string): Promise<PaymentRefundInfo[]>;
  applyPayment(paymentId: string, input: ApplyLedgerSourceInput): Promise<{ application: PaymentApplication; invoice: Invoice } | undefined>;
  releasePaymentApplication(input: ReleaseApplicationInput): Promise<{ application: PaymentApplication; invoice: Invoice } | undefined>;
  getCreditMemosByLocation(locationId: string): Promise<CreditMemo[]>;
  getCreditMemo(id: string): Promise<CreditMemo | undefined>;
  issueCreditMemo(input: IssueCreditMemoInput): Promise<IssueCreditMemoResult>;
  voidCreditMemo(id: string, reason: string, actor?: AuditActor | null): Promise<CreditMemo | undefined>;
  applyCreditMemo(creditMemoId: string, input: ApplyLedgerSourceInput): Promise<{ application: CreditApplication; invoice: Invoice } | undefined>;
  releaseCreditApplication(input: ReleaseApplicationInput): Promise<{ application: CreditApplication; invoice: Invoice } | undefined>;
  getInvoiceLedger(invoiceId: string): Promise<InvoiceLedger | undefined>;
  getLocationLedgerSummary(locationId: string): Promise<LocationLedgerSummary>;
  // D4's "Apply $X location balance to this invoice?" - the numbers, then the act.
  getInvoiceLocationBalance(invoiceId: string): Promise<InvoiceLocationBalance | undefined>;
  applyLocationBalanceToInvoice(invoiceId: string, actor?: AuditActor | null): Promise<ApplyLocationBalanceResult | undefined>;
  // D4: the agreement's initial charge as a real issued receivable. Fires at
  // creation when the amount resolves; this is the explicit path for an
  // agreement created before Pass 6 or one whose price was set later.
  issueInitialChargeInvoice(agreementId: string, actor?: AuditActor | null): Promise<Invoice | undefined>;
  getAgreementInitialChargeStatus(agreementId: string): Promise<AgreementInitialChargeStatus | undefined>;
  getInitialChargeDueForAgreement(agreementId: string): Promise<InitialChargeDue | null | undefined>;
  getInitialChargeDueForAppointment(appointmentId: string): Promise<InitialChargeDue | null | undefined>;

  getInvoiceDocumentContext(invoiceId: string): Promise<InvoiceDocumentContext | undefined>;
  getOrCreateInvoiceDocument(invoiceId: string): Promise<Document | undefined>;
  getDocument(id: string): Promise<Document | undefined>;

  // Service report (PLAN_ROADMAP_V2.md C3.5, Pass 22; canon §12). The invoice
  // document's shape: the context from the ticket as it stands, one stored
  // `documents` row of kind SERVICE_REPORT per ticket rendered on the first
  // request and retired when the ticket's content is written again, and a
  // render-only preview of an unposted ticket. Undefined outside the org.
  getServiceReportDocumentContext(serviceRecordId: string): Promise<ServiceReportDocumentContext | undefined>;
  getOrCreateServiceReportDocument(serviceRecordId: string): Promise<ServiceReportDocumentResult | undefined>;
  renderServiceReportPreview(input: ServiceReportPreviewInput): Promise<ServiceReportPreviewResult | undefined>;

  // Statements (PLAN_ROADMAP_V2.md C2.5, Pass 15). Each generate renders the
  // document and stores one `documents` row of kind STATEMENT - on request
  // only, one row per generation, never re-rendered in place - and answers
  // the row's info plus the figures it printed. Undefined outside the org.
  /** A location's period roll-up: opening balance, the period's lines, closing balance, the aging strip as of the period's end. */
  generateLocationStatement(locationId: string, period: StatementPeriod, actor?: AuditActor | null): Promise<StatementGenerateResult<LocationStatement> | undefined>;
  /** The same across every location of the customer (the property-manager case), one section per location and a rollup. */
  generateAccountStatement(customerId: string, period: StatementPeriod, actor?: AuditActor | null): Promise<StatementGenerateResult<AccountStatement> | undefined>;
  /** The paid-in-full / zero-balance letter with the location's agreements. Throws StatementRefusedError when the location still owes something. */
  generateZeroBalanceLetter(locationId: string, actor?: AuditActor | null): Promise<StatementGenerateResult<ZeroBalanceLetter> | undefined>;
  /** The location's own statements and letters, newest first. */
  listStatementsByLocation(locationId: string): Promise<StatementInfo[]>;
  /** Every statement for the customer - account-wide and per location - newest first. */
  listStatementsByCustomer(customerId: string): Promise<StatementInfo[]>;
  getStatement(id: string): Promise<StatementInfo | undefined>;
  /** The stored row with its bytes; undefined for an id that is not a STATEMENT document of the org. */
  getStatementDocument(id: string): Promise<Document | undefined>;

  getTaxRates(includeInactive?: boolean): Promise<TaxRate[]>;
  createTaxRate(data: InsertTaxRate): Promise<TaxRate>;
  updateTaxRate(id: string, data: Partial<InsertTaxRate>): Promise<TaxRate | undefined>;
  getTaxRules(includeInactive?: boolean): Promise<TaxRule[]>;
  createTaxRule(data: InsertTaxRule): Promise<TaxRule>;
  updateTaxRule(id: string, data: Partial<InsertTaxRule>): Promise<TaxRule | undefined>;
  getTaxExemptionCertificates(accountId: string): Promise<TaxExemptionCertificate[]>;
  createTaxExemptionCertificate(data: InsertTaxExemptionCertificate): Promise<TaxExemptionCertificate>;

  getCommunications(customerId: string): Promise<Communication[]>;
  getCommunicationsByLocation(locationId: string): Promise<Communication[]>;
  getAllCommunications(): Promise<Communication[]>;
  createCommunication(data: InsertCommunication): Promise<Communication>;

  getLocationScopedCounts(locationId: string): Promise<{ contacts: number; appointments: number; agreements: number; services: number; invoices: number; communications: number; opportunities: number }>;

  // Append-only by decision (D7): three reads and no write on this interface -
  // every row is written inside a storage method's transaction by the
  // private recordAuditLogTx (canon §17); deliberately no update or delete
  // counterpart here or on any route. (The public recordAuditLog that sat
  // here had no caller and left in Pass 32.) Pass 33 (C5.1b): the
  // per-customer rollup, and Revert - which writes nothing to the table
  // itself: it replays the source row's before through the entity's own
  // update method, and that method writes the `reverted` row.
  getAuditLogsForEntity(entityType: string, entityId: string | null, limit?: number): Promise<AuditLog[]>;
  getAuditLogsForLocation(locationId: string, limit?: number): Promise<AuditLog[]>;
  getAuditLogsForCustomer(customerId: string, limit?: number): Promise<AuditLogWithLocation[]>;
  planAuditLogRevert(auditLogId: string): Promise<AuditLogRevertPlan>;
  revertAuditLogEntry(input: RevertAuditLogInput): Promise<AuditLogRevertResult>;
}

function clampAuditLogLimit(limit: number | undefined): number {
  if (!limit || !Number.isFinite(limit) || limit <= 0) {
    return AUDIT_LOG_DEFAULT_LIMIT;
  }

  return Math.min(Math.floor(limit), AUDIT_LOG_MAX_LIMIT);
}

function normalizeDateOnly(value: string | Date | null | undefined): string | null {
  if (!value) {
    return null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    return trimmed.slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}

function calculateDurationMinutes(start: Date | string | null | undefined, end: Date | string | null | undefined): number | null {
  if (!start || !end) return null;
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return null;
  return Math.max(Math.round((endMs - startMs) / 60000), 0);
}

function normalizeServiceTimeTrackingMode(value: string | null | undefined): ServiceTimeTrackingMode {
  if (value === "PROMPT_FOR_TIMEOUT" || value === "MANUAL_TIMEOUT" || value === "AUTO_TIMEOUT_ON_TICKET_POST") {
    return value;
  }
  return "AUTO_TIMEOUT_ON_TICKET_POST";
}

function normalizeAppointmentCancelReasons(value: string | null | undefined): string[] {
  if (!value) return DEFAULT_APPOINTMENT_CANCEL_REASONS;

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      const reasons = parsed
        .map((reason) => String(reason || "").trim())
        .filter(Boolean);
      return reasons.length ? Array.from(new Set(reasons)) : DEFAULT_APPOINTMENT_CANCEL_REASONS;
    }
  } catch {
    const reasons = value
      .split(/\r?\n|,/)
      .map((reason) => reason.trim())
      .filter(Boolean);
    return reasons.length ? Array.from(new Set(reasons)) : DEFAULT_APPOINTMENT_CANCEL_REASONS;
  }

  return DEFAULT_APPOINTMENT_CANCEL_REASONS;
}

// addDays / advanceAgreementDate / computeExpectedServiceCount moved to
// shared/agreement-schedule.ts in Pass 7 (imported and re-exported at the
// top of this file) so the client's billing-plan pill and the nightly run
// share one calendar arithmetic.

function computeDueDateFromInvoiceTerms(invoiceTerms: string | null): Date | null {
  const days: Record<string, number> = {
    DUE_ON_RECEIPT: 0,
    NET_15: 15,
    NET_30: 30,
    NET_60: 60,
  };
  if (!invoiceTerms || !(invoiceTerms in days)) {
    return null;
  }

  return addDaysToDate(new Date(), days[invoiceTerms]);
}

function addDaysToDate(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function resolveAgreementStartDateFromValues(
  dateOnly: string,
  termUnit: string,
  termInterval: number,
  recurrenceUnit: string,
  recurrenceInterval: number,
) {
  return {
    startDate: dateOnly,
    renewalDate: advanceAgreementDate(dateOnly, termUnit, termInterval),
    nextServiceDate: advanceAgreementDate(dateOnly, recurrenceUnit, recurrenceInterval),
  };
}

// Pass 12 (PLAN_ROADMAP_V2.md C2.2): every agreement carries a Billing Plan.
// The column is NOT NULL and the route's zod refuses null and "", so this is
// the last line of defence for any other caller - a refusal with a reason
// rather than a constraint violation.
function requireBillingPlanId(value: string | null | undefined): string {
  if (!value) {
    throw new Error("A Billing Plan is required on every agreement");
  }
  return value;
}

// Pass 25: the two taxonomy columns every opportunity insert carries, decided
// from its source in one place (shared/opportunities.ts) for the runtime
// writers and the backfill alike.
function opportunityTaxonomyColumns(source: string, hasAgreement: boolean): { categoryKey: string; workType: OpportunityWorkType } {
  const taxonomy = taxonomyForSource(source, hasAgreement);
  return { categoryKey: taxonomy.categoryKey, workType: taxonomy.workType };
}

// Pass 28: what an audit row records of one service - the fields a
// disposition, a composition change or a cancel can move, never the whole
// row. Read by appointmentAuditSnapshot below and by service_cancelled.
// Pass 32 (C5.1a): and by the service's own created / update / status_changed
// / deleted rows, so it grew the fields those can move - where the service
// is, where it came from, the agreement cycle it was generated for, its
// scheduling mode and time window, the callback link.
function serviceAuditSnapshot(service: Service) {
  return {
    id: service.id,
    status: service.status,
    customerId: service.customerId,
    locationId: service.locationId,
    appointmentId: service.appointmentId,
    lastAppointmentId: service.lastAppointmentId,
    assignedTechnicianId: service.assignedTechnicianId,
    agreementId: service.agreementId,
    serviceTypeId: service.serviceTypeId,
    source: service.source,
    workKind: service.workKind,
    answersServiceId: service.answersServiceId,
    expectedDurationMinutes: service.expectedDurationMinutes,
    priceCents: service.priceCents,
    dueDate: service.dueDate,
    generatedForDate: service.generatedForDate,
    serviceWindowStart: service.serviceWindowStart,
    serviceWindowEnd: service.serviceWindowEnd,
    timeWindow: service.timeWindow,
    schedulingMode: service.schedulingMode,
    notes: service.notes,
    // Pass 29: the field-add stamp and the office's review, so an ADD from
    // the field and a later review both diff.
    addedInFieldByUserId: service.addedInFieldByUserId,
    fieldReviewedAt: service.fieldReviewedAt,
    fieldReviewedByUserId: service.fieldReviewedByUserId,
    fieldReviewedByLabel: service.fieldReviewedByLabel,
  };
}

// Pass 32: the two kind fields work_kind_changed records on its own, taken
// out of a service `update` written in the same request so they are not
// diffed twice.
function serviceAuditSnapshotWithoutKind(service: Service): Record<string, unknown> {
  const snapshot: Record<string, unknown> = { ...serviceAuditSnapshot(service) };
  delete snapshot.workKind;
  delete snapshot.answersServiceId;
  return snapshot;
}

// Pass 29: what field_service_reviewed records - the four field columns.
function fieldReviewSnapshot(service: Service) {
  return {
    addedInFieldByUserId: service.addedInFieldByUserId,
    fieldReviewedAt: service.fieldReviewedAt,
    fieldReviewedByUserId: service.fieldReviewedByUserId,
    fieldReviewedByLabel: service.fieldReviewedByLabel,
  };
}

// Pass 27: what a disposition's audit row records of the appointment and its
// services - the fields the disposition can change rather than the whole
// rows, so the History tab's diff reads as status / reason / flag / services.
// Pass 28 (decision 4): plus the visit's instructions (notes), its planned
// end (scheduledEndDate) and each service's type, duration and kind, so a
// composition change (appointment_composition_changed) diffs too.
// Pass 32 (C5.1a): the row part on its own, for the status rows a time-in,
// a post, a finalization or a reopen write without re-reading the services -
// and grown by what the generic rows can move: where the visit is and came
// from, its technician's time stamps, the locks.
function appointmentRowAuditSnapshot(appointment: Appointment) {
  return {
    status: appointment.status,
    customerId: appointment.customerId,
    locationId: appointment.locationId,
    agreementId: appointment.agreementId,
    source: appointment.source,
    assignedTechnicianId: appointment.assignedTechnicianId,
    serviceId: appointment.serviceId,
    serviceTypeId: appointment.serviceTypeId,
    generatedForDate: appointment.generatedForDate,
    scheduledDate: appointment.scheduledDate,
    scheduledEndDate: appointment.scheduledEndDate,
    timeInAt: appointment.timeInAt,
    timeOutAt: appointment.timeOutAt,
    durationMinutes: appointment.durationMinutes,
    lockTime: appointment.lockTime,
    lockTechnician: appointment.lockTechnician,
    assignedTo: appointment.assignedTo,
    notes: appointment.notes,
    cancelReason: appointment.cancelReason,
    cancelNotes: appointment.cancelNotes,
    cancelRequestedAt: appointment.cancelRequestedAt,
    cancelRequestedByLabel: appointment.cancelRequestedByLabel,
    rescheduleRequested: appointment.rescheduleRequested,
    rescheduleRequestedAt: appointment.rescheduleRequestedAt,
  };
}

// Services are sorted by id so the before and after lists line up.
function appointmentAuditSnapshot(appointment: Appointment, linkedServices: Service[]) {
  return {
    ...appointmentRowAuditSnapshot(appointment),
    services: [...linkedServices]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map(serviceAuditSnapshot),
  };
}

// A user-typed term as a LIKE / ILIKE fragment: the wildcards and the escape
// character are literal (Postgres's default escape is the backslash).
function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export class DatabaseStorage implements IStorage {
  constructor(private readonly orgId: string) {}

  // The one write path into audit_logs (D7, canon §17). Call this from inside
  // the same db.transaction() as the mutation being recorded, passing that
  // `tx`: an audit row that outlived a rolled-back payment would be worse
  // than no row, and a mutation that committed without its row is the gap D7
  // exists to close. Every mutation here is transactional, so there is no
  // public, out-of-transaction form (the unused one left in Pass 32).
  //
  // `actor` comes from the session (routes.ts getAuditActor), never from the
  // request body - no route trusts a client-supplied actor. A system-driven
  // write passes SYSTEM_AUDIT_ACTOR explicitly (userId null, "System");
  // don't invent a placeholder user for it. A null label renders as "System"
  // on the History tab either way.
  private async recordAuditLogTx(tx: AuditLogWriter, entry: AuditLogEntry): Promise<string> {
    const [row] = await tx.insert(auditLogs).values({
      orgId: this.orgId,
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      userId: entry.actor?.userId || null,
      actorLabel: entry.actor?.actorLabel || null,
      beforeJson: entry.before ?? null,
      afterJson: entry.after ?? null,
    }).returning({ id: auditLogs.id });
    return row.id;
  }

  // Pass 32 (C5.1a): the three generic rows every entity in D7's follow-up
  // list writes. A create records the row it made (no before); a change
  // records the row before and after, and only when something the History
  // tab's diff would show moved (shared/audit.ts auditChangeAction - the
  // diff's own ignore list, so a save that changed nothing writes nothing
  // and an edit's row never reads "no field-level differences"), as
  // `status_changed` when `status` moved and `update` otherwise; a delete
  // records the row it removed (no after). Snapshots are whole rows for the
  // simple entities and the curated serviceAuditSnapshot /
  // appointmentAuditSnapshot for the two scheduling entities.
  private async auditCreatedTx(tx: AuditLogWriter, entityType: AuditEntityType, entityId: string, after: unknown, actor: AuditActor | null | undefined): Promise<void> {
    await this.recordAuditLogTx(tx, { entityType, entityId, action: "created", actor: actor ?? null, after });
  }

  // Pass 33 (C5.1b): with `options` (a revert) the row is written as
  // `reverted`, its after carrying the source row under AUDIT_REVERTED_MARKER,
  // after the fields being put back are checked against the row this update
  // replaced - inside the caller's transaction, so a concurrent edit rolls
  // the revert back as 409 HISTORY_STALE rather than overwriting it.
  private async auditChangeTx(tx: AuditLogWriter, entityType: AuditEntityType, entityId: string, before: unknown, after: unknown, actor: AuditActor | null | undefined, options?: AuditChangeOptions): Promise<boolean> {
    if (options?.expectFields) {
      const drift = auditSnapshotDrift(options.expectFields, before);
      if (drift.length) {
        throw new HistoryRevertError(409, HISTORY_REVERT_CODES.STALE, `The record changed while the revert ran (${drift.join(", ")}). Revert the newer change first.`, before, drift);
      }
    }
    const generic = auditChangeAction(before, after);
    if (!generic) return false;
    const action: AuditAction = options?.action ?? generic;
    const snapshot = options?.action === "reverted" && options.reverted && typeof after === "object" && after !== null && !Array.isArray(after)
      ? { ...(after as Record<string, unknown>), [AUDIT_REVERTED_MARKER]: options.reverted }
      : after;
    await this.recordAuditLogTx(tx, { entityType, entityId, action, actor: actor ?? null, before, after: snapshot });
    return true;
  }

  private async auditDeletedTx(tx: AuditLogWriter, entityType: AuditEntityType, entityId: string, before: unknown, actor: AuditActor | null | undefined): Promise<void> {
    await this.recordAuditLogTx(tx, { entityType, entityId, action: "deleted", actor: actor ?? null, before });
  }

  // Pass 32: an agreement's row for the log - the whole row plus the sold-by
  // user's name, so the History tab reads a sale-credit change as people
  // (Pass 12's { soldByUserId, soldBy } shape, now inside the one row an
  // agreement write produces).
  private async agreementAuditSnapshotTx(reader: Pick<typeof db, "select">, agreement: Agreement) {
    // Pass 42: the agreement's card named as the office reads it, beside the
    // id (display fields only - never a provider id).
    let paymentMethod: string | null = null;
    if (agreement.paymentMethodId) {
      const [card] = await reader.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, agreement.paymentMethodId)));
      paymentMethod = card ? describeStoredPaymentMethod(summarizeStoredPaymentMethod(card)) : null;
    }
    return { ...agreement, soldBy: await this.describeUserTx(reader, agreement.soldByUserId), paymentMethod };
  }

  // Pass 42 (C6.2b; FB-023): the agreement's card pointer names an ACTIVE
  // card of the agreement location's account - the billing profile pointer's
  // rule (assertBillingProfileRulesTx), refused before the foreign key could
  // make an unknown id a 500 and before an agreement could charge a card its
  // customer never gave.
  private async assertAgreementPaymentMethodTx(reader: DbReader, locationId: string, paymentMethodId: string | null | undefined): Promise<void> {
    if (!paymentMethodId) {
      return;
    }
    const [location] = await reader.select({ accountId: locations.accountId }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    const [method] = await reader
      .select({ accountId: paymentMethods.accountId, status: paymentMethods.status })
      .from(paymentMethods)
      .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, paymentMethodId)));
    if (!location?.accountId || !method || method.accountId !== location.accountId || method.status !== "active") {
      throw new AgreementPaymentMethodError("The card is not an active card on file for this agreement's account");
    }
  }

  // Every audit row for one entity, newest first. `createdAt` defaults to
  // now(), which in Postgres is transaction-start time - two rows written in
  // one transaction share a timestamp exactly - so id is the tiebreaker that
  // keeps paging and rendering order stable.
  // Pass 39 (C5.8): with no entityId, every row of the type, org-wide - the
  // Settings page's "Recent settings changes" reads entityType=app_setting
  // alone (the one org-wide entity with more than a handful of ids).
  async getAuditLogsForEntity(entityType: string, entityId: string | null, limit?: number): Promise<AuditLog[]> {
    return db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.orgId, this.orgId), eq(auditLogs.entityType, entityType), entityId ? eq(auditLogs.entityId, entityId) : undefined))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(clampAuditLogLimit(limit));
  }

  // Pass 33 (C5.1b): the per-location refs the two History reads share - every
  // record anchored to one of the given locations, each ref carrying its
  // location. Collected as ids rather than joined, because audit_logs.entity_id
  // is plain text with no FK - the entity type is what gives it meaning.
  // Extend this list rather than adding a second rollup query.
  private async collectLocationAuditRefs(locationIds: string[]): Promise<AuditRef[]> {
    if (!locationIds.length) return [];
    const refs: AuditRef[] = [];
    const push = (entityType: AuditEntityType, rows: Array<{ id: string; locationId: string | null }>) => {
      for (const row of rows) refs.push({ entityType, entityId: row.id, locationId: row.locationId });
    };
    // Pass 32: the locations' contacts.
    push("contact", await db.select({ id: contacts.id, locationId: contacts.locationId }).from(contacts).where(and(eq(contacts.orgId, this.orgId), inArray(contacts.locationId, locationIds))));
    // Invoices anchored to the location (D1).
    push("invoice", await db.select({ id: invoices.id, locationId: invoices.locationId }).from(invoices).where(and(eq(invoices.orgId, this.orgId), inArray(invoices.locationId, locationIds))));
    // Service tickets, for the D3 review flag (prefinalization_issue_override)
    // and, since Pass 8, ticket_reopened.
    push("service_record", await db.select({ id: serviceRecords.id, locationId: serviceRecords.locationId }).from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.locationId, locationIds))));
    // Services, for the field price override (price_overridden) - the price
    // lives on the Service, not the ticket - and Pass 32's rows.
    push("service", await db.select({ id: services.id, locationId: services.locationId }).from(services).where(and(eq(services.orgId, this.orgId), inArray(services.locationId, locationIds))));
    // The ledger (D5): payments and credit memos live at the location.
    push("payment", await db.select({ id: payments.id, locationId: payments.locationId }).from(payments).where(and(eq(payments.orgId, this.orgId), inArray(payments.locationId, locationIds))));
    push("credit_memo", await db.select({ id: creditMemos.id, locationId: creditMemos.locationId }).from(creditMemos).where(and(eq(creditMemos.orgId, this.orgId), inArray(creditMemos.locationId, locationIds))));
    // Agreements (Pass 12's sale credit, Pass 32's rows).
    push("agreement", await db.select({ id: agreements.id, locationId: agreements.locationId }).from(agreements).where(and(eq(agreements.orgId, this.orgId), inArray(agreements.locationId, locationIds))));
    // Opportunities (Pass 25's assignee / category / work-type changes).
    push("opportunity", await db.select({ id: opportunities.id, locationId: opportunities.locationId }).from(opportunities).where(and(eq(opportunities.orgId, this.orgId), inArray(opportunities.locationId, locationIds))));
    // Appointments (Pass 27's dispositions, Pass 32's rows).
    push("appointment", await db.select({ id: appointments.id, locationId: appointments.locationId }).from(appointments).where(and(eq(appointments.orgId, this.orgId), inArray(appointments.locationId, locationIds))));
    return refs;
  }

  // Newest first; `createdAt` is transaction-start time, so id is the
  // tiebreaker that keeps the order stable (as getAuditLogsForEntity).
  private async queryAuditLogsForRefs(refs: AuditRef[], limit: number | undefined): Promise<AuditLog[]> {
    const idsByType = new Map<AuditEntityType, Set<string>>();
    for (const ref of refs) {
      const ids = idsByType.get(ref.entityType) ?? new Set<string>();
      ids.add(ref.entityId);
      idsByType.set(ref.entityType, ids);
    }
    const groups = Array.from(idsByType.entries()).filter(([, ids]) => ids.size > 0);
    if (!groups.length) return [];
    return db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.orgId, this.orgId),
          or(...groups.map(([entityType, ids]) => and(eq(auditLogs.entityType, entityType), inArray(auditLogs.entityId, Array.from(ids))))),
        ),
      )
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(clampAuditLogLimit(limit));
  }

  // What the location screen's History tab renders: the location row plus the
  // legacy customer record that owns it (one profile edit writes both, and
  // Pass 30's account-scoped preferences sit on the customer), plus every
  // record anchored to this location (collectLocationAuditRefs) and, since
  // Pass 32 (C5.1a), the billing profiles that apply to it (its own override
  // and the account's). The org-wide templates (agreement_template,
  // billing_profile_template) have no location and are read by entityType +
  // entityId only. The per-customer rollup is getAuditLogsForCustomer.
  async getAuditLogsForLocation(locationId: string, limit?: number): Promise<AuditLog[]> {
    const [location] = await db
      .select({ customerId: locations.customerId, accountId: locations.accountId })
      .from(locations)
      .where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));

    if (!location) {
      return [];
    }

    // Pass 34 (C5.2): the location's own override rows (any status - a
    // retired override's history is still this location's) and the
    // account's location-less rows (the default), never a sibling location's
    // override - that sits with its own location, on its tab and on the
    // customer-level History (Pass 33). Before this pass every profile of
    // the account rode along here.
    const locationBillingProfiles = await db
      .select({ id: billingProfiles.id, locationId: billingProfiles.locationId })
      .from(billingProfiles)
      .where(and(
        eq(billingProfiles.orgId, this.orgId),
        location.accountId
          ? or(eq(billingProfiles.locationId, locationId), and(eq(billingProfiles.accountId, location.accountId), isNull(billingProfiles.locationId)))
          : eq(billingProfiles.locationId, locationId),
      ));
    // Pass 40 (C6.1): the cards on file, on the profiles' rule - the ones
    // noted against this location and the account's location-less ones.
    const locationPaymentMethods = await db
      .select({ id: paymentMethods.id, locationId: paymentMethods.locationId })
      .from(paymentMethods)
      .where(and(
        eq(paymentMethods.orgId, this.orgId),
        location.accountId
          ? or(eq(paymentMethods.locationId, locationId), and(eq(paymentMethods.accountId, location.accountId), isNull(paymentMethods.locationId)))
          : eq(paymentMethods.locationId, locationId),
      ));

    const refs: AuditRef[] = [
      { entityType: "location", entityId: locationId, locationId },
      { entityType: "customer", entityId: location.customerId, locationId: null },
      ...locationBillingProfiles.map((profile): AuditRef => ({ entityType: "billing_profile", entityId: profile.id, locationId: profile.locationId })),
      ...locationPaymentMethods.map((method): AuditRef => ({ entityType: "payment_method", entityId: method.id, locationId: method.locationId })),
      ...(await this.collectLocationAuditRefs([locationId])),
    ];
    return this.queryAuditLogsForRefs(refs, limit);
  }

  // Pass 33 (C5.1b): the customer screen's History - every location of the
  // customer's account rolled up with the account-level rows, newest first,
  // each row annotated with the location it belongs to (null = the account).
  // Keyed on the ACCOUNT (canon §2: the account groups the locations, and the
  // screen itself lists them by accountId in getCustomerDetailCompat), falling
  // back to locations.customerId only for a legacy customer with no account
  // row yet - none on the dev data, and this read never creates one (a read
  // should not write, unlike the compat read's resolver). Account level: the
  // customer's own rows (its field changes, Pass 30's account-scoped
  // preferences), the account's billing profiles with no location (the
  // default) and any contact with no location; a location's profile override
  // sits with its location. The org templates have no customer and stay out,
  // as on the location tab. The clamp applies (AUDIT_LOG_MAX_LIMIT): the
  // client asks for the maximum and says when it got exactly that many;
  // paging is a later pass.
  async getAuditLogsForCustomer(customerId: string, limit?: number): Promise<AuditLogWithLocation[]> {
    const [customer] = await db.select({ id: customers.id }).from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, customerId)));
    if (!customer) {
      return [];
    }
    const [account] = await db.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.orgId, this.orgId), eq(accounts.legacyCustomerId, customerId)));
    const customerLocations = await db
      .select({ id: locations.id, name: locations.name })
      .from(locations)
      .where(and(eq(locations.orgId, this.orgId), account ? eq(locations.accountId, account.id) : eq(locations.customerId, customerId)));
    const nameById = new Map<string, string>(customerLocations.map((location): [string, string] => [location.id, location.name]));
    const accountContacts = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(and(eq(contacts.orgId, this.orgId), eq(contacts.customerId, customerId), isNull(contacts.locationId)));
    const accountProfiles = account
      ? await db.select({ id: billingProfiles.id, locationId: billingProfiles.locationId }).from(billingProfiles).where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.accountId, account.id)))
      : [];
    // Pass 40 (C6.1): every card of the account - an account-level row
    // unless it was noted against one of the locations.
    const accountPaymentMethods = account
      ? await db.select({ id: paymentMethods.id, locationId: paymentMethods.locationId }).from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.accountId, account.id)))
      : [];

    const refs: AuditRef[] = [
      { entityType: "customer", entityId: customerId, locationId: null },
      ...customerLocations.map((location): AuditRef => ({ entityType: "location", entityId: location.id, locationId: location.id })),
      ...accountContacts.map((contact): AuditRef => ({ entityType: "contact", entityId: contact.id, locationId: null })),
      ...accountProfiles.map((profile): AuditRef => ({ entityType: "billing_profile", entityId: profile.id, locationId: profile.locationId && nameById.has(profile.locationId) ? profile.locationId : null })),
      ...accountPaymentMethods.map((method): AuditRef => ({ entityType: "payment_method", entityId: method.id, locationId: method.locationId && nameById.has(method.locationId) ? method.locationId : null })),
      ...(await this.collectLocationAuditRefs(Array.from(nameById.keys()))),
    ];
    const locationByRef = new Map<string, string | null>(refs.map((ref): [string, string | null] => [`${ref.entityType}:${ref.entityId}`, ref.locationId]));
    const rows = await this.queryAuditLogsForRefs(refs, limit);
    return rows.map((row) => {
      const locationId = locationByRef.get(`${row.entityType}:${row.entityId}`) ?? null;
      return { ...row, locationId, locationName: locationId ? nameById.get(locationId) ?? null : null };
    });
  }

  // Pass 33 (C5.1b; PLAN_BILLING_V1_1.md D7, B21): Revert, in two halves.
  // planAuditLogRevert reads the row and the entity and decides without
  // writing: the pure test (shared/audit.ts describeAuditRevertability), the
  // entity still exists, and the fields the row changed still hold its after
  // values (else 409 HISTORY_STALE naming them and the current row, so the
  // user reverts the newer change first). It builds the payload: before's
  // values for exactly those fields - not the whole row, so an unrelated edit
  // since (someone else's, the billing run's) neither blocks the revert nor
  // is clobbered by it - intersected with what the entity's write path
  // accepts (REVERT_STRIPPED_FIELDS), timestamps back to Dates. The route
  // validates that payload with the entity's own zod schema and applies the
  // PATCH's own permission rule (the agreement's sale credit), then
  // revertAuditLogEntry replays it through the entity's existing update
  // method - which writes ONE row, `reverted` naming the source instead of
  // its generic `update`, after re-checking the fields inside its transaction
  // (AuditChangeOptions). The write path's own refusals pass through
  // unchanged: updateAgreement's CANCELLED, requireBillingPlanId,
  // assertOrgUserTx, the location invariant, the contact's demotions; a plan
  // change on an agreement re-derives billingPlanSnapshot and nextBillingDate
  // as any plan change does, so that one replay is not pure.
  async planAuditLogRevert(auditLogId: string): Promise<AuditLogRevertPlan> {
    const [row] = await db.select().from(auditLogs).where(and(eq(auditLogs.orgId, this.orgId), eq(auditLogs.id, auditLogId)));
    if (!row) {
      throw new HistoryRevertError(404, HISTORY_REVERT_CODES.ROW_NOT_FOUND, "History row not found");
    }
    const verdict = describeAuditRevertability(row);
    if (!verdict.revertable) {
      throw new HistoryRevertError(409, verdict.code, verdict.reason);
    }
    const current = await this.readRevertableEntity(verdict.entityType, row.entityId);
    if (!current) {
      throw new HistoryRevertError(409, HISTORY_REVERT_CODES.ENTITY_GONE, `The ${describeAuditEntityType(verdict.entityType).toLowerCase()} this row describes no longer exists`);
    }
    const before = row.beforeJson as Record<string, unknown>;
    const after = row.afterJson as Record<string, unknown>;
    const stripped = new Set<string>([...REVERT_STRIPPED_FIELDS, ...REVERT_ENTITY_STRIPPED_FIELDS[verdict.entityType]]);
    let fields = verdict.fields.filter((field) => !stripped.has(field));
    if (verdict.entityType === "agreement" && fields.some((field) => AGREEMENT_INITIAL_CHARGE_FIELDS.includes(field))) {
      fields = Array.from(new Set([...fields, ...AGREEMENT_INITIAL_CHARGE_FIELDS.filter((field) => field in before)]));
    }
    if (!fields.length) {
      throw new HistoryRevertError(409, HISTORY_REVERT_CODES.NOTHING_TO_REVERT, "This row changed nothing the record's write path accepts");
    }
    const expectFields: Record<string, unknown> = {};
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      expectFields[field] = after[field] ?? null;
      payload[field] = coerceRevertValue(verdict.entityType, field, before[field] ?? null);
    }
    const drift = auditSnapshotDrift(expectFields, current);
    if (drift.length) {
      throw new HistoryRevertError(409, HISTORY_REVERT_CODES.STALE, `The record has changed since this row (${drift.join(", ")}). Revert the newer change first.`, current, drift);
    }
    return {
      row,
      entityType: verdict.entityType,
      entityId: row.entityId,
      fields,
      payload,
      expectFields,
      current,
      source: { auditLogId: row.id, action: row.action, createdAt: row.createdAt.toISOString(), actorLabel: row.actorLabel ?? null },
    };
  }

  // The entity's row now, org-scoped - the agreement's with its sold-by user
  // named, the shape its audit snapshots have.
  private async readRevertableEntity(entityType: RevertableAuditEntityType, entityId: string): Promise<Record<string, unknown> | undefined> {
    switch (entityType) {
      case "customer": return (await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, entityId))))[0];
      case "location": return (await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, entityId))))[0];
      case "contact": return (await db.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.id, entityId))))[0];
      case "billing_profile": return (await db.select().from(billingProfiles).where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.id, entityId))))[0];
      case "billing_profile_template": return (await db.select().from(billingProfileTemplates).where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.id, entityId))))[0];
      case "agreement_template": return (await db.select().from(agreementTemplates).where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.id, entityId))))[0];
      case "agreement": {
        const [agreement] = await db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, entityId)));
        return agreement ? await this.agreementAuditSnapshotTx(db, agreement) : undefined;
      }
    }
  }

  async revertAuditLogEntry(input: RevertAuditLogInput): Promise<AuditLogRevertResult> {
    const plan = await this.planAuditLogRevert(input.auditLogId);
    const payload = input.payload ?? plan.payload;
    const options: AuditChangeOptions = { action: "reverted", reverted: plan.source, expectFields: plan.expectFields };
    const actor = input.actor ?? null;
    const typed = <T>() => payload as unknown as T;
    let entity: unknown;
    switch (plan.entityType) {
      case "customer": entity = await this.updateCustomer(plan.entityId, typed<Partial<InsertCustomer>>(), actor, options); break;
      case "location": entity = await this.updateLocation(plan.entityId, typed<Partial<InsertLocation>>(), actor, options); break;
      case "contact": entity = await this.updateContact(plan.entityId, typed<Partial<InsertContact>>(), actor, options); break;
      case "billing_profile": entity = await this.updateBillingProfile(plan.entityId, typed<Partial<InsertBillingProfile>>(), actor, options); break;
      case "billing_profile_template": entity = await this.updateBillingProfileTemplate(plan.entityId, typed<Partial<InsertBillingProfileTemplate>>(), actor, options); break;
      case "agreement_template": entity = await this.updateAgreementTemplate(plan.entityId, typed<Partial<InsertAgreementTemplate>>(), actor, options); break;
      case "agreement": entity = await this.updateAgreement(plan.entityId, typed<Partial<InsertAgreement>>(), actor ?? undefined, options); break;
    }
    if (!entity) {
      throw new HistoryRevertError(409, HISTORY_REVERT_CODES.ENTITY_GONE, `The ${describeAuditEntityType(plan.entityType).toLowerCase()} this row describes no longer exists`);
    }
    const [written] = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(and(eq(auditLogs.orgId, this.orgId), eq(auditLogs.entityType, plan.entityType), eq(auditLogs.entityId, plan.entityId), eq(auditLogs.action, "reverted")))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(1);
    return { entityType: plan.entityType, entityId: plan.entityId, entity, source: plan.source, revertedAuditLogId: written?.id ?? null };
  }

  private isPlaceholderLocation(location: { name: string; notes: string | null }) {
    return location.name === PLACEHOLDER_LOCATION_NAME && location.notes === PLACEHOLDER_LOCATION_NOTE;
  }

  private async ensureAccountForLegacyCustomer(legacyCustomerId: string): Promise<Account> {
    const [existing] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.orgId, this.orgId), eq(accounts.legacyCustomerId, legacyCustomerId)));

    if (existing) {
      return existing;
    }

    const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, legacyCustomerId)));
    const [created] = await db
      .insert(accounts)
      .values({
        orgId: this.orgId,
        legacyCustomerId,
        status: customer?.status || "active",
      })
      .returning();
    return created;
  }

  private async resolveAccountIdForLegacyCustomer(legacyCustomerId: string): Promise<string> {
    const account = await this.ensureAccountForLegacyCustomer(legacyCustomerId);
    return account.id;
  }

  private async resolveAccountIdForLocation(locationId: string): Promise<string | null> {
    const [location] = await db.select({ accountId: locations.accountId }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    return location?.accountId ?? null;
  }

  private async getNextNoteRevisionNumber(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    noteId: string,
  ): Promise<number> {
    const existing = await tx.select({ revisionNumber: noteRevisions.revisionNumber }).from(noteRevisions).where(and(eq(noteRevisions.orgId, this.orgId), eq(noteRevisions.noteId, noteId)));
    const currentMax = existing.reduce((max, revision) => Math.max(max, revision.revisionNumber), 0);
    return currentMax + 1;
  }

  // Pass 32 (C5.1a): runs inside the caller's transaction (it used to write
  // through `db` after the caller's commit) and records each location whose
  // primary flag it flipped as that location's `update` row - the whole row
  // before and after - signed by the request that caused it, or by System
  // when the invariant repaired itself with no request behind it. The
  // account's primaryLocationId and status move with it and are not logged
  // on their own: canon has no account history, and the location rows say
  // the same thing.
  private async ensurePrimaryLocationInvariant(tx: DbTransaction, accountId: string, preferredLocationId?: string, actor?: AuditActor | null): Promise<void> {
    const relatedLocations = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.accountId, accountId)));
    if (relatedLocations.length === 0) {
      await tx.update(accounts).set({ primaryLocationId: null, updatedAt: new Date() }).where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, accountId)));
      return;
    }

    let primaryCandidate =
      (preferredLocationId && relatedLocations.find((location) => location.id === preferredLocationId)) ||
      relatedLocations.find((location) => location.isPrimary && !this.isPlaceholderLocation(location)) ||
      relatedLocations.find((location) => location.isPrimary) ||
      relatedLocations.find((location) => !this.isPlaceholderLocation(location)) ||
      relatedLocations[0];

    if (!primaryCandidate) {
      primaryCandidate = relatedLocations[0];
    }

    await tx.update(locations).set({ isPrimary: false }).where(and(eq(locations.orgId, this.orgId), eq(locations.accountId, accountId)));
    await tx.update(locations).set({ isPrimary: true }).where(and(eq(locations.orgId, this.orgId), eq(locations.id, primaryCandidate.id)));
    await tx
      .update(accounts)
      .set({ primaryLocationId: primaryCandidate.id, updatedAt: new Date() })
      .where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, accountId)));

    for (const location of relatedLocations) {
      const isPrimary = location.id === primaryCandidate.id;
      if ((location.isPrimary ?? false) === isPrimary) continue;
      await this.auditChangeTx(tx, "location", location.id, location, { ...location, isPrimary }, actor ?? SYSTEM_AUDIT_ACTOR);
    }
  }

  private normalizeAgreementInsert(data: InsertAgreement, actor?: AuditActor): InsertAgreement {
    const contractUrl = data.contractUrl?.trim() || null;

    return {
      ...data,
      agreementTemplateId: data.agreementTemplateId || null,
      cancellationPolicyId: data.cancellationPolicyId || null,
      cancellationPolicySnapshot: data.cancellationPolicySnapshot ?? null,
      billingPlanId: requireBillingPlanId(data.billingPlanId),
      billingPlanSnapshot: data.billingPlanSnapshot ?? null,
      initialAppointmentId: data.initialAppointmentId || null,
      startDateSource: data.startDateSource || "MANUAL",
      agreementName: data.agreementName.trim(),
      agreementType: data.agreementType?.trim() || null,
      startDate: normalizeDateOnly(data.startDate)!,
      termUnit: data.termUnit || "YEAR",
      termInterval: Math.max(data.termInterval || 1, 1),
      renewalDate: normalizeDateOnly(data.renewalDate),
      nextServiceDate: normalizeDateOnly(data.nextServiceDate)!,
      priceCents: data.priceCents ?? null,
      ...normalizeInitialCharge(data),
      recurrenceUnit: data.recurrenceUnit,
      recurrenceInterval: Math.max(data.recurrenceInterval || 1, 1),
      generationLeadDays: Math.max(data.generationLeadDays || 0, 0),
      serviceWindowDays: data.serviceWindowDays ?? null,
      schedulingMode: data.schedulingMode || "MANUAL",
      serviceTypeId: data.serviceTypeId || null,
      serviceTemplateName: data.serviceTemplateName?.trim() || null,
      defaultDurationMinutes: data.defaultDurationMinutes ?? null,
      serviceInstructions: data.serviceInstructions?.trim() || null,
      contractUrl,
      contractUploadedAt: contractUrl ? data.contractUploadedAt ?? new Date() : null,
      contractSignedAt: data.contractSignedAt ?? null,
      notes: data.notes?.trim() || null,
      cancelledAt: data.cancelledAt ?? null,
      cancellationReason: data.cancellationReason?.trim() || null,
      cancellationNotes: data.cancellationNotes?.trim() || null,
      cancellationEffectiveDate: normalizeDateOnly(data.cancellationEffectiveDate),
      cancellationFeeType: data.cancellationFeeType || null,
      cancellationFeeAmountCents: data.cancellationFeeAmountCents ?? null,
      cancellationOverrideApplied: data.cancellationOverrideApplied ?? false,
      cancellationOverrideReason: data.cancellationOverrideReason?.trim() || null,
      cancellationOverrideByUserId: data.cancellationOverrideByUserId || null,
      cancellationOverrideByLabel: data.cancellationOverrideByLabel?.trim() || null,
      cancellationOverrideAt: data.cancellationOverrideAt ?? null,
      soldByUserId: data.soldByUserId || null,
      paymentMethodId: data.paymentMethodId || null,
      createdByUserId: actor?.userId || data.createdByUserId || null,
      updatedByUserId: actor?.userId || data.updatedByUserId || null,
    };
  }

  private normalizeAgreementUpdate(data: Partial<InsertAgreement>, actor?: AuditActor): Partial<InsertAgreement> {
    const payload: Partial<InsertAgreement> = {
      ...data,
      updatedByUserId: actor?.userId || data.updatedByUserId || null,
    };

    if (data.agreementName !== undefined) payload.agreementName = data.agreementName.trim();
    if (data.agreementTemplateId !== undefined) payload.agreementTemplateId = data.agreementTemplateId || null;
    if (data.cancellationPolicyId !== undefined) payload.cancellationPolicyId = data.cancellationPolicyId || null;
    if (data.cancellationPolicySnapshot !== undefined) payload.cancellationPolicySnapshot = data.cancellationPolicySnapshot ?? null;
    // Pass 12: an agreement cannot be made plan-less. The route's zod refuses
    // null and ""; this refuses any caller that gets past it.
    if (data.billingPlanId !== undefined) payload.billingPlanId = requireBillingPlanId(data.billingPlanId);
    if (data.billingPlanSnapshot !== undefined) payload.billingPlanSnapshot = data.billingPlanSnapshot ?? null;
    if (data.soldByUserId !== undefined) payload.soldByUserId = data.soldByUserId || null;
    if (data.paymentMethodId !== undefined) payload.paymentMethodId = data.paymentMethodId || null;
    if (data.initialAppointmentId !== undefined) payload.initialAppointmentId = data.initialAppointmentId || null;
    if (data.startDateSource !== undefined) payload.startDateSource = data.startDateSource || "MANUAL";
    if (data.agreementType !== undefined) payload.agreementType = data.agreementType?.trim() || null;
    if (data.startDate !== undefined) payload.startDate = normalizeDateOnly(data.startDate as any) as any;
    if (data.termUnit !== undefined) payload.termUnit = data.termUnit || "YEAR";
    if (data.termInterval !== undefined) payload.termInterval = Math.max(data.termInterval || 1, 1);
    if (data.renewalDate !== undefined) payload.renewalDate = normalizeDateOnly(data.renewalDate as any) as any;
    if (data.nextServiceDate !== undefined) payload.nextServiceDate = normalizeDateOnly(data.nextServiceDate as any) as any;
    if (data.recurrenceUnit !== undefined) payload.recurrenceUnit = data.recurrenceUnit || "MONTH";
    if (data.recurrenceInterval !== undefined) payload.recurrenceInterval = Math.max(data.recurrenceInterval || 1, 1);
    if (data.generationLeadDays !== undefined) payload.generationLeadDays = Math.max(data.generationLeadDays || 0, 0);
    if (data.serviceWindowDays !== undefined) payload.serviceWindowDays = data.serviceWindowDays ?? null;
    if (data.schedulingMode !== undefined) payload.schedulingMode = data.schedulingMode || "MANUAL";
    if (data.serviceTypeId !== undefined) payload.serviceTypeId = data.serviceTypeId || null;
    if (data.defaultDurationMinutes !== undefined) payload.defaultDurationMinutes = data.defaultDurationMinutes ?? null;
    if (data.priceCents !== undefined) payload.priceCents = data.priceCents ?? null;
    // The initial charge is one block: its type decides which other fields
    // mean anything, so an update that names the type rewrites all five
    // (the route refuses an amount-only change). Absent type, absent block.
    if (data.initialChargeType !== undefined) Object.assign(payload, normalizeInitialCharge(data));
    if (data.serviceTemplateName !== undefined) payload.serviceTemplateName = data.serviceTemplateName?.trim() || null;
    if (data.serviceInstructions !== undefined) payload.serviceInstructions = data.serviceInstructions?.trim() || null;
    if (data.notes !== undefined) payload.notes = data.notes?.trim() || null;
    if (data.cancelledAt !== undefined) payload.cancelledAt = data.cancelledAt ?? null;
    if (data.cancellationReason !== undefined) payload.cancellationReason = data.cancellationReason?.trim() || null;
    if (data.cancellationNotes !== undefined) payload.cancellationNotes = data.cancellationNotes?.trim() || null;
    if (data.cancellationEffectiveDate !== undefined) payload.cancellationEffectiveDate = normalizeDateOnly(data.cancellationEffectiveDate as any) as any;
    if (data.cancellationFeeType !== undefined) payload.cancellationFeeType = data.cancellationFeeType || null;
    if (data.cancellationFeeAmountCents !== undefined) payload.cancellationFeeAmountCents = data.cancellationFeeAmountCents ?? null;
    if (data.cancellationOverrideApplied !== undefined) payload.cancellationOverrideApplied = data.cancellationOverrideApplied ?? false;
    if (data.cancellationOverrideReason !== undefined) payload.cancellationOverrideReason = data.cancellationOverrideReason?.trim() || null;
    if (data.cancellationOverrideByUserId !== undefined) payload.cancellationOverrideByUserId = data.cancellationOverrideByUserId || null;
    if (data.cancellationOverrideByLabel !== undefined) payload.cancellationOverrideByLabel = data.cancellationOverrideByLabel?.trim() || null;
    if (data.cancellationOverrideAt !== undefined) payload.cancellationOverrideAt = data.cancellationOverrideAt ?? null;
    if (data.contractUrl !== undefined) {
      const contractUrl = data.contractUrl?.trim() || null;
      payload.contractUrl = contractUrl;
      payload.contractUploadedAt = contractUrl ? data.contractUploadedAt ?? new Date() : null;
    }

    return payload;
  }

  private normalizeAgreementTemplateInsert(data: InsertAgreementTemplate): InsertAgreementTemplate {
    return {
      ...data,
      name: data.name.trim(),
      description: data.description?.trim() || null,
      cancellationPolicyId: data.cancellationPolicyId || null,
      defaultAgreementType: data.defaultAgreementType?.trim() || null,
      defaultTermUnit: data.defaultTermUnit || "YEAR",
      defaultTermInterval: Math.max(data.defaultTermInterval || 1, 1),
      defaultRecurrenceUnit: data.defaultRecurrenceUnit,
      defaultRecurrenceInterval: Math.max(data.defaultRecurrenceInterval || 1, 1),
      defaultGenerationLeadDays: Math.max(data.defaultGenerationLeadDays || 0, 0),
      defaultServiceWindowDays: data.defaultServiceWindowDays ?? null,
      defaultSchedulingMode: data.defaultSchedulingMode || "MANUAL",
      defaultServiceTypeId: data.defaultServiceTypeId || null,
      defaultServiceTemplateName: data.defaultServiceTemplateName?.trim() || null,
      defaultDurationMinutes: data.defaultDurationMinutes ?? null,
      defaultPriceCents: data.defaultPriceCents ?? null,
      ...initialChargeToTemplate(initialChargeFromTemplate(data)),
      defaultInstructions: data.defaultInstructions?.trim() || null,
      sortOrder: data.sortOrder ?? null,
      internalCode: data.internalCode?.trim() || null,
      isActive: data.isActive ?? true,
    };
  }

  private normalizeAgreementTemplateUpdate(data: Partial<InsertAgreementTemplate>): Partial<InsertAgreementTemplate> {
    const payload: Partial<InsertAgreementTemplate> = { ...data };
    if (data.name !== undefined) payload.name = data.name.trim();
    if (data.description !== undefined) payload.description = data.description?.trim() || null;
    if (data.cancellationPolicyId !== undefined) payload.cancellationPolicyId = data.cancellationPolicyId || null;
    if (data.defaultAgreementType !== undefined) payload.defaultAgreementType = data.defaultAgreementType?.trim() || null;
    if (data.defaultTermUnit !== undefined) payload.defaultTermUnit = data.defaultTermUnit || "YEAR";
    if (data.defaultTermInterval !== undefined) payload.defaultTermInterval = Math.max(data.defaultTermInterval || 1, 1);
    if (data.defaultRecurrenceUnit !== undefined) payload.defaultRecurrenceUnit = data.defaultRecurrenceUnit || "MONTH";
    if (data.defaultRecurrenceInterval !== undefined) payload.defaultRecurrenceInterval = Math.max(data.defaultRecurrenceInterval || 1, 1);
    if (data.defaultGenerationLeadDays !== undefined) payload.defaultGenerationLeadDays = Math.max(data.defaultGenerationLeadDays || 0, 0);
    if (data.defaultServiceWindowDays !== undefined) payload.defaultServiceWindowDays = data.defaultServiceWindowDays ?? null;
    if (data.defaultSchedulingMode !== undefined) payload.defaultSchedulingMode = data.defaultSchedulingMode || "MANUAL";
    if (data.defaultServiceTypeId !== undefined) payload.defaultServiceTypeId = data.defaultServiceTypeId || null;
    if (data.defaultServiceTemplateName !== undefined) payload.defaultServiceTemplateName = data.defaultServiceTemplateName?.trim() || null;
    if (data.defaultDurationMinutes !== undefined) payload.defaultDurationMinutes = data.defaultDurationMinutes ?? null;
    if (data.defaultPriceCents !== undefined) payload.defaultPriceCents = data.defaultPriceCents ?? null;
    // Same one-block rule as normalizeAgreementUpdate.
    if (data.defaultInitialChargeType !== undefined) Object.assign(payload, initialChargeToTemplate(initialChargeFromTemplate(data)));
    if (data.defaultInstructions !== undefined) payload.defaultInstructions = data.defaultInstructions?.trim() || null;
    if (data.internalCode !== undefined) payload.internalCode = data.internalCode?.trim() || null;
    return payload;
  }

  private normalizeAgreementCancellationPolicyInsert(data: InsertAgreementCancellationPolicy): InsertAgreementCancellationPolicy {
    return {
      ...data,
      name: data.name.trim(),
      description: data.description?.trim() || null,
      isActive: data.isActive ?? true,
      cancellationFeeType: data.cancellationFeeType || "NONE",
      cancellationFeeAmountCents: data.cancellationFeeType === "NONE" ? null : data.cancellationFeeAmountCents ?? null,
      noticeDays: Math.max(data.noticeDays || 0, 0),
      effectiveDateMode: data.effectiveDateMode || "IMMEDIATE",
      cancelPendingServicesDefault: data.cancelPendingServicesDefault ?? true,
      cancelScheduledAppointmentsDefault: data.cancelScheduledAppointmentsDefault ?? false,
      closeOpenOpportunitiesDefault: data.closeOpenOpportunitiesDefault ?? false,
      createRetentionOpportunityDefault: data.createRetentionOpportunityDefault ?? false,
      defaultRetentionFollowUpDays: data.defaultRetentionFollowUpDays ?? null,
      allowManagerOverride: data.allowManagerOverride ?? false,
      requiresOverrideReason: data.requiresOverrideReason ?? false,
      termsSummary: data.termsSummary?.trim() || null,
    };
  }

  private normalizeAgreementCancellationPolicyUpdate(data: Partial<InsertAgreementCancellationPolicy>): Partial<InsertAgreementCancellationPolicy> {
    const payload: Partial<InsertAgreementCancellationPolicy> = { ...data };
    if (data.name !== undefined) payload.name = data.name.trim();
    if (data.description !== undefined) payload.description = data.description?.trim() || null;
    if (data.cancellationFeeType !== undefined) payload.cancellationFeeType = data.cancellationFeeType || "NONE";
    if (data.cancellationFeeAmountCents !== undefined) payload.cancellationFeeAmountCents = data.cancellationFeeAmountCents ?? null;
    if (data.cancellationFeeType === "NONE" && data.cancellationFeeAmountCents === undefined) payload.cancellationFeeAmountCents = null;
    if (data.noticeDays !== undefined) payload.noticeDays = Math.max(data.noticeDays || 0, 0);
    if (data.effectiveDateMode !== undefined) payload.effectiveDateMode = data.effectiveDateMode || "IMMEDIATE";
    if (data.defaultRetentionFollowUpDays !== undefined) payload.defaultRetentionFollowUpDays = data.defaultRetentionFollowUpDays ?? null;
    if (data.termsSummary !== undefined) payload.termsSummary = data.termsSummary?.trim() || null;
    return payload;
  }

  private buildCancellationPolicySnapshot(policy?: AgreementCancellationPolicy | null) {
    if (!policy) return null;
    return {
      policyId: policy.id,
      name: policy.name,
      cancellationFeeType: policy.cancellationFeeType,
      cancellationFeeAmountCents: policy.cancellationFeeAmountCents,
      noticeDays: policy.noticeDays,
      effectiveDateMode: policy.effectiveDateMode,
      cancelPendingServicesDefault: policy.cancelPendingServicesDefault,
      cancelScheduledAppointmentsDefault: policy.cancelScheduledAppointmentsDefault,
      closeOpenOpportunitiesDefault: policy.closeOpenOpportunitiesDefault,
      createRetentionOpportunityDefault: policy.createRetentionOpportunityDefault,
      defaultRetentionFollowUpDays: policy.defaultRetentionFollowUpDays,
      allowManagerOverride: policy.allowManagerOverride,
      requiresOverrideReason: policy.requiresOverrideReason,
      termsSummary: policy.termsSummary,
      snapshottedAt: new Date().toISOString(),
    };
  }

  // The terms the customer was sold, frozen at attachment. One builder for
  // every writer - creation, the plan-change path below, and the Pass 12
  // migration in agreement-bootstrap.ts - lives in shared/billing-plan.ts.
  private buildBillingPlanSnapshot(plan?: BillingPlan | null) {
    return buildSharedBillingPlanSnapshot(plan);
  }

  // The nightly run only ever looks at agreements with a nextBillingDate
  // (`isNotNull(agreements.nextBillingDate)` in server/jobs/billing-run.ts),
  // so this arithmetic is the single thing deciding whether a schedule-billed
  // agreement is billed at all. Only schedule-billed plans get a date -
  // everything else, and no plan, bills at the visit instead, via the same
  // isScheduleBilledPlan() predicate invoice generation reads.
  //
  // `initialCharge` is the agreement's charge block, passed only when billing
  // starts on the agreement's own start date (null otherwise). A plan with
  // initialChargeCoversFirstPeriod skips period 1 because the up-front money
  // paid for it - but since D4 moved the charge onto the agreement, the plan
  // flag alone cannot know whether there is one, or whether it even counts
  // toward the price: applying the skip to a charge-less agreement, or to a
  // charge owed on top of the price, would skip a period nobody paid for,
  // silently. initialChargeSkipsFirstPeriod() answers both, and the nightly
  // run reads the same predicate to spread the remaining price over one fewer
  // period, so creation and billing agree on how many periods a term has. A
  // plan attached mid-term never gets the skip (the caller passes null).
  private computeNextBillingDateForPlan(
    plan: BillingPlan | null | undefined,
    anchorDate: string,
    initialCharge: Pick<InitialChargeFields, "initialChargeType" | "initialChargeInAdditionToPrice"> | null,
  ): string | null {
    if (!isScheduleBilledPlan(plan)) {
      return null;
    }

    if (plan!.billingMode === "PREPAID_TERM") {
      return anchorDate;
    }

    return initialCharge && initialChargeSkipsFirstPeriod(plan, initialCharge)
      ? advanceAgreementDate(anchorDate, plan!.intervalUnit ?? "MONTH", plan!.intervalCount ?? 1)
      : anchorDate;
  }

  // Attaching or switching an agreement's Billing Plan has to move
  // nextBillingDate and billingPlanSnapshot with it (clearing one is refused
  // since Pass 12 - every agreement carries a plan). Without this, an
  // agreement edited to add a plan looks correctly configured everywhere in
  // the UI and is never billed by anyone: only the creation path
  // (buildAgreementInsertFromTemplate) ever set nextBillingDate, and the
  // nightly run filters on it. Silently billing nothing is the failure mode
  // isScheduleBilledPlan() exists to prevent, so the update path now resolves
  // the same three fields the creation path does.
  private async resolveBillingPlanChangeTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    existing: Agreement,
    payload: Partial<InsertAgreement>,
  ): Promise<void> {
    const planChanged = payload.billingPlanId !== undefined
      && (payload.billingPlanId || null) !== (existing.billingPlanId ?? null);

    // Agreements already sitting in the state this pass exists to end - a plan
    // attached (through the API, before any selector existed) but no
    // nextBillingDate - are repaired by any edit that reaches here. Without
    // this they are unfixable through the UI: re-picking the plan already on
    // the agreement is not a change, so the branch above would skip it, and
    // the only workaround would be to clear the plan, save, and re-attach it.
    const needsScheduleRepair = !planChanged && !!existing.billingPlanId && !existing.nextBillingDate;
    if (!planChanged && !needsScheduleRepair) {
      return;
    }

    const nextPlanId = planChanged ? (payload.billingPlanId || null) : (existing.billingPlanId ?? null);
    const [plan] = nextPlanId
      ? await tx.select().from(billingPlans).where(and(eq(billingPlans.orgId, this.orgId), eq(billingPlans.id, nextPlanId)))
      : [undefined];
    if (nextPlanId && !plan) {
      throw new Error("Billing plan not found");
    }

    // The snapshot is the terms the customer was SOLD, frozen at attachment -
    // an unrelated edit must never rewrite it, which is the same guarantee
    // resolveAgreementBillingPlanSnapshot() and createSurchargeEntryIfConfigured
    // depend on. So it moves only when the plan itself moves. An explicitly
    // supplied snapshot or date still wins, matching
    // buildAgreementInsertFromTemplate's override-wins/derive-otherwise shape.
    if (planChanged && payload.billingPlanSnapshot === undefined) {
      payload.billingPlanSnapshot = this.buildBillingPlanSnapshot(plan);
    }
    if (payload.nextBillingDate === undefined) {
      payload.nextBillingDate = await this.resolveNextBillingDateForPlanChangeTx(tx, existing, payload, plan);
    }
  }

  // What nextBillingDate becomes when a plan is attached to, or swapped on, an
  // agreement that already exists. Four rules, in order:
  //
  // 1. Not schedule-billed (COD, installment, charge-at-start, or cleared) -
  //    null. The visit is the billing event; a leftover date would bill the
  //    same work a second time from the nightly run.
  // 2. Already on a schedule - keep the existing date. Switching cadence
  //    mid-term re-anchors from the charge already owed, so the new plan's
  //    interval steps forward from there: no period skipped, none billed twice.
  // 3. Never billed on a schedule - anchor on the LATER of the agreement's
  //    start date and today. Anchoring on an elapsed start date would make the
  //    nightly run back-bill one period per night for every period since
  //    signup - a surprise charge nobody authorized. Periods that elapsed
  //    plan-less were billed at the visit (or not at all) and stay that way;
  //    billing history back is a deliberate act, done with a manual invoice.
  // 4. Refuse in the two cases where starting a schedule would bill work twice
  //    or outside the contract: the agreement already carries billing_events
  //    (a schedule that already ran - re-anchoring a PREPAID_TERM plan here
  //    would charge the whole contract price a second time under a new period
  //    key), or the anchor already sits past the term end. Both leave
  //    nextBillingDate null, which the agreement form shows as "not on a
  //    billing schedule" rather than hiding.
  private async resolveNextBillingDateForPlanChangeTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    existing: Agreement,
    payload: Partial<InsertAgreement>,
    plan: BillingPlan | undefined,
  ): Promise<string | null> {
    if (!isScheduleBilledPlan(plan)) {
      return null;
    }
    if (existing.nextBillingDate) {
      return existing.nextBillingDate;
    }

    const startDate = (payload.startDate as string | undefined) || existing.startDate;
    const termUnit = payload.termUnit ?? existing.termUnit;
    const termInterval = payload.termInterval ?? existing.termInterval;
    const today = new Date().toISOString().slice(0, 10);
    const anchorDate = startDate > today ? startDate : today;

    if (anchorDate >= advanceAgreementDate(startDate, termUnit, termInterval)) {
      return null;
    }

    // Schedule events only: the INITIAL_CHARGE event (D4's receivable) is not
    // a schedule that ran, so it must not refuse the schedule from starting.
    const [priorBillingEvent] = await tx
      .select()
      .from(billingEvents)
      .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.agreementId, existing.id), ne(billingEvents.source, "INITIAL_CHARGE")))
      .limit(1);
    if (priorBillingEvent) {
      return null;
    }

    const initialCharge = payload.initialChargeType !== undefined ? normalizeInitialCharge(payload) : existing;
    return this.computeNextBillingDateForPlan(plan, anchorDate, anchorDate === startDate ? initialCharge : null);
  }

  // Pass 38 (C5.7): a technician's name and license for a snapshot, a label
  // or a crew row - read from the users row (a technician is a user). With
  // `technicianOnly` the user must carry a technician status (the writers'
  // check: a preference, a crew row or a ticket names a technician, not any
  // login); without it any user of the org answers (a label for a row that
  // already names them).
  private async technicianProfileTx(
    reader: Pick<typeof db, "select">,
    technicianId: string | null | undefined,
    technicianOnly = false,
  ): Promise<{ id: string; displayName: string; licenseId: string | null; status: string | null } | undefined> {
    if (!technicianId) return undefined;
    const [row] = await reader
      .select({ id: users.id, firstName: users.firstName, lastName: users.lastName, licenseId: users.licenseId, technicianStatus: users.technicianStatus })
      .from(users)
      .where(and(eq(users.orgId, this.orgId), eq(users.id, technicianId), technicianOnly ? isNotNull(users.technicianStatus) : sql`true`));
    if (!row) return undefined;
    return { id: row.id, displayName: userDisplayName(row), licenseId: row.licenseId ?? null, status: row.technicianStatus ?? null };
  }

  private normalizeServiceInsert(data: InsertService): InsertService {
    return {
      ...data,
      appointmentId: data.appointmentId || null,
      agreementId: data.agreementId || null,
      serviceTypeId: data.serviceTypeId || null,
      dueDate: normalizeDateOnly(data.dueDate),
      generatedForDate: normalizeDateOnly(data.generatedForDate),
      serviceWindowStart: normalizeDateOnly(data.serviceWindowStart),
      serviceWindowEnd: normalizeDateOnly(data.serviceWindowEnd),
      timeWindow: data.timeWindow?.trim() || null,
      expectedDurationMinutes: data.expectedDurationMinutes ?? null,
      priceCents: data.priceCents ?? null,
      status: data.status || "PENDING_SCHEDULING",
      assignedTechnicianId: data.assignedTechnicianId || null,
      source: data.source || "MANUAL",
      schedulingMode: data.schedulingMode || null,
      notes: data.notes?.trim() || null,
    };
  }

  private normalizeServiceUpdate(data: Partial<InsertService>): Partial<InsertService> {
    const payload: Partial<InsertService> = { ...data };
    if (data.appointmentId !== undefined) payload.appointmentId = data.appointmentId || null;
    if (data.agreementId !== undefined) payload.agreementId = data.agreementId || null;
    if (data.serviceTypeId !== undefined) payload.serviceTypeId = data.serviceTypeId || null;
    if (data.dueDate !== undefined) payload.dueDate = normalizeDateOnly(data.dueDate as any) as any;
    if (data.generatedForDate !== undefined) payload.generatedForDate = normalizeDateOnly(data.generatedForDate as any) as any;
    if (data.serviceWindowStart !== undefined) payload.serviceWindowStart = normalizeDateOnly(data.serviceWindowStart as any) as any;
    if (data.serviceWindowEnd !== undefined) payload.serviceWindowEnd = normalizeDateOnly(data.serviceWindowEnd as any) as any;
    if (data.timeWindow !== undefined) payload.timeWindow = data.timeWindow?.trim() || null;
    if (data.expectedDurationMinutes !== undefined) payload.expectedDurationMinutes = data.expectedDurationMinutes ?? null;
    if (data.priceCents !== undefined) payload.priceCents = data.priceCents ?? null;
    if (data.assignedTechnicianId !== undefined) payload.assignedTechnicianId = data.assignedTechnicianId || null;
    if (data.schedulingMode !== undefined) payload.schedulingMode = data.schedulingMode || null;
    if (data.notes !== undefined) payload.notes = data.notes?.trim() || null;
    return payload;
  }

  // Pass 24 (PLAN_ROADMAP_V2.md C3.7; canon §10): the one place a Service's
  // work kind and its callback link are decided, for every writer -
  // createService (the customer screen's form, the dispatch board's prefill,
  // the API), updateService (the edit form) and convertOpportunityToService;
  // generateServiceForAgreement takes the same default through
  // defaultWorkKindForService. The kind defaults from the type (an
  // agreement's own visit never defaults to CALLBACK - nothing to answer);
  // setting it away from that default at creation, or changing it or the
  // link later, is the price's permission (resolveWorkKindOverrideGate) and,
  // on a change, is refused once the ticket is finalized (its production
  // entry was written from the kind) or the visit is invoiced (its line is
  // frozen) - 409 SERVICE_KIND_LOCKED; a posted, unfinalized ticket is the
  // review moment and may still be re-designated. The link's rule is one
  // shape check and one target check, both shared with the picker. A kind
  // moving off CALLBACK takes its link with it unless the body names one.
  private async resolveServiceWorkKindTx(
    tx: DbTransaction,
    input: {
      /** The Service being changed, or null while it is being created. */
      serviceId: string | null;
      locationId: string;
      agreementId: string | null;
      source: string;
      serviceTypeId: string | null;
      /** undefined = the body said nothing about the kind. */
      requestedWorkKind: string | null | undefined;
      /** undefined = the body said nothing about the link. */
      requestedAnswersServiceId: string | null | undefined;
      /** The row as stored, on an update; null on a create. */
      current: { workKind: string; answersServiceId: string | null } | null;
      actorRole: UserRole | null | undefined;
    },
  ): Promise<{ workKind: ServiceWorkKind; answersServiceId: string | null; changed: boolean }> {
    const [serviceType] = input.serviceTypeId
      ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, input.serviceTypeId)))
      : [undefined];
    const defaultKind = defaultWorkKindForService({ typeKind: serviceType?.workKind, source: input.source, hasAgreement: !!input.agreementId });
    const isAgreementService = !!input.agreementId;

    let workKind: ServiceWorkKind;
    let answersServiceId: string | null;
    let changed = false;
    if (!input.current) {
      workKind = input.requestedWorkKind != null ? normalizeServiceWorkKind(input.requestedWorkKind) : defaultKind;
      answersServiceId = input.requestedAnswersServiceId || null;
      if (input.requestedWorkKind != null && workKind !== defaultKind) {
        const refusal = resolveWorkKindOverrideGate({ actorRole: input.actorRole, isAgreementService });
        if (refusal) throw new ServiceKindError(403, refusal.code, refusal.message);
      }
    } else {
      const currentKind = normalizeServiceWorkKind(input.current.workKind);
      const currentAnswers = input.current.answersServiceId ?? null;
      workKind = input.requestedWorkKind != null ? normalizeServiceWorkKind(input.requestedWorkKind) : currentKind;
      answersServiceId = input.requestedAnswersServiceId !== undefined
        ? input.requestedAnswersServiceId || null
        : workKind === "CALLBACK" ? currentAnswers : null;
      changed = workKind !== currentKind || answersServiceId !== currentAnswers;
      if (changed) {
        const refusal = resolveWorkKindOverrideGate({ actorRole: input.actorRole, isAgreementService });
        if (refusal) throw new ServiceKindError(403, refusal.code, refusal.message);
        await this.assertServiceKindUnlockedTx(tx, input.serviceId!);
      }
    }

    const shape = resolveCallbackLinkShape(workKind, answersServiceId);
    if (shape) throw new ServiceKindError(400, shape.code, shape.message);
    if (answersServiceId) {
      const [answered] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, answersServiceId)));
      const target = resolveCallbackLinkTarget({ serviceId: input.serviceId, locationId: input.locationId, answered });
      if (target) throw new ServiceKindError(400, target.code, target.message);
    }
    return { workKind, answersServiceId, changed };
  }

  // The lock behind a kind change: a finalized ticket wrote the production
  // entry from the kind; an issued invoice froze the line. Either way the
  // kind is history - a correction is a credit memo (money) or Phase 7's
  // adjustment entry (credit), never a re-designation. A DRAFT is re-priced
  // at issue and does not lock.
  private async assertServiceKindUnlockedTx(tx: DbTransaction, serviceId: string): Promise<void> {
    const records = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.serviceId, serviceId)));
    if (records.some((record) => isTicketFinalized(record))) {
      throw new ServiceKindError(
        409,
        "SERVICE_KIND_LOCKED",
        "This service's ticket is finalized: its production credit and its invoice line were written from the kind it had. The kind is frozen - a correction is a credit memo, not a re-designation.",
      );
    }
    const [service] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, serviceId)));
    const invoice = await this.findInvoiceForVisitTx(tx, service?.appointmentId ?? null, records.map((record) => record.id));
    if (invoice && isInvoiceIssued(invoice.status)) {
      throw new ServiceKindError(409, "SERVICE_KIND_LOCKED", `This visit is invoiced (${invoice.invoiceNumber}): the kind is frozen - a difference is a correction on the invoice.`);
    }
  }

  private async getLinkedServicesForAppointmentTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    appointmentId: string,
    legacyRepresentativeServiceId?: string | null,
  ) {
    const linkedServices = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.appointmentId, appointmentId)));
    if (!legacyRepresentativeServiceId) {
      return linkedServices;
    }

    const hasRepresentative = linkedServices.some((service) => service.id === legacyRepresentativeServiceId);
    if (hasRepresentative) {
      return linkedServices;
    }

    const [legacyRepresentative] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, legacyRepresentativeServiceId)));
    return legacyRepresentative ? [...linkedServices, legacyRepresentative] : linkedServices;
  }

  private async syncServicesForAppointmentTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    appointment: Appointment,
  ) {
    // Pass 27 (C4.2): a CANCELED appointment's services were settled by the
    // disposition (requeued or cancelled) and a COMPLETED one's by
    // finalization - a later edit of its notes or time must not touch them.
    // Before this pass the generic update cascaded CANCELLED from here (the
    // board's reason-less cancel) and set every linked service SCHEDULED for
    // any other status, a completed visit's finalized services included.
    if (appointment.status === "CANCELED" || appointment.status === "COMPLETED") {
      return;
    }

    const linkedServices = (await this.getLinkedServicesForAppointmentTx(tx, appointment.id, appointment.serviceId))
      // A settled service keeps its status; a legacy representative that has
      // since been placed on another appointment belongs to that visit.
      .filter((service) => service.status !== "COMPLETED" && service.status !== "CANCELLED")
      .filter((service) => !service.appointmentId || service.appointmentId === appointment.id);
    if (!linkedServices.length) {
      return;
    }

    await tx
      .update(services)
      .set({
        status: "SCHEDULED",
        assignedTechnicianId: appointment.assignedTechnicianId || null,
        appointmentId: appointment.id,
        updatedAt: new Date(),
      })
      .where(and(eq(services.orgId, this.orgId), inArray(services.id, linkedServices.map((service) => service.id))));
  }

  private async resolveServiceRecordTechnicianSnapshot(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    data: InsertServiceRecord | Partial<InsertServiceRecord>,
    existingRecord?: ServiceRecord,
  ) {
    let technicianId = data.technicianId ?? existingRecord?.technicianId ?? null;

    const serviceId = data.serviceId ?? existingRecord?.serviceId;
    const appointmentId = data.appointmentId ?? existingRecord?.appointmentId;

    if (!technicianId && serviceId) {
      const [linkedService] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, serviceId)));
      technicianId = linkedService?.assignedTechnicianId || null;
    }

    if (!technicianId && appointmentId) {
      const [linkedAppointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
      technicianId = linkedAppointment?.assignedTechnicianId || null;
    }

    const technician = await this.technicianProfileTx(tx, technicianId);

    return {
      technicianId,
      technicianName: data.technicianName ?? existingRecord?.technicianName ?? technician?.displayName ?? null,
      technicianLicenseNumber: (data as InsertServiceRecord).technicianLicenseNumber ?? existingRecord?.technicianLicenseNumber ?? technician?.licenseId ?? null,
      notes: data.notes !== undefined ? data.notes?.trim() || null : existingRecord?.notes ?? null,
    };
  }

  private async ensureOpportunityForServiceRecordTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    serviceRecord: ServiceRecord,
  ) {
    if (!serviceRecord.serviceId) {
      return;
    }

    const [linkedService] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, serviceRecord.serviceId)));
    if (!linkedService || linkedService.agreementId) {
      return;
    }

    const [serviceType] = linkedService.serviceTypeId
      ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, linkedService.serviceTypeId)))
      : [undefined];

    const leadDays = serviceType?.opportunityLeadDays ?? null;
    if (!leadDays || leadDays < 1) {
      return;
    }

    const [existingOpportunity] = await tx
      .select()
      .from(opportunities)
      .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.sourceServiceRecordId, serviceRecord.id)));

    if (existingOpportunity) {
      return;
    }

    await this.insertOpportunityTx(tx, {
      locationId: serviceRecord.locationId || linkedService.locationId,
      sourceServiceId: linkedService.id,
      sourceServiceRecordId: serviceRecord.id,
      serviceTypeId: linkedService.serviceTypeId || null,
      source: "NON_CONTRACT_FOLLOW_UP",
      // Pass 25: SERVICE_DUE / ONE_TIME - this path returns early for agreement work.
      ...opportunityTaxonomyColumns("NON_CONTRACT_FOLLOW_UP", false),
      opportunityType: serviceType?.opportunityLabel || serviceType?.name || "Service Opportunity",
      dueDate: addDays(new Date(serviceRecord.serviceDate).toISOString().slice(0, 10), leadDays),
      status: "OPEN",
      notes: linkedService.notes || null,
    });
  }

  private async buildAgreementInsertFromTemplate(input: CreateAgreementFromTemplateInput): Promise<InsertAgreement> {
    const template = input.agreementTemplateId ? await this.getAgreementTemplate(input.agreementTemplateId) : undefined;
    const policyId = input.agreement.cancellationPolicyId ?? template?.cancellationPolicyId ?? null;
    const policy = policyId ? await this.getAgreementCancellationPolicy(policyId) : undefined;
    // `undefined` means the caller said nothing about a plan, so the template's
    // plan propagates (template propagation is untouched by Pass 12); a named
    // plan wins. Pass 12: every agreement carries a plan, so neither naming
    // one is a refusal, reported as such rather than inserted as the
    // COD-by-absence canon §13 used to allow. An id that resolves to no plan
    // in this org is refused too, instead of surfacing as a foreign-key error.
    const billingPlanId = input.agreement.billingPlanId !== undefined
      ? input.agreement.billingPlanId
      : template?.billingPlanId ?? null;
    if (!billingPlanId) {
      throw new Error("A Billing Plan is required: choose one on the agreement, or use a template that carries one");
    }
    const billingPlan = await this.getBillingPlan(billingPlanId);
    if (!billingPlan) {
      throw new Error("Billing plan not found");
    }
    const agreementData = input.agreement;

    const startDate = agreementData.startDate;
    const termUnit = agreementData.termUnit ?? template?.defaultTermUnit ?? "YEAR";
    const termInterval = agreementData.termInterval ?? template?.defaultTermInterval ?? 1;
    const recurrenceUnit = agreementData.recurrenceUnit ?? template?.defaultRecurrenceUnit ?? "MONTH";
    const recurrenceInterval = agreementData.recurrenceInterval ?? template?.defaultRecurrenceInterval ?? 1;

    // The initial charge is one block and propagates as one: the caller
    // naming a type (including an explicit null - "no initial charge") wins
    // outright, otherwise the template's default block applies. Mixing an
    // agreement's type with a template's amount would describe a sale nobody
    // made, which is why this is not five independent `??` lines like the
    // fields around it.
    const initialCharge: InitialChargeFields = agreementData.initialChargeType !== undefined
      ? normalizeInitialCharge(agreementData)
      : initialChargeFromTemplate(template);

    // Only schedule-driven plans get a nextBillingDate at all - PER_SERVICE /
    // INSTALLMENT / charge-at-start agreements bill some other way and are
    // never picked up by the nightly run. RECURRING_INTERVAL bills immediately
    // at signup for period 1 unless the agreement's initial charge already
    // covers that period under this plan, in which case billing starts one
    // interval out (PLAN_BILLING_V1.md §1.2); PREPAID_TERM bills the full
    // contract price once, at signup. Creation anchors on the agreement's own
    // start date, so the skip applies here when there is a charge to cover it
    // - see computeNextBillingDateForPlan for the update path.
    const nextBillingDate = this.computeNextBillingDateForPlan(billingPlan, startDate, initialCharge);

    return {
      customerId: agreementData.customerId,
      locationId: agreementData.locationId,
      agreementTemplateId: template?.id ?? agreementData.agreementTemplateId ?? null,
      cancellationPolicyId: policy?.id ?? policyId ?? null,
      cancellationPolicySnapshot: agreementData.cancellationPolicySnapshot ?? this.buildCancellationPolicySnapshot(policy),
      billingPlanId: billingPlan.id,
      billingPlanSnapshot: agreementData.billingPlanSnapshot ?? this.buildBillingPlanSnapshot(billingPlan),
      initialAppointmentId: agreementData.initialAppointmentId ?? null,
      startDateSource: agreementData.startDateSource ?? "MANUAL",
      agreementName: agreementData.agreementName ?? template?.name ?? "Agreement",
      status: agreementData.status,
      agreementType: agreementData.agreementType ?? template?.defaultAgreementType ?? null,
      startDate,
      termUnit,
      termInterval,
      renewalDate: agreementData.renewalDate ?? null,
      nextServiceDate: agreementData.nextServiceDate,
      priceCents: agreementData.priceCents ?? template?.defaultPriceCents ?? null,
      ...initialCharge,
      expectedServiceCount: agreementData.expectedServiceCount ?? computeExpectedServiceCount(startDate, termUnit, termInterval, recurrenceUnit, recurrenceInterval),
      nextBillingDate: agreementData.nextBillingDate ?? nextBillingDate,
      recurrenceUnit,
      recurrenceInterval,
      generationLeadDays: agreementData.generationLeadDays ?? template?.defaultGenerationLeadDays ?? 14,
      serviceWindowDays: agreementData.serviceWindowDays ?? template?.defaultServiceWindowDays ?? null,
      schedulingMode: agreementData.schedulingMode ?? template?.defaultSchedulingMode ?? "MANUAL",
      serviceTypeId: agreementData.serviceTypeId ?? template?.defaultServiceTypeId ?? null,
      serviceTemplateName: agreementData.serviceTemplateName ?? template?.defaultServiceTemplateName ?? null,
      defaultDurationMinutes: agreementData.defaultDurationMinutes ?? template?.defaultDurationMinutes ?? null,
      serviceInstructions: agreementData.serviceInstructions ?? template?.defaultInstructions ?? null,
      contractUrl: agreementData.contractUrl ?? null,
      contractUploadedAt: agreementData.contractUploadedAt ?? null,
      contractSignedAt: agreementData.contractSignedAt ?? null,
      notes: agreementData.notes ?? null,
      // Pass 12: sale credit defaults to whoever is creating the agreement;
      // a caller naming someone else (or null, "not recorded") has already
      // passed the route's ASSIGN_SALE_CREDIT gate. Never from the template.
      soldByUserId: agreementData.soldByUserId !== undefined ? agreementData.soldByUserId || null : input.actor?.userId || null,
      // Pass 42 (FB-023): the agreement's own card - never from the template.
      paymentMethodId: agreementData.paymentMethodId || null,
      createdByUserId: input.actor?.userId || null,
      updatedByUserId: input.actor?.userId || null,
    };
  }

  private async getAgreementStartDateFromAppointment(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    appointmentId: string,
  ): Promise<string | null> {
    const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
    if (!appointment) {
      return null;
    }

    const [serviceRecord] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.appointmentId, appointmentId)));
    return normalizeDateOnly(serviceRecord?.serviceDate) || normalizeDateOnly(appointment.scheduledDate);
  }

  // Pass 32 (C5.1a): a placement, a move or a ticket on the agreement's
  // initial appointment re-derives its dates - recorded as the agreement's
  // `update` under the actor of the request that caused it (System when
  // there is none). The agreement writers (create / update / link) pass
  // `audit: false` and record the final row themselves, so one request is
  // one row.
  private async syncAgreementInitialAppointmentDates(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    agreementId: string,
    actor?: AuditActor | null,
    options: { audit?: boolean } = {},
  ) {
    const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
    if (!agreement?.initialAppointmentId) {
      return agreement;
    }

    const startDate = await this.getAgreementStartDateFromAppointment(tx, agreement.initialAppointmentId);
    if (!startDate) {
      return agreement;
    }

    const nextDates = resolveAgreementStartDateFromValues(
      startDate,
      agreement.termUnit,
      agreement.termInterval,
      agreement.recurrenceUnit,
      agreement.recurrenceInterval,
    );

    const [updatedAgreement] = await tx
      .update(agreements)
      .set({
        initialAppointmentId: agreement.initialAppointmentId,
        startDateSource: "INITIAL_APPOINTMENT",
        startDate: nextDates.startDate as any,
        renewalDate: nextDates.renewalDate as any,
        nextServiceDate: nextDates.nextServiceDate as any,
        updatedAt: new Date(),
        updatedByUserId: actor?.userId || agreement.updatedByUserId || null,
      })
      .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)))
      .returning();

    if (options.audit !== false && updatedAgreement) {
      await this.auditChangeTx(
        tx,
        "agreement",
        agreement.id,
        await this.agreementAuditSnapshotTx(tx, agreement),
        await this.agreementAuditSnapshotTx(tx, updatedAgreement),
        actor ?? SYSTEM_AUDIT_ACTOR,
      );
    }

    return updatedAgreement;
  }

  // Pass 32: the initial appointment taking the agreement (agreementId,
  // source AGREEMENT_INITIAL) - the appointment's `update` row when it moved.
  private async attachInitialAppointmentTx(tx: DbTransaction, appointmentId: string, agreementId: string, actor?: AuditActor | null): Promise<void> {
    const [before] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
    if (!before) {
      return;
    }
    const [after] = await tx
      .update(appointments)
      .set({ agreementId, source: "AGREEMENT_INITIAL" })
      .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)))
      .returning();
    if (after) {
      await this.auditChangeTx(tx, "appointment", appointmentId, appointmentRowAuditSnapshot(before), appointmentRowAuditSnapshot(after), actor);
    }
  }

  private async ensureAgreementContactRequiredOpportunityTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    agreement: Agreement,
    service: Service,
    cycleDate: string,
  ) {
    if (agreement.schedulingMode !== "CONTACT_REQUIRED") {
      return;
    }

    const [existingOpportunity] = await tx
      .select()
      .from(opportunities)
      .where(and(
        eq(opportunities.orgId, this.orgId),
        eq(opportunities.sourceServiceId, service.id),
        eq(opportunities.source, "AGREEMENT_CONTACT_REQUIRED"),
      ));

    if (existingOpportunity) {
      return;
    }

    await this.insertOpportunityTx(tx, {
      locationId: agreement.locationId,
      agreementId: agreement.id,
      sourceServiceId: service.id,
      serviceTypeId: agreement.serviceTypeId || null,
      source: "AGREEMENT_CONTACT_REQUIRED",
      // Pass 25: SERVICE_DUE / AGREEMENT.
      ...opportunityTaxonomyColumns("AGREEMENT_CONTACT_REQUIRED", true),
      opportunityType: agreement.serviceTemplateName || agreement.agreementName || "Agreement Service Contact",
      dueDate: cycleDate as any,
      nextActionDate: cycleDate as any,
      status: "OPEN",
      notes: [agreement.serviceInstructions, agreement.notes].filter((value): value is string => !!value?.trim()).join("\n\n") || null,
    });
  }

  private async generateServiceForAgreement(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    agreement: Agreement,
  ): Promise<Service | null> {
    if (agreement.status !== "ACTIVE") {
      return null;
    }

    const nextServiceDate = normalizeDateOnly(agreement.nextServiceDate);
    if (!nextServiceDate) {
      return null;
    }

    const generationThreshold = addDays(nextServiceDate, -Math.max(agreement.generationLeadDays || 0, 0));
    const today = new Date().toISOString().slice(0, 10);
    if (today < generationThreshold) {
      return null;
    }

    const existingServices = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.agreementId, agreement.id)));
    let serviceForCycle = existingServices.find((service) => {
      const generatedForDate = normalizeDateOnly(service.generatedForDate) || normalizeDateOnly(service.dueDate);
      return generatedForDate === nextServiceDate && service.status !== "CANCELLED";
    });
    const serviceWindowStart = nextServiceDate;
    const serviceWindowEnd = agreement.serviceWindowDays && agreement.serviceWindowDays > 0
      ? addDays(nextServiceDate, agreement.serviceWindowDays)
      : nextServiceDate;

    if (serviceForCycle) {
      const cycleBefore = serviceForCycle;
      const [updatedServiceForCycle] = await tx
        .update(services)
        .set({
          generatedForDate: (serviceForCycle.generatedForDate || nextServiceDate) as any,
          serviceWindowStart: (serviceForCycle.serviceWindowStart || serviceWindowStart) as any,
          serviceWindowEnd: (serviceForCycle.serviceWindowEnd || serviceWindowEnd) as any,
          schedulingMode: serviceForCycle.schedulingMode || agreement.schedulingMode || "MANUAL",
          updatedAt: new Date(),
        })
        .where(and(eq(services.orgId, this.orgId), eq(services.id, serviceForCycle.id)))
        .returning();
      serviceForCycle = updatedServiceForCycle ?? serviceForCycle;
      // Pass 32: the cycle's backfill is a write too - a System `update`
      // only when it filled something in (on most reads it changes nothing
      // and writes no row).
      if (updatedServiceForCycle) {
        await this.auditChangeTx(tx, "service", cycleBefore.id, serviceAuditSnapshot(cycleBefore), serviceAuditSnapshot(updatedServiceForCycle), SYSTEM_AUDIT_ACTOR);
      }
      await this.ensureAgreementContactRequiredOpportunityTx(tx, agreement, serviceForCycle, nextServiceDate);
      return null;
    }

    // Pass 24: the agreement's visit takes its type's kind - PRODUCTION when
    // the type is a CALLBACK type, since a scheduled visit answers nothing
    // (shared/service-kind.ts defaultWorkKindForService).
    const [agreementServiceType] = agreement.serviceTypeId
      ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, agreement.serviceTypeId)))
      : [undefined];
    const [createdService] = await tx.insert(services).values({
      orgId: this.orgId,
      customerId: agreement.customerId,
      locationId: agreement.locationId,
      agreementId: agreement.id,
      serviceTypeId: agreement.serviceTypeId,
      workKind: defaultWorkKindForService({ typeKind: agreementServiceType?.workKind, source: "AGREEMENT_GENERATED", hasAgreement: true }),
      answersServiceId: null,
      dueDate: nextServiceDate as any,
      generatedForDate: nextServiceDate as any,
      serviceWindowStart: serviceWindowStart as any,
      serviceWindowEnd: serviceWindowEnd as any,
      expectedDurationMinutes: agreement.defaultDurationMinutes ?? null,
      // Deliberately not stamped: agreement-generated services have no
      // durable price of their own. Production value is computed at read
      // time from agreement.priceCents / agreement.expectedServiceCount
      // (see shared/production-value.ts) so an agreement price edit is
      // reflected immediately instead of leaving already-generated services
      // holding a stale copy. A manager/admin field override still writes
      // directly to this column via completeService() and wins over the
      // computed value once set.
      priceCents: null,
      status: "PENDING_SCHEDULING",
      assignedTechnicianId: null,
      source: "AGREEMENT_GENERATED",
      schedulingMode: agreement.schedulingMode || "MANUAL",
      notes: [agreement.serviceTemplateName, agreement.serviceInstructions, agreement.notes].filter((value): value is string => !!value?.trim()).join("\n\n") || null,
    }).returning();

    await this.ensureAgreementContactRequiredOpportunityTx(tx, agreement, createdService, nextServiceDate);
    // Pass 32 (C5.1a, decided): the agreement's standing instruction made
    // this service - logged `created` under System (Pass 26's rule-vs-person
    // reasoning), whichever request ran the generation: an agreement write,
    // a finalization's advance, or one of the three GET routes that generate
    // on read (/api/location-counts/:id, /api/appointments/by-location/:id,
    // /api/agreements/location/:id). It IS a creation, once per cycle, so a
    // page load that generates nothing writes nothing.
    await this.auditCreatedTx(tx, "service", createdService.id, serviceAuditSnapshot(createdService), SYSTEM_AUDIT_ACTOR);
    return createdService;
  }

  // Pass 32: the recurrence moving nextServiceDate after a completed visit is
  // the agreement's own rule executing - the agreement's `update`, System.
  private async auditAgreementAdvanceTx(tx: DbTransaction, before: Agreement, after: Agreement): Promise<void> {
    await this.auditChangeTx(tx, "agreement", before.id, await this.agreementAuditSnapshotTx(tx, before), await this.agreementAuditSnapshotTx(tx, after), SYSTEM_AUDIT_ACTOR);
  }

  private async advanceAgreementForCompletedAppointment(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    appointment: Appointment,
  ) {
    if (!appointment.agreementId || appointment.source !== "AGREEMENT_GENERATED") {
      return;
    }

    const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, appointment.agreementId)));
    if (!agreement) {
      return;
    }

    const cycleDate = normalizeDateOnly(appointment.generatedForDate) || normalizeDateOnly(agreement.nextServiceDate);
    if (!cycleDate) {
      return;
    }

    const nextServiceDate = advanceAgreementDate(cycleDate, agreement.recurrenceUnit, agreement.recurrenceInterval);

    await tx.update(agreements).set({
      nextServiceDate: nextServiceDate as any,
      updatedAt: new Date(),
    }).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)));

    const [updatedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)));
    if (updatedAgreement) {
      await this.auditAgreementAdvanceTx(tx, agreement, updatedAgreement);
      await this.generateServiceForAgreement(tx, updatedAgreement);
    }
  }

  private async advanceAgreementForCompletedService(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    service: Service,
  ) {
    if (!service.agreementId || service.source !== "AGREEMENT_GENERATED") {
      return;
    }

    const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, service.agreementId)));
    if (!agreement) {
      return;
    }

    const cycleDate = normalizeDateOnly(service.generatedForDate) || normalizeDateOnly(service.dueDate) || normalizeDateOnly(agreement.nextServiceDate);
    if (!cycleDate || normalizeDateOnly(agreement.nextServiceDate) !== cycleDate) {
      return;
    }

    const nextServiceDate = advanceAgreementDate(cycleDate, agreement.recurrenceUnit, agreement.recurrenceInterval);

    await tx.update(agreements).set({
      nextServiceDate: nextServiceDate as any,
      updatedAt: new Date(),
    }).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)));

    const [updatedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)));
    if (updatedAgreement) {
      await this.auditAgreementAdvanceTx(tx, agreement, updatedAgreement);
      await this.generateServiceForAgreement(tx, updatedAgreement);
    }
  }

  // PLAN_BILLING_V1.md §1.6.2: append-only comp basis, frozen at office
  // finalization, never edited. Called once per first-time finalization
  // (the caller already guards on !existingRecord.confirmed); the select
  // here is a second, independent idempotency guard against a reopen ->
  // refinalize cycle, which resets confirmed to false and would otherwise
  // double-count through that same call site.
  //
  // Basis (Pass 24, PLAN_ROADMAP_V2.md C3.7; canon §10): read from the
  // Service's WORK KIND and its agreement link, never from a slot counter
  // (shared/service-kind.ts productionBasisForService). A CALLBACK is basis
  // CALLBACK at $0, priced or not - a callback earns no production. An
  // agreement's PRODUCTION or SERVICE visit is SCHEDULED_AGREEMENT_SERVICE
  // at contractPrice / expectedServiceCount (shared/production-value.ts)
  // whatever its position in the count: the counter that used to classify
  // the visit past expectedServiceCount as CALLBACK $0 is gone, so an extra
  // scheduled visit credits the per-visit value like any other and the
  // ledger's per-agreement total is no longer capped at the contract price -
  // the office's designation is the control, and a wrongly credited visit
  // shows in the ledger rather than a real visit vanishing from it. A
  // service with no agreement is a one-time job at its own price. The three
  // CALLBACK rows the counter wrote before this pass stand as history.
  private async createProductionValueEntriesForFinalizedRecord(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    record: ServiceRecord,
    service: Service,
    finalizedAt: Date,
  ): Promise<void> {
    // Both entries a ticket can carry are checked independently: the main
    // allocation once per ticket (the partial unique index backs this), and
    // the SURCHARGE credit once per ticket by this check alone (the index
    // excludes SURCHARGE). A reopen that adds a surcharge and re-finalizes
    // still earns the credit; one that changes an already-credited amount
    // does not re-credit - the ledger is append-only and carries no
    // adjustment entry until Phase 7.
    const existingEntries = await tx
      .select()
      .from(productionValueEntries)
      .where(and(eq(productionValueEntries.orgId, this.orgId), eq(productionValueEntries.serviceRecordId, record.id)));
    const hasMainEntry = existingEntries.some((entry) => entry.basis !== "SURCHARGE");
    const hasSurchargeEntry = existingEntries.some((entry) => entry.basis === "SURCHARGE");
    const surchargeCents = surchargeOf(record).surchargeCents;
    const wantsSurchargeEntry = !hasSurchargeEntry && surchargeCents != null;
    if (hasMainEntry && !wantsSurchargeEntry) {
      return;
    }

    let agreement: Agreement | undefined;
    if (service.agreementId) {
      [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, service.agreementId)));
    }

    if (!hasMainEntry) {
      const basis = productionBasisForService({ workKind: service.workKind, hasAgreement: !!agreement });
      const productionValueCents = basis === "CALLBACK"
        ? 0
        : basis === "SCHEDULED_AGREEMENT_SERVICE" && agreement
          ? computeProductionValueCents(agreement.priceCents, agreement.expectedServiceCount) ?? 0
          : service.priceCents ?? 0;

      await tx.insert(productionValueEntries).values({
        orgId: this.orgId,
        serviceRecordId: record.id,
        technicianId: record.technicianId,
        technicianName: record.technicianName,
        agreementId: agreement?.id ?? null,
        serviceTypeId: record.serviceTypeId,
        basis,
        productionValueCents,
        contractPriceCentsSnapshot: agreement?.priceCents ?? null,
        expectedServiceCountSnapshot: agreement?.expectedServiceCount ?? null,
        finalizedAt,
      });
    }

    // TRANSITIONAL (development rule 4) - shared/field-surcharge.ts
    // SURCHARGE_CREDIT_RULE: a surcharge line recorded on the ticket ALWAYS
    // credits the posting technician with its amount as a separate, additive
    // basis SURCHARGE entry, until Phase 7's comp engine carries the per-plan
    // selector "earns production on surcharge lines: yes / no" (owner,
    // 2026-09-13) and reads it here instead. This replaced Pass 5.5's
    // createSurchargeEntryIfConfigured(), which inferred the credit from the
    // agreement's initial-charge collector permission - a configuration,
    // never a recorded line. The credit keys off what was RECORDED to have
    // happened (the ticket's own surcharge, canon §12) and never off who
    // collected the money (D4 item 3): production is earned by doing the
    // work. The technician is the ticket's snapshot, as the main entry's is.
    if (wantsSurchargeEntry && surchargeCents != null) {
      void SURCHARGE_CREDIT_RULE;
      await tx.insert(productionValueEntries).values({
        orgId: this.orgId,
        serviceRecordId: record.id,
        technicianId: record.technicianId,
        technicianName: record.technicianName,
        agreementId: agreement?.id ?? null,
        serviceTypeId: record.serviceTypeId,
        basis: "SURCHARGE",
        productionValueCents: surchargeCents,
        contractPriceCentsSnapshot: agreement?.priceCents ?? null,
        expectedServiceCountSnapshot: null,
        finalizedAt,
      });
    }
  }

  // Pass 23 (C3.6): whether this actor may record this surcharge on this
  // service - the post's, the office edit's and the billing read's one gate,
  // decided before anything is written (shared/field-surcharge.ts). The
  // agreement's template is read here so the server's refusal and the ticket
  // dialog's disabled input answer from the same rows.
  private async resolveFieldSurchargeGateTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    input: { actorRole: string; service: Service; adding: boolean },
  ): Promise<FieldSurchargeRefusal | null> {
    const isAgreementService = !!input.service.agreementId || input.service.source === "AGREEMENT_GENERATED";
    let template: AgreementTemplate | undefined;
    if (input.adding && isAgreementService && input.service.agreementId) {
      const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, input.service.agreementId)));
      if (agreement?.agreementTemplateId) {
        [template] = await tx
          .select()
          .from(agreementTemplates)
          .where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.id, agreement.agreementTemplateId)));
      }
    }
    return resolveFieldSurchargeGate({ actorRole: input.actorRole, isAgreementService, template: template ?? null, adding: input.adding });
  }

  async getProductionValueEntriesByAgreement(agreementId: string): Promise<ProductionValueEntry[]> {
    return db
      .select()
      .from(productionValueEntries)
      .where(and(eq(productionValueEntries.orgId, this.orgId), eq(productionValueEntries.agreementId, agreementId)))
      .orderBy(asc(productionValueEntries.finalizedAt));
  }

  async getProductionValueEntriesByTechnician(technicianId: string): Promise<ProductionValueEntry[]> {
    return db
      .select()
      .from(productionValueEntries)
      .where(and(eq(productionValueEntries.orgId, this.orgId), eq(productionValueEntries.technicianId, technicianId)))
      .orderBy(asc(productionValueEntries.finalizedAt));
  }

  async getCustomers(): Promise<Customer[]> {
    return db.select().from(customers).where(eq(customers.orgId, this.orgId));
  }

  async getCustomer(id: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, id)));
    return customer;
  }

  // Pass 32 (C5.1a): the customer, location and contact writers below each
  // record their row inside their transaction - `created` with the row made,
  // `update` / `status_changed` with the whole row before and after when
  // something moved, nothing when nothing did.
  async createCustomer(data: InsertCustomer, actor?: AuditActor | null): Promise<Customer> {
    const customer = await db.transaction(async (tx) => {
      const [created] = await tx.insert(customers).values({ ...data, orgId: this.orgId }).returning();
      await this.auditCreatedTx(tx, "customer", created.id, created, actor);
      return created;
    });
    await this.ensureAccountForLegacyCustomer(customer.id);
    return customer;
  }

  async updateCustomer(id: string, data: Partial<InsertCustomer>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<Customer | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, id)));
      if (!existing) {
        return undefined;
      }
      const [customer] = await tx.update(customers).set(data).where(and(eq(customers.orgId, this.orgId), eq(customers.id, id))).returning();
      if (customer) {
        await this.auditChangeTx(tx, "customer", customer.id, existing, customer, actor, audit);
      }
      return customer;
    });
  }

  async createCustomerWithPrimaryLocation(input: CreateCustomerWithPrimaryLocationInput): Promise<Customer> {
    const createdCustomer = await db.transaction(async (tx) => {
      const [customer] = await tx.insert(customers).values({ ...input.customer, orgId: this.orgId }).returning();
      await this.auditCreatedTx(tx, "customer", customer.id, customer, input.actor);

      const [account] = await tx
        .insert(accounts)
        .values({
          orgId: this.orgId,
          legacyCustomerId: customer.id,
          status: customer.status || "active",
        })
        .returning();

      const [location] = await tx
        .insert(locations)
        .values({
          ...input.location,
          orgId: this.orgId,
          customerId: customer.id,
          accountId: account.id,
          isPrimary: true,
        })
        .returning();

      await tx
        .update(accounts)
        .set({ primaryLocationId: location.id, updatedAt: new Date() })
        .where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, account.id)));
      await this.auditCreatedTx(tx, "location", location.id, location, input.actor);

      // Pass 34 (C5.2): the account-default billing profile from the org
      // default template when one is set - in this transaction, audited
      // `created`. No template set, or the setting naming a template that is
      // gone or inactive: no profile (the resolver answers nothing, as before
      // this pass); a stale setting never fails a customer's creation. The
      // legacy POST /api/customers path (createCustomer) creates none - its
      // account is made after the fact and the customers screen posts here.
      await this.createAccountDefaultProfileFromOrgDefaultTx(tx, account.id, input.actor);

      if (input.initialContact) {
        const [contact] = await tx.insert(contacts).values({
          ...input.initialContact,
          orgId: this.orgId,
          customerId: customer.id,
          locationId: location.id,
        }).returning();
        await this.auditCreatedTx(tx, "contact", contact.id, contact, input.actor);
      }

      return customer;
    });

    return createdCustomer;
  }

  private async createAccountDefaultProfileFromOrgDefaultTx(tx: DbTransaction, accountId: string, actor: AuditActor | null | undefined): Promise<BillingProfile | undefined> {
    const defaults = await this.readBillingDefaultsTx(tx);
    if (!defaults.defaultBillingProfileTemplateId) {
      return undefined;
    }
    const [template] = await tx
      .select()
      .from(billingProfileTemplates)
      .where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.id, defaults.defaultBillingProfileTemplateId), eq(billingProfileTemplates.isActive, true)));
    if (!template) {
      return undefined;
    }
    const [profile] = await tx
      .insert(billingProfiles)
      .values({
        orgId: this.orgId,
        accountId,
        locationId: null,
        templateId: template.id,
        label: template.name,
        billingType: template.billingType,
        invoiceTerms: template.billingType === "invoice_terms" ? template.defaultInvoiceTerms : null,
        isDefault: true,
        status: "active",
      })
      .returning();
    await this.auditCreatedTx(tx, "billing_profile", profile.id, profile, actor);
    return profile;
  }

  async updateLocationProfile(input: UpdateLocationProfileInput): Promise<{ customer?: Customer; location: Location } | undefined> {
    const result = await db.transaction(async (tx) => {
      const [existingLocation] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      if (!existingLocation || existingLocation.customerId !== input.customerId) {
        return undefined;
      }

      const [existingCustomer] = await tx.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, input.customerId)));
      if (!existingCustomer) {
        return undefined;
      }

      const [updatedLocation] = await tx
        .update(locations)
        .set(input.location)
        .where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)))
        .returning();

      // Pass 32: only when something moved (this used to write a row on
      // every save, changed or not - the one always-write in the file).
      await this.auditChangeTx(tx, "location", updatedLocation.id, existingLocation, updatedLocation, input.actor);

      let updatedCustomer: Customer | undefined;
      if (input.customer) {
        const [customer] = await tx
          .update(customers)
          .set(input.customer)
          .where(and(eq(customers.orgId, this.orgId), eq(customers.id, input.customerId)))
          .returning();
        updatedCustomer = customer;

        await this.auditChangeTx(tx, "customer", customer.id, existingCustomer, customer, input.actor);
      }

      return { customer: updatedCustomer, location: updatedLocation };
    });

    return result;
  }

  // Transitional compatibility read projection for current customer-detail UI.
  async getCustomerDetailCompat(legacyCustomerId: string, selectedLocationId?: string): Promise<CustomerDetailCompatProjection | undefined> {
    const [legacyCustomer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.orgId, this.orgId), eq(customers.id, legacyCustomerId)));

    if (!legacyCustomer) {
      return undefined;
    }

    const accountId = await this.resolveAccountIdForLegacyCustomer(legacyCustomerId);
    const [account] = await db.select().from(accounts).where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, accountId)));
    if (!account) {
      return undefined;
    }

    const relatedLocations = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.accountId, account.id)));
    if (relatedLocations.length === 0) {
      return undefined;
    }

    const primaryLocation =
      relatedLocations.find((location) => location.id === account.primaryLocationId) ||
      relatedLocations.find((location) => location.isPrimary) ||
      relatedLocations[0];

    const selectedLocation =
      (selectedLocationId && relatedLocations.find((location) => location.id === selectedLocationId)) ||
      primaryLocation;

    // Pass 34 (C5.2): the selected location's billing by the same resolver
    // the invoices use, plus the account's active rows for the default and
    // the overrides - the forward pointer (billing_profiles.location_id),
    // the only one since Pass 39 dropped the legacy mirror on locations.
    const resolvedProfile = await this.resolveBillingProfileForLocationTx(db, selectedLocation);
    const activeProfiles = await db
      .select()
      .from(billingProfiles)
      .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.accountId, account.id), eq(billingProfiles.status, "active")));
    const accountDefault = pickAccountDefaultProfile(activeProfiles);
    // Pass 40 (C6.1): the account's active cards, so the chip can print the
    // card the resolved profile charges (its pointer, else the default).
    const accountCards = (await this.listActivePaymentMethodsTx(db, account.id)).map(summarizeStoredPaymentMethod);
    const locationIds = new Set(relatedLocations.map((location) => location.id));
    const billingOverrideLocationIds = activeProfiles
      .map((profile) => profile.locationId)
      .filter((locationId): locationId is string => !!locationId && locationIds.has(locationId));

    return {
      legacyCustomer,
      account,
      primaryLocation,
      selectedLocation,
      relatedLocations,
      billing: projectLocationBilling(selectedLocation.id, resolvedProfile, resolveProfilePaymentMethod(resolvedProfile, accountCards)),
      accountDefault: accountDefault ? summarizeBillingProfile(accountDefault, resolveProfilePaymentMethod(accountDefault, accountCards)) : null,
      billingOverrideLocationIds: Array.from(new Set(billingOverrideLocationIds)),
    };
  }

  async getAccountInvariantSummary(): Promise<AccountInvariantSummary> {
    const orphanedLocationsResult = await db.execute(sql`
      select count(*)::int as c
      from locations
      where account_id is null and org_id = ${this.orgId}
    `);

    const multiplePrimariesResult = await db.execute(sql`
      select count(*)::int as c
      from (
        select account_id
        from locations
        where account_id is not null and is_primary = true and org_id = ${this.orgId}
        group by account_id
        having count(*) > 1
      ) t
    `);

    const missingPrimaryResult = await db.execute(sql`
      select count(*)::int as c
      from accounts a
      left join locations l on l.account_id = a.id and l.is_primary = true and l.org_id = ${this.orgId}
      where a.org_id = ${this.orgId}
      group by a.id
      having count(l.id) = 0
    `);

    const accountPrimaryLocationMismatchResult = await db.execute(sql`
      select count(*)::int as c
      from accounts a
      left join locations l on l.id = a.primary_location_id
      where a.org_id = ${this.orgId}
        and (a.primary_location_id is null
        or l.id is null
        or l.account_id <> a.id)
    `);

    return {
      orphanedLocations: Number(orphanedLocationsResult.rows[0]?.c || 0),
      accountsWithMultiplePrimaries: Number(multiplePrimariesResult.rows[0]?.c || 0),
      accountsMissingPrimary: missingPrimaryResult.rows.length,
      accountPrimaryLocationMismatch: Number(accountPrimaryLocationMismatchResult.rows[0]?.c || 0),
    };
  }

  async getContacts(customerId: string): Promise<Contact[]> {
    return db.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.customerId, customerId)));
  }

  async getContactsByLocation(locationId: string): Promise<Contact[]> {
    return db.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, locationId)));
  }

  async createContact(data: InsertContact, actor?: AuditActor | null): Promise<Contact> {
    const createdContact = await db.transaction(async (tx) => {
      const existingLocationContacts = data.locationId
        ? await tx.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, data.locationId)))
        : [];

      const shouldBePrimary = !!data.isPrimary || existingLocationContacts.length === 0;

      if (data.locationId && shouldBePrimary) {
        await tx.update(contacts).set({ isPrimary: false }).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, data.locationId)));
        await this.auditDemotedContactsTx(tx, existingLocationContacts, actor);
      }

      const [contact] = await tx.insert(contacts).values({ ...data, orgId: this.orgId, isPrimary: shouldBePrimary }).returning();
      await this.auditCreatedTx(tx, "contact", contact.id, contact, actor);
      return contact;
    });

    return createdContact;
  }

  // Pass 32: a primary change demotes the location's other contacts in one
  // statement - one `update` row for each that was primary, since each is a
  // row that moved (the contact promoted gets its own row from the caller).
  private async auditDemotedContactsTx(tx: DbTransaction, siblings: Contact[], actor: AuditActor | null | undefined, keepId?: string): Promise<void> {
    for (const sibling of siblings) {
      if (sibling.id === keepId || !sibling.isPrimary) continue;
      await this.auditChangeTx(tx, "contact", sibling.id, sibling, { ...sibling, isPrimary: false }, actor);
    }
  }

  async updateContact(id: string, data: Partial<InsertContact>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<Contact | undefined> {
    return db.transaction(async (tx) => {
      // Pass 32: the existing row is read inside the transaction (it was read
      // outside it) so the before snapshot is the row the update replaced.
      const [existing] = await tx.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.id, id)));
      if (!existing) {
        return undefined;
      }

      const nextLocationId = data.locationId ?? existing.locationId;
      const requestedPrimary = data.isPrimary ?? existing.isPrimary ?? false;

      // Pass 36 (C5.4; shared/contacts.ts): the location keeps one primary. Its
      // current primary is neither made non-primary nor moved to another
      // location unless another contact of the location is primary - which the
      // writers never leave true, so the answer is "promote the other contact
      // instead, and this one is demoted with it". A History revert of a
      // promotion row comes through here and is refused the same way: the row
      // to revert is the other contact's.
      if (existing.isPrimary && existing.locationId && (!requestedPrimary || nextLocationId !== existing.locationId)) {
        const [otherPrimary] = await tx
          .select({ id: contacts.id })
          .from(contacts)
          .where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, existing.locationId), eq(contacts.isPrimary, true), ne(contacts.id, id)))
          .limit(1);
        if (!otherPrimary) {
          throw new ContactError(CONTACT_ERROR_CODES.PRIMARY_REQUIRED, CONTACT_PRIMARY_REQUIRED_MESSAGE);
        }
      }

      if (nextLocationId && requestedPrimary) {
        const siblings = await tx.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, nextLocationId)));
        await tx.update(contacts).set({ isPrimary: false }).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, nextLocationId)));
        await this.auditDemotedContactsTx(tx, siblings, actor, id);
      }

      const [updatedContact] = await tx
        .update(contacts)
        .set({ ...data, isPrimary: requestedPrimary })
        .where(and(eq(contacts.orgId, this.orgId), eq(contacts.id, id)))
        .returning();

      if (updatedContact) {
        await this.auditChangeTx(tx, "contact", updatedContact.id, existing, updatedContact, actor, audit);
      }
      return updatedContact;
    });
  }

  async setPrimaryContact(contactId: string, actor?: AuditActor | null): Promise<Contact | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.id, contactId)));
      if (!existing?.locationId) {
        return existing;
      }

      const siblings = await tx.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, existing.locationId)));
      await tx.update(contacts).set({ isPrimary: false }).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, existing.locationId)));
      const [contact] = await tx.update(contacts).set({ isPrimary: true }).where(and(eq(contacts.orgId, this.orgId), eq(contacts.id, contactId))).returning();
      await this.auditDemotedContactsTx(tx, siblings, actor, contactId);
      if (contact) {
        await this.auditChangeTx(tx, "contact", contact.id, existing, contact, actor);
      }
      return contact;
    });
  }

  async getLocations(customerId: string): Promise<Location[]> {
    return db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.customerId, customerId)));
  }

  async getAllLocations(): Promise<Location[]> {
    return db.select().from(locations).where(eq(locations.orgId, this.orgId));
  }

  async getLocation(id: string): Promise<Location | undefined> {
    const [loc] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, id)));
    return loc;
  }

  // Pass 32: each location writer runs in one transaction with the primary
  // invariant inside it (the invariant used to run through `db` after the
  // insert or update had committed), so the `created` / `update` row and the
  // invariant's own rows commit or roll back with the write.
  async createLocation(data: InsertLocation, actor?: AuditActor | null): Promise<Location> {
    const accountId = data.accountId || await this.resolveAccountIdForLegacyCustomer(data.customerId);
    return db.transaction(async (tx) => {
      const [location] = await tx.insert(locations).values({ ...data, orgId: this.orgId, accountId }).returning();
      await this.auditCreatedTx(tx, "location", location.id, location, actor);
      await this.ensurePrimaryLocationInvariant(tx, accountId, data.isPrimary ? location.id : undefined, actor);
      return location;
    });
  }

  async createLocationWithPrimaryContact(input: CreateLocationWithPrimaryContactInput): Promise<Location> {
    const accountId = input.location.accountId || await this.resolveAccountIdForLegacyCustomer(input.location.customerId);

    return db.transaction(async (tx) => {
      const [location] = await tx
        .insert(locations)
        .values({
          ...input.location,
          orgId: this.orgId,
          accountId,
        })
        .returning();
      await this.auditCreatedTx(tx, "location", location.id, location, input.actor);

      if (input.initialContact) {
        const [contact] = await tx.insert(contacts).values({
          ...input.initialContact,
          orgId: this.orgId,
          customerId: location.customerId,
          locationId: location.id,
          isPrimary: true,
        }).returning();
        await this.auditCreatedTx(tx, "contact", contact.id, contact, input.actor);
      }

      await this.ensurePrimaryLocationInvariant(tx, accountId, location.isPrimary ? location.id : undefined, input.actor);
      return location;
    });
  }

  async updateLocation(id: string, data: Partial<InsertLocation>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<Location | undefined> {
    const [existing] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, id)));
    if (!existing) {
      return undefined;
    }

    const customerId = data.customerId || existing.customerId;
    const accountId = data.accountId || await this.resolveAccountIdForLegacyCustomer(customerId);
    const payload: Partial<InsertLocation> = { ...data, accountId };

    return db.transaction(async (tx) => {
      const [loc] = await tx.update(locations).set(payload).where(and(eq(locations.orgId, this.orgId), eq(locations.id, id))).returning();
      if (!loc) {
        return undefined;
      }
      await this.auditChangeTx(tx, "location", loc.id, existing, loc, actor, audit);
      if (!loc.accountId) {
        return loc;
      }

      await this.ensurePrimaryLocationInvariant(tx, loc.accountId, loc.isPrimary ? loc.id : undefined, actor);
      if (existing.accountId && existing.accountId !== loc.accountId) {
        await this.ensurePrimaryLocationInvariant(tx, existing.accountId, undefined, actor);
      }
      return loc;
    });
  }

  async setPrimaryLocation(_customerId: string, locationId: string, actor?: AuditActor | null): Promise<void> {
    const [targetLocation] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    const accountId = targetLocation?.accountId;
    if (!accountId) {
      return;
    }

    await db.transaction(async (tx) => {
      await this.ensurePrimaryLocationInvariant(tx, accountId, locationId, actor);
    });
  }

  async getBillingProfileTemplates(includeInactive = false): Promise<BillingProfileTemplate[]> {
    if (includeInactive) {
      return db.select().from(billingProfileTemplates).where(eq(billingProfileTemplates.orgId, this.orgId)).orderBy(asc(billingProfileTemplates.sortOrder), asc(billingProfileTemplates.name));
    }
    return db.select().from(billingProfileTemplates).where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.isActive, true))).orderBy(asc(billingProfileTemplates.sortOrder), asc(billingProfileTemplates.name));
  }

  // Pass 32 (C5.1a, decided): the org template joins the log beside the
  // instance - the row says "billing profile", and since Pass 34 (C5.2) the
  // template named by Settings -> Billing defaults is what a new customer's
  // account-default profile is created from. Org-wide, no location: its
  // rows are read by GET /api/audit-logs?entityType=billing_profile_template
  // &entityId= (a Settings surface later), never on a location's History tab.
  async createBillingProfileTemplate(data: InsertBillingProfileTemplate, actor?: AuditActor | null): Promise<BillingProfileTemplate> {
    return db.transaction(async (tx) => {
      const [template] = await tx.insert(billingProfileTemplates).values({ ...data, orgId: this.orgId }).returning();
      await this.auditCreatedTx(tx, "billing_profile_template", template.id, template, actor);
      return template;
    });
  }

  async updateBillingProfileTemplate(id: string, data: Partial<InsertBillingProfileTemplate>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<BillingProfileTemplate | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(billingProfileTemplates).where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.id, id)));
      if (!existing) {
        return undefined;
      }
      const [template] = await tx
        .update(billingProfileTemplates)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.id, id)))
        .returning();
      if (template) {
        await this.auditChangeTx(tx, "billing_profile_template", template.id, existing, template, actor, audit);
      }
      return template;
    });
  }

  async getBillingProfilesForAccount(accountId: string): Promise<BillingProfile[]> {
    return db.select().from(billingProfiles).where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.accountId, accountId)));
  }

  // Pass 34 (C5.2): the rules a profile row must satisfy, checked inside the
  // writer's transaction against the row as it will be (the existing row
  // with the change laid over it): the account exists in the org; an
  // override's location belongs to that account; one ACTIVE override per
  // location (the resolver takes the first it finds, so a second would be
  // silent); one active default per account (isDefault on an account-level
  // row - the resolver's first choice). Status `inactive` retires a row and
  // is never a delete: invoices carry profileId in their snapshot and the
  // resolver already filters on active.
  private async assertBillingProfileRulesTx(
    tx: DbTransaction,
    next: { id?: string; accountId: string; locationId: string | null; templateId: string | null; defaultPaymentMethodId: string | null; isDefault: boolean; status: string },
  ): Promise<void> {
    const [account] = await tx.select({ id: accounts.id }).from(accounts).where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, next.accountId)));
    if (!account) {
      throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.ACCOUNT_NOT_FOUND, "Billing profile account not found");
    }
    // Pass 39 (C5.8): the template, when named, must be one of the org's -
    // the foreign key the bootstrap adds would otherwise turn an unknown id
    // into a 500 at the insert. Active or not: a profile created from a
    // template that was retired since is still edited under it.
    if (next.templateId) {
      const [template] = await tx
        .select({ id: billingProfileTemplates.id })
        .from(billingProfileTemplates)
        .where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.id, next.templateId)));
      if (!template) {
        throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.TEMPLATE_UNKNOWN, "The billing profile template was not found");
      }
    }
    // Pass 40 (C6.1): the card pointer names an ACTIVE card of this account
    // - another account's card, a removed one or an unknown id is refused
    // before the foreign key could make it a 500 (and before a profile could
    // charge a card its customer never gave).
    if (next.defaultPaymentMethodId) {
      const [method] = await tx
        .select({ id: paymentMethods.id, accountId: paymentMethods.accountId, status: paymentMethods.status })
        .from(paymentMethods)
        .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, next.defaultPaymentMethodId)));
      if (!method || method.accountId !== next.accountId || method.status !== "active") {
        throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.PAYMENT_METHOD_UNKNOWN, "The card is not an active card on file for this billing profile's account");
      }
    }
    if (next.locationId) {
      const [location] = await tx
        .select({ id: locations.id, accountId: locations.accountId })
        .from(locations)
        .where(and(eq(locations.orgId, this.orgId), eq(locations.id, next.locationId)));
      if (!location || location.accountId !== next.accountId) {
        throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.LOCATION_MISMATCH, "The location does not belong to this billing profile's account");
      }
    }
    if (next.status !== "active") {
      return;
    }
    const siblings = await tx
      .select({ id: billingProfiles.id, locationId: billingProfiles.locationId, isDefault: billingProfiles.isDefault })
      .from(billingProfiles)
      .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.accountId, next.accountId), eq(billingProfiles.status, "active")));
    const others = siblings.filter((row) => row.id !== next.id);
    if (next.locationId && others.some((row) => row.locationId === next.locationId)) {
      throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.OVERRIDE_EXISTS, "This location already has an active billing profile override - edit it or retire it first");
    }
    if (!next.locationId && next.isDefault && others.some((row) => !row.locationId && row.isDefault)) {
      throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.DEFAULT_EXISTS, "This account already has an active default billing profile - retire or demote it first");
    }
  }

  // Pass 39 (C5.8): the legacy reverse pointer (locations.billing_profile_id)
  // this path used to mirror is dropped - the profile's own row is the whole
  // record, and billing_profiles.location_id the one pointer.
  async createBillingProfile(data: InsertBillingProfile, actor?: AuditActor | null): Promise<BillingProfile> {
    return db.transaction(async (tx) => {
      await this.assertBillingProfileRulesTx(tx, {
        accountId: data.accountId,
        locationId: data.locationId ?? null,
        templateId: data.templateId ?? null,
        defaultPaymentMethodId: data.defaultPaymentMethodId ?? null,
        isDefault: data.isDefault ?? false,
        status: data.status ?? "active",
      });
      const [bp] = await tx.insert(billingProfiles).values({ ...data, orgId: this.orgId }).returning();
      await this.auditCreatedTx(tx, "billing_profile", bp.id, bp, actor);
      return bp;
    });
  }

  async updateBillingProfile(id: string, data: Partial<InsertBillingProfile>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<BillingProfile | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(billingProfiles).where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.id, id)));
      if (!existing) {
        return undefined;
      }
      await this.assertBillingProfileRulesTx(tx, {
        id: existing.id,
        accountId: data.accountId ?? existing.accountId,
        locationId: data.locationId === undefined ? existing.locationId : data.locationId,
        templateId: data.templateId === undefined ? existing.templateId : data.templateId,
        defaultPaymentMethodId: data.defaultPaymentMethodId === undefined ? existing.defaultPaymentMethodId : data.defaultPaymentMethodId,
        isDefault: data.isDefault ?? existing.isDefault,
        status: data.status ?? existing.status,
      });
      const [bp] = await tx
        .update(billingProfiles)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.id, id)))
        .returning();
      if (bp) {
        await this.auditChangeTx(tx, "billing_profile", bp.id, existing, bp, actor, audit);
      }
      return bp;
    });
  }

  // Per CANONICAL_DOMAIN_RULES_V1.md §4: a location-level profile (locationId
  // = this location) wins if one exists; otherwise fall back to the
  // account-level default (locationId IS NULL) for that location's account.
  // The forward pointer is the only one read (Pass 34, C5.2).
  async resolveBillingProfileForLocation(locationId: string): Promise<BillingProfile | undefined> {
    const [location] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) {
      return undefined;
    }
    return this.resolveBillingProfileForLocationTx(db, location);
  }

  // The same resolution through the caller's reader, so an invoice's terms
  // (resolveInvoiceTermsForLocationTx) and a statement's Bill To read the
  // profile inside their own transaction (before Pass 34 they read through
  // `db`), and the compat read answers from the same code as the invoices.
  private async resolveBillingProfileForLocationTx(reader: DbReader, location: Location): Promise<BillingProfile | undefined> {
    if (!location.accountId) {
      return undefined;
    }

    const [locationOverride] = await reader
      .select()
      .from(billingProfiles)
      .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.locationId, location.id), eq(billingProfiles.status, "active")));
    if (locationOverride) {
      return locationOverride;
    }

    const accountProfiles = await reader
      .select()
      .from(billingProfiles)
      .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.accountId, location.accountId), isNull(billingProfiles.locationId), eq(billingProfiles.status, "active")));
    return pickAccountDefaultProfile(accountProfiles);
  }

  // =========================================================================
  // Pass 40 (PLAN_ROADMAP_V2.md C6.1): the payment provider account and the
  // cards on file. PLAN_BILLING_V1.md §0.4 - the adapter is built per org
  // from the payment_provider_accounts row (never a process key), through
  // integrations/payments/index.ts (the domain never touches a vendor SDK);
  // §1.2 - the card is a payment_methods row of the ACCOUNT carrying the
  // provider's tokens and display fields, no card number ever (the client
  // mounts the provider's form against a SetupIntent's client secret). The
  // tokens never leave this class: every answer is a summary. Audit (canon
  // §17): payment_provider_account created / update / status_changed with
  // the fingerprints, payment_method created / update / status_changed with
  // the display fields.
  // =========================================================================

  private summarizePaymentProviderAccount(row: PaymentProviderAccount | undefined): PaymentProviderAccountSummary {
    const configured = !!row && row.status === "active" && !!row.secretKeyEncrypted;
    return {
      configured,
      provider: row?.provider ?? null,
      mode: row ? (row.mode === "live" ? "live" : "test") : null,
      publishableKey: row?.publishableKey ?? null,
      connectedAccountId: row?.connectedAccountId ?? null,
      hasWebhookSecret: !!row?.webhookSecretEncrypted,
      webhookPath: configured && row ? `/webhooks/payments/${row.id}` : null,
      status: row ? (row.status === "inactive" ? "inactive" : "active") : null,
      encryptionReady: credentialsEncryptionReady(),
      payLinkConfigurationId: row?.payLinkConfigurationId ?? null,
      processCardConfigurationId: row?.processCardConfigurationId ?? null,
      updatedAt: row?.updatedAt ?? null,
    };
  }

  private async readActivePaymentProviderAccountTx(reader: DbReader): Promise<PaymentProviderAccount | undefined> {
    const [row] = await reader
      .select()
      .from(paymentProviderAccounts)
      .where(and(eq(paymentProviderAccounts.orgId, this.orgId), eq(paymentProviderAccounts.status, "active")))
      .orderBy(desc(paymentProviderAccounts.updatedAt))
      .limit(1);
    return row;
  }

  private toPaymentProviderCredentials(row: PaymentProviderAccount): PaymentProviderCredentials {
    if (!row.secretKeyEncrypted) {
      throw new PaymentProviderError(409, PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED, "The payment provider has no secret key - connect it under Settings -> Payments");
    }
    return {
      provider: row.provider as PaymentProviderName,
      mode: row.mode === "live" ? "live" : "test",
      secretKey: decryptCredential(row.secretKeyEncrypted),
      publishableKey: row.publishableKey,
      webhookSecret: row.webhookSecretEncrypted ? decryptCredential(row.webhookSecretEncrypted) : null,
      connectedAccountId: row.connectedAccountId,
    };
  }

  /** The adapter for the org's connected provider, or 409 PAYMENT_PROVIDER_NOT_CONFIGURED. */
  private async requirePaymentProviderTx(reader: DbReader): Promise<{ provider: PaymentProvider; account: PaymentProviderAccount }> {
    const row = await this.readActivePaymentProviderAccountTx(reader);
    if (!row || !row.secretKeyEncrypted) {
      throw new PaymentProviderError(409, PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED, "No payment provider is connected - connect one under Settings -> Payments");
    }
    return { provider: createPaymentProvider(this.toPaymentProviderCredentials(row)), account: row };
  }

  async getPaymentProviderAccount(): Promise<PaymentProviderAccountSummary> {
    const [row] = await db
      .select()
      .from(paymentProviderAccounts)
      .where(eq(paymentProviderAccounts.orgId, this.orgId))
      // The ACTIVE row first ("active" sorts before "inactive"). Pass 44 fixed this: it was desc(), which
      // answered a disconnected row ahead of the connected one whenever an org had both (two providers -
      // reachable only with the dev double beside Stripe, where the Settings card then read the wrong row).
      .orderBy(asc(paymentProviderAccounts.status), desc(paymentProviderAccounts.updatedAt))
      .limit(1);
    return this.summarizePaymentProviderAccount(row);
  }

  // The one write into payment_provider_accounts. The keys are checked
  // against the provider's own shapes and the row's mode (a live key under
  // test mode is refused, as are two keys of different modes), the secret is
  // required on a first save, after a disconnect and on a mode change (the
  // stored one is that mode's), and absent otherwise keeps the stored one -
  // so a Save that only changes the publishable key never needs the secret
  // pasted again. Encrypted before the row is touched; 503 when the server
  // cannot encrypt.
  async setPaymentProviderAccount(input: PaymentProviderAccountInput, actor?: AuditActor | null): Promise<PaymentProviderAccountSummary> {
    const provider = input.provider.trim();
    if (!isSupportedPaymentProvider(provider)) {
      throw new PaymentProviderError(
        400,
        PAYMENT_PROVIDER_ERROR_CODES.UNSUPPORTED,
        provider === FAKE_PAYMENT_PROVIDER
          ? "The fake payment provider is only available on a dev boot started with PAYMENT_PROVIDER_FAKE_ALLOWED=1"
          : `"${provider}" is not a supported payment provider`,
      );
    }
    const mode: PaymentProviderMode = input.mode === "live" ? "live" : "test";
    const secretKey = input.secretKey?.trim() || undefined;
    const publishableKey = input.publishableKey?.trim() || null;
    if (provider === "stripe") {
      if (secretKey) {
        const keyMode = stripeSecretKeyMode(secretKey);
        if (!keyMode) {
          throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.KEY_INVALID, "The secret key should be a Stripe secret (sk_test_... / sk_live_...) or restricted (rk_...) key");
        }
        if (keyMode !== mode) {
          throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.MODE_MISMATCH, `The secret key is a ${keyMode}-mode key; the account is set to ${mode} mode`);
        }
      }
      if (publishableKey) {
        const keyMode = stripePublishableKeyMode(publishableKey);
        if (!keyMode) {
          throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.KEY_INVALID, "The publishable key should be a Stripe publishable key (pk_test_... / pk_live_...)");
        }
        if (keyMode !== mode) {
          throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.MODE_MISMATCH, `The publishable key is a ${keyMode}-mode key; the account is set to ${mode} mode`);
        }
      }
    }
    if (!credentialsEncryptionReady()) {
      throw new PaymentProviderError(503, PAYMENT_PROVIDER_ERROR_CODES.ENCRYPTION_KEY_MISSING, "The server has no usable PAYMENT_CREDENTIALS_KEY, so provider keys cannot be stored - set it in .env and restart");
    }

    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(paymentProviderAccounts)
        .where(and(eq(paymentProviderAccounts.orgId, this.orgId), eq(paymentProviderAccounts.provider, provider)));
      const storedUsable = !!existing && existing.status === "active" && !!existing.secretKeyEncrypted && existing.mode === mode;
      if (!secretKey && !storedUsable) {
        throw new PaymentProviderError(
          400,
          PAYMENT_PROVIDER_ERROR_CODES.SECRET_REQUIRED,
          !existing || existing.status !== "active" || !existing.secretKeyEncrypted
            ? "A secret key is required to connect the provider"
            : `Switching to ${mode} mode needs that mode's secret key`,
        );
      }
      const secretKeyEncrypted = secretKey ? encryptCredential(secretKey) : existing!.secretKeyEncrypted;
      const secretKeyFingerprint = secretKey ? fingerprintCredential(secretKey) : existing!.secretKeyFingerprint;
      const webhookSecret = input.webhookSecret === undefined ? undefined : input.webhookSecret?.trim() || null;
      const webhookSecretEncrypted = webhookSecret === undefined ? (storedUsable ? existing!.webhookSecretEncrypted : null) : webhookSecret ? encryptCredential(webhookSecret) : null;
      const webhookSecretFingerprint = webhookSecret === undefined ? (storedUsable ? existing!.webhookSecretFingerprint : null) : webhookSecret ? fingerprintCredential(webhookSecret) : null;
      const connectedAccountId = input.connectedAccountId === undefined ? existing?.connectedAccountId ?? null : input.connectedAccountId?.trim() || null;
      // Pass 44 (C6.2d): the per-form Payment Method Configuration ids -
      // absent keeps the stored one, null / blank clears it.
      const payLinkConfigurationId = input.payLinkConfigurationId === undefined ? existing?.payLinkConfigurationId ?? null : input.payLinkConfigurationId?.trim() || null;
      const processCardConfigurationId = input.processCardConfigurationId === undefined ? existing?.processCardConfigurationId ?? null : input.processCardConfigurationId?.trim() || null;
      const values = {
        mode,
        publishableKey,
        secretKeyEncrypted,
        secretKeyFingerprint,
        webhookSecretEncrypted,
        webhookSecretFingerprint,
        connectedAccountId,
        payLinkConfigurationId,
        processCardConfigurationId,
        status: "active",
        updatedAt: new Date(),
      };
      const [row] = await tx
        .insert(paymentProviderAccounts)
        .values({ orgId: this.orgId, provider, ...values })
        .onConflictDoUpdate({ target: [paymentProviderAccounts.orgId, paymentProviderAccounts.provider], set: values })
        .returning();
      if (existing) {
        await this.auditChangeTx(tx, "payment_provider_account", row.id, paymentProviderAccountAuditSnapshot(existing), paymentProviderAccountAuditSnapshot(row), actor);
      } else {
        await this.auditCreatedTx(tx, "payment_provider_account", row.id, paymentProviderAccountAuditSnapshot(row), actor);
      }
      return this.summarizePaymentProviderAccount(row);
    });
  }

  // Disconnect: the secrets are cleared and the row made inactive - kept,
  // never deleted, so its history and the cards captured under it stay
  // explicable. The cards themselves are untouched (their tokens live at the
  // provider; a reconnect to the same account finds them again).
  async disconnectPaymentProviderAccount(actor?: AuditActor | null): Promise<PaymentProviderAccountSummary> {
    return db.transaction(async (tx) => {
      const existing = await this.readActivePaymentProviderAccountTx(tx);
      if (!existing) {
        throw new PaymentProviderError(409, PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED, "No payment provider is connected");
      }
      const [row] = await tx
        .update(paymentProviderAccounts)
        .set({ status: "inactive", secretKeyEncrypted: null, secretKeyFingerprint: null, webhookSecretEncrypted: null, webhookSecretFingerprint: null, updatedAt: new Date() })
        .where(and(eq(paymentProviderAccounts.orgId, this.orgId), eq(paymentProviderAccounts.id, existing.id)))
        .returning();
      await this.auditChangeTx(tx, "payment_provider_account", row.id, paymentProviderAccountAuditSnapshot(existing), paymentProviderAccountAuditSnapshot(row), actor);
      return this.summarizePaymentProviderAccount(row);
    });
  }

  private async requireAccountTx(reader: DbReader, accountId: string): Promise<Account> {
    const [account] = await reader.select().from(accounts).where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, accountId)));
    if (!account) {
      throw new PaymentMethodError(404, PAYMENT_METHOD_ERROR_CODES.ACCOUNT_NOT_FOUND, "Account not found");
    }
    return account;
  }

  // One provider customer per account, provider and mode. Found, or created
  // at the provider (name and email from the customer, the primary contact's
  // email when the customer has none) and recorded - outside any transaction,
  // so a network call never holds a lock; the unique index makes a race
  // harmless (the loser re-reads the winner's row and its own provider
  // customer is left unused).
  private async ensureProviderCustomer(provider: PaymentProvider, account: Account): Promise<PaymentProviderCustomer> {
    const where = and(
      eq(paymentProviderCustomers.orgId, this.orgId),
      eq(paymentProviderCustomers.accountId, account.id),
      eq(paymentProviderCustomers.provider, provider.name),
      eq(paymentProviderCustomers.mode, provider.mode),
    );
    const [existing] = await db.select().from(paymentProviderCustomers).where(where);
    if (existing) return existing;

    const [customer] = account.legacyCustomerId
      ? await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, account.legacyCustomerId)))
      : [];
    let email = customer?.email?.trim() || null;
    if (!email && account.legacyCustomerId) {
      const [contact] = await db
        .select({ email: contacts.email })
        .from(contacts)
        .where(and(eq(contacts.orgId, this.orgId), eq(contacts.customerId, account.legacyCustomerId), eq(contacts.isPrimary, true)));
      email = contact?.email?.trim() || null;
    }
    const personName = `${customer?.firstName ?? ""} ${customer?.lastName ?? ""}`.trim();
    const name = customer?.companyName?.trim() || personName || "PestFlow customer";
    const ref = await provider.createCustomer({
      name,
      email,
      description: `PestFlow account ${account.id}`,
      metadata: { pestflowOrgId: this.orgId, pestflowAccountId: account.id },
    });
    await db
      .insert(paymentProviderCustomers)
      .values({ orgId: this.orgId, accountId: account.id, provider: provider.name, mode: provider.mode, providerCustomerId: ref.externalCustomerId })
      .onConflictDoNothing();
    const [row] = await db.select().from(paymentProviderCustomers).where(where);
    return row;
  }

  // The session the client's card form needs: a SetupIntent (off_session,
  // card only) for the account's provider customer. Nothing is stored for the
  // intent itself - the confirm reads it back from the provider by id.
  async createSetupIntentForAccount(accountId: string, actor?: AuditActor | null): Promise<SetupIntentSession> {
    const { provider, account: providerAccount } = await this.requirePaymentProviderTx(db);
    const account = await this.requireAccountTx(db, accountId);
    const mapping = await this.ensureProviderCustomer(provider, account);
    const intent = await provider.createSetupIntent(
      { externalCustomerId: mapping.providerCustomerId },
      { types: ["card"], metadata: { pestflowOrgId: this.orgId, pestflowAccountId: account.id, pestflowUserId: actor?.userId ?? "" } },
    );
    return {
      setupIntentId: intent.setupIntentId,
      clientSecret: intent.clientSecret,
      provider: provider.name,
      mode: provider.mode,
      publishableKey: providerAccount.publishableKey,
      livemode: intent.livemode,
    };
  }

  private async listActivePaymentMethodsTx(reader: DbReader, accountId: string): Promise<StoredPaymentMethod[]> {
    return reader
      .select()
      .from(paymentMethods)
      .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.accountId, accountId), eq(paymentMethods.status, "active")))
      .orderBy(asc(paymentMethods.createdAt));
  }

  async getPaymentMethodsForAccount(accountId: string, includeRemoved = false): Promise<StoredPaymentMethodSummary[]> {
    const rows = await db
      .select()
      .from(paymentMethods)
      .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.accountId, accountId), includeRemoved ? undefined : eq(paymentMethods.status, "active")))
      .orderBy(asc(paymentMethods.createdAt));
    return rows.map(summarizeStoredPaymentMethod);
  }

  /** Demote the account's other active defaults and flag this row - each change its own `update` row. */
  private async setPaymentMethodDefaultTx(tx: DbTransaction, row: StoredPaymentMethod, actor: AuditActor | null | undefined): Promise<StoredPaymentMethod> {
    const others = await tx
      .select()
      .from(paymentMethods)
      .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.accountId, row.accountId), eq(paymentMethods.isDefault, true), ne(paymentMethods.id, row.id)));
    for (const other of others) {
      const [demoted] = await tx
        .update(paymentMethods)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, other.id)))
        .returning();
      await this.auditChangeTx(tx, "payment_method", other.id, paymentMethodAuditSnapshot(other), paymentMethodAuditSnapshot(demoted), actor);
    }
    if (row.isDefault) return row;
    const [promoted] = await tx
      .update(paymentMethods)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, row.id)))
      .returning();
    await this.auditChangeTx(tx, "payment_method", row.id, paymentMethodAuditSnapshot(row), paymentMethodAuditSnapshot(promoted), actor);
    return promoted;
  }

  /** Point a billing profile of the account at a card - the profile's own audit row records it. */
  private async setBillingProfilePaymentMethodTx(tx: DbTransaction, profileId: string, accountId: string, paymentMethodId: string | null, actor: AuditActor | null | undefined): Promise<void> {
    const [profile] = await tx.select().from(billingProfiles).where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.id, profileId)));
    if (!profile || profile.accountId !== accountId) {
      throw new BillingProfileError(BILLING_PROFILE_ERROR_CODES.ACCOUNT_NOT_FOUND, "The billing profile does not belong to this account");
    }
    if (profile.defaultPaymentMethodId === paymentMethodId) return;
    const [updated] = await tx
      .update(billingProfiles)
      .set({ defaultPaymentMethodId: paymentMethodId, updatedAt: new Date() })
      .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.id, profileId)))
      .returning();
    await this.auditChangeTx(tx, "billing_profile", profile.id, profile, updated, actor);
  }

  // The confirm: the client's card form reported success, so the intent is
  // read back from the provider (never trusted from the body) - it must be
  // the account's own customer's, succeeded, and a card - and the display
  // fields become the row. Idempotent on the provider's method id: a second
  // confirm of the same intent answers the same row. The account's first
  // active card is its default whatever the body says.
  async confirmSetupIntentForAccount(accountId: string, input: ConfirmPaymentMethodInput, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary> {
    const { provider } = await this.requirePaymentProviderTx(db);
    const account = await this.requireAccountTx(db, accountId);
    const locationId = input.locationId ?? null;
    if (locationId) {
      const [location] = await db.select({ accountId: locations.accountId }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
      if (!location || location.accountId !== account.id) {
        throw new PaymentMethodError(400, PAYMENT_METHOD_ERROR_CODES.LOCATION_MISMATCH, "The location does not belong to this account");
      }
    }
    const [mapping] = await db
      .select()
      .from(paymentProviderCustomers)
      .where(and(
        eq(paymentProviderCustomers.orgId, this.orgId),
        eq(paymentProviderCustomers.accountId, account.id),
        eq(paymentProviderCustomers.provider, provider.name),
        eq(paymentProviderCustomers.mode, provider.mode),
      ));
    if (!mapping) {
      throw new PaymentMethodError(400, PAYMENT_METHOD_ERROR_CODES.INTENT_MISMATCH, "This account has no provider customer yet - start the card capture again");
    }
    const result = await provider.retrieveSetupIntent(input.setupIntentId.trim());
    if (result.externalCustomerId !== mapping.providerCustomerId) {
      throw new PaymentMethodError(400, PAYMENT_METHOD_ERROR_CODES.INTENT_MISMATCH, "The card capture does not belong to this account");
    }
    if (result.status !== "succeeded" || !result.paymentMethod) {
      throw new PaymentMethodError(400, PAYMENT_METHOD_ERROR_CODES.SETUP_INCOMPLETE, `The card was not saved at the provider (status: ${result.status})`, { status: result.status });
    }
    const captured = result.paymentMethod;
    if (captured.type !== "card") {
      throw new PaymentMethodError(400, PAYMENT_METHOD_ERROR_CODES.TYPE_UNSUPPORTED, "Only a card can be stored for now - bank accounts are a later pass");
    }

    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(paymentMethods)
        .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.providerPaymentMethodId, captured.externalPaymentMethodId)));
      let row: StoredPaymentMethod;
      if (existing) {
        if (existing.accountId !== account.id) {
          throw new PaymentMethodError(400, PAYMENT_METHOD_ERROR_CODES.INTENT_MISMATCH, "The card is already on file for another account");
        }
        row = existing;
      } else {
        const active = await this.listActivePaymentMethodsTx(tx, account.id);
        const [inserted] = await tx
          .insert(paymentMethods)
          .values({
            orgId: this.orgId,
            accountId: account.id,
            locationId,
            provider: provider.name,
            providerCustomerId: mapping.providerCustomerId,
            providerPaymentMethodId: captured.externalPaymentMethodId,
            type: "card",
            brand: captured.brand,
            last4: captured.last4,
            expMonth: captured.expMonth,
            expYear: captured.expYear,
            isDefault: active.length === 0,
            status: "active",
            livemode: result.livemode,
            nickname: normalizePaymentMethodNickname(input.nickname),
            // Pass 40c (FB-028): the provider's billing name when it reports one (what the card form sent it), else the typed one.
            cardholderName: normalizeCardholderName(captured.cardholderName) ?? normalizeCardholderName(input.cardholderName),
            addedByUserId: actor?.userId ?? null,
            addedByLabel: actor?.actorLabel ?? null,
          })
          .returning();
        await this.auditCreatedTx(tx, "payment_method", inserted.id, paymentMethodAuditSnapshot(inserted), actor);
        row = inserted;
      }
      if (input.makeDefault && !row.isDefault && row.status === "active") {
        row = await this.setPaymentMethodDefaultTx(tx, row, actor);
      }
      if (input.billingProfileId) {
        await this.setBillingProfilePaymentMethodTx(tx, input.billingProfileId, account.id, row.id, actor);
      }
      return summarizeStoredPaymentMethod(row);
    });
  }

  async setDefaultPaymentMethod(paymentMethodId: string, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary> {
    return db.transaction(async (tx) => {
      const [row] = await tx.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, paymentMethodId)));
      if (!row) {
        throw new PaymentMethodError(404, PAYMENT_METHOD_ERROR_CODES.NOT_FOUND, "Card on file not found");
      }
      if (row.status !== "active") {
        throw new PaymentMethodError(409, PAYMENT_METHOD_ERROR_CODES.REMOVED, "A removed card cannot be made the default");
      }
      return summarizeStoredPaymentMethod(await this.setPaymentMethodDefaultTx(tx, row, actor));
    });
  }

  // Pass 40b (FB-025): name or rename a card on file - PestFlow's own display
  // field, nothing goes to the provider. Blank clears it; an unchanged value
  // writes nothing; a removed card is refused like make-default.
  async setPaymentMethodNickname(paymentMethodId: string, nickname: string | null, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary> {
    return db.transaction(async (tx) => {
      const [row] = await tx.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, paymentMethodId)));
      if (!row) {
        throw new PaymentMethodError(404, PAYMENT_METHOD_ERROR_CODES.NOT_FOUND, "Card on file not found");
      }
      if (row.status !== "active") {
        throw new PaymentMethodError(409, PAYMENT_METHOD_ERROR_CODES.REMOVED, "A removed card cannot be renamed");
      }
      const next = normalizePaymentMethodNickname(nickname);
      if ((row.nickname ?? null) === next) return summarizeStoredPaymentMethod(row);
      const [updated] = await tx
        .update(paymentMethods)
        .set({ nickname: next, updatedAt: new Date() })
        .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, row.id)))
        .returning();
      await this.auditChangeTx(tx, "payment_method", row.id, paymentMethodAuditSnapshot(row), paymentMethodAuditSnapshot(updated), actor);
      return summarizeStoredPaymentMethod(updated);
    });
  }

  // Remove: detached at the provider first (when the connected provider is
  // the card's - same provider, same mode; a card captured under a provider
  // since disconnected is removed locally, its token useless without the
  // keys), then the row is `removed` (kept), any billing profile pointing at
  // it is cleared (each profile's own audit row says so) and, when it was
  // the account's default, the oldest remaining active card is promoted. A
  // provider refusal (502) leaves the row untouched.
  async removePaymentMethod(paymentMethodId: string, actor?: AuditActor | null): Promise<StoredPaymentMethodSummary> {
    const [row] = await db.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, paymentMethodId)));
    if (!row) {
      throw new PaymentMethodError(404, PAYMENT_METHOD_ERROR_CODES.NOT_FOUND, "Card on file not found");
    }
    if (row.status === "removed") {
      return summarizeStoredPaymentMethod(row);
    }
    const connected = await this.readActivePaymentProviderAccountTx(db);
    if (connected && connected.secretKeyEncrypted && connected.provider === row.provider && (connected.mode === "live") === row.livemode) {
      const provider = createPaymentProvider(this.toPaymentProviderCredentials(connected));
      await provider.detachPaymentMethod(row.providerPaymentMethodId);
    }

    return db.transaction(async (tx) => {
      const now = new Date();
      const [removed] = await tx
        .update(paymentMethods)
        .set({ status: "removed", isDefault: false, removedAt: now, removedByUserId: actor?.userId ?? null, removedByLabel: actor?.actorLabel ?? null, updatedAt: now })
        .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, row.id)))
        .returning();
      await this.auditChangeTx(tx, "payment_method", row.id, paymentMethodAuditSnapshot(row), paymentMethodAuditSnapshot(removed), actor);

      const pointingProfiles = await tx
        .select({ id: billingProfiles.id })
        .from(billingProfiles)
        .where(and(eq(billingProfiles.orgId, this.orgId), eq(billingProfiles.defaultPaymentMethodId, row.id)));
      for (const profile of pointingProfiles) {
        await this.setBillingProfilePaymentMethodTx(tx, profile.id, row.accountId, null, actor);
      }
      // Pass 42 (FB-023): an agreement pointing at the card falls back to the
      // billing profile's card - each agreement's own audit row says so.
      const pointingAgreements = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.paymentMethodId, row.id)));
      for (const before of pointingAgreements) {
        const beforeSnapshot = await this.agreementAuditSnapshotTx(tx, before);
        const [after] = await tx
          .update(agreements)
          .set({ paymentMethodId: null, updatedAt: now })
          .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, before.id)))
          .returning();
        await this.auditChangeTx(tx, "agreement", before.id, beforeSnapshot, await this.agreementAuditSnapshotTx(tx, after), actor);
      }

      if (row.isDefault) {
        const [next] = await this.listActivePaymentMethodsTx(tx, row.accountId);
        if (next) {
          await this.setPaymentMethodDefaultTx(tx, next, actor);
        }
      }
      return summarizeStoredPaymentMethod(removed);
    });
  }

  async getNotesByLocation(locationId: string): Promise<CustomerNote[]> {
    return db.select().from(customerNotes).where(
      and(eq(customerNotes.orgId, this.orgId), eq(customerNotes.locationId, locationId), eq(customerNotes.scope, "LOCATION"))
    );
  }

  async getSharedNotes(customerId: string): Promise<CustomerNote[]> {
    const accountId = await this.resolveAccountIdForLegacyCustomer(customerId);
    return db.select().from(customerNotes).where(
      and(eq(customerNotes.orgId, this.orgId), eq(customerNotes.accountId, accountId), eq(customerNotes.scope, "ACCOUNT"))
    );
  }

  async getNoteRevisions(noteId: string): Promise<NoteRevision[]> {
    const revisions = await db.select().from(noteRevisions).where(and(eq(noteRevisions.orgId, this.orgId), eq(noteRevisions.noteId, noteId)));
    return revisions.sort((a, b) => b.revisionNumber - a.revisionNumber);
  }

  async saveScopedNote(data: SaveScopedNoteInput): Promise<CustomerNote | null> {
    const accountId =
      data.scope === "ACCOUNT"
        ? data.accountId ?? (data.customerId ? await this.resolveAccountIdForLegacyCustomer(data.customerId) : null)
        : data.locationId
          ? await this.resolveAccountIdForLocation(data.locationId)
          : null;

    const locationId = data.scope === "LOCATION" ? data.locationId ?? null : null;

    if (!accountId) {
      return null;
    }

    const scopeFilter =
      data.scope === "ACCOUNT"
        ? and(eq(customerNotes.orgId, this.orgId), eq(customerNotes.accountId, accountId), eq(customerNotes.scope, "ACCOUNT"))
        : and(eq(customerNotes.orgId, this.orgId), eq(customerNotes.locationId, locationId ?? ""), eq(customerNotes.scope, "LOCATION"));

    return db.transaction(async (tx) => {
      const existingNotes = await tx.select().from(customerNotes).where(scopeFilter);
      const [primaryNote, ...legacyNotes] = [...existingNotes].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      const legacyNoteIds = legacyNotes.map((note) => note.id);
      const referencedLegacyNoteIds = legacyNoteIds.length > 0
        ? new Set(
            (await tx.select({ noteId: noteRevisions.noteId }).from(noteRevisions).where(and(eq(noteRevisions.orgId, this.orgId), inArray(noteRevisions.noteId, legacyNoteIds))))
              .map((revision) => revision.noteId),
          )
        : new Set<string>();
      const deletableLegacyNotes = legacyNotes.filter((note) => !referencedLegacyNoteIds.has(note.id));

      const nextBody = data.body.trim();
      const actorUserId = data.actor?.userId || null;
      const actorLabel = data.actor?.actorLabel || null;

      if (!nextBody && !primaryNote) {
        return null;
      }

      if (primaryNote) {
        const [updated] = await tx
          .update(customerNotes)
          .set({
            accountId,
            customerId: null,
            locationId,
            scope: data.scope,
            body: nextBody,
            updatedByUserId: actorUserId,
            updatedAt: new Date(),
          })
          .where(and(eq(customerNotes.orgId, this.orgId), eq(customerNotes.id, primaryNote.id)))
          .returning();

        if (deletableLegacyNotes.length > 0) {
          await tx.delete(customerNotes).where(and(eq(customerNotes.orgId, this.orgId), inArray(customerNotes.id, deletableLegacyNotes.map((note) => note.id))));
        }

        if (primaryNote.body !== nextBody) {
          const revisionNumber = await this.getNextNoteRevisionNumber(tx, primaryNote.id);
          await tx.insert(noteRevisions).values({
            orgId: this.orgId,
            noteId: primaryNote.id,
            revisionNumber,
            scope: data.scope,
            accountId,
            locationId,
            body: nextBody,
            changeType: nextBody ? "UPDATED" : "CLEARED",
            actorUserId,
            actorLabel,
            createdAt: new Date(),
          });
        }

        return updated;
      }

      const [created] = await tx
        .insert(customerNotes)
        .values({
          orgId: this.orgId,
          scope: data.scope,
          accountId,
          customerId: null,
          locationId,
          body: nextBody,
          createdBy: actorLabel,
          createdByUserId: actorUserId,
          updatedByUserId: actorUserId,
          updatedAt: new Date(),
        })
        .returning();

      await tx.insert(noteRevisions).values({
        orgId: this.orgId,
        noteId: created.id,
        revisionNumber: 1,
        scope: data.scope,
        accountId,
        locationId,
        body: nextBody,
        changeType: "CREATED",
        actorUserId,
        actorLabel,
        createdAt: new Date(),
      });

      return created;
    });
  }

  async getServiceTypes(): Promise<ServiceType[]> {
    return db.select().from(serviceTypes).where(eq(serviceTypes.orgId, this.orgId));
  }

  async createServiceType(data: InsertServiceType): Promise<ServiceType> {
    const [st] = await db.insert(serviceTypes).values({ ...data, orgId: this.orgId }).returning();
    return st;
  }

  async updateServiceType(id: string, data: Partial<InsertServiceType>): Promise<ServiceType | undefined> {
    const [serviceType] = await db.update(serviceTypes).set(data).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, id))).returning();
    return serviceType;
  }

  // Pass 38 (C5.7): the technicians FACADE. The technicians table is gone; a
  // technician is a users row whose technicianStatus is set, answered in the
  // old row's shape (shared/technicians.ts TechnicianSummary - displayName
  // derived, status = the technician status, userId = the row's own id) so
  // the ten client readers of GET /api/technicians and every shared helper
  // keyed on a technician id read on unchanged. ACTIVE only unless asked;
  // the board asks for every row and keeps an inactive one while it holds
  // visits. The hash is never in the projection. Writes go through
  // createUser / updateUser below - there is no technician write any more.
  async getTechnicians(includeInactive = false): Promise<Technician[]> {
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.orgId, this.orgId), isNotNull(users.technicianStatus)));
    return technicianSummariesFromUsers(rows, includeInactive);
  }

  // Pass 12: the org's users, sanitized at the query - the hash column is
  // never selected - in the order every user selector lists them. Since
  // Pass 38 the row carries the technician block (phone, licenseId, color,
  // technicianNotes, technicianStatus).
  async getUsers(): Promise<UserSummary[]> {
    const rows = await db
      .select({
        id: users.id,
        orgId: users.orgId,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        role: users.role,
        status: users.status,
        phone: users.phone,
        licenseId: users.licenseId,
        color: users.color,
        technicianNotes: users.technicianNotes,
        technicianStatus: users.technicianStatus,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.orgId, this.orgId));
    return sortUsersByName(rows);
  }

  // A users row in THIS org, or a clear refusal naming the field. Null
  // passes: every column that points at a user is nullable.
  private async assertOrgUserTx(reader: Pick<typeof db, "select">, userId: string | null | undefined, label: string): Promise<void> {
    if (!userId) return;
    const [user] = await reader.select({ id: users.id }).from(users).where(and(eq(users.orgId, this.orgId), eq(users.id, userId)));
    if (!user) {
      throw new Error(`${label} not found`);
    }
  }

  // "First Last" for an audit snapshot, null for no user or an unknown id.
  private async describeUserTx(reader: Pick<typeof db, "select">, userId: string | null | undefined): Promise<string | null> {
    if (!userId) return null;
    const [user] = await reader
      .select({ firstName: users.firstName, lastName: users.lastName })
      .from(users)
      .where(and(eq(users.orgId, this.orgId), eq(users.id, userId)));
    return user ? userDisplayName(user) : null;
  }

  async getServices(): Promise<Service[]> {
    return db.select().from(services).where(eq(services.orgId, this.orgId));
  }

  async getServicesByLocation(locationId: string): Promise<Service[]> {
    return db.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.locationId, locationId)));
  }

  async getPendingServices(window?: DispatchBoardWindow): Promise<Service[]> {
    const pendingServices = await db.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.status, "PENDING_SCHEDULING")));
    if (!window?.dateTo) {
      return pendingServices;
    }
    return pendingServices.filter((service) => !service.dueDate || service.dueDate <= window.dateTo);
  }

  async getService(id: string): Promise<Service | undefined> {
    const [service] = await db.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, id)));
    return service;
  }

  async createService(data: InsertService, context?: ServiceWriteContext): Promise<Service> {
    return db.transaction(async (tx) => {
      const payload = this.normalizeServiceInsert(data);
      // Pass 24: the kind and the callback link, decided once - the type's
      // default unless the body says otherwise, under the price's rule.
      const kind = await this.resolveServiceWorkKindTx(tx, {
        serviceId: null,
        locationId: payload.locationId,
        agreementId: payload.agreementId ?? null,
        source: payload.source ?? "MANUAL",
        serviceTypeId: payload.serviceTypeId ?? null,
        requestedWorkKind: data.workKind,
        requestedAnswersServiceId: data.answersServiceId,
        current: null,
        actorRole: context?.actorRole ?? null,
      });
      const [service] = await tx.insert(services).values({ ...payload, workKind: kind.workKind, answersServiceId: kind.answersServiceId, orgId: this.orgId }).returning();

      let createdService: Service = service;
      if (service.appointmentId) {
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, service.appointmentId)));
        if (appointment) {
          await tx
            .update(services)
            .set({
              status: appointment.status === "COMPLETED" ? "COMPLETED" : appointment.status === "CANCELED" ? "CANCELLED" : "SCHEDULED",
              assignedTechnicianId: appointment.assignedTechnicianId || null,
              updatedAt: new Date(),
            })
            .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)));

          if (!appointment.serviceId) {
            await this.setAppointmentRepresentativeTx(tx, appointment, service.id, context?.actor);
          }

          const [updatedService] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)));
          createdService = updatedService || service;
        }
      }

      // Pass 32 (C5.1a): the service's `created` row, as the creation left it
      // (SCHEDULED with the visit's technician when it was born onto a visit).
      await this.auditCreatedTx(tx, "service", createdService.id, serviceAuditSnapshot(createdService), context?.actor);
      return createdService;
    });
  }

  // Pass 32: a visit with no representative service takes the one being
  // written (the legacy appointments.serviceId column) - the visit's `update`.
  private async setAppointmentRepresentativeTx(tx: DbTransaction, appointment: Appointment, serviceId: string, actor?: AuditActor | null): Promise<void> {
    const [updatedAppointment] = await tx
      .update(appointments)
      .set({ serviceId })
      .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id)))
      .returning();
    if (updatedAppointment) {
      await this.auditChangeTx(tx, "appointment", appointment.id, appointmentRowAuditSnapshot(appointment), appointmentRowAuditSnapshot(updatedAppointment), actor);
    }
  }

  async updateService(id: string, data: Partial<InsertService>, context?: ServiceWriteContext): Promise<Service | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, id)));
      if (!existing) {
        return undefined;
      }
      const payload = this.normalizeServiceUpdate(data);
      // Pass 28 (C4.3a): the lifecycle moves the composition routes own are
      // refused here - the Pass 27 precedent (CANCELED on the appointment
      // PATCH). Before this pass any client could PATCH status CANCELLED,
      // PENDING_SCHEDULING or appointmentId null with no reason, no audit row
      // and no opportunity, and the siblings, the technician and the
      // representative were left as they were. An unchanged status echoed
      // back by the customer Edit form is not a move and passes.
      if (payload.status === "CANCELLED" && existing.status !== "CANCELLED") {
        throw new ServiceCompositionError(409, SERVICE_CANCEL_REQUIRED, "Cancel a service through POST /api/services/:id/cancel - with a reason from the settings list and the opportunity choice - not a status change");
      }
      if (existing.appointmentId && (payload.appointmentId === null || (payload.status === "PENDING_SCHEDULING" && existing.status === "SCHEDULED"))) {
        throw new ServiceCompositionError(409, SERVICE_REMOVE_REQUIRED, "Return a placed service to the queue through its visit (POST /api/appointments/:id/services/:serviceId/remove), not a status change");
      }
      // Pass 28 (decision 7): an agreement service's type is the price's
      // rule - ADJUST_PRICE_AGREEMENT - here as on the composition route.
      if (payload.serviceTypeId !== undefined && (payload.serviceTypeId ?? null) !== (existing.serviceTypeId ?? null)) {
        this.assertServiceTypeUnlocked(existing, context?.actorRole);
      }
      // Pass 29 (C4.3b; B13 "instructions are editable only on services the
      // technician added"): a technician changes a service's instructions
      // (notes) only when the SESSION USER is the one stamped by the field
      // add (addedInFieldByUserId) - never the technician picker. Pass 37
      // (C5.6): "a technician" is any role profile WITHOUT
      // EDIT_ANY_SERVICE_INSTRUCTIONS (the built-in support, manager and
      // admin hold it; the built-in technician does not), so a profile cloned
      // from Technician inherits the lock through the permission, not the
      // name. A server write with no role may.
      if (
        context?.actorRole != null &&
        !can(context.actorRole, PERMISSIONS.EDIT_ANY_SERVICE_INSTRUCTIONS) &&
        payload.notes !== undefined &&
        (payload.notes ?? null) !== (existing.notes ?? null) &&
        (!existing.addedInFieldByUserId || existing.addedInFieldByUserId !== (context.actor?.userId ?? null))
      ) {
        throw new ServiceCompositionError(403, SERVICE_INSTRUCTIONS_LOCKED, "A technician changes the instructions only on a service they added in the field; ask the office to change these");
      }
      // Pass 24: the kind and the link are resolved only when the body names
      // one of them. A type change alone leaves the kind as it is (an
      // instance's kind is its own once set), and the board's placement
      // PATCH never touches either. A change is gated, locked and audited.
      delete payload.workKind;
      delete payload.answersServiceId;
      let kindChange: { before: { workKind: string; answersServiceId: string | null }; after: { workKind: string; answersServiceId: string | null } } | null = null;
      if (data.workKind !== undefined || data.answersServiceId !== undefined) {
        const kind = await this.resolveServiceWorkKindTx(tx, {
          serviceId: id,
          locationId: payload.locationId ?? existing.locationId,
          agreementId: payload.agreementId !== undefined ? payload.agreementId ?? null : existing.agreementId,
          source: payload.source ?? existing.source,
          serviceTypeId: payload.serviceTypeId !== undefined ? payload.serviceTypeId ?? null : existing.serviceTypeId,
          requestedWorkKind: data.workKind,
          requestedAnswersServiceId: data.answersServiceId,
          current: { workKind: existing.workKind, answersServiceId: existing.answersServiceId },
          actorRole: context?.actorRole ?? null,
        });
        payload.workKind = kind.workKind;
        payload.answersServiceId = kind.answersServiceId;
        if (kind.changed) {
          kindChange = {
            before: { workKind: existing.workKind, answersServiceId: existing.answersServiceId },
            after: { workKind: kind.workKind, answersServiceId: kind.answersServiceId },
          };
        }
      }
      const [service] = await tx.update(services).set({ ...payload, updatedAt: new Date() }).where(and(eq(services.orgId, this.orgId), eq(services.id, id))).returning();
      if (!service) {
        return undefined;
      }
      if (kindChange) {
        // D7: the kind decides whether the visit's line is $0 and what the
        // ledger credits - a money mutation, logged with the two fields.
        await this.recordAuditLogTx(tx, {
          entityType: "service",
          entityId: service.id,
          action: "work_kind_changed",
          actor: context?.actor ?? null,
          before: kindChange.before,
          after: kindChange.after,
        });
      }

      if (payload.appointmentId !== undefined && service.appointmentId) {
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, service.appointmentId)));
        if (appointment) {
          await tx
            .update(services)
            .set({
              status: appointment.status === "COMPLETED" ? "COMPLETED" : appointment.status === "CANCELED" ? "CANCELLED" : "SCHEDULED",
              assignedTechnicianId: appointment.assignedTechnicianId || null,
              updatedAt: new Date(),
            })
            .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)));

          if (!appointment.serviceId) {
            await this.setAppointmentRepresentativeTx(tx, appointment, service.id, context?.actor);
          }
        }
      }

      const [updatedService] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, id)));
      // Pass 32 (C5.1a): the generic row for whatever else the PATCH moved
      // (type, price, duration, dates, notes, the visit it was placed on and
      // the status / technician that placement set). When the kind moved,
      // work_kind_changed above has those two fields - they are taken out
      // of this diff so one save writes one row per fact, not two.
      if (updatedService) {
        if (kindChange) {
          await this.auditChangeTx(tx, "service", id, serviceAuditSnapshotWithoutKind(existing), serviceAuditSnapshotWithoutKind(updatedService), context?.actor);
        } else {
          await this.auditChangeTx(tx, "service", id, serviceAuditSnapshot(existing), serviceAuditSnapshot(updatedService), context?.actor);
        }
      }
      return updatedService;
    });
  }

  // Pass 32 (C5.1a): the hard delete is recorded with the before snapshot -
  // `deleted` on the service and, when it was the visit's last service, on
  // the visit that went with it; a visit that lost one of several gets an
  // `update` (its representative and its services list).
  async deleteService(id: string, actor?: AuditActor | null): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [service] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, id)));
      if (!service) {
        return false;
      }

      const linkedServiceRecords = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.serviceId, id)));
      if (linkedServiceRecords.length) {
        throw new Error("Completed services with service records cannot be deleted");
      }

      const linkedOpportunities = await tx.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.sourceServiceId, id)));
      if (linkedOpportunities.length) {
        throw new Error("Services with linked opportunities cannot be deleted");
      }

      if (service.appointmentId) {
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, service.appointmentId)));
        const siblingServices = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.appointmentId, service.appointmentId)));
        const remainingSiblings = siblingServices.filter((sibling) => sibling.id !== id);
        await tx.delete(services).where(and(eq(services.orgId, this.orgId), eq(services.id, id)));
        await this.auditDeletedTx(tx, "service", service.id, serviceAuditSnapshot(service), actor);

        if (remainingSiblings.length === 0) {
          // Pass 32: the visit's crew rows (appointment_technicians, Pass 30)
          // reference the visit, so they go first - since Pass 30 this delete
          // had failed on that foreign key (400) whenever the visit had a
          // technician, which is every placed visit.
          await tx.delete(appointmentTechnicians).where(and(eq(appointmentTechnicians.orgId, this.orgId), eq(appointmentTechnicians.appointmentId, service.appointmentId)));
          await tx.delete(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, service.appointmentId)));
          if (appointment) {
            await this.auditDeletedTx(tx, "appointment", appointment.id, appointmentAuditSnapshot(appointment, siblingServices), actor);
          }
        } else {
          const [representative] = remainingSiblings;
          const [updatedAppointment] = await tx
            .update(appointments)
            .set({ serviceId: representative.id })
            .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, service.appointmentId)))
            .returning();
          if (appointment && updatedAppointment) {
            await this.auditChangeTx(tx, "appointment", appointment.id, appointmentAuditSnapshot(appointment, siblingServices), appointmentAuditSnapshot(updatedAppointment, remainingSiblings), actor);
          }
        }

        return true;
      }

      await tx.delete(services).where(and(eq(services.orgId, this.orgId), eq(services.id, id)));
      await this.auditDeletedTx(tx, "service", service.id, serviceAuditSnapshot(service), actor);
      return true;
    });
  }

  private async createOpportunityActivityTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    data: Omit<InsertOpportunityActivity, "orgId">,
  ): Promise<OpportunityActivity> {
    const [activity] = await tx.insert(opportunityActivities).values({ ...data, orgId: this.orgId }).returning();
    return activity;
  }

  private async createOpportunityCommunicationTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    {
      opportunity,
      activity,
      subject,
      body,
      nextActionDate,
      actorLabel,
    }: {
      opportunity: Opportunity;
      activity: OpportunityActivity;
      subject: string;
      body: string;
      nextActionDate?: string | null;
      actorLabel?: string | null;
    },
  ): Promise<Communication> {
    const [linkedService] = opportunity.sourceServiceId
      ? await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, opportunity.sourceServiceId)))
      : [undefined];
    const [linkedLocation] = !linkedService
      ? await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, opportunity.locationId)))
      : [undefined];
    const customerId = linkedService?.customerId || linkedLocation?.customerId;

    if (!customerId) {
      throw new Error("Opportunity communication requires a linked customer");
    }

    const [existing] = await tx
      .select()
      .from(communications)
      .where(and(eq(communications.orgId, this.orgId), eq(communications.opportunityActivityId, activity.id)));

    if (existing) {
      return existing;
    }

    const [communication] = await tx.insert(communications).values({
      orgId: this.orgId,
      customerId,
      locationId: opportunity.locationId,
      opportunityId: opportunity.id,
      opportunityActivityId: activity.id,
      type: "OPPORTUNITY_CALL",
      direction: "outbound",
      subject,
      body,
      nextActionDate: nextActionDate || null,
      actorLabel: actorLabel || null,
      sentAt: activity.createdAt,
      status: "logged",
    }).returning();

    return communication;
  }

  // Pass 25 (C4.1): the queue's search, every filter applied in SQL like
  // listPayments. The location and zip filters are subqueries on `locations`
  // rather than a join so the select stays the plain row every caller
  // renders; the customer-name half of the location search goes one level
  // deeper the same way. Ordering is unchanged: next action (else due)
  // ascending, then created.
  async getOpportunities(filters: OpportunityFilters = {}): Promise<Opportunity[]> {
    const conditions: SQL[] = [eq(opportunities.orgId, this.orgId)];
    if (filters.status) conditions.push(eq(opportunities.status, filters.status));
    if (filters.dueFrom) conditions.push(sql`coalesce(${opportunities.nextActionDate}, ${opportunities.dueDate}) >= ${filters.dueFrom}`);
    if (filters.dueTo) conditions.push(sql`coalesce(${opportunities.nextActionDate}, ${opportunities.dueDate}) <= ${filters.dueTo}`);
    if (filters.serviceTypeId) conditions.push(eq(opportunities.serviceTypeId, filters.serviceTypeId));
    if (filters.categoryKey) conditions.push(eq(opportunities.categoryKey, filters.categoryKey));
    if (filters.workType) conditions.push(eq(opportunities.workType, filters.workType));
    if (filters.source) conditions.push(eq(opportunities.source, filters.source));
    if (filters.assignedUserId === null) conditions.push(isNull(opportunities.assignedUserId));
    else if (filters.assignedUserId) conditions.push(eq(opportunities.assignedUserId, filters.assignedUserId));
    const zipPrefix = filters.zip?.trim();
    if (zipPrefix) {
      conditions.push(
        inArray(
          opportunities.locationId,
          db
            .select({ id: locations.id })
            .from(locations)
            .where(and(eq(locations.orgId, this.orgId), like(locations.zip, `${escapeLikePattern(zipPrefix)}%`))),
        ),
      );
    }
    const term = filters.location?.trim();
    if (term) {
      const pattern = `%${escapeLikePattern(term)}%`;
      conditions.push(
        inArray(
          opportunities.locationId,
          db
            .select({ id: locations.id })
            .from(locations)
            .where(and(
              eq(locations.orgId, this.orgId),
              or(
                ilike(locations.name, pattern),
                ilike(locations.address, pattern),
                ilike(locations.city, pattern),
                inArray(
                  locations.customerId,
                  db
                    .select({ id: customers.id })
                    .from(customers)
                    .where(and(eq(customers.orgId, this.orgId), or(ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, pattern), ilike(customers.companyName, pattern)))),
                ),
              ),
            )),
        ),
      );
    }

    return db
      .select()
      .from(opportunities)
      .where(and(...conditions))
      .orderBy(sql`coalesce(${opportunities.nextActionDate}, ${opportunities.dueDate}) asc`, asc(opportunities.createdAt));
  }

  async getOpportunity(id: string): Promise<Opportunity | undefined> {
    const [opportunity] = await db.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, id)));
    return opportunity;
  }

  async getOpportunitiesByLocation(locationId: string): Promise<Opportunity[]> {
    return db.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.locationId, locationId))).orderBy(asc(opportunities.dueDate));
  }

  // Pass 26 (C4.1b): the ONE insert path for an opportunity, called by the
  // four runtime writers (the service-record follow-up, the agreement
  // contact-required cycle, the agreement cancellation's retention row and
  // the appointment disposition's choice). It resolves the org's assignment
  // rules against the row's two axes, its source and its location's zip
  // (shared/opportunity-assignment.ts resolveAssignmentRule: the first
  // active, sound match in sort order wins; none leaves the row unassigned
  // exactly as before this pass), stamps assignedUserId / assignedAt /
  // assignedByRuleId on the insert itself, and writes one
  // `opportunity_auto_assigned` audit row under the SYSTEM actor naming the
  // rule and the user - a rule is the office's standing instruction, not a
  // person's permission (canon §17). The rules, zones, users and categories
  // are loaded once per transaction, so a disposition inserting one row per
  // service reads them once. The dead `createOpportunity` (no route, no
  // caller) was removed in this pass so nothing can insert around the rules.
  private assignmentContexts = new WeakMap<object, Promise<OpportunityAssignmentContext>>();

  private loadOpportunityAssignmentContextTx(tx: DbTransaction): Promise<OpportunityAssignmentContext> {
    let pending = this.assignmentContexts.get(tx);
    if (!pending) {
      pending = (async () => {
        const rules = await tx
          .select()
          .from(opportunityAssignmentRules)
          .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.isActive, true)));
        const zoneRows = await tx.select().from(zones).where(eq(zones.orgId, this.orgId));
        const userRows = await tx
          .select({ id: users.id, firstName: users.firstName, lastName: users.lastName, status: users.status })
          .from(users)
          .where(eq(users.orgId, this.orgId));
        const categories = await tx
          .select({ key: opportunityCategories.key, label: opportunityCategories.label })
          .from(opportunityCategories)
          .where(eq(opportunityCategories.orgId, this.orgId));
        return { rules: sortAssignmentRules(rules), zones: zoneRows, users: userRows, categories };
      })();
      this.assignmentContexts.set(tx, pending);
    }
    return pending;
  }

  private async insertOpportunityTx(tx: DbTransaction, values: InsertOpportunity): Promise<Opportunity> {
    const context = await this.loadOpportunityAssignmentContextTx(tx);
    let matched: OpportunityAssignmentRule | null = null;
    if (context.rules.length) {
      const [location] = await tx.select({ zip: locations.zip }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, values.locationId)));
      matched = resolveAssignmentRule(context.rules, context.zones, context.users, {
        categoryKey: values.categoryKey,
        workType: values.workType,
        source: values.source ?? "NON_CONTRACT_FOLLOW_UP",
        zip: location?.zip ?? null,
      }).rule;
    }
    const [created] = await tx.insert(opportunities).values({
      ...values,
      orgId: this.orgId,
      assignedUserId: matched?.assignedUserId ?? null,
      assignedAt: matched ? new Date() : null,
      assignedByRuleId: matched?.id ?? null,
    }).returning();
    if (matched) {
      const rule = matched;
      const assignedTo = context.users.find((user) => user.id === rule.assignedUserId) ?? null;
      await this.recordAuditLogTx(tx, {
        entityType: "opportunity",
        entityId: created.id,
        action: "opportunity_auto_assigned",
        actor: SYSTEM_AUDIT_ACTOR,
        before: {
          assignedUserId: null,
          assignedTo: null,
          assignedAt: null,
          assignedByRuleId: null,
          assignedByRule: null,
          categoryKey: created.categoryKey,
          workType: created.workType,
        },
        after: {
          assignedUserId: created.assignedUserId,
          assignedTo: assignedTo ? userDisplayName(assignedTo) : null,
          assignedAt: created.assignedAt ? new Date(created.assignedAt).toISOString() : null,
          assignedByRuleId: rule.id,
          assignedByRule: describeAssignmentRule(rule, context),
          categoryKey: created.categoryKey,
          workType: created.workType,
        },
      });
    }
    return created;
  }

  // Pass 25: the PATCH. Content (notes, the two dates), the taxonomy (a
  // category must be an active key of this org's list; the work type is the
  // enum, checked by the route) and the assignee (an active user of this org,
  // or null to unassign; assignedAt stamped on every change; the route holds
  // the ASSIGN_OPPORTUNITY gate). One audit `update` on the opportunity when
  // the assignee, category or work type actually moved, the users named
  // before and after so the History tab reads as people rather than ids - an
  // unchanged field, or a notes-only edit, writes nothing.
  async updateOpportunity(id: string, data: OpportunityUpdateInput, actor?: AuditActor): Promise<Opportunity | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, id)));
      if (!existing) return undefined;

      const payload: Record<string, unknown> = { updatedAt: new Date() };
      if (data.notes !== undefined) payload.notes = data.notes;
      if (data.nextActionDate !== undefined) {
        payload.nextActionDate = normalizeDateOnly(data.nextActionDate as any);
      }
      if (data.dueDate !== undefined) {
        const normalizedDueDate = normalizeDateOnly(data.dueDate as any);
        if (normalizedDueDate !== null) {
          payload.dueDate = normalizedDueDate;
        }
      }
      if (data.workType !== undefined) payload.workType = data.workType;
      if (data.categoryKey !== undefined && data.categoryKey !== existing.categoryKey) {
        await this.assertActiveOpportunityCategoryTx(tx, data.categoryKey);
        payload.categoryKey = data.categoryKey;
      }
      if (data.assignedUserId !== undefined) {
        const nextAssignee = data.assignedUserId || null;
        if (nextAssignee !== (existing.assignedUserId ?? null)) {
          await this.assertActiveOrgUserTx(tx, nextAssignee, "Assignee");
          payload.assignedUserId = nextAssignee;
          payload.assignedAt = nextAssignee ? new Date() : null;
          // Pass 26: a person's reassignment overrides a rule's. The row no
          // longer reads as auto-assigned, and the audit `update` below shows
          // the rule going to null beside the users before and after.
          payload.assignedByRuleId = null;
        }
      }

      const [updated] = await tx.update(opportunities).set(payload).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, id))).returning();
      if (!updated) return undefined;

      const before = await this.opportunityAuditSnapshotTx(tx, existing);
      const after = await this.opportunityAuditSnapshotTx(tx, updated);
      if (JSON.stringify(before) !== JSON.stringify(after)) {
        await this.recordAuditLogTx(tx, {
          entityType: "opportunity",
          entityId: updated.id,
          action: "update",
          actor,
          before,
          after,
        });
      }
      return updated;
    });
  }

  // The slice of an opportunity an audit row snapshots: the assignee (id and
  // name), when it was assigned, and the two taxonomy axes.
  private async opportunityAuditSnapshotTx(reader: Pick<typeof db, "select">, row: Opportunity) {
    return {
      assignedUserId: row.assignedUserId ?? null,
      assignedTo: await this.describeUserTx(reader, row.assignedUserId),
      assignedAt: row.assignedAt ? new Date(row.assignedAt).toISOString() : null,
      // Pass 26: the rule that auto-assigned the row, if one did - so a
      // manual reassignment of an auto-assigned row reads as a person
      // overriding a rule.
      assignedByRuleId: row.assignedByRuleId ?? null,
      assignedByRule: await this.describeAssignmentRuleTx(reader, row.assignedByRuleId),
      categoryKey: row.categoryKey,
      workType: row.workType,
    };
  }

  // "Service due · Any work type · Zone North · Any source -> Heritage
  // Support" for an audit snapshot; null when the row was not rule-assigned
  // or the rule is gone.
  private async describeAssignmentRuleTx(reader: Pick<typeof db, "select">, ruleId: string | null | undefined): Promise<string | null> {
    if (!ruleId) return null;
    const [rule] = await reader
      .select()
      .from(opportunityAssignmentRules)
      .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.id, ruleId)));
    if (!rule) return null;
    const zoneRows = rule.zoneId
      ? await reader.select({ id: zones.id, name: zones.name }).from(zones).where(and(eq(zones.orgId, this.orgId), eq(zones.id, rule.zoneId)))
      : [];
    const categories = await reader
      .select({ key: opportunityCategories.key, label: opportunityCategories.label })
      .from(opportunityCategories)
      .where(eq(opportunityCategories.orgId, this.orgId));
    const userRows = await reader
      .select({ id: users.id, firstName: users.firstName, lastName: users.lastName })
      .from(users)
      .where(and(eq(users.orgId, this.orgId), eq(users.id, rule.assignedUserId)));
    return describeAssignmentRule(rule, { zones: zoneRows, categories, users: userRows });
  }

  // An assignee must be a user of THIS org who can still log in. Null passes:
  // it is how an opportunity is unassigned.
  private async assertActiveOrgUserTx(reader: Pick<typeof db, "select">, userId: string | null | undefined, label: string): Promise<void> {
    if (!userId) return;
    const [user] = await reader.select({ id: users.id, status: users.status }).from(users).where(and(eq(users.orgId, this.orgId), eq(users.id, userId)));
    if (!user) {
      throw new Error(`${label} not found`);
    }
    if (user.status !== "active") {
      throw new Error(`${label} must be an active user`);
    }
  }

  // A hand-picked category must be one of this org's and active; a row that
  // already carries a since-deactivated key keeps it (the check runs only on
  // a change).
  private async assertActiveOpportunityCategoryTx(reader: Pick<typeof db, "select">, key: string): Promise<void> {
    const [category] = await reader
      .select({ id: opportunityCategories.id, isActive: opportunityCategories.isActive })
      .from(opportunityCategories)
      .where(and(eq(opportunityCategories.orgId, this.orgId), eq(opportunityCategories.key, key)));
    if (!category) {
      throw new Error("Opportunity category not found");
    }
    if (!category.isActive) {
      throw new Error("That opportunity category is inactive");
    }
  }

  async getOpportunityDispositions(includeInactive = false): Promise<OpportunityDisposition[]> {
    const items = await db.select().from(opportunityDispositions).where(eq(opportunityDispositions.orgId, this.orgId)).orderBy(asc(opportunityDispositions.sortOrder), asc(opportunityDispositions.label));
    if (includeInactive) return items;
    return items.filter((item) => item.isActive);
  }

  async createOpportunityDisposition(data: InsertOpportunityDisposition): Promise<OpportunityDisposition> {
    const [item] = await db.insert(opportunityDispositions).values({ ...data, orgId: this.orgId }).returning();
    return item;
  }

  async updateOpportunityDisposition(id: string, data: Partial<InsertOpportunityDisposition>): Promise<OpportunityDisposition | undefined> {
    const [item] = await db
      .update(opportunityDispositions)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(opportunityDispositions.orgId, this.orgId), eq(opportunityDispositions.id, id)))
      .returning();
    return item;
  }

  // Pass 25: the settings-managed category list, in sort order. The
  // active-only read is what the queue's hand-pick offers; the full read is
  // what Settings and the filters show, since a row may carry a key the
  // office has since deactivated and the filter must still find it.
  async getOpportunityCategories(includeInactive = false): Promise<OpportunityCategory[]> {
    const items = await db
      .select()
      .from(opportunityCategories)
      .where(eq(opportunityCategories.orgId, this.orgId))
      .orderBy(asc(opportunityCategories.sortOrder), asc(opportunityCategories.label));
    return includeInactive ? items : items.filter((item) => item.isActive);
  }

  // Label, order and the active flag only: the key is fixed (the five seeded
  // keys, owner 2026-09-19) and nothing creates or deletes a row.
  async updateOpportunityCategory(id: string, data: OpportunityCategoryUpdateInput): Promise<OpportunityCategory | undefined> {
    const payload: Partial<InsertOpportunityCategory> & { updatedAt: Date } = { updatedAt: new Date() };
    if (data.label !== undefined) payload.label = data.label.trim();
    if (data.isActive !== undefined) payload.isActive = data.isActive;
    if (data.sortOrder !== undefined) payload.sortOrder = data.sortOrder;
    const [item] = await db
      .update(opportunityCategories)
      .set(payload)
      .where(and(eq(opportunityCategories.orgId, this.orgId), eq(opportunityCategories.id, id)))
      .returning();
    return item;
  }

  // Pass 26 (C4.1b): zones - named zip-code lists (shared/zones.ts). The
  // list is normalized to unique five-digit ZIPs; an entry that is not a ZIP
  // or a ZIP+4 is refused by name, never dropped. A zone named by a rule
  // cannot be deleted (409 ZONE_IN_USE): deactivate it, and every rule on it
  // is skipped and says so on the Settings card.
  async getZones(includeInactive = false): Promise<Zone[]> {
    const rows = await db.select().from(zones).where(eq(zones.orgId, this.orgId)).orderBy(asc(zones.sortOrder), asc(zones.name));
    return includeInactive ? rows : rows.filter((zone) => zone.isActive);
  }

  private normalizeZoneZipCodes(values: string[]): string[] {
    const { zipCodes, invalid } = normalizeZipCodes(values);
    if (invalid.length) {
      throw new OpportunityAssignmentError(
        400,
        "ZIP_CODES_INVALID",
        `Not a five-digit ZIP code: ${invalid.join(", ")}. Enter five digits per entry (a ZIP+4 is kept as its first five).`,
      );
    }
    if (!zipCodes.length) {
      throw new OpportunityAssignmentError(400, "ZIP_CODES_REQUIRED", "A zone needs at least one ZIP code");
    }
    return zipCodes;
  }

  async createZone(data: ZoneInput): Promise<Zone> {
    const name = data.name.trim();
    if (!name) throw new OpportunityAssignmentError(400, "ZONE_NAME_REQUIRED", "A zone needs a name");
    const zipCodes = this.normalizeZoneZipCodes(data.zipCodes);
    try {
      const [zone] = await db
        .insert(zones)
        .values({
          orgId: this.orgId,
          name,
          zipCodes,
          isActive: data.isActive ?? true,
          sortOrder: data.sortOrder ?? 0,
          notes: data.notes?.trim() || null,
        })
        .returning();
      return zone;
    } catch (err: any) {
      if (err?.code === "23505") throw new OpportunityAssignmentError(409, "ZONE_NAME_TAKEN", `A zone named "${name}" already exists`);
      throw err;
    }
  }

  async updateZone(id: string, data: ZoneUpdateInput): Promise<Zone | undefined> {
    const payload: Partial<InsertZone> & { updatedAt: Date } = { updatedAt: new Date() };
    if (data.name !== undefined) {
      const name = data.name.trim();
      if (!name) throw new OpportunityAssignmentError(400, "ZONE_NAME_REQUIRED", "A zone needs a name");
      payload.name = name;
    }
    if (data.zipCodes !== undefined) payload.zipCodes = this.normalizeZoneZipCodes(data.zipCodes);
    if (data.isActive !== undefined) payload.isActive = data.isActive;
    if (data.sortOrder !== undefined) payload.sortOrder = data.sortOrder;
    if (data.notes !== undefined) payload.notes = data.notes?.trim() || null;
    try {
      const [zone] = await db.update(zones).set(payload).where(and(eq(zones.orgId, this.orgId), eq(zones.id, id))).returning();
      return zone;
    } catch (err: any) {
      if (err?.code === "23505") throw new OpportunityAssignmentError(409, "ZONE_NAME_TAKEN", `A zone named "${payload.name}" already exists`);
      throw err;
    }
  }

  async deleteZone(id: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [zone] = await tx.select().from(zones).where(and(eq(zones.orgId, this.orgId), eq(zones.id, id)));
      if (!zone) return false;
      const [usage] = await tx
        .select({ rules: count() })
        .from(opportunityAssignmentRules)
        .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.zoneId, id)));
      const inUse = Number(usage?.rules ?? 0);
      if (inUse > 0) {
        throw new OpportunityAssignmentError(
          409,
          "ZONE_IN_USE",
          `${inUse} assignment rule(s) name zone "${zone.name}" - change or delete those rules first, or deactivate the zone instead`,
        );
      }
      await tx.delete(zones).where(and(eq(zones.orgId, this.orgId), eq(zones.id, id)));
      return true;
    });
  }

  // Pass 26 (C4.1b): the assignment rules, evaluated in sort order at every
  // opportunity's creation (insertOpportunityTx). A rule must name an ACTIVE
  // user of this org when its user is set or changed (a rule whose user
  // later goes inactive is skipped by the resolver and reported on the card,
  // never re-pointed); its category must be one of this org's keys and its
  // zone one of this org's zones. A rule that has assigned rows cannot be
  // deleted (409 RULE_IN_USE) - those rows carry assigned_by_rule_id as
  // their history - deactivate it instead. A reorder names every rule of
  // the org exactly once.
  async getOpportunityAssignmentRules(includeInactive = false): Promise<OpportunityAssignmentRule[]> {
    const rows = await db.select().from(opportunityAssignmentRules).where(eq(opportunityAssignmentRules.orgId, this.orgId));
    const sorted = sortAssignmentRules(rows);
    return includeInactive ? sorted : sorted.filter((rule) => rule.isActive);
  }

  private async assertAssignmentRuleMatchersTx(reader: Pick<typeof db, "select">, data: { categoryKey?: string | null; zoneId?: string | null }): Promise<void> {
    if (data.categoryKey) {
      const [category] = await reader
        .select({ id: opportunityCategories.id })
        .from(opportunityCategories)
        .where(and(eq(opportunityCategories.orgId, this.orgId), eq(opportunityCategories.key, data.categoryKey)));
      if (!category) {
        throw new OpportunityAssignmentError(400, "RULE_CATEGORY_UNKNOWN", `"${data.categoryKey}" is not one of this organization's opportunity categories`);
      }
    }
    if (data.zoneId) {
      const [zone] = await reader.select({ id: zones.id }).from(zones).where(and(eq(zones.orgId, this.orgId), eq(zones.id, data.zoneId)));
      if (!zone) throw new OpportunityAssignmentError(400, "RULE_ZONE_UNKNOWN", "Zone not found");
    }
  }

  private async assertAssignmentRuleUserTx(reader: Pick<typeof db, "select">, userId: string): Promise<void> {
    try {
      await this.assertActiveOrgUserTx(reader, userId, "Assignee");
    } catch (err) {
      throw new OpportunityAssignmentError(400, "RULE_ASSIGNEE_INVALID", err instanceof Error ? err.message : String(err));
    }
  }

  async createOpportunityAssignmentRule(data: OpportunityAssignmentRuleInput): Promise<OpportunityAssignmentRule> {
    return db.transaction(async (tx) => {
      await this.assertAssignmentRuleMatchersTx(tx, data);
      await this.assertAssignmentRuleUserTx(tx, data.assignedUserId);
      let sortOrder = data.sortOrder;
      if (sortOrder === undefined) {
        const [last] = await tx
          .select({ last: max(opportunityAssignmentRules.sortOrder) })
          .from(opportunityAssignmentRules)
          .where(eq(opportunityAssignmentRules.orgId, this.orgId));
        sortOrder = Number(last?.last ?? 0) + 10;
      }
      const [rule] = await tx
        .insert(opportunityAssignmentRules)
        .values({
          orgId: this.orgId,
          sortOrder,
          categoryKey: data.categoryKey || null,
          workType: data.workType || null,
          zoneId: data.zoneId || null,
          source: data.source || null,
          assignedUserId: data.assignedUserId,
          isActive: data.isActive ?? true,
        })
        .returning();
      return rule;
    });
  }

  async updateOpportunityAssignmentRule(id: string, data: OpportunityAssignmentRuleUpdateInput): Promise<OpportunityAssignmentRule | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(opportunityAssignmentRules)
        .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.id, id)));
      if (!existing) return undefined;
      await this.assertAssignmentRuleMatchersTx(tx, data);
      if (data.assignedUserId !== undefined && data.assignedUserId !== existing.assignedUserId) {
        await this.assertAssignmentRuleUserTx(tx, data.assignedUserId);
      }
      const payload: Partial<InsertOpportunityAssignmentRule> & { updatedAt: Date } = { updatedAt: new Date() };
      if (data.categoryKey !== undefined) payload.categoryKey = data.categoryKey || null;
      if (data.workType !== undefined) payload.workType = data.workType || null;
      if (data.zoneId !== undefined) payload.zoneId = data.zoneId || null;
      if (data.source !== undefined) payload.source = data.source || null;
      if (data.assignedUserId !== undefined) payload.assignedUserId = data.assignedUserId;
      if (data.isActive !== undefined) payload.isActive = data.isActive;
      if (data.sortOrder !== undefined) payload.sortOrder = data.sortOrder;
      const [rule] = await tx
        .update(opportunityAssignmentRules)
        .set(payload)
        .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.id, id)))
        .returning();
      return rule;
    });
  }

  async deleteOpportunityAssignmentRule(id: string): Promise<boolean> {
    return db.transaction(async (tx) => {
      const [rule] = await tx
        .select()
        .from(opportunityAssignmentRules)
        .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.id, id)));
      if (!rule) return false;
      const [usage] = await tx
        .select({ assigned: count() })
        .from(opportunities)
        .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.assignedByRuleId, id)));
      const assigned = Number(usage?.assigned ?? 0);
      if (assigned > 0) {
        throw new OpportunityAssignmentError(
          409,
          "RULE_IN_USE",
          `${assigned} opportunit${assigned === 1 ? "y was" : "ies were"} assigned by this rule and carry it as history - deactivate the rule instead of deleting it`,
        );
      }
      await tx.delete(opportunityAssignmentRules).where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.id, id)));
      return true;
    });
  }

  async reorderOpportunityAssignmentRules(ids: string[]): Promise<OpportunityAssignmentRule[]> {
    return db.transaction(async (tx) => {
      const rows = await tx.select().from(opportunityAssignmentRules).where(eq(opportunityAssignmentRules.orgId, this.orgId));
      const known = new Set(rows.map((rule) => rule.id));
      const seen = new Set<string>();
      const invalid = () => new OpportunityAssignmentError(400, "RULE_ORDER_INVALID", "The order must name every assignment rule of this organization exactly once");
      for (const id of ids) {
        if (!known.has(id) || seen.has(id)) throw invalid();
        seen.add(id);
      }
      if (seen.size !== known.size) throw invalid();
      const now = new Date();
      for (let index = 0; index < ids.length; index++) {
        await tx
          .update(opportunityAssignmentRules)
          .set({ sortOrder: (index + 1) * 10, updatedAt: now })
          .where(and(eq(opportunityAssignmentRules.orgId, this.orgId), eq(opportunityAssignmentRules.id, ids[index])));
      }
      const updated = await tx.select().from(opportunityAssignmentRules).where(eq(opportunityAssignmentRules.orgId, this.orgId));
      return sortAssignmentRules(updated);
    });
  }

  async getOpportunityActivitiesByOpportunity(opportunityId: string): Promise<OpportunityActivity[]> {
    return db
      .select()
      .from(opportunityActivities)
      .where(and(eq(opportunityActivities.orgId, this.orgId), eq(opportunityActivities.opportunityId, opportunityId)))
      .orderBy(desc(opportunityActivities.createdAt));
  }

  async applyOpportunityDisposition(input: ApplyOpportunityDispositionInput): Promise<Opportunity | undefined> {
    return db.transaction(async (tx) => {
      const [opportunity] = await tx.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, input.opportunityId)));
      if (!opportunity) return undefined;

      const [disposition] = await tx.select().from(opportunityDispositions).where(and(eq(opportunityDispositions.orgId, this.orgId), eq(opportunityDispositions.id, input.dispositionId)));
      if (!disposition) {
        throw new Error("Opportunity disposition not found");
      }

      const normalizedOverride = normalizeDateOnly(input.nextActionDate);
      const defaultNextActionDate = disposition.isTerminal
        ? null
        : disposition.defaultCallbackDays !== null && disposition.defaultCallbackDays !== undefined
          ? addDays(normalizeDateOnly(new Date())!, disposition.defaultCallbackDays)
          : normalizeDateOnly(opportunity.nextActionDate) || normalizeDateOnly(opportunity.dueDate);
      const nextActionDate = normalizedOverride !== null ? normalizedOverride : defaultNextActionDate;
      const touchedAt = new Date();
      const shouldTrackContact = disposition.key !== "REMOVE_FROM_QUEUE" && disposition.key !== "CONVERTED_TO_SERVICE";

      const [updatedOpportunity] = await tx
        .update(opportunities)
        .set({
          status: disposition.resultingStatus,
          nextActionDate,
          lastDispositionKey: disposition.key,
          lastDispositionLabel: disposition.label,
          lastDispositionAt: touchedAt,
          lastContactedAt: shouldTrackContact ? touchedAt : opportunity.lastContactedAt,
          contactedAt: shouldTrackContact && !opportunity.contactedAt ? touchedAt : opportunity.contactedAt,
          dismissedAt: disposition.resultingStatus === "DISMISSED" ? touchedAt : null,
          dismissedReason: disposition.resultingStatus === "DISMISSED" ? disposition.label : null,
          notes: input.notes !== undefined && input.notes !== null ? input.notes.trim() || null : opportunity.notes,
          updatedAt: touchedAt,
        })
        .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, input.opportunityId)))
        .returning();

      const activity = await this.createOpportunityActivityTx(tx, {
        opportunityId: opportunity.id,
        dispositionKey: disposition.key,
        dispositionLabel: disposition.label,
        notes: input.notes?.trim() || null,
        nextActionDate,
        createdByUserId: input.actor?.userId || null,
        createdByLabel: input.actor?.actorLabel || null,
      });

      const bodyParts = [
        `Disposition: ${disposition.label}`,
        input.notes?.trim() ? `Notes: ${input.notes.trim()}` : null,
        nextActionDate ? `Next Action: ${nextActionDate}` : null,
      ].filter(Boolean);

      await this.createOpportunityCommunicationTx(tx, {
        opportunity: updatedOpportunity,
        activity,
        subject: `Opportunity Call - ${disposition.label}`,
        body: bodyParts.join("\n"),
        nextActionDate,
        actorLabel: input.actor?.actorLabel || null,
      });

      return updatedOpportunity;
    });
  }

  async convertOpportunityToService(id: string, actor?: AuditActor): Promise<{ opportunity: Opportunity; service: Service } | undefined> {
    return db.transaction(async (tx) => {
      const [opportunity] = await tx.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, id)));
      if (!opportunity) return undefined;
      if (opportunity.status === "DISMISSED") {
        throw new Error("Dismissed opportunities cannot be converted");
      }

      if (opportunity.convertedServiceId) {
        const [existingService] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, opportunity.convertedServiceId)));
        if (existingService) return { opportunity, service: existingService };
      }
      if (opportunity.status === "CONVERTED") {
        throw new Error("Converted opportunity is missing its linked service");
      }

      const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, opportunity.locationId)));
      if (!location) {
        throw new Error("Opportunity location not found");
      }

      const [serviceType] = opportunity.serviceTypeId
        ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, opportunity.serviceTypeId)))
        : [undefined];
      const [convertedDisposition] = await tx
        .select()
        .from(opportunityDispositions)
        .where(and(eq(opportunityDispositions.orgId, this.orgId), eq(opportunityDispositions.key, "CONVERTED_TO_SERVICE")));

      const [linkedGeneratedService] = opportunity.sourceServiceId
        ? await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, opportunity.sourceServiceId)))
        : [undefined];

      // Pass 24 (C3.7): the converted service takes its type's kind. A
      // CALLBACK type answers the opportunity's SOURCE service - the visit
      // this follow-up came from - when that service qualifies (completed,
      // same location, not itself a callback). With no source at all the
      // conversion is refused rather than silently re-kinded: the office
      // creates the callback from the location's Services tab and picks the
      // service it answers.
      const convertedKind = linkedGeneratedService?.source === "AGREEMENT_GENERATED"
        ? null
        : await (async () => {
            const typeKind = defaultWorkKindForService({ typeKind: serviceType?.workKind, source: "MANUAL", hasAgreement: false });
            if (typeKind === "CALLBACK" && !opportunity.sourceServiceId) {
              throw new ServiceKindError(
                400,
                "CALLBACK_LINK_REQUIRED",
                `"${serviceType?.name ?? "This service type"}" is a callback type and this opportunity has no source service to answer. Create the callback from the location's Services tab and pick the service it answers.`,
              );
            }
            return this.resolveServiceWorkKindTx(tx, {
              serviceId: null,
              locationId: location.id,
              agreementId: null,
              source: "MANUAL",
              serviceTypeId: opportunity.serviceTypeId || null,
              requestedWorkKind: undefined,
              requestedAnswersServiceId: typeKind === "CALLBACK" ? opportunity.sourceServiceId ?? null : undefined,
              current: null,
              actorRole: null,
            });
          })();

      const service = linkedGeneratedService?.source === "AGREEMENT_GENERATED"
        ? linkedGeneratedService
        : (await tx.insert(services).values({
            orgId: this.orgId,
            customerId: location.customerId,
            locationId: location.id,
            serviceTypeId: opportunity.serviceTypeId || null,
            workKind: convertedKind!.workKind,
            answersServiceId: convertedKind!.answersServiceId,
            dueDate: opportunity.dueDate,
            expectedDurationMinutes: serviceType?.estimatedDuration ?? null,
            priceCents: serviceType?.defaultPriceCents ?? null,
            status: "PENDING_SCHEDULING",
            source: "MANUAL",
            notes: opportunity.notes || `Converted from opportunity: ${opportunity.opportunityType || serviceType?.name || "Opportunity"}`,
          }).returning())[0];

      // Pass 32 (C5.1a): a conversion that made a new service records it; one
      // that reused the agreement's generated service made nothing.
      if (linkedGeneratedService?.source !== "AGREEMENT_GENERATED") {
        await this.auditCreatedTx(tx, "service", service.id, serviceAuditSnapshot(service), actor);
      }

      const [updatedOpportunity] = await tx
        .update(opportunities)
        .set({
          status: convertedDisposition?.resultingStatus || "CONVERTED",
          convertedServiceId: service.id,
          nextActionDate: null,
          lastDispositionKey: convertedDisposition?.key || "CONVERTED_TO_SERVICE",
          lastDispositionLabel: convertedDisposition?.label || "Converted to Service",
          lastDispositionAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, id)))
        .returning();

      const activity = await this.createOpportunityActivityTx(tx, {
        opportunityId: updatedOpportunity.id,
        dispositionKey: convertedDisposition?.key || "CONVERTED_TO_SERVICE",
        dispositionLabel: convertedDisposition?.label || "Converted to Service",
        notes: `Converted to pending service ${service.id}`,
        nextActionDate: null,
        createdByUserId: actor?.userId || null,
        createdByLabel: actor?.actorLabel || null,
      });

      await this.createOpportunityCommunicationTx(tx, {
        opportunity: updatedOpportunity,
        activity,
        subject: `Opportunity Call - ${convertedDisposition?.label || "Converted to Service"}`,
        body: `Disposition: ${convertedDisposition?.label || "Converted to Service"}\nConverted to pending service ${service.id}`,
        nextActionDate: null,
        actorLabel: actor?.actorLabel || null,
      });

      return { opportunity: updatedOpportunity, service };
    });
  }

  async getAgreementCancellationPolicies(includeInactive = false): Promise<AgreementCancellationPolicy[]> {
    const rows = includeInactive
      ? await db.select().from(agreementCancellationPolicies).where(eq(agreementCancellationPolicies.orgId, this.orgId))
      : await db.select().from(agreementCancellationPolicies).where(and(eq(agreementCancellationPolicies.orgId, this.orgId), eq(agreementCancellationPolicies.isActive, true)));
    return rows.sort((a, b) => a.name.localeCompare(b.name));
  }

  async getAgreementCancellationPolicy(id: string): Promise<AgreementCancellationPolicy | undefined> {
    const [policy] = await db.select().from(agreementCancellationPolicies).where(and(eq(agreementCancellationPolicies.orgId, this.orgId), eq(agreementCancellationPolicies.id, id)));
    return policy;
  }

  async createAgreementCancellationPolicy(data: InsertAgreementCancellationPolicy): Promise<AgreementCancellationPolicy> {
    const payload = this.normalizeAgreementCancellationPolicyInsert(data);
    const [policy] = await db.insert(agreementCancellationPolicies).values({ ...payload, orgId: this.orgId }).returning();
    return policy;
  }

  async updateAgreementCancellationPolicy(id: string, data: Partial<InsertAgreementCancellationPolicy>): Promise<AgreementCancellationPolicy | undefined> {
    const payload = this.normalizeAgreementCancellationPolicyUpdate(data);
    const [policy] = await db
      .update(agreementCancellationPolicies)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(agreementCancellationPolicies.orgId, this.orgId), eq(agreementCancellationPolicies.id, id)))
      .returning();
    return policy;
  }

  async getBillingPlans(includeInactive = false): Promise<BillingPlan[]> {
    const rows = includeInactive
      ? await db.select().from(billingPlans).where(eq(billingPlans.orgId, this.orgId))
      : await db.select().from(billingPlans).where(and(eq(billingPlans.orgId, this.orgId), eq(billingPlans.isActive, true)));
    return rows.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name));
  }

  async getBillingPlan(id: string): Promise<BillingPlan | undefined> {
    const [plan] = await db.select().from(billingPlans).where(and(eq(billingPlans.orgId, this.orgId), eq(billingPlans.id, id)));
    return plan;
  }

  async createBillingPlan(data: InsertBillingPlan): Promise<BillingPlan> {
    const [plan] = await db.insert(billingPlans).values({ ...data, orgId: this.orgId }).returning();
    return plan;
  }

  async updateBillingPlan(id: string, data: Partial<InsertBillingPlan>): Promise<BillingPlan | undefined> {
    const [plan] = await db
      .update(billingPlans)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(billingPlans.orgId, this.orgId), eq(billingPlans.id, id)))
      .returning();
    return plan;
  }

  // Prefers the snapshot stored at agreement-creation time; rebuilds from the
  // live billing plan only as a fallback for agreements that predate this
  // snapshot mechanism - same override-wins/rebuild-on-missing shape as
  // cancelAgreement()'s cancellationPolicySnapshot handling.
  async resolveAgreementBillingPlanSnapshot(agreementId: string): Promise<Record<string, unknown> | null> {
    const [agreement] = await db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
    if (!agreement) return null;
    if (agreement.billingPlanSnapshot) return agreement.billingPlanSnapshot as Record<string, unknown>;

    const plan = agreement.billingPlanId ? await this.getBillingPlan(agreement.billingPlanId) : undefined;
    return this.buildBillingPlanSnapshot(plan);
  }

  async getAgreementTemplates(): Promise<AgreementTemplate[]> {
    return db.select().from(agreementTemplates).where(eq(agreementTemplates.orgId, this.orgId));
  }

  async getAgreementTemplate(id: string): Promise<AgreementTemplate | undefined> {
    const [template] = await db.select().from(agreementTemplates).where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.id, id)));
    return template;
  }

  // Pass 35 (PLAN_ROADMAP_V2.md C5.3; B8 / D8): the agreement types - the
  // settings-managed "what kind of program" list (shared/agreement-types.ts).
  // On the opportunity-category precedent (assertActiveOpportunityCategoryTx
  // / getOpportunityCategories / updateOpportunityCategory) plus what that
  // precedent lacks: a create (the key derived from the label, upper snake,
  // unless the caller names one), a merge, an audit trail (`agreement_type`
  // rows - created / update / agreement_type_merged) and the in-use rule: a
  // type carried by any agreement (whatever its status - a cancelled one
  // still names it) or any template cannot be retired (409
  // AGREEMENT_TYPE_IN_USE); merge it first. Nothing deletes a row. The read
  // answers each row with its usage so the Settings card and the merge form
  // can say "16 agreements and 1 template" without a second read. The routes
  // gate the writes MANAGE_SETTINGS; the read is open (the dropdowns).
  private async agreementTypeUsageTx(reader: Pick<typeof db, "select">): Promise<Map<string, AgreementTypeUsage>> {
    const usage = new Map<string, AgreementTypeUsage>();
    const agreementRows = await reader
      .select({ key: agreements.agreementType, total: count() })
      .from(agreements)
      .where(and(eq(agreements.orgId, this.orgId), isNotNull(agreements.agreementType)))
      .groupBy(agreements.agreementType);
    for (const row of agreementRows) {
      if (!row.key) continue;
      usage.set(row.key, { agreementCount: Number(row.total), templateCount: 0 });
    }
    const templateRows = await reader
      .select({ key: agreementTemplates.defaultAgreementType, total: count() })
      .from(agreementTemplates)
      .where(and(eq(agreementTemplates.orgId, this.orgId), isNotNull(agreementTemplates.defaultAgreementType)))
      .groupBy(agreementTemplates.defaultAgreementType);
    for (const row of templateRows) {
      if (!row.key) continue;
      const current = usage.get(row.key) ?? { agreementCount: 0, templateCount: 0 };
      usage.set(row.key, { ...current, templateCount: Number(row.total) });
    }
    return usage;
  }

  private async readAgreementTypeTx(reader: Pick<typeof db, "select">, id: string): Promise<AgreementType | undefined> {
    const [row] = await reader.select().from(agreementTypes).where(and(eq(agreementTypes.orgId, this.orgId), eq(agreementTypes.id, id)));
    return row;
  }

  // ---------------------------------------------------------------------------
  // Pass 37 (C5.6; B16): role profiles (shared/role-profiles.ts) - the org's
  // roles as permission sets; a user's `role` holds a profile's key. Every
  // profile write refreshes the process registry can() reads
  // (server/role-profile-bootstrap.ts loadPermissionRegistry) once its
  // transaction has committed - a rolled-back write leaves the registry as
  // it was. A user-role change needs no refresh: the profiles are unchanged
  // and deserializeUser reads the new key on the user's next request.

  private async readRoleProfileTx(reader: Pick<typeof db, "select">, id: string): Promise<RoleProfile | undefined> {
    const [row] = await reader.select().from(roleProfiles).where(and(eq(roleProfiles.orgId, this.orgId), eq(roleProfiles.id, id)));
    return row;
  }

  /** Each profile's permissions in declaration order (unknown values - a permission since removed from the list - dropped). */
  private async roleProfilePermissionsTx(reader: Pick<typeof db, "select">, profileIds: string[]): Promise<Map<string, Permission[]>> {
    const map = new Map<string, Permission[]>();
    if (!profileIds.length) return map;
    const rows = await reader
      .select({ profileId: roleProfilePermissions.profileId, permission: roleProfilePermissions.permission })
      .from(roleProfilePermissions)
      .where(inArray(roleProfilePermissions.profileId, profileIds));
    for (const row of rows) {
      if (!isPermission(row.permission)) continue;
      const list = map.get(row.profileId) ?? [];
      list.push(row.permission);
      map.set(row.profileId, list);
    }
    for (const profileId of Array.from(map.keys())) {
      map.set(profileId, sortPermissions(map.get(profileId) ?? []));
    }
    return map;
  }

  /** How many users of the org hold each profile key - the card's usage column and the in-use rule. */
  private async roleProfileUserCountsTx(reader: Pick<typeof db, "select">): Promise<Map<string, number>> {
    const rows = await reader
      .select({ role: users.role, userCount: count() })
      .from(users)
      .where(eq(users.orgId, this.orgId))
      .groupBy(users.role);
    return new Map(rows.map((row) => [row.role, Number(row.userCount)] as [string, number]));
  }

  private async roleProfileSummariesTx(reader: Pick<typeof db, "select">, rows: RoleProfile[]): Promise<RoleProfileSummary[]> {
    const permissions = await this.roleProfilePermissionsTx(reader, rows.map((row) => row.id));
    const userCounts = await this.roleProfileUserCountsTx(reader);
    return rows.map((row) => ({ ...row, permissions: permissions.get(row.id) ?? [], userCount: userCounts.get(row.key) ?? 0 }));
  }

  // The row plus its permission list (declaration order) - the History diff
  // then names the permissions that moved. A clone's `created` row carries
  // the source under `clonedFrom`.
  private roleProfileAuditSnapshot(row: RoleProfile, permissions: ReadonlyArray<Permission>, extra?: Record<string, unknown>) {
    return { ...row, permissions: sortPermissions(permissions), ...(extra ?? {}) };
  }

  // A user's row for the log: never the password hash.
  private userAuditSnapshot(user: User): UserSummary {
    const { passwordHash, ...summary } = user;
    return summary;
  }

  private normalizeRoleProfileName(name: string | undefined): string {
    const trimmed = name?.trim() ?? "";
    if (!trimmed) {
      throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.NAME_REQUIRED, "A name is required");
    }
    if (trimmed.length > ROLE_PROFILE_NAME_MAX_LENGTH) {
      throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.NAME_REQUIRED, `A name is at most ${ROLE_PROFILE_NAME_MAX_LENGTH} characters`);
    }
    return trimmed;
  }

  private normalizeRoleProfilePermissions(list: ReadonlyArray<string>): Permission[] {
    for (const permission of list) {
      if (!isPermission(permission)) {
        throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.PERMISSION_UNKNOWN, `"${permission}" is not a permission`);
      }
    }
    return sortPermissions(list);
  }

  // The key a new profile takes: derived from its name, unique in the org
  // whatever the case (so "Admin" cannot derive ADMIN beside the built-in
  // "admin"). Fixed once created - no PATCH changes it.
  private async claimRoleProfileKeyTx(tx: DbTransaction, name: string): Promise<string> {
    const key = deriveRoleProfileKey(name);
    if (!isValidRoleProfileKey(key)) {
      throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.KEY_INVALID, `"${name}" derives no key - a name needs at least one letter or digit`);
    }
    const [taken] = await tx
      .select({ id: roleProfiles.id, name: roleProfiles.name })
      .from(roleProfiles)
      .where(and(eq(roleProfiles.orgId, this.orgId), sql`lower(${roleProfiles.key}) = ${key.toLowerCase()}`));
    if (taken) {
      throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.KEY_TAKEN, `Key ${key} is already taken by "${taken.name}" - pick another name`);
    }
    return key;
  }

  private async nextRoleProfileSortOrderTx(reader: Pick<typeof db, "select">): Promise<number> {
    const [row] = await reader.select({ maxSort: max(roleProfiles.sortOrder) }).from(roleProfiles).where(eq(roleProfiles.orgId, this.orgId));
    return Number(row?.maxSort ?? 0) + 10;
  }

  private async writeRoleProfilePermissionsTx(tx: DbTransaction, profileId: string, permissions: ReadonlyArray<Permission>): Promise<void> {
    await tx.delete(roleProfilePermissions).where(eq(roleProfilePermissions.profileId, profileId));
    if (permissions.length) {
      await tx.insert(roleProfilePermissions).values(permissions.map((permission) => ({ orgId: this.orgId, profileId, permission })));
    }
  }

  // Rule (b), defense in depth: after a profile write at least one ACTIVE
  // profile of the org must still hold Manage Settings, else nobody could
  // manage Settings again. While the actor must hold Manage Settings to
  // write and the self-lockout rule protects their own profile, no API
  // request reaches this today; a later user-deactivation route could.
  private async assertSettingsManagerRemainsTx(tx: DbTransaction): Promise<void> {
    const [row] = await tx
      .select({ id: roleProfiles.id })
      .from(roleProfiles)
      .innerJoin(roleProfilePermissions, eq(roleProfilePermissions.profileId, roleProfiles.id))
      .where(and(eq(roleProfiles.orgId, this.orgId), eq(roleProfiles.isActive, true), eq(roleProfilePermissions.permission, PERMISSIONS.MANAGE_SETTINGS)))
      .limit(1);
    if (!row) {
      throw new RoleProfileError(
        409,
        ROLE_PROFILE_ERROR_CODES.LAST_SETTINGS_MANAGER,
        "This would leave no active role profile with Manage Settings - nobody could manage Settings afterwards",
      );
    }
  }

  async getRoleProfiles(includeInactive = false): Promise<RoleProfileSummary[]> {
    const rows = await db
      .select()
      .from(roleProfiles)
      .where(eq(roleProfiles.orgId, this.orgId))
      .orderBy(asc(roleProfiles.sortOrder), asc(roleProfiles.name));
    return this.roleProfileSummariesTx(db, rows.filter((row) => includeInactive || row.isActive));
  }

  async createRoleProfile(data: RoleProfileInput, context?: RoleProfileWriteContext): Promise<RoleProfileSummary> {
    const name = this.normalizeRoleProfileName(data.name);
    const permissions = this.normalizeRoleProfilePermissions(data.permissions ?? []);
    const created = await db.transaction(async (tx) => {
      const key = await this.claimRoleProfileKeyTx(tx, name);
      const sortOrder = data.sortOrder ?? (await this.nextRoleProfileSortOrderTx(tx));
      const [row] = await tx
        .insert(roleProfiles)
        .values({ orgId: this.orgId, key, name, description: data.description?.trim() || null, isBuiltIn: false, isActive: data.isActive ?? true, sortOrder })
        .returning();
      await this.writeRoleProfilePermissionsTx(tx, row.id, permissions);
      await this.auditCreatedTx(tx, "role_profile", row.id, this.roleProfileAuditSnapshot(row, permissions), context?.actor);
      return row;
    });
    await loadPermissionRegistry();
    const [summary] = await this.roleProfileSummariesTx(db, [created]);
    return summary;
  }

  // Name, description, order, the permission list and the active flag; the
  // key and isBuiltIn never change. The self-lockout rule (the C5.6 row):
  // the acting user cannot remove Manage Settings from the profile their own
  // role names, nor make that profile inactive. The in-use rule (Pass 35's):
  // a profile users hold cannot be made inactive - move them first.
  async updateRoleProfile(id: string, data: RoleProfileUpdateInput, context?: RoleProfileWriteContext): Promise<RoleProfileSummary | undefined> {
    const updated = await db.transaction(async (tx) => {
      const existing = await this.readRoleProfileTx(tx, id);
      if (!existing) {
        return undefined;
      }
      const current = (await this.roleProfilePermissionsTx(tx, [existing.id])).get(existing.id) ?? [];
      const isOwnProfile = !!context?.actorRole && context.actorRole === existing.key;
      const payload: Partial<InsertRoleProfile> = {};
      if (data.name !== undefined) payload.name = this.normalizeRoleProfileName(data.name);
      if (data.description !== undefined) payload.description = data.description?.trim() || null;
      if (data.sortOrder !== undefined) payload.sortOrder = data.sortOrder;
      let next = current;
      if (data.permissions !== undefined) {
        next = this.normalizeRoleProfilePermissions(data.permissions);
        if (isOwnProfile && holdsManageSettings(current) && !holdsManageSettings(next)) {
          throw new RoleProfileError(
            409,
            ROLE_PROFILE_ERROR_CODES.SELF_LOCKOUT,
            `"${existing.name}" is your own role profile - you cannot remove Manage Settings from it (another user with Manage Settings can)`,
          );
        }
      }
      if (data.isActive !== undefined && data.isActive !== existing.isActive) {
        if (!data.isActive) {
          if (isOwnProfile) {
            throw new RoleProfileError(409, ROLE_PROFILE_ERROR_CODES.SELF_LOCKOUT, `"${existing.name}" is your own role profile - you cannot make it inactive`);
          }
          const userCount = (await this.roleProfileUserCountsTx(tx)).get(existing.key) ?? 0;
          if (userCount > 0) {
            throw new RoleProfileError(
              409,
              ROLE_PROFILE_ERROR_CODES.IN_USE,
              `${describeRoleProfileUsage(userCount)} ${userCount === 1 ? "holds" : "hold"} "${existing.name}" - move them to another profile to make it inactive`,
            );
          }
        }
        payload.isActive = data.isActive;
      }
      const [row] = await tx
        .update(roleProfiles)
        .set({ ...payload, updatedAt: new Date() })
        .where(and(eq(roleProfiles.orgId, this.orgId), eq(roleProfiles.id, id)))
        .returning();
      const permissionsChanged = next.join(",") !== current.join(",");
      if (permissionsChanged) {
        await this.writeRoleProfilePermissionsTx(tx, row.id, next);
      }
      if (permissionsChanged || payload.isActive !== undefined) {
        await this.assertSettingsManagerRemainsTx(tx);
      }
      await this.auditChangeTx(tx, "role_profile", row.id, this.roleProfileAuditSnapshot(existing, current), this.roleProfileAuditSnapshot(row, next), context?.actor);
      return row;
    });
    if (!updated) return undefined;
    await loadPermissionRegistry();
    const [summary] = await this.roleProfileSummariesTx(db, [updated]);
    return summary;
  }

  // A copy with a new name (and so a new key): the source's permissions and,
  // unless given, its description; never built-in, active, last in order.
  // Its `created` row names the source under `clonedFrom`.
  async cloneRoleProfile(id: string, data: RoleProfileCloneInput, context?: RoleProfileWriteContext): Promise<RoleProfileSummary | undefined> {
    const name = this.normalizeRoleProfileName(data.name);
    const created = await db.transaction(async (tx) => {
      const source = await this.readRoleProfileTx(tx, id);
      if (!source) {
        return undefined;
      }
      const permissions = (await this.roleProfilePermissionsTx(tx, [source.id])).get(source.id) ?? [];
      const key = await this.claimRoleProfileKeyTx(tx, name);
      const sortOrder = await this.nextRoleProfileSortOrderTx(tx);
      const description = data.description !== undefined ? data.description?.trim() || null : source.description;
      const [row] = await tx
        .insert(roleProfiles)
        .values({ orgId: this.orgId, key, name, description, isBuiltIn: false, isActive: true, sortOrder })
        .returning();
      await this.writeRoleProfilePermissionsTx(tx, row.id, permissions);
      await this.auditCreatedTx(
        tx,
        "role_profile",
        row.id,
        this.roleProfileAuditSnapshot(row, permissions, { clonedFrom: { id: source.id, key: source.key, name: source.name } }),
        context?.actor,
      );
      return row;
    });
    if (!created) return undefined;
    await loadPermissionRegistry();
    const [summary] = await this.roleProfileSummariesTx(db, [created]);
    return summary;
  }

  // The one users write: the profile assignment. The role must be an ACTIVE
  // profile of the org; the acting user cannot move THEMSELVES to a profile
  // without Manage Settings. Since Pass 38 (C5.7) the role is one field of
  // the users write below; this resolves and checks the profile key for it.
  private async resolveRoleProfileForUserTx(tx: DbTransaction, existing: User | null, role: string, context?: RoleProfileWriteContext): Promise<string> {
    const [profile] = await tx.select().from(roleProfiles).where(and(eq(roleProfiles.orgId, this.orgId), eq(roleProfiles.key, role)));
    if (!profile) {
      throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.UNKNOWN, `"${role}" is not a role profile of this organization`);
    }
    if (!profile.isActive) {
      throw new RoleProfileError(400, ROLE_PROFILE_ERROR_CODES.UNKNOWN, `"${profile.name}" is inactive - pick an active role profile`);
    }
    if (existing && existing.role !== profile.key && context?.actorUserId && context.actorUserId === existing.id) {
      const permissions = (await this.roleProfilePermissionsTx(tx, [profile.id])).get(profile.id) ?? [];
      if (!holdsManageSettings(permissions)) {
        throw new RoleProfileError(
          409,
          ROLE_PROFILE_ERROR_CODES.SELF_LOCKOUT,
          `"${profile.name}" has no Manage Settings - you cannot move yourself off a profile that has it (another user with Manage Settings can)`,
        );
      }
    }
    return profile.key;
  }

  // Pass 38 (C5.7): the users write surface. One person per row: the name,
  // the email (trimmed, lowercased, unique whatever the case), the LOGIN
  // flag (status), the role (the Pass 37 rules above) and the technician
  // block - phone, licenseId, color, technicianNotes and technicianStatus,
  // the FIELD flag (shared/technicians.ts). A created user has no password:
  // status 'inactive' and an unusable hash until a password / invite flow
  // exists (a later pass) - a field-only technician never needs one. The
  // refusals: USER_NAME_REQUIRED / USER_EMAIL_INVALID / USER_EMAIL_TAKEN /
  // USER_STATUS_INVALID (400), USER_SELF_DEACTIVATE (409: the acting user
  // cannot turn their own login off), TECHNICIAN_HAS_HISTORY (409: a user
  // the visits, tickets, crew rows, preferences or production entries name
  // stays a technician - Terminated is the way to retire them), plus the
  // role's own. Audited `user` created / update with the whole row minus
  // the hash; an update that changes nothing writes nothing.
  private normalizeUserName(value: string | undefined, label: string, required: boolean): string {
    const trimmed = (value ?? "").trim();
    if (required && !trimmed) {
      throw new UserError(400, USER_ERROR_CODES.NAME_REQUIRED, `${label} is required`);
    }
    return trimmed;
  }

  private async claimUserEmailTx(tx: DbTransaction, value: string | undefined, exceptUserId: string | null): Promise<string> {
    const email = normalizeUserEmail(value);
    if (!email || !isPlausibleUserEmail(email)) {
      throw new UserError(400, USER_ERROR_CODES.EMAIL_INVALID, "A valid email is required");
    }
    const [taken] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(sql`lower(${users.email}) = ${email}`, exceptUserId ? ne(users.id, exceptUserId) : sql`true`));
    if (taken) {
      throw new UserError(400, USER_ERROR_CODES.EMAIL_TAKEN, `${email} already belongs to another user`);
    }
    return email;
  }

  private normalizeTechnicianStatus(value: string | null | undefined): string | null {
    if (value === null || value === undefined || value === "") return null;
    if (!isTechnicianStatus(value)) {
      throw new UserError(400, USER_ERROR_CODES.STATUS_INVALID, `"${value}" is not a technician status (ACTIVE, INACTIVE or TERMINATED)`);
    }
    return value;
  }

  // What keeps a technician a technician: every row that names the user as
  // one (the five FK columns and the bare ledger column).
  private async technicianHistoryTx(reader: Pick<typeof db, "select">, userId: string) {
    const countOf = async (table: any, column: any): Promise<number> => {
      const [row] = await reader.select({ n: count() }).from(table).where(and(eq(table.orgId, this.orgId), eq(column, userId)));
      return Number(row?.n ?? 0);
    };
    return {
      visits: await countOf(appointments, appointments.assignedTechnicianId),
      services: await countOf(services, services.assignedTechnicianId),
      tickets: await countOf(serviceRecords, serviceRecords.technicianId),
      crew: await countOf(appointmentTechnicians, appointmentTechnicians.technicianId),
      preferences: await countOf(technicianPreferences, technicianPreferences.technicianId),
      production: await countOf(productionValueEntries, productionValueEntries.technicianId),
    };
  }

  // Rule (b) for people (the Pass 37 guard is for profiles): after a login
  // or role change at least one ACTIVE user on an ACTIVE profile holding
  // Manage Settings must remain. Defense in depth - the actor must hold
  // Manage Settings to write, cannot turn their own login off and cannot
  // move themselves off Manage Settings, so no API request reaches this.
  private async assertActiveSettingsManagerRemainsTx(tx: DbTransaction): Promise<void> {
    const [row] = await tx
      .select({ id: users.id })
      .from(users)
      .innerJoin(roleProfiles, and(eq(roleProfiles.orgId, users.orgId), eq(roleProfiles.key, users.role)))
      .innerJoin(roleProfilePermissions, eq(roleProfilePermissions.profileId, roleProfiles.id))
      .where(and(eq(users.orgId, this.orgId), eq(users.status, "active"), eq(roleProfiles.isActive, true), eq(roleProfilePermissions.permission, PERMISSIONS.MANAGE_SETTINGS)))
      .limit(1);
    if (!row) {
      throw new RoleProfileError(
        409,
        ROLE_PROFILE_ERROR_CODES.LAST_SETTINGS_MANAGER,
        "This would leave no active user with Manage Settings - nobody could manage Settings afterwards",
      );
    }
  }

  async createUser(data: UserCreateInput, context?: RoleProfileWriteContext): Promise<UserSummary> {
    const created = await db.transaction(async (tx) => {
      const firstName = this.normalizeUserName(data.firstName, "First name", true);
      const lastName = this.normalizeUserName(data.lastName, "Last name", false);
      const email = await this.claimUserEmailTx(tx, data.email, null);
      const role = await this.resolveRoleProfileForUserTx(tx, null, data.role, context);
      const [row] = await tx
        .insert(users)
        .values({
          orgId: this.orgId,
          firstName,
          lastName,
          email,
          passwordHash: await hashPassword(randomBytes(32).toString("hex")),
          role,
          status: "inactive",
          phone: data.phone?.trim() || null,
          licenseId: data.licenseId?.trim() || null,
          color: data.color?.trim() || null,
          technicianNotes: data.technicianNotes?.trim() || null,
          technicianStatus: this.normalizeTechnicianStatus(data.technicianStatus),
        })
        .returning();
      await this.auditCreatedTx(tx, "user", row.id, this.userAuditSnapshot(row), context?.actor);
      return row;
    });
    return this.userAuditSnapshot(created);
  }

  async updateUser(userId: string, data: UserUpdateInput, context?: RoleProfileWriteContext): Promise<UserSummary | undefined> {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(users).where(and(eq(users.orgId, this.orgId), eq(users.id, userId)));
      if (!existing) {
        return undefined;
      }
      const patch: Partial<InsertUser> = {};
      if (data.firstName !== undefined) patch.firstName = this.normalizeUserName(data.firstName, "First name", true);
      if (data.lastName !== undefined) patch.lastName = this.normalizeUserName(data.lastName, "Last name", false);
      if (data.email !== undefined) patch.email = await this.claimUserEmailTx(tx, data.email, existing.id);
      if (data.status !== undefined) {
        if (!isUserStatus(data.status)) {
          throw new UserError(400, USER_ERROR_CODES.STATUS_INVALID, `"${data.status}" is not a login status (active or inactive)`);
        }
        if (data.status !== "active" && context?.actorUserId && context.actorUserId === existing.id) {
          throw new UserError(409, USER_ERROR_CODES.SELF_DEACTIVATE, "You cannot turn your own login off (another user with Manage Settings can)");
        }
        patch.status = data.status;
      }
      if (data.role !== undefined) patch.role = await this.resolveRoleProfileForUserTx(tx, existing, data.role, context);
      if (data.phone !== undefined) patch.phone = data.phone?.trim() || null;
      if (data.licenseId !== undefined) patch.licenseId = data.licenseId?.trim() || null;
      if (data.color !== undefined) patch.color = data.color?.trim() || null;
      if (data.technicianNotes !== undefined) patch.technicianNotes = data.technicianNotes?.trim() || null;
      if (data.technicianStatus !== undefined) {
        const next = this.normalizeTechnicianStatus(data.technicianStatus);
        if (next === null && existing.technicianStatus !== null) {
          const history = await this.technicianHistoryTx(tx, existing.id);
          if (Object.values(history).some((n) => n > 0)) {
            throw new UserError(
              409,
              USER_ERROR_CODES.TECHNICIAN_HAS_HISTORY,
              `${userDisplayName(existing)} has field history (${describeTechnicianHistory(history)}) and stays a technician - mark them Terminated instead`,
            );
          }
        }
        patch.technicianStatus = next;
      }
      const changed = (Object.keys(patch) as Array<keyof InsertUser>).filter((key) => patch[key] !== (existing as unknown as Record<string, unknown>)[key]);
      if (!changed.length) {
        return existing;
      }
      const [row] = await tx
        .update(users)
        .set({ ...patch, updatedAt: new Date() })
        .where(and(eq(users.orgId, this.orgId), eq(users.id, userId)))
        .returning();
      await this.auditChangeTx(tx, "user", row.id, this.userAuditSnapshot(existing), this.userAuditSnapshot(row), context?.actor);
      if (changed.includes("status") || changed.includes("role")) {
        await this.assertActiveSettingsManagerRemainsTx(tx);
      }
      return row;
    });
    return updated ? this.userAuditSnapshot(updated) : undefined;
  }

  private async nextAgreementTypeSortOrderTx(reader: Pick<typeof db, "select">): Promise<number> {
    const [row] = await reader.select({ maxSort: max(agreementTypes.sortOrder) }).from(agreementTypes).where(eq(agreementTypes.orgId, this.orgId));
    return Number(row?.maxSort ?? 0) + 10;
  }

  // A key named on an agreement or a template must be one of this org's
  // ACTIVE types (400 AGREEMENT_TYPE_UNKNOWN). Runs on an insert and on a
  // change; a row already carrying a key keeps it - and since a type in use
  // cannot be retired, an inactive key on a row is a race, not a state. Null
  // is "no type" and always allowed.
  private async assertActiveAgreementTypeTx(reader: Pick<typeof db, "select">, key: string | null | undefined): Promise<void> {
    if (!key) return;
    const [type] = await reader
      .select({ id: agreementTypes.id, label: agreementTypes.label, isActive: agreementTypes.isActive })
      .from(agreementTypes)
      .where(and(eq(agreementTypes.orgId, this.orgId), eq(agreementTypes.key, key)));
    if (!type) {
      throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.UNKNOWN, `Agreement type "${key}" is not on the Settings list`);
    }
    if (!type.isActive) {
      throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.UNKNOWN, `Agreement type "${type.label}" is retired - pick an active type`);
    }
  }

  async getAgreementTypes(includeInactive = false): Promise<AgreementTypeWithUsage[]> {
    const rows = await db
      .select()
      .from(agreementTypes)
      .where(eq(agreementTypes.orgId, this.orgId))
      .orderBy(asc(agreementTypes.sortOrder), asc(agreementTypes.label));
    const usage = await this.agreementTypeUsageTx(db);
    return rows
      .filter((row) => includeInactive || row.isActive)
      .map((row) => ({ ...row, ...(usage.get(row.key) ?? NO_AGREEMENT_TYPE_USAGE) }));
  }

  async createAgreementType(data: AgreementTypeInput, actor?: AuditActor | null): Promise<AgreementType> {
    const label = data.label?.trim() ?? "";
    if (!label) {
      throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.LABEL_REQUIRED, "A label is required");
    }
    if (label.length > AGREEMENT_TYPE_LABEL_MAX_LENGTH) {
      throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.LABEL_REQUIRED, `A label is at most ${AGREEMENT_TYPE_LABEL_MAX_LENGTH} characters`);
    }
    const givenKey = data.key?.trim() ?? "";
    const key = givenKey ? givenKey.toUpperCase() : deriveAgreementTypeKey(label);
    if (!isValidAgreementTypeKey(key)) {
      throw new AgreementTypeError(
        400,
        AGREEMENT_TYPE_ERROR_CODES.KEY_INVALID,
        givenKey
          ? `Key "${givenKey}" must be upper snake case - letters, digits and underscores, at most ${AGREEMENT_TYPE_LABEL_MAX_LENGTH} characters`
          : `"${label}" derives no key - a label needs at least one letter or digit`,
      );
    }
    return db.transaction(async (tx) => {
      const [taken] = await tx
        .select({ id: agreementTypes.id, label: agreementTypes.label })
        .from(agreementTypes)
        .where(and(eq(agreementTypes.orgId, this.orgId), eq(agreementTypes.key, key)));
      if (taken) {
        throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.KEY_TAKEN, `Key ${key} is already taken by "${taken.label}"`);
      }
      const sortOrder = data.sortOrder ?? (await this.nextAgreementTypeSortOrderTx(tx));
      const [row] = await tx
        .insert(agreementTypes)
        .values({ orgId: this.orgId, key, label, description: data.description?.trim() || null, isActive: data.isActive ?? true, sortOrder })
        .returning();
      await this.auditCreatedTx(tx, "agreement_type", row.id, row, actor);
      return row;
    });
  }

  async updateAgreementType(id: string, data: AgreementTypeUpdateInput, actor?: AuditActor | null): Promise<AgreementType | undefined> {
    return db.transaction(async (tx) => {
      const existing = await this.readAgreementTypeTx(tx, id);
      if (!existing) {
        return undefined;
      }
      const payload: Partial<InsertAgreementType> = {};
      if (data.label !== undefined) {
        const label = data.label.trim();
        if (!label) {
          throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.LABEL_REQUIRED, "A label is required");
        }
        if (label.length > AGREEMENT_TYPE_LABEL_MAX_LENGTH) {
          throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.LABEL_REQUIRED, `A label is at most ${AGREEMENT_TYPE_LABEL_MAX_LENGTH} characters`);
        }
        payload.label = label;
      }
      if (data.description !== undefined) payload.description = data.description?.trim() || null;
      if (data.sortOrder !== undefined) payload.sortOrder = data.sortOrder;
      if (data.isActive !== undefined) {
        if (!data.isActive && existing.isActive) {
          const usage = (await this.agreementTypeUsageTx(tx)).get(existing.key);
          if (usage && (usage.agreementCount > 0 || usage.templateCount > 0)) {
            throw new AgreementTypeError(
              409,
              AGREEMENT_TYPE_ERROR_CODES.IN_USE,
              `${describeAgreementTypeUsage(usage)} carry "${existing.label}" - merge it into another type to retire it`,
            );
          }
        }
        payload.isActive = data.isActive;
      }
      const [row] = await tx
        .update(agreementTypes)
        .set({ ...payload, updatedAt: new Date() })
        .where(and(eq(agreementTypes.orgId, this.orgId), eq(agreementTypes.id, id)))
        .returning();
      if (row) {
        await this.auditChangeTx(tx, "agreement_type", row.id, existing, row, actor);
      }
      return row;
    });
  }

  // One transaction: every agreement and template on the source moves to the
  // target - each with its own `update` row (the whole row before and after,
  // the agreement's with its sold-by user named, so the type key reads as a
  // field change on the agreement's own History) - then the source is
  // retired and its `agreement_type_merged` row names the target and the
  // counts. A direct UPDATE per row rather than updateAgreement /
  // updateAgreementTemplate: those run their own transactions (a merge that
  // failed half-way would leave half the rows moved), re-derive billing and
  // regenerate services, none of which a type change touches.
  async mergeAgreementTypes(sourceId: string, targetId: string, actor?: AuditActor | null): Promise<AgreementTypeMergeResult> {
    return db.transaction(async (tx) => {
      const source = await this.readAgreementTypeTx(tx, sourceId);
      if (!source) {
        throw new AgreementTypeError(404, AGREEMENT_TYPE_ERROR_CODES.NOT_FOUND, "Agreement type not found");
      }
      if (sourceId === targetId) {
        throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.MERGE_TARGET_INVALID, "A type cannot be merged into itself");
      }
      const target = await this.readAgreementTypeTx(tx, targetId);
      if (!target) {
        throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.MERGE_TARGET_INVALID, "The type to merge into was not found");
      }
      if (!target.isActive) {
        throw new AgreementTypeError(400, AGREEMENT_TYPE_ERROR_CODES.MERGE_TARGET_INVALID, `"${target.label}" is retired - reactivate it or merge into another type`);
      }

      const now = new Date();
      const movedAgreements = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.agreementType, source.key)));
      for (const before of movedAgreements) {
        const [after] = await tx
          .update(agreements)
          .set({ agreementType: target.key, updatedAt: now, updatedByUserId: actor?.userId ?? null })
          .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, before.id)))
          .returning();
        await this.auditChangeTx(tx, "agreement", before.id, await this.agreementAuditSnapshotTx(tx, before), await this.agreementAuditSnapshotTx(tx, after), actor);
      }
      const movedTemplates = await tx.select().from(agreementTemplates).where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.defaultAgreementType, source.key)));
      for (const before of movedTemplates) {
        const [after] = await tx
          .update(agreementTemplates)
          .set({ defaultAgreementType: target.key, updatedAt: now })
          .where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.id, before.id)))
          .returning();
        await this.auditChangeTx(tx, "agreement_template", before.id, before, after, actor);
      }
      const [retired] = await tx
        .update(agreementTypes)
        .set({ isActive: false, updatedAt: now })
        .where(and(eq(agreementTypes.orgId, this.orgId), eq(agreementTypes.id, source.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "agreement_type",
        entityId: source.id,
        action: "agreement_type_merged",
        actor: actor ?? null,
        before: source,
        after: {
          ...retired,
          merge: { intoId: target.id, intoKey: target.key, intoLabel: target.label, agreementsMoved: movedAgreements.length, templatesMoved: movedTemplates.length },
        },
      });
      return { source: retired, target, agreementsMoved: movedAgreements.length, templatesMoved: movedTemplates.length };
    });
  }

  // Pass 32 (C5.1a): org-wide, no location - the template's rows are read by
  // GET /api/audit-logs?entityType=agreement_template&entityId= (a Settings
  // surface later), never on a location's History tab.
  async createAgreementTemplate(data: InsertAgreementTemplate, actor?: AuditActor | null): Promise<AgreementTemplate> {
    const payload = this.normalizeAgreementTemplateInsert(data);
    return db.transaction(async (tx) => {
      await this.assertActiveAgreementTypeTx(tx, payload.defaultAgreementType);
      const [template] = await tx.insert(agreementTemplates).values({ ...payload, orgId: this.orgId }).returning();
      await this.auditCreatedTx(tx, "agreement_template", template.id, template, actor);
      return template;
    });
  }

  async updateAgreementTemplate(id: string, data: Partial<InsertAgreementTemplate>, actor?: AuditActor | null, audit?: AuditChangeOptions): Promise<AgreementTemplate | undefined> {
    const payload = this.normalizeAgreementTemplateUpdate(data);
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(agreementTemplates).where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.id, id)));
      if (!existing) {
        return undefined;
      }
      if (payload.defaultAgreementType !== undefined && payload.defaultAgreementType !== existing.defaultAgreementType) {
        await this.assertActiveAgreementTypeTx(tx, payload.defaultAgreementType);
      }
      const [template] = await tx.update(agreementTemplates).set({ ...payload, updatedAt: new Date() }).where(and(eq(agreementTemplates.orgId, this.orgId), eq(agreementTemplates.id, id))).returning();
      if (template) {
        await this.auditChangeTx(tx, "agreement_template", template.id, existing, template, actor, audit);
      }
      return template;
    });
  }

  async getAgreementsByLocation(locationId: string): Promise<Agreement[]> {
    return db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.locationId, locationId)));
  }

  async getAgreement(id: string): Promise<Agreement | undefined> {
    const [agreement] = await db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, id)));
    return agreement;
  }

  async createAgreementFromTemplate(input: CreateAgreementFromTemplateInput): Promise<Agreement> {
    const payload = await this.buildAgreementInsertFromTemplate(input);
    return this.createAgreement(payload, input.actor);
  }

  async createAgreement(data: InsertAgreement, actor?: AuditActor): Promise<Agreement> {
    const agreement = await db.transaction(async (tx) => {
      const payload = this.normalizeAgreementInsert(data, actor);
      await this.assertOrgUserTx(tx, payload.soldByUserId, "Sold-by user");
      await this.assertActiveAgreementTypeTx(tx, payload.agreementType);
      await this.assertAgreementPaymentMethodTx(tx, payload.locationId, payload.paymentMethodId);
      const [createdAgreement] = await tx.insert(agreements).values({ ...payload, orgId: this.orgId }).returning();

      let finalAgreement = createdAgreement;
      if (createdAgreement.initialAppointmentId && createdAgreement.startDateSource === "INITIAL_APPOINTMENT") {
        await this.attachInitialAppointmentTx(tx, createdAgreement.initialAppointmentId, createdAgreement.id, actor);
        finalAgreement = (await this.syncAgreementInitialAppointmentDates(tx, createdAgreement.id, actor, { audit: false })) || createdAgreement;
      }

      // Pass 11d (owner review 2026-09-21, D4 item 2a): nothing is invoiced
      // here any more. A down payment is a charge of the initial service and
      // rides the first visit's invoice (buildVisitInvoiceLinesTx); the
      // explicit up-front path (issueInitialChargeInvoice) stays for a
      // deposit invoice the customer pays before the visit and for the other
      // charge types. What the office is prompted to collect at signing is
      // getInitialChargeDueForAgreement, read by the route after this returns.

      // Pass 32 (C5.1a): the agreement's `created` row, as the creation left
      // it (the dates synced from the initial appointment when there is one).
      await this.auditCreatedTx(tx, "agreement", finalAgreement.id, await this.agreementAuditSnapshotTx(tx, finalAgreement), actor);
      return finalAgreement;
    });

    await this.generateAgreementServicesForLocation(agreement.locationId);
    return agreement;
  }

  async updateAgreement(id: string, data: Partial<InsertAgreement>, actor?: AuditActor, audit?: AuditChangeOptions): Promise<Agreement | undefined> {
    const agreement = await db.transaction(async (tx) => {
      const [existingAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, id)));
      if (!existingAgreement) {
        return undefined;
      }
      if (data.status === "CANCELLED" && existingAgreement.status !== "CANCELLED") {
        throw new Error("Use the agreement cancellation workflow to cancel agreements");
      }
      const payload = this.normalizeAgreementUpdate(data, actor);
      await this.resolveBillingPlanChangeTx(tx, existingAgreement, payload);
      if (payload.soldByUserId !== undefined) {
        await this.assertOrgUserTx(tx, payload.soldByUserId, "Sold-by user");
      }
      if (payload.agreementType !== undefined && payload.agreementType !== existingAgreement.agreementType) {
        await this.assertActiveAgreementTypeTx(tx, payload.agreementType);
      }
      // Pass 42: checked only when the pointer MOVES - the form sends the
      // whole row, and a card removed since clears the pointer itself.
      if (payload.paymentMethodId && payload.paymentMethodId !== existingAgreement.paymentMethodId) {
        await this.assertAgreementPaymentMethodTx(tx, existingAgreement.locationId, payload.paymentMethodId);
      }
      const [updatedAgreement] = await tx.update(agreements).set({ ...payload, updatedAt: new Date() }).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, id))).returning();
      if (!updatedAgreement) {
        return undefined;
      }

      let finalAgreement = updatedAgreement;
      if (updatedAgreement.initialAppointmentId && updatedAgreement.startDateSource === "INITIAL_APPOINTMENT") {
        await this.attachInitialAppointmentTx(tx, updatedAgreement.initialAppointmentId, updatedAgreement.id, actor);
        finalAgreement = (await this.syncAgreementInitialAppointmentDates(tx, updatedAgreement.id, actor, { audit: false })) || updatedAgreement;
      }

      // Pass 12 recorded only the sale-credit change here ({ soldByUserId,
      // soldBy } before and after, the users named). Pass 32 (C5.1a) widened
      // it to the whole row with the sold-by user still named on both sides:
      // one `update` (or `status_changed`) when anything moved, nothing when
      // the form sent the row back unchanged (the Pass 12 guard, generalized).
      await this.auditChangeTx(
        tx,
        "agreement",
        finalAgreement.id,
        await this.agreementAuditSnapshotTx(tx, existingAgreement),
        await this.agreementAuditSnapshotTx(tx, finalAgreement),
        actor,
        audit,
      );

      return finalAgreement;
    });
    if (!agreement) {
      return undefined;
    }

    await this.generateAgreementServicesForLocation(agreement.locationId);
    return agreement;
  }

  async cancelAgreement(input: CancelAgreementInput): Promise<Agreement | undefined> {
    return db.transaction(async (tx) => {
      const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, input.agreementId)));
      if (!agreement) return undefined;

      const policy = agreement.cancellationPolicyId
        ? (await tx.select().from(agreementCancellationPolicies).where(and(eq(agreementCancellationPolicies.orgId, this.orgId), eq(agreementCancellationPolicies.id, agreement.cancellationPolicyId))))[0]
        : undefined;
      const snapshot = agreement.cancellationPolicySnapshot ?? this.buildCancellationPolicySnapshot(policy);
      const effectiveDate = normalizeDateOnly(input.effectiveDate) || normalizeDateOnly(new Date())!;
      const cancelPendingServices = input.cancelPendingServices ?? policy?.cancelPendingServicesDefault ?? false;
      const cancelScheduledAppointments = input.cancelScheduledAppointments ?? policy?.cancelScheduledAppointmentsDefault ?? false;
      const closeOpenOpportunities = input.closeOpenOpportunities ?? policy?.closeOpenOpportunitiesDefault ?? false;
      const createRetentionOpportunity = input.createRetentionOpportunity ?? policy?.createRetentionOpportunityDefault ?? false;
      const overrideApplied = input.overrideApplied ?? false;
      const cancellationFeeAmountCents = input.cancellationFeeAmountCents !== undefined
        ? input.cancellationFeeAmountCents ?? null
        : policy?.cancellationFeeAmountCents ?? null;
      const cancelledAt = new Date();

      if (overrideApplied && policy?.requiresOverrideReason && !input.overrideReason?.trim()) {
        throw new Error("Override reason is required by this cancellation policy");
      }

      const [updatedAgreement] = await tx
        .update(agreements)
        .set({
          status: "CANCELLED",
          cancelledAt,
          cancellationReason: input.reason.trim(),
          cancellationNotes: input.notes?.trim() || null,
          cancellationEffectiveDate: effectiveDate as any,
          cancellationPolicyId: agreement.cancellationPolicyId || policy?.id || null,
          cancellationPolicySnapshot: snapshot,
          cancellationFeeType: policy?.cancellationFeeType || "NONE",
          cancellationFeeAmountCents,
          cancellationOverrideApplied: overrideApplied,
          cancellationOverrideReason: input.overrideReason?.trim() || null,
          cancellationOverrideByUserId: overrideApplied ? input.actor?.userId || null : null,
          cancellationOverrideByLabel: overrideApplied ? input.actor?.actorLabel || null : null,
          cancellationOverrideAt: overrideApplied ? cancelledAt : null,
          updatedAt: cancelledAt,
          updatedByUserId: input.actor?.userId || agreement.updatedByUserId || null,
        })
        .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)))
        .returning();

      // Pass 32 (C5.1a): the agreement's CANCELLED was unaudited (Pass 30's
      // leftover) - one status_changed with the whole row before and after,
      // the reason, the policy snapshot and the override stamps in the diff.
      await this.auditChangeTx(
        tx,
        "agreement",
        agreement.id,
        await this.agreementAuditSnapshotTx(tx, agreement),
        await this.agreementAuditSnapshotTx(tx, updatedAgreement),
        input.actor,
      );

      const agreementServices = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.agreementId, agreement.id)));

      if (cancelPendingServices) {
        // The same set the old one-statement update took (this agreement's
        // AGREEMENT_GENERATED services still PENDING_SCHEDULING), written one
        // by one so each gets its status_changed row.
        for (const service of agreementServices) {
          if (service.source !== "AGREEMENT_GENERATED" || service.status !== "PENDING_SCHEDULING") continue;
          const [cancelledService] = await tx
            .update(services)
            .set({ status: "CANCELLED", updatedAt: cancelledAt })
            .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
            .returning();
          if (cancelledService) {
            await this.auditChangeTx(tx, "service", service.id, serviceAuditSnapshot(service), serviceAuditSnapshot(cancelledService), input.actor);
          }
        }
      }

      if (cancelScheduledAppointments) {
        const scheduledAppointments = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.agreementId, agreement.id)));

        // Q3: every appointment the two loops below will cancel, checked for
        // DRAFT invoices BEFORE any of them is touched. Throwing here rolls the
        // whole cancellation back, so the office sees the prompt and nothing
        // has half-happened.
        const cancellingAppointmentIds = new Set<string>();
        for (const appointment of scheduledAppointments) {
          if (appointment.status === "COMPLETED" || appointment.status === "CANCELED") continue;
          cancellingAppointmentIds.add(appointment.id);
        }
        for (const service of agreementServices) {
          if (!service.appointmentId || service.status === "COMPLETED" || service.status === "CANCELLED") continue;
          cancellingAppointmentIds.add(service.appointmentId);
        }
        await this.resolveDraftInvoicesOnCancelTx(tx, Array.from(cancellingAppointmentIds), input.voidDraftInvoices, input.actor ?? null);

        // Pass 32 (C5.1a, decided): the visits this cancellation takes down
        // used to be set CANCELED directly - no reason, no row (Pass 30's
        // leftover). Each now carries the disposition's cancel fields (the
        // agreement's reason, a note naming the agreement, when and by whom)
        // and writes one status_changed with its services, so the Services
        // tab and the History tab read it like any other cancelled visit.
        // Not routed through dispositionAppointment: that path recycles an
        // agreement's services back to the queue with a reset window, the
        // opposite of what a cancellation asks. A visit already CANCELED or
        // COMPLETED is left as it is; each id is written once (the two old
        // loops could hit the same visit twice).
        const appointmentsById = new Map(scheduledAppointments.map((appointment) => [appointment.id, appointment] as const));
        for (const appointmentId of Array.from(cancellingAppointmentIds)) {
          let appointmentBefore = appointmentsById.get(appointmentId);
          if (!appointmentBefore) {
            [appointmentBefore] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
          }
          if (!appointmentBefore || appointmentBefore.status === "COMPLETED" || appointmentBefore.status === "CANCELED") continue;
          const linkedServices = await this.getLinkedServicesForAppointmentTx(tx, appointmentBefore.id, appointmentBefore.serviceId);
          const [appointmentAfter] = await tx
            .update(appointments)
            .set({
              status: "CANCELED",
              cancelReason: input.reason.trim(),
              cancelNotes: `Agreement cancelled: ${agreement.agreementName}`,
              cancelRequestedAt: cancelledAt,
              cancelRequestedByLabel: input.actor?.actorLabel || null,
            })
            .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentBefore.id)))
            .returning();
          if (appointmentAfter) {
            await this.auditChangeTx(tx, "appointment", appointmentAfter.id, appointmentAuditSnapshot(appointmentBefore, linkedServices), appointmentAuditSnapshot(appointmentAfter, linkedServices), input.actor);
          }
        }

        for (const service of agreementServices) {
          if (!service.appointmentId || service.status === "COMPLETED" || service.status === "CANCELLED") continue;
          const [cancelledService] = await tx
            .update(services)
            .set({ status: "CANCELLED", updatedAt: cancelledAt })
            .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
            .returning();
          if (cancelledService) {
            await this.auditChangeTx(tx, "service", service.id, serviceAuditSnapshot(service), serviceAuditSnapshot(cancelledService), input.actor);
          }
        }
      }

      if (closeOpenOpportunities) {
        await tx
          .update(opportunities)
          .set({
            status: "DISMISSED",
            dismissedAt: cancelledAt,
            dismissedReason: "Agreement cancelled",
            lastDispositionKey: "AGREEMENT_CANCELLED",
            lastDispositionLabel: "Agreement Cancelled",
            lastDispositionAt: cancelledAt,
            nextActionDate: null,
            updatedAt: cancelledAt,
          })
          .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.agreementId, agreement.id), eq(opportunities.status, "OPEN")));
      }

      if (createRetentionOpportunity) {
        const followUpDays = policy?.defaultRetentionFollowUpDays ?? 7;
        const nextActionDate = addDays(effectiveDate, Math.max(followUpDays, 0));
        const [existingRetentionOpportunity] = await tx
          .select()
          .from(opportunities)
          .where(and(
            eq(opportunities.orgId, this.orgId),
            eq(opportunities.agreementId, agreement.id),
            eq(opportunities.source, "AGREEMENT_CANCELLATION_RETENTION"),
            eq(opportunities.status, "OPEN"),
          ));

        if (!existingRetentionOpportunity) {
          const retentionOpportunity = await this.insertOpportunityTx(tx, {
            locationId: agreement.locationId,
            agreementId: agreement.id,
            serviceTypeId: agreement.serviceTypeId || null,
            source: "AGREEMENT_CANCELLATION_RETENTION",
            // Pass 25: RETENTION / AGREEMENT.
            ...opportunityTaxonomyColumns("AGREEMENT_CANCELLATION_RETENTION", true),
            opportunityType: "Agreement Cancellation Retention",
            dueDate: nextActionDate as any,
            nextActionDate: nextActionDate as any,
            status: "OPEN",
            notes: `Retention follow-up for cancelled agreement: ${agreement.agreementName}`,
          });

          const activity = await this.createOpportunityActivityTx(tx, {
            opportunityId: retentionOpportunity.id,
            dispositionKey: "AGREEMENT_CANCELLATION_RETENTION",
            dispositionLabel: "Agreement Cancellation Retention",
            notes: input.notes?.trim() || input.reason.trim(),
            nextActionDate,
            createdByUserId: input.actor?.userId || null,
            createdByLabel: input.actor?.actorLabel || null,
          });

          await this.createOpportunityCommunicationTx(tx, {
            opportunity: retentionOpportunity,
            activity,
            subject: "Agreement Cancellation Retention",
            body: [
              `Agreement cancelled: ${agreement.agreementName}`,
              `Reason: ${input.reason.trim()}`,
              input.notes?.trim() ? `Notes: ${input.notes.trim()}` : null,
              `Next Action: ${nextActionDate}`,
            ].filter(Boolean).join("\n"),
            nextActionDate,
            actorLabel: input.actor?.actorLabel || null,
          });
        }
      }

      return updatedAgreement;
    });
  }

  async linkAgreementInitialAppointment(input: LinkAgreementInitialAppointmentInput): Promise<Agreement | undefined> {
    const agreement = await db.transaction(async (tx) => {
      const [existingAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, input.agreementId)));
      if (!existingAgreement) {
        return undefined;
      }

      const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, input.appointmentId)));
      if (!appointment || appointment.locationId !== existingAgreement.locationId || appointment.source === "AGREEMENT_GENERATED") {
        throw new Error("Selected appointment cannot be linked as the agreement's initial service");
      }

      await this.attachInitialAppointmentTx(tx, appointment.id, existingAgreement.id, input.actor);

      await tx
        .update(agreements)
        .set({
          initialAppointmentId: appointment.id,
          startDateSource: "INITIAL_APPOINTMENT",
          updatedAt: new Date(),
          updatedByUserId: input.actor?.userId || existingAgreement.updatedByUserId || null,
        })
        .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, existingAgreement.id)));

      const linkedAgreement = (await this.syncAgreementInitialAppointmentDates(tx, existingAgreement.id, input.actor, { audit: false })) ?? existingAgreement;
      // Pass 32 (C5.1a): one `update` for the link - the initial appointment
      // taken and the dates derived from it.
      await this.auditChangeTx(
        tx,
        "agreement",
        existingAgreement.id,
        await this.agreementAuditSnapshotTx(tx, existingAgreement),
        await this.agreementAuditSnapshotTx(tx, linkedAgreement),
        input.actor,
      );
      return linkedAgreement;
    });

    if (!agreement) {
      return undefined;
    }

    await this.generateAgreementServicesForLocation(agreement.locationId);
    return agreement;
  }

  async generateAgreementServicesForLocation(locationId: string): Promise<GenerateAgreementServicesResult> {
    return db.transaction(async (tx) => {
      const locationAgreements = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.locationId, locationId)));
      const createdServices: Service[] = [];

      for (const agreement of locationAgreements) {
        const createdService = await this.generateServiceForAgreement(tx, agreement);
        if (createdService) {
          createdServices.push(createdService);
        }
      }

      return { createdServices };
    });
  }

  async getAppointments(): Promise<Appointment[]> {
    return db.select().from(appointments).where(eq(appointments.orgId, this.orgId));
  }

  async getAppointmentsByLocation(locationId: string): Promise<Appointment[]> {
    return db.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.locationId, locationId)));
  }

  async getAppointment(id: string): Promise<Appointment | undefined> {
    const [appt] = await db.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)));
    return appt;
  }

  async createAppointment(data: InsertAppointment, options: PlacementOptions = {}): Promise<Appointment> {
    const appointment = await db.transaction(async (tx) => {
      // Pass 30 (C4.4; B14): a technician the customer EXCLUDED at this
      // location is refused before anything is written, unless a manager
      // overrides with a reason.
      // Pass 30b: and anyone but the customer's preferred technician needs the
      // user's confirmation (acknowledgePreference).
      const checks = await this.assertPlacementAllowedTx(tx, {
        locationId: data.locationId ?? null,
        technicianId: data.assignedTechnicianId || null,
        options,
        checkPreference: true,
      });
      const [appt] = await tx.insert(appointments).values({
        ...data,
        orgId: this.orgId,
        serviceId: data.serviceId || null,
        source: data.source || "MANUAL",
        agreementId: data.agreementId || null,
        assignedTechnicianId: data.assignedTechnicianId || null,
        generatedForDate: data.generatedForDate || null,
      }).returning();

      if (appt.serviceId) {
        await tx.update(services).set({ appointmentId: appt.id, updatedAt: new Date() }).where(and(eq(services.orgId, this.orgId), eq(services.id, appt.serviceId)));
      }

      // Pass 30: the crew's LEAD mirrors the visit's technician.
      await this.syncCrewLeadTx(tx, appt.id, appt.assignedTechnicianId);
      await this.syncServicesForAppointmentTx(tx, appt);

      if (appt.serviceId) {
        await this.convertPlacementOpportunitiesTx(tx, appt.serviceId, appt.id);
      }

      if (appt.agreementId && appt.source === "AGREEMENT_INITIAL") {
        const [agreementBefore] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, appt.agreementId)));
        await tx
          .update(agreements)
          .set({
            initialAppointmentId: appt.id,
            startDateSource: "INITIAL_APPOINTMENT",
            updatedAt: new Date(),
          })
          .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, appt.agreementId)));

        // Pass 32: the agreement taking this visit as its initial one and the
        // dates derived from it - one `update`, signed by the placer.
        const agreementAfter = await this.syncAgreementInitialAppointmentDates(tx, appt.agreementId, options.actor, { audit: false });
        if (agreementBefore && agreementAfter) {
          await this.auditChangeTx(tx, "agreement", agreementBefore.id, await this.agreementAuditSnapshotTx(tx, agreementBefore), await this.agreementAuditSnapshotTx(tx, agreementAfter), options.actor);
        }
      }

      await this.recordPlacementChecksTx(tx, { appointment: appt, checks, via: "CREATE", previousTechnicianId: null, actor: options.actor });

      // Pass 32 (C5.1a): the visit's `created` row with its services as the
      // placement left them (SCHEDULED, the technician). The services' own
      // status move rides here - the way a disposition's or a composition
      // change's does - rather than as a row per service.
      const linkedServices = await this.getLinkedServicesForAppointmentTx(tx, appt.id, appt.serviceId);
      await this.auditCreatedTx(tx, "appointment", appt.id, appointmentAuditSnapshot(appt, linkedServices), options.actor);

      return appt;
    });
    return appointment;
  }

  // The placement's conversion (since before Pass 27): the OPEN reschedule /
  // cancel-review opportunities on a service that lands on a visit are
  // CONVERTED, with an activity and a communication row each. Pass 28
  // (decision 8): one helper for every landing - the representative at
  // creation and every service added to a visit later - so a requeued
  // service re-placed as an extra no longer keeps its OPEN handoff row.
  private async convertPlacementOpportunitiesTx(tx: DbTransaction, serviceId: string, appointmentId: string): Promise<number> {
    const resolvedAt = new Date();
    const resolvedOpportunities = await tx
      .update(opportunities)
      .set({
        status: "CONVERTED",
        convertedServiceId: serviceId,
        nextActionDate: null,
        lastDispositionKey: "RESCHEDULED",
        lastDispositionLabel: "Rescheduled",
        lastDispositionAt: resolvedAt,
        updatedAt: resolvedAt,
      })
      .where(and(
        eq(opportunities.orgId, this.orgId),
        eq(opportunities.sourceServiceId, serviceId),
        eq(opportunities.status, "OPEN"),
        inArray(opportunities.source, ["APPOINTMENT_RESCHEDULE_REQUIRED", "APPOINTMENT_CANCELLATION_REVIEW"]),
      ))
      .returning();

    for (const opportunity of resolvedOpportunities) {
      const activity = await this.createOpportunityActivityTx(tx, {
        opportunityId: opportunity.id,
        dispositionKey: "RESCHEDULED",
        dispositionLabel: "Rescheduled",
        notes: `Service scheduled on appointment ${appointmentId}`,
        nextActionDate: null,
        createdByUserId: null,
        createdByLabel: "System",
      });

      await this.createOpportunityCommunicationTx(tx, {
        opportunity,
        activity,
        subject: "Opportunity Call - Rescheduled",
        body: `Disposition: Rescheduled\nService scheduled on appointment ${appointmentId}`,
        nextActionDate: null,
        actorLabel: "System",
      });
    }
    return resolvedOpportunities.length;
  }

  async updateAppointment(id: string, data: Partial<InsertAppointment>, actor?: AuditActor | null, options: PlacementOptions = {}): Promise<Appointment | undefined> {
    // Pass 27 (C4.2): CANCELED is written by dispositionAppointment() only -
    // the reason, the requeue, the opportunity choice and the audit row live
    // there. The board's old status PATCH cascaded every service to
    // CANCELLED with none of them.
    if (data.status === "CANCELED") {
      throw new AppointmentDispositionError(409, CANCEL_DISPOSITION_REQUIRED, "Cancel or reschedule an appointment through its disposition, not a status change");
    }

    return db.transaction(async (tx) => {
      const [existingAppointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)));
      if (!existingAppointment) {
        return undefined;
      }

      // Pass 28 (C4.3a; B13): the visit's instructions to the technician -
      // appointments.notes, "Scheduling Notes" on the sheet - are edited
      // through this PATCH, and a change writes appointment_composition_changed
      // with the visit and its services before and after. Pass 32 (C5.1a):
      // every other change - technician, time, status, locks - writes the
      // visit's `update` / `status_changed` below with the same snapshot, so
      // the services are read before and after either way.
      const notesChanged = data.notes !== undefined && (data.notes ?? null) !== (existingAppointment.notes ?? null);
      const linkedBefore = await this.getLinkedServicesForAppointmentTx(tx, existingAppointment.id, existingAppointment.serviceId);

      // Pass 30 (C4.4; B14): a change of technician to one the customer
      // EXCLUDED at the visit's location is refused before anything is
      // written, unless a manager overrides with a reason. An unchanged
      // technician is never re-checked, so a sheet save on a visit placed
      // before the exclusion was recorded still saves. The crew's LEAD
      // follows the new technician.
      const nextTechnicianId = data.assignedTechnicianId === undefined ? undefined : (data.assignedTechnicianId || null);
      const technicianChanged = nextTechnicianId !== undefined && nextTechnicianId !== (existingAppointment.assignedTechnicianId ?? null);
      const checks = technicianChanged
        ? await this.assertPlacementAllowedTx(tx, {
            locationId: data.locationId ?? existingAppointment.locationId ?? null,
            technicianId: nextTechnicianId ?? null,
            options: { ...options, actor: options.actor ?? actor },
            checkPreference: true,
          })
        : null;

      const [updatedAppointment] = await tx
        .update(appointments)
        .set(data)
        .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)))
        .returning();

      if (technicianChanged) {
        await this.syncCrewLeadTx(tx, updatedAppointment.id, updatedAppointment.assignedTechnicianId);
      }
      await this.syncServicesForAppointmentTx(tx, updatedAppointment);

      const [linkedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.initialAppointmentId, updatedAppointment.id)));
      if (linkedAgreement?.startDateSource === "INITIAL_APPOINTMENT") {
        await this.syncAgreementInitialAppointmentDates(tx, linkedAgreement.id, actor);
      }

      const linkedAfter = await this.getLinkedServicesForAppointmentTx(tx, updatedAppointment.id, updatedAppointment.serviceId);
      if (notesChanged) {
        await this.recordCompositionChangeTx(tx, {
          actor,
          appointmentBefore: existingAppointment,
          servicesBefore: linkedBefore,
          appointmentAfter: updatedAppointment,
          servicesAfter: linkedAfter,
          composition: { action: "NOTES" },
        });
      } else {
        // Pass 32 (C5.1a): the scheduling fields and anything else the PATCH
        // moved, the services as the placement left them; one row, and none
        // when the sheet saved the row back unchanged. A notes change keeps
        // its composition row above, whose snapshot carries the same fields.
        await this.auditChangeTx(tx, "appointment", updatedAppointment.id, appointmentAuditSnapshot(existingAppointment, linkedBefore), appointmentAuditSnapshot(updatedAppointment, linkedAfter), actor);
      }

      if (checks) {
        await this.recordPlacementChecksTx(tx, {
          appointment: updatedAppointment,
          checks,
          via: "UPDATE",
          previousTechnicianId: existingAppointment.assignedTechnicianId,
          actor: options.actor ?? actor,
        });
      }

      return updatedAppointment;
    });
  }

  // ---------------------------------------------------------------------
  // Pass 30 (PLAN_ROADMAP_V2.md C4.4; B14; D8): technician preferences and
  // the visit's crew. The vocabulary and the resolve rule are
  // shared/technician-preferences.ts and shared/appointment-crew.ts.
  // ---------------------------------------------------------------------

  // Every user of the org by id -> "First Last" (Pass 38: a technician is a
  // user; a row that names one keeps naming them whatever their status now).
  private async technicianNameMapTx(tx: DbReader): Promise<Map<string, string>> {
    const rows = await tx
      .select({ id: users.id, firstName: users.firstName, lastName: users.lastName })
      .from(users)
      .where(eq(users.orgId, this.orgId));
    return new Map(rows.map((row) => [row.id, userDisplayName(row)]));
  }

  // The rows the resolve rule reads for some locations and their accounts.
  private async preferenceRowsForScopesTx(tx: DbReader, locationIds: string[], accountIds: string[]): Promise<TechnicianPreference[]> {
    const scopes: SQL[] = [];
    if (locationIds.length) {
      scopes.push(and(eq(technicianPreferences.scopeType, "LOCATION"), inArray(technicianPreferences.locationId, locationIds))!);
    }
    if (accountIds.length) {
      scopes.push(and(eq(technicianPreferences.scopeType, "ACCOUNT"), inArray(technicianPreferences.accountId, accountIds))!);
    }
    if (!scopes.length) {
      return [];
    }
    return tx
      .select()
      .from(technicianPreferences)
      .where(and(eq(technicianPreferences.orgId, this.orgId), or(...scopes)))
      .orderBy(asc(technicianPreferences.createdAt), asc(technicianPreferences.id));
  }

  // The resolve rule at one location: null when the location is not the org's.
  private async resolveEffectivePreferencesTx(tx: DbReader, locationId: string): Promise<EffectiveTechnicianPreference[] | null> {
    const [location] = await tx
      .select({ id: locations.id, accountId: locations.accountId })
      .from(locations)
      .where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) {
      return null;
    }
    const rows = await this.preferenceRowsForScopesTx(tx, [location.id], location.accountId ? [location.accountId] : []);
    if (!rows.length) {
      return [];
    }
    const names = await this.technicianNameMapTx(tx);
    return resolveEffectivePreferences(rows, { locationId: location.id, accountId: location.accountId }, (id) => names.get(id) ?? "Unknown technician");
  }

  // The hard block (B14): placing `technicianId` at `locationId` when the
  // customer EXCLUDED them there. Refused 409 without an override; with one,
  // the role must hold OVERRIDE_TECHNICIAN_EXCLUSION (403) and the reason must
  // be typed (400). Returns the override to record once the write is done, or
  // null when nothing was excluded (an override sent for a technician who is
  // not excluded is ignored - nothing to record).
  //
  // Pass 30b (owner, 2026-10-03): with `checkPreference` (a placement or a
  // re-assignment of the lead - not a crew SUPPORT add), a technician who is
  // not among the customer's PREFERRED ones is refused 409
  // PREFERENCE_NOT_HONORED until the user confirms (acknowledgePreference, any
  // role). An exclusion override covers the preference too - one prompt, and
  // the override row names the preference passed over.
  private async assertPlacementAllowedTx(
    tx: DbTransaction,
    input: { locationId: string | null; technicianId: string | null; options: PlacementOptions; checkPreference?: boolean },
  ): Promise<PlacementChecksApplied> {
    const none: PlacementChecksApplied = { override: null, preferenceBypassed: null };
    if (!input.locationId || !input.technicianId) {
      return none;
    }
    const effective = (await this.resolveEffectivePreferencesTx(tx, input.locationId)) ?? [];
    const preferred = input.checkPreference ? preferredTechnicians(effective) : [];
    const passedOver = preferred.length > 0 && !preferred.some((entry) => entry.technicianId === input.technicianId) ? preferred : [];
    const exclusion = findExclusion(effective, input.technicianId);
    if (exclusion) {
      const override = input.options.overrideExclusion;
      if (!override) {
        throw new PlacementRefusedError(409, TECHNICIAN_EXCLUDED, describeExclusionRefusal(exclusion.technicianName, exclusion.scopeType), exclusion, passedOver);
      }
      if (!can(input.options.actorRole ?? "", PERMISSIONS.OVERRIDE_TECHNICIAN_EXCLUSION)) {
        const who = rolesWithPermission(PERMISSIONS.OVERRIDE_TECHNICIAN_EXCLUSION).join(" or ");
        throw new PlacementRefusedError(403, EXCLUSION_OVERRIDE_FORBIDDEN, `Only a ${who} may schedule ${exclusion.technicianName}, whom the customer excluded`, exclusion, passedOver);
      }
      const reason = override.reason?.trim() ?? "";
      if (!reason) {
        throw new PlacementRefusedError(400, EXCLUSION_OVERRIDE_REASON_REQUIRED, `Say why ${exclusion.technicianName} is being scheduled despite the customer's exclusion`, exclusion, passedOver);
      }
      return { override: { exclusion, reason, preferredBypassed: passedOver }, preferenceBypassed: null };
    }
    if (!passedOver.length) {
      return none;
    }
    if (!input.options.acknowledgePreference) {
      const chosenName = (await this.technicianNameMapTx(tx)).get(input.technicianId) ?? "this technician";
      throw new PlacementRefusedError(
        409,
        PREFERENCE_NOT_HONORED,
        describePreferenceBypass(passedOver.map((entry) => entry.technicianName), chosenName),
        null,
        passedOver,
        { id: input.technicianId, name: chosenName },
      );
    }
    return { override: null, preferenceBypassed: passedOver };
  }

  // Pass 30b: one row per check the placement passed with a confirmation -
  // the exclusion override, or the preference passed over.
  private async recordPlacementChecksTx(
    tx: DbTransaction,
    input: {
      appointment: Appointment;
      checks: PlacementChecksApplied;
      via: "CREATE" | "UPDATE";
      previousTechnicianId: string | null;
      actor?: AuditActor | null;
    },
  ): Promise<void> {
    if (input.checks.override) {
      await this.recordExclusionOverrideTx(tx, {
        appointment: input.appointment,
        override: input.checks.override,
        via: input.via,
        previousTechnicianId: input.previousTechnicianId,
        actor: input.actor,
      });
    }
    const passedOver = input.checks.preferenceBypassed;
    if (passedOver && passedOver.length && input.appointment.assignedTechnicianId) {
      const names = await this.technicianNameMapTx(tx);
      await this.recordAuditLogTx(tx, {
        entityType: "appointment",
        entityId: input.appointment.id,
        action: "placement_preference_bypassed",
        actor: input.actor,
        before: input.via === "UPDATE" ? { assignedTechnicianId: input.previousTechnicianId ?? null } : undefined,
        after: {
          via: input.via,
          technicianId: input.appointment.assignedTechnicianId,
          technicianName: names.get(input.appointment.assignedTechnicianId) ?? "Unknown technician",
          preferred: preferenceAuditList(passedOver),
        },
      });
    }
  }

  private async recordExclusionOverrideTx(
    tx: DbTransaction,
    input: {
      appointment: Appointment;
      override: ExclusionOverrideApplied;
      via: "CREATE" | "UPDATE" | "CREW_ADD";
      previousTechnicianId?: string | null;
      actor?: AuditActor | null;
    },
  ): Promise<void> {
    const { exclusion, reason } = input.override;
    await this.recordAuditLogTx(tx, {
      entityType: "appointment",
      entityId: input.appointment.id,
      action: "placement_exclusion_overridden",
      actor: input.actor,
      before: input.via === "UPDATE" ? { assignedTechnicianId: input.previousTechnicianId ?? null } : undefined,
      after: {
        via: input.via,
        technicianId: exclusion.technicianId,
        technicianName: exclusion.technicianName,
        reason,
        preference: {
          id: exclusion.preferenceId,
          scopeType: exclusion.scopeType,
          kind: exclusion.kind,
          note: exclusion.note,
        },
        // Pass 30b: the customer's preferred technicians this placement also passed over.
        preferredBypassed: preferenceAuditList(input.override.preferredBypassed),
      },
    });
  }

  // Pass 30b: each visit's planned window - the stored end, else the
  // representative's expected duration, else DEFAULT_VISIT_MINUTES.
  private async plannedWindowsTx(tx: DbReader, list: Appointment[]): Promise<Map<string, { start: Date; end: Date }>> {
    const serviceIds = Array.from(new Set(list.filter((appointment) => !appointment.scheduledEndDate && appointment.serviceId).map((appointment) => appointment.serviceId!)));
    const durations = new Map<string, number | null>();
    if (serviceIds.length) {
      const rows = await tx
        .select({ id: services.id, minutes: services.expectedDurationMinutes })
        .from(services)
        .where(and(eq(services.orgId, this.orgId), inArray(services.id, serviceIds)));
      for (const row of rows) durations.set(row.id, row.minutes);
    }
    return new Map(list.map((appointment) => [
      appointment.id,
      plannedWindow(appointment.scheduledDate, appointment.scheduledEndDate, durations.get(appointment.serviceId ?? "") ?? null),
    ]));
  }

  // Pass 30b (owner, 2026-10-03): the technician's other visits - as lead or
  // as support, not CANCELED - whose planned windows overlap this visit's.
  private async findTechnicianConflictsTx(tx: DbTransaction, appointment: Appointment, technicianId: string): Promise<CrewScheduleConflict[]> {
    const own = (await this.plannedWindowsTx(tx, [appointment])).get(appointment.id)!;
    const supported = tx
      .select({ appointmentId: appointmentTechnicians.appointmentId })
      .from(appointmentTechnicians)
      .where(and(
        eq(appointmentTechnicians.orgId, this.orgId),
        eq(appointmentTechnicians.technicianId, technicianId),
        eq(appointmentTechnicians.role, "SUPPORT"),
      ));
    const candidates = await tx
      .select({ appointment: appointments, firstName: customers.firstName, lastName: customers.lastName, companyName: customers.companyName })
      .from(appointments)
      .leftJoin(customers, eq(customers.id, appointments.customerId))
      .where(and(
        eq(appointments.orgId, this.orgId),
        ne(appointments.id, appointment.id),
        ne(appointments.status, "CANCELED"),
        or(eq(appointments.assignedTechnicianId, technicianId), inArray(appointments.id, supported)),
        lt(appointments.scheduledDate, own.end),
        gt(appointments.scheduledDate, new Date(own.start.getTime() - 24 * 60 * 60 * 1000)),
      ));
    const windows = await this.plannedWindowsTx(tx, candidates.map((candidate) => candidate.appointment));
    return candidates
      .filter((candidate) => windowsOverlap(own, windows.get(candidate.appointment.id)!))
      .map((candidate) => ({
        appointmentId: candidate.appointment.id,
        role: (candidate.appointment.assignedTechnicianId === technicianId ? "LEAD" : "SUPPORT") as AppointmentCrewRole,
        scheduledDate: candidate.appointment.scheduledDate,
        plannedEnd: windows.get(candidate.appointment.id)!.end,
        customerName: candidate.companyName?.trim() || `${candidate.firstName ?? ""} ${candidate.lastName ?? ""}`.trim(),
      }))
      .sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime());
  }

  // Pass 30b: the board's support cards - every SUPPORT row on a live visit
  // that starts inside [from, to).
  async getSupportAssignments(from: Date, to: Date): Promise<SupportAssignment[]> {
    return db
      .select({ appointmentId: appointmentTechnicians.appointmentId, technicianId: appointmentTechnicians.technicianId })
      .from(appointmentTechnicians)
      .innerJoin(appointments, eq(appointments.id, appointmentTechnicians.appointmentId))
      .where(and(
        eq(appointmentTechnicians.orgId, this.orgId),
        eq(appointmentTechnicians.role, "SUPPORT"),
        ne(appointments.status, "CANCELED"),
        gte(appointments.scheduledDate, from),
        lt(appointments.scheduledDate, to),
      ));
  }

  private async locationTechnicianPreferencesTx(tx: DbReader, locationId: string): Promise<LocationTechnicianPreferences | undefined> {
    const [location] = await tx
      .select({ id: locations.id, accountId: locations.accountId, isPrimary: locations.isPrimary })
      .from(locations)
      .where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) {
      return undefined;
    }
    const rows = await this.preferenceRowsForScopesTx(tx, [location.id], location.accountId ? [location.accountId] : []);
    const names = rows.length ? await this.technicianNameMapTx(tx) : new Map<string, string>();
    const nameOf = (id: string) => names.get(id) ?? "Unknown technician";
    const view = (row: TechnicianPreference): TechnicianPreferenceView => ({
      id: row.id,
      scopeType: row.scopeType,
      accountId: row.accountId,
      locationId: row.locationId,
      technicianId: row.technicianId,
      kind: row.kind,
      note: row.note,
      technicianName: nameOf(row.technicianId),
      createdByUserId: row.createdByUserId,
      createdAt: row.createdAt,
    });
    return {
      locationId: location.id,
      accountId: location.accountId,
      isPrimaryLocation: !!location.isPrimary,
      locationRows: rows.filter((row) => row.scopeType === "LOCATION").map(view),
      accountRows: rows.filter((row) => row.scopeType === "ACCOUNT").map(view),
      effective: resolveEffectivePreferences(rows, { locationId: location.id, accountId: location.accountId }, nameOf),
    };
  }

  async getLocationTechnicianPreferences(locationId: string): Promise<LocationTechnicianPreferences | undefined> {
    return this.locationTechnicianPreferencesTx(db, locationId);
  }

  // The dispatch board's read: the resolve rule at each location asked for,
  // keyed by location id; a location with nothing in effect is left out.
  async getEffectiveTechnicianPreferences(locationIds: string[]): Promise<Record<string, EffectiveTechnicianPreference[]>> {
    const ids = Array.from(new Set(locationIds.filter(Boolean)));
    if (!ids.length) {
      return {};
    }
    const scoped = await db
      .select({ id: locations.id, accountId: locations.accountId })
      .from(locations)
      .where(and(eq(locations.orgId, this.orgId), inArray(locations.id, ids)));
    const accountIds = Array.from(new Set(scoped.map((location) => location.accountId).filter((id): id is string => !!id)));
    const rows = await this.preferenceRowsForScopesTx(db, scoped.map((location) => location.id), accountIds);
    if (!rows.length) {
      return {};
    }
    const names = await this.technicianNameMapTx(db);
    const result: Record<string, EffectiveTechnicianPreference[]> = {};
    for (const location of scoped) {
      const effective = resolveEffectivePreferences(rows, { locationId: location.id, accountId: location.accountId }, (id) => names.get(id) ?? "Unknown technician");
      if (effective.length) {
        result[location.id] = effective;
      }
    }
    return result;
  }

  // Set one technician's preference: the location's row, or - from the
  // primary location ("Apply to all locations") - the account's. One row per
  // technician per scope, so a set over an existing row changes its kind and
  // note. An unchanged set writes nothing. A LOCATION row is audited on the
  // location, an ACCOUNT row on the account's customer (every location's
  // History carries it).
  async setTechnicianPreference(input: TechnicianPreferenceSetInput): Promise<LocationTechnicianPreferences | undefined> {
    return db.transaction(async (tx) => {
      const [location] = await tx
        .select({ id: locations.id, accountId: locations.accountId, isPrimary: locations.isPrimary, customerId: locations.customerId })
        .from(locations)
        .where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      if (!location) {
        return undefined;
      }
      const scope = input.scope;
      if (scope === "ACCOUNT") {
        if (!location.accountId) {
          throw new TechnicianPreferenceError(409, LOCATION_HAS_NO_ACCOUNT, "This location is not linked to an account, so there is no \"all locations\" to apply the preference to");
        }
        if (!location.isPrimary) {
          throw new TechnicianPreferenceError(409, ACCOUNT_SCOPE_PRIMARY_ONLY, "A preference for all locations is set on the primary location");
        }
      }
      const technician = await this.technicianProfileTx(tx, input.technicianId, true);
      if (!technician) {
        throw new TechnicianPreferenceError(404, TECHNICIAN_NOT_FOUND, "Technician not found");
      }
      const note = input.note?.trim() || null;
      const scopeCondition = scope === "ACCOUNT"
        ? eq(technicianPreferences.accountId, location.accountId!)
        : eq(technicianPreferences.locationId, location.id);
      const [existing] = await tx
        .select()
        .from(technicianPreferences)
        .where(and(
          eq(technicianPreferences.orgId, this.orgId),
          eq(technicianPreferences.scopeType, scope),
          scopeCondition,
          eq(technicianPreferences.technicianId, technician.id),
        ));
      if (existing && existing.kind === input.kind && (existing.note ?? null) === note) {
        return this.locationTechnicianPreferencesTx(tx, location.id);
      }

      const [row] = existing
        ? await tx
            .update(technicianPreferences)
            .set({ kind: input.kind, note, updatedAt: new Date() })
            .where(and(eq(technicianPreferences.orgId, this.orgId), eq(technicianPreferences.id, existing.id)))
            .returning()
        : await tx
            .insert(technicianPreferences)
            .values({
              orgId: this.orgId,
              scopeType: scope,
              accountId: scope === "ACCOUNT" ? location.accountId : null,
              locationId: scope === "LOCATION" ? location.id : null,
              technicianId: technician.id,
              kind: input.kind,
              note,
              createdByUserId: input.actor?.userId || null,
            })
            .returning();

      await this.recordAuditLogTx(tx, {
        entityType: scope === "ACCOUNT" ? "customer" : "location",
        entityId: scope === "ACCOUNT" ? location.customerId : location.id,
        action: "technician_preference_set",
        actor: input.actor,
        before: existing ? technicianPreferenceAuditSnapshot(existing, technician.displayName) : undefined,
        after: technicianPreferenceAuditSnapshot(row, technician.displayName),
      });
      return this.locationTechnicianPreferencesTx(tx, location.id);
    });
  }

  // Clear one row, named from a location it applies to: the location's own,
  // or the account's from the primary location.
  async clearTechnicianPreference(input: TechnicianPreferenceClearInput): Promise<LocationTechnicianPreferences | undefined> {
    return db.transaction(async (tx) => {
      const [location] = await tx
        .select({ id: locations.id, accountId: locations.accountId, isPrimary: locations.isPrimary, customerId: locations.customerId })
        .from(locations)
        .where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      if (!location) {
        return undefined;
      }
      const [row] = await tx
        .select()
        .from(technicianPreferences)
        .where(and(eq(technicianPreferences.orgId, this.orgId), eq(technicianPreferences.id, input.preferenceId)));
      const applies = !!row && (
        (row.scopeType === "LOCATION" && row.locationId === location.id) ||
        (row.scopeType === "ACCOUNT" && !!location.accountId && row.accountId === location.accountId)
      );
      if (!row || !applies) {
        throw new TechnicianPreferenceError(404, PREFERENCE_NOT_FOUND, "That preference was not found at this location");
      }
      if (row.scopeType === "ACCOUNT" && !location.isPrimary) {
        throw new TechnicianPreferenceError(409, ACCOUNT_SCOPE_PRIMARY_ONLY, "A preference for all locations is cleared on the primary location");
      }
      const names = await this.technicianNameMapTx(tx);
      await tx
        .delete(technicianPreferences)
        .where(and(eq(technicianPreferences.orgId, this.orgId), eq(technicianPreferences.id, row.id)));
      await this.recordAuditLogTx(tx, {
        entityType: row.scopeType === "ACCOUNT" ? "customer" : "location",
        entityId: row.scopeType === "ACCOUNT" ? location.customerId : location.id,
        action: "technician_preference_cleared",
        actor: input.actor,
        before: technicianPreferenceAuditSnapshot(row, names.get(row.technicianId) ?? "Unknown technician"),
      });
      return this.locationTechnicianPreferencesTx(tx, location.id);
    });
  }

  // The visit's crew, the lead first then support by name.
  private async crewMembersTx(tx: DbReader, appointmentId: string): Promise<AppointmentCrewMember[]> {
    const rows = await tx
      .select({
        technicianId: appointmentTechnicians.technicianId,
        role: appointmentTechnicians.role,
        createdAt: appointmentTechnicians.createdAt,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(appointmentTechnicians)
      .leftJoin(users, eq(users.id, appointmentTechnicians.technicianId))
      .where(and(eq(appointmentTechnicians.orgId, this.orgId), eq(appointmentTechnicians.appointmentId, appointmentId)));
    const members: AppointmentCrewMember[] = rows.map((row) => ({
      technicianId: row.technicianId,
      technicianName: row.firstName !== null ? userDisplayName({ firstName: row.firstName, lastName: row.lastName ?? "" }) : "Unknown technician",
      role: row.role === "LEAD" ? "LEAD" : "SUPPORT",
      createdAt: row.createdAt,
    }));
    return members.sort((a, b) => (a.role !== b.role ? (a.role === "LEAD" ? -1 : 1) : a.technicianName.localeCompare(b.technicianName)));
  }

  // The LEAD row mirrors appointments.assignedTechnicianId: called by the two
  // writers of that column. A support technician promoted to lead loses the
  // support row; a visit with no technician has no lead (its support rows
  // stay, and a new support technician waits for a lead).
  private async syncCrewLeadTx(tx: DbTransaction, appointmentId: string, leadTechnicianId: string | null): Promise<void> {
    await tx.delete(appointmentTechnicians).where(and(
      eq(appointmentTechnicians.orgId, this.orgId),
      eq(appointmentTechnicians.appointmentId, appointmentId),
      eq(appointmentTechnicians.role, "LEAD"),
      leadTechnicianId ? ne(appointmentTechnicians.technicianId, leadTechnicianId) : undefined,
    ));
    if (!leadTechnicianId) {
      return;
    }
    await tx.delete(appointmentTechnicians).where(and(
      eq(appointmentTechnicians.orgId, this.orgId),
      eq(appointmentTechnicians.appointmentId, appointmentId),
      eq(appointmentTechnicians.technicianId, leadTechnicianId),
      eq(appointmentTechnicians.role, "SUPPORT"),
    ));
    await tx
      .insert(appointmentTechnicians)
      .values({ orgId: this.orgId, appointmentId, technicianId: leadTechnicianId, role: "LEAD" })
      .onConflictDoNothing();
  }

  async getAppointmentCrew(appointmentId: string): Promise<AppointmentCrew | undefined> {
    const [appointment] = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
    if (!appointment) {
      return undefined;
    }
    return { appointmentId: appointment.id, members: await this.crewMembersTx(db, appointment.id) };
  }

  private async loadCrewEditableAppointmentTx(tx: DbTransaction, appointmentId: string): Promise<Appointment | undefined> {
    const [appointment] = await tx
      .select()
      .from(appointments)
      .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
    if (!appointment) {
      return undefined;
    }
    if (appointment.status === "CANCELED" || appointment.status === "COMPLETED") {
      throw new AppointmentCrewError(409, CREW_NOT_EDITABLE, "This visit is cancelled or completed - its crew is history");
    }
    return appointment;
  }

  // Add a SUPPORT technician. The visit needs a lead, the technician must not
  // be on the crew already, and a technician the customer EXCLUDED is refused
  // like a placement (the same override). One appointment_crew_changed row.
  async addAppointmentCrewMember(input: AppointmentCrewAddInput): Promise<AppointmentCrew | undefined> {
    return db.transaction(async (tx) => {
      const appointment = await this.loadCrewEditableAppointmentTx(tx, input.appointmentId);
      if (!appointment) {
        return undefined;
      }
      if (!appointment.assignedTechnicianId) {
        throw new AppointmentCrewError(409, CREW_LEAD_REQUIRED, "Assign the visit's technician first - a support technician joins a lead");
      }
      const technician = await this.technicianProfileTx(tx, input.technicianId, true);
      if (!technician) {
        throw new AppointmentCrewError(404, TECHNICIAN_NOT_FOUND, "Technician not found");
      }
      // Self-heal: the lead row exists before anything is compared to it.
      await this.syncCrewLeadTx(tx, appointment.id, appointment.assignedTechnicianId);
      const before = await this.crewMembersTx(tx, appointment.id);
      if (before.some((member) => member.technicianId === technician.id)) {
        throw new AppointmentCrewError(409, CREW_MEMBER_EXISTS, `${technician.displayName} is already on this visit's crew`);
      }
      const { override } = await this.assertPlacementAllowedTx(tx, {
        locationId: appointment.locationId,
        technicianId: technician.id,
        options: input,
      });
      // Pass 30b (owner, 2026-10-03): the support technician's copy of the
      // visit must not double-book them - a clash with another of their
      // visits is refused until the user confirms.
      const conflicts = await this.findTechnicianConflictsTx(tx, appointment, technician.id);
      if (conflicts.length && !input.confirmConflicts) {
        throw new AppointmentCrewError(409, CREW_SCHEDULE_CONFLICT, describeCrewConflicts(technician.displayName, conflicts), conflicts);
      }
      await tx.insert(appointmentTechnicians).values({
        orgId: this.orgId,
        appointmentId: appointment.id,
        technicianId: technician.id,
        role: "SUPPORT",
        createdByUserId: input.actor?.userId || null,
      });
      const after = await this.crewMembersTx(tx, appointment.id);
      await this.recordAuditLogTx(tx, {
        entityType: "appointment",
        entityId: appointment.id,
        action: "appointment_crew_changed",
        actor: input.actor,
        before: { crew: crewAuditSnapshot(before) },
        after: {
          crew: crewAuditSnapshot(after),
          change: {
            action: "ADD",
            technicianId: technician.id,
            technicianName: technician.displayName,
            role: "SUPPORT",
            ...(conflicts.length ? { conflictsAcknowledged: conflicts } : {}),
          },
        },
      });
      if (override) {
        await this.recordExclusionOverrideTx(tx, { appointment, override, via: "CREW_ADD", actor: input.actor });
      }
      return { appointmentId: appointment.id, members: after };
    });
  }

  // Remove a SUPPORT technician. The lead leaves only by changing the visit's
  // technician. One appointment_crew_changed row.
  async removeAppointmentCrewMember(input: AppointmentCrewRemoveInput): Promise<AppointmentCrew | undefined> {
    return db.transaction(async (tx) => {
      const appointment = await this.loadCrewEditableAppointmentTx(tx, input.appointmentId);
      if (!appointment) {
        return undefined;
      }
      const before = await this.crewMembersTx(tx, appointment.id);
      const member = before.find((candidate) => candidate.technicianId === input.technicianId);
      if (!member) {
        throw new AppointmentCrewError(404, CREW_MEMBER_NOT_FOUND, "That technician is not on this visit's crew");
      }
      if (member.role === "LEAD") {
        throw new AppointmentCrewError(409, CREW_LEAD_NOT_REMOVABLE, "The lead is the visit's technician - change the technician instead");
      }
      await tx.delete(appointmentTechnicians).where(and(
        eq(appointmentTechnicians.orgId, this.orgId),
        eq(appointmentTechnicians.appointmentId, appointment.id),
        eq(appointmentTechnicians.technicianId, member.technicianId),
        eq(appointmentTechnicians.role, "SUPPORT"),
      ));
      const after = await this.crewMembersTx(tx, appointment.id);
      await this.recordAuditLogTx(tx, {
        entityType: "appointment",
        entityId: appointment.id,
        action: "appointment_crew_changed",
        actor: input.actor,
        before: { crew: crewAuditSnapshot(before) },
        after: {
          crew: crewAuditSnapshot(after),
          change: { action: "REMOVE", technicianId: member.technicianId, technicianName: member.technicianName, role: "SUPPORT" },
        },
      });
      return { appointmentId: appointment.id, members: after };
    });
  }

  // Pass 27 (PLAN_ROADMAP_V2.md C4.2 / B2): the one path off the board,
  // grown from the technician's requestAppointmentCancelOrReschedule.
  // RESCHEDULE requeues every service as it stands - dates kept, the visit
  // is still due when it was due, only its placement is gone - with no
  // reason required and, from the office, no opportunity. CANCEL requires a
  // reason from the settings list, recycles agreement services to the queue
  // with due date and window reset from the cancel date, cancels one-time
  // services (the office path only: the field's cancel is a handoff and
  // requeues them) and runs the opportunity choice. Both share the Q3
  // draft-invoice prompt, the appointment shape (Q4 / D1a: CANCELED plus the
  // flag, no fifth status) and one audit row carrying the appointment and
  // its services before and after.
  async dispositionAppointment(input: AppointmentDispositionInput): Promise<AppointmentDispositionResult | undefined> {
    const reasonCode = input.reasonCode?.trim() || null;
    if (input.mode === "CANCEL" && !reasonCode) {
      throw new AppointmentDispositionError(400, DISPOSITION_REASON_REQUIRED, "A cancel reason from the settings list is required");
    }
    if (reasonCode) {
      const reasons = await this.getAppointmentCancelReasons();
      if (!reasons.includes(reasonCode)) {
        throw new AppointmentDispositionError(400, DISPOSITION_REASON_NOT_ON_LIST, `"${reasonCode}" is not on the appointment cancel / reschedule reasons list`);
      }
    }

    return db.transaction(async (tx) => {
      const [existingAppointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, input.appointmentId)));
      if (!existingAppointment) return undefined;
      if (existingAppointment.status === "CANCELED" || existingAppointment.status === "COMPLETED") {
        const state = existingAppointment.status === "COMPLETED"
          ? "completed"
          : existingAppointment.rescheduleRequested ? "rescheduled and back in the queue" : "canceled";
        throw new AppointmentDispositionError(
          409,
          APPOINTMENT_NOT_DISPOSITIONABLE,
          `Appointment is already ${state} and cannot be ${input.mode === "CANCEL" ? "cancelled" : "rescheduled"}`,
        );
      }

      const linkedBefore = await this.getLinkedServicesForAppointmentTx(tx, existingAppointment.id, existingAppointment.serviceId);

      // Q3: both modes set the appointment CANCELED, so a DRAFT invoice on it
      // needs a decision either way - asked before anything is written.
      const draftInvoicesVoided = await this.resolveDraftInvoicesOnCancelTx(tx, [existingAppointment.id], input.voidDraftInvoices, input.actor ?? null);

      const now = new Date();
      const today = normalizeDateOnly(now)!;
      const notes = input.notes?.trim() || null;
      const rescheduleRequested = input.mode === "RESCHEDULE";

      const [updatedAppointment] = await tx
        .update(appointments)
        .set({
          status: "CANCELED",
          cancelReason: reasonCode,
          cancelNotes: notes,
          cancelRequestedAt: now,
          cancelRequestedByLabel: input.actor?.actorLabel || null,
          rescheduleRequested,
          rescheduleRequestedAt: rescheduleRequested ? now : null,
        })
        .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, existingAppointment.id)))
        .returning();

      const serviceOutcomes: DispositionServiceOutcome[] = [];
      const opportunityOutcomes: DispositionOpportunityOutcome[] = [];
      const actionLabel = input.mode === "RESCHEDULE" ? "Reschedule requested" : "Appointment canceled";

      for (const service of linkedBefore) {
        // A settled service stays settled; a legacy representative since
        // placed on another appointment belongs to that visit, not this one.
        if (service.status === "COMPLETED" || service.status === "CANCELLED" || (service.appointmentId && service.appointmentId !== existingAppointment.id)) {
          serviceOutcomes.push({ serviceId: service.id, agreementId: service.agreementId || null, effect: "SKIPPED", windowReset: false });
          continue;
        }

        const disposed = input.mode === "CANCEL" && input.origin === "OFFICE" && !service.agreementId;
        let outcome: DispositionServiceOutcome;
        if (disposed) {
          // A one-time service the office cancels is done: CANCELLED, still
          // linked to the visit it was cancelled from (its history); the
          // win-back opportunity below is what keeps the customer visible.
          await tx
            .update(services)
            .set({ status: "CANCELLED", lastAppointmentId: existingAppointment.id, updatedAt: now })
            .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)));
          outcome = { serviceId: service.id, agreementId: null, effect: "CANCELLED", windowReset: false };
        } else {
          const resetWindow = input.mode === "CANCEL" && !!service.agreementId;
          const window = resetWindow
            ? await this.resolveAgreementWindowResetTx(tx, service.agreementId!, today)
            : { dueDate: service.dueDate ?? today, serviceWindowStart: service.serviceWindowStart, serviceWindowEnd: service.serviceWindowEnd };
          await tx
            .update(services)
            .set({
              status: "PENDING_SCHEDULING",
              appointmentId: null,
              assignedTechnicianId: null,
              lastAppointmentId: existingAppointment.id,
              dueDate: window.dueDate,
              serviceWindowStart: window.serviceWindowStart,
              serviceWindowEnd: window.serviceWindowEnd,
              updatedAt: now,
            })
            .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)));
          outcome = { serviceId: service.id, agreementId: service.agreementId || null, effect: "REQUEUED", windowReset: resetWindow };
        }
        serviceOutcomes.push(outcome);

        opportunityOutcomes.push(...await this.applyServiceOpportunityChoiceTx(tx, {
          service,
          choice: input.opportunity,
          mode: input.mode,
          effect: outcome.effect,
          windowReset: outcome.windowReset,
          reasonCode,
          notes,
          actionLabel,
          today,
          now,
        }));
      }

      const linkedAfter = linkedBefore.length
        ? await tx.select().from(services).where(and(eq(services.orgId, this.orgId), inArray(services.id, linkedBefore.map((service) => service.id))))
        : [];

      await this.recordAuditLogTx(tx, {
        entityType: "appointment",
        entityId: existingAppointment.id,
        action: input.mode === "CANCEL" ? "appointment_cancelled" : "appointment_rescheduled",
        actor: input.actor ?? null,
        before: appointmentAuditSnapshot(existingAppointment, linkedBefore),
        after: {
          ...appointmentAuditSnapshot(updatedAppointment, linkedAfter),
          disposition: {
            mode: input.mode,
            origin: input.origin,
            reasonCode,
            notes,
            opportunity: input.opportunity,
            services: serviceOutcomes,
            opportunities: opportunityOutcomes,
            draftInvoicesVoided,
          },
        },
      });

      return { appointment: updatedAppointment, mode: input.mode, services: serviceOutcomes, opportunities: opportunityOutcomes, draftInvoicesVoided };
    });
  }

  // B2's refinement (Pass 27): a cancelled agreement visit is recycled with
  // its due date and window reset from today by the agreement's
  // serviceWindowDays, so it is not silently missed. Read by the disposition's
  // CANCEL and, since Pass 28, by cancelService for an agreement service.
  private async resolveAgreementWindowResetTx(
    tx: DbTransaction,
    agreementId: string,
    today: string,
  ): Promise<{ dueDate: string; serviceWindowStart: string; serviceWindowEnd: string }> {
    const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
    const windowDays = agreement?.serviceWindowDays && agreement.serviceWindowDays > 0 ? agreement.serviceWindowDays : null;
    return { dueDate: today, serviceWindowStart: today, serviceWindowEnd: windowDays ? addDays(today, windowDays) : today };
  }

  // Pass 27's opportunity choice for one service a disposition touched -
  // since Pass 28 also for one service cancelled on its own (cancelService).
  // UPDATE_EXISTING re-dates every OPEN opportunity on the service, whatever
  // its source, and creates one when none is open (the choice never leaves
  // the work invisible); CREATE inserts; NONE writes nothing. The source is
  // opportunitySourceForDisposition(mode, effect) - RESCHEDULE for a requeued
  // service, WINBACK for a cancelled one-time service - so the category is
  // "by path" in Pass 25's one mapping.
  private async applyServiceOpportunityChoiceTx(
    tx: DbTransaction,
    input: {
      service: Service;
      choice: DispositionOpportunityChoice;
      mode: AppointmentDispositionMode;
      effect: DispositionServiceEffect;
      windowReset: boolean;
      reasonCode: string | null;
      notes: string | null;
      actionLabel: string;
      today: string;
      now: Date;
    },
  ): Promise<DispositionOpportunityOutcome[]> {
    if (input.choice === "NONE") return [];
    const { service, today, now } = input;

    const [serviceType] = service.serviceTypeId
      ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, service.serviceTypeId)))
      : [undefined];
    const noteLine = [
      `${input.actionLabel}: ${serviceType?.name || "Service"}`,
      input.reasonCode ? `Reason: ${input.reasonCode}` : null,
      input.notes ? `Notes: ${input.notes}` : null,
      input.effect === "CANCELLED"
        ? "One-time service cancelled - follow up to win the work back."
        : service.agreementId
          ? `Agreement service requeued for office scheduling${input.windowReset ? " with its service window reset from today" : ""}.`
          : "Service returned to pending scheduling.",
    ].filter(Boolean).join("\n");

    if (input.choice === "UPDATE_EXISTING") {
      // Re-date every open opportunity on the service, whatever its
      // source: the office chose to keep following up on what it has.
      const openOpportunities = await tx
        .select()
        .from(opportunities)
        .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.sourceServiceId, service.id), eq(opportunities.status, "OPEN")));
      if (openOpportunities.length) {
        const updated: DispositionOpportunityOutcome[] = [];
        for (const openOpportunity of openOpportunities) {
          await tx
            .update(opportunities)
            .set({
              dueDate: today,
              nextActionDate: today,
              notes: [openOpportunity.notes, noteLine].filter(Boolean).join("\n\n"),
              updatedAt: now,
            })
            .where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.id, openOpportunity.id)));
          updated.push({ serviceId: service.id, opportunityId: openOpportunity.id, action: "UPDATED", categoryKey: openOpportunity.categoryKey });
        }
        return updated;
      }
      // Nothing open to update: create one, so the choice never leaves
      // the work invisible.
    }

    const source = opportunitySourceForDisposition(input.mode, input.effect);
    // Pass 25's one mapping, by the source this pass picked for the
    // effect: RESCHEDULE for a requeued service, WINBACK for a cancelled
    // one-time service; the work type from the service's agreement.
    const taxonomy = opportunityTaxonomyColumns(source, !!service.agreementId);
    const created = await this.insertOpportunityTx(tx, {
      locationId: service.locationId,
      agreementId: service.agreementId || null,
      sourceServiceId: service.id,
      serviceTypeId: service.serviceTypeId || null,
      opportunityType: input.effect === "CANCELLED" ? "Win-back" : input.mode === "RESCHEDULE" ? "Appointment Reschedule" : "Canceled Appointment Review",
      source,
      ...taxonomy,
      dueDate: today,
      nextActionDate: today,
      status: "OPEN",
      notes: noteLine,
    });
    return [{ serviceId: service.id, opportunityId: created.id, action: "CREATED", categoryKey: taxonomy.categoryKey }];
  }

  // ---- Pass 28 (PLAN_ROADMAP_V2.md C4.3a; B13): appointment composition ----
  //
  // Which services are on a visit, edited from the dispatch sheet: add one
  // (from the queue, or created placed), return ONE to the queue, change
  // one's type or duration, cancel ONE outright. Every path is one
  // transaction over getLinkedServicesForAppointmentTx (canon rule 10) and
  // writes one audit row. The decisions the pass recorded:
  //   (1) the representative (appointments.serviceId) follows the first
  //       remaining sibling when the current one leaves, as deleteService
  //       does, and appointments.serviceTypeId follows it - never null while
  //       a service remains, since the resolver, the generic PATCH's sync and
  //       completeService all still read it;
  //   (2) a service cancelled off a live visit is DETACHED (appointmentId
  //       null, lastAppointmentId stamped) - a CANCELLED row left linked would
  //       hold the visit open in finalizeServiceRecord's rollup, which now
  //       also skips CANCELLED like the billing group;
  //   (3) adding a service, or lengthening one, extends the planned end
  //       (scheduledEndDate) by that duration; nothing here ever shrinks it;
  //   (6) add / remove / duration / notes are ungated like the disposition;
  //       an agreement service's type is ADJUST_PRICE_AGREEMENT; the cancel
  //       is ungated with the reason required;
  //   (7) the type lock holds on the generic PATCH too (updateService);
  //   (8) a service added to a visit has its open reschedule / cancel-review
  //       opportunities converted exactly as a placement does.
  // The LAST active service is refused everywhere (LAST_SERVICE_ON_APPOINTMENT):
  // an appointment leaves the board only through its disposition (canon §11).
  // A service with a posted ticket is refused (SERVICE_HAS_TICKET): the work
  // happened, and the ticket flow owns it. An issued invoice on the visit
  // freezes its composition (VISIT_INVOICED); a DRAFT is re-priced at issue
  // and does not.

  private async loadComposableAppointmentTx(tx: DbTransaction, appointmentId: string): Promise<{ appointment: Appointment; linked: Service[] }> {
    const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
    if (!appointment) {
      throw new ServiceCompositionError(404, "APPOINTMENT_NOT_FOUND", "Appointment not found");
    }
    if (appointment.status === "CANCELED" || appointment.status === "COMPLETED") {
      const state = appointment.status === "COMPLETED" ? "completed" : appointment.rescheduleRequested ? "rescheduled and back in the queue" : "canceled";
      throw new ServiceCompositionError(409, APPOINTMENT_NOT_COMPOSABLE, `Appointment is ${state}: its services are history and cannot be changed here`);
    }
    const linked = await this.getLinkedServicesForAppointmentTx(tx, appointment.id, appointment.serviceId);
    return { appointment, linked };
  }

  // The services that still count on the visit: linked to it (a legacy
  // representative since placed elsewhere belongs to that visit) and not
  // settled.
  private activeVisitServices(appointment: Appointment, linked: Service[]): Service[] {
    return linked.filter((service) => service.appointmentId === appointment.id && isActiveOnVisit(service));
  }

  private async assertVisitNotInvoicedTx(tx: DbTransaction, appointment: Appointment, linked: Service[]): Promise<void> {
    const serviceIds = linked.map((service) => service.id);
    const records = serviceIds.length
      ? await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.serviceId, serviceIds)))
      : [];
    const invoice = await this.findInvoiceForVisitTx(tx, appointment.id, records.map((record) => record.id));
    if (invoice && isInvoiceIssued(invoice.status)) {
      throw new ServiceCompositionError(409, VISIT_INVOICED, `This visit is invoiced (${invoice.invoiceNumber}): its lines are frozen. A correction is a credit memo.`);
    }
  }

  private assertServiceUnsettled(service: Service, verb: string): void {
    if (!isActiveOnVisit(service)) {
      throw new ServiceCompositionError(409, SERVICE_SETTLED, `This service is already ${service.status === "COMPLETED" ? "completed" : "cancelled"} and cannot be ${verb}`);
    }
  }

  private async assertNoTicketTx(tx: DbTransaction, serviceId: string, verb: string): Promise<void> {
    const [record] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.serviceId, serviceId)));
    if (record) {
      const state = isTicketFinalized(record) ? "finalized" : "posted";
      throw new ServiceCompositionError(409, SERVICE_HAS_TICKET, `A ticket is ${state} on this service - the work happened, so it cannot be ${verb}. Reopen or edit the ticket instead.`);
    }
  }

  // Decision (7): nothing locked an agreement service's type before this
  // pass - the customer Edit form offered it to every role and updateService
  // wrote it. The price's rule (canon §10; Pass 24's precedent for the
  // kind): ADJUST_PRICE_AGREEMENT, else 403 SERVICE_TYPE_LOCKED. A
  // server-driven write (no role) always may.
  private assertServiceTypeUnlocked(service: Pick<Service, "agreementId" | "source">, actorRole: UserRole | string | null | undefined): void {
    const isAgreementService = !!service.agreementId || service.source === "AGREEMENT_GENERATED";
    if (!isAgreementService || actorRole == null || can(actorRole, PERMISSIONS.ADJUST_PRICE_AGREEMENT)) {
      return;
    }
    throw new ServiceCompositionError(
      403,
      SERVICE_TYPE_LOCKED,
      `An agreement service's type is locked - ${rolesWithPermission(PERMISSIONS.ADJUST_PRICE_AGREEMENT).join(" or ")} may change it.`,
    );
  }

  // Decision (1): the representative and its type follow the first remaining
  // active sibling by creation (shared pickRepresentative).
  private async reassignRepresentativeTx(tx: DbTransaction, appointment: Appointment, remaining: Service[]): Promise<Appointment> {
    const next = pickRepresentative(remaining);
    if (!next) {
      return appointment;
    }
    const nextService = remaining.find((service) => service.id === next.id)!;
    const [updated] = await tx
      .update(appointments)
      .set({ serviceId: nextService.id, serviceTypeId: nextService.serviceTypeId ?? appointment.serviceTypeId })
      .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id)))
      .returning();
    return updated ?? appointment;
  }

  // Decisions (1), (3) and (8) for a service landing on a visit: SCHEDULED
  // with the visit's technician; the representative when the visit has none
  // that is its own (a dangling appointments.serviceId is healed here); the
  // planned end extended by its expected duration; its open reschedule /
  // cancel-review opportunities converted as a placement converts them.
  private async attachServiceToAppointmentTx(
    tx: DbTransaction,
    appointment: Appointment,
    service: Service,
    linked: Service[],
  ): Promise<{ appointment: Appointment; service: Service; extendedMinutes: number; opportunitiesConverted: number }> {
    const [attached] = await tx
      .update(services)
      .set({ status: "SCHEDULED", appointmentId: appointment.id, assignedTechnicianId: appointment.assignedTechnicianId || null, updatedAt: new Date() })
      .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
      .returning();

    const representative = linked.find((linkedService) => linkedService.id === appointment.serviceId && linkedService.appointmentId === appointment.id) ?? null;
    const end = extendPlannedEnd(appointment, representative?.expectedDurationMinutes ?? null, attached.expectedDurationMinutes ?? 0);
    const patch: Partial<typeof appointments.$inferInsert> = {};
    if (!representative) {
      patch.serviceId = attached.id;
      patch.serviceTypeId = attached.serviceTypeId ?? appointment.serviceTypeId;
    }
    if (end.extendedMinutes > 0 && end.scheduledEndDate) {
      patch.scheduledEndDate = end.scheduledEndDate;
    }
    let updatedAppointment = appointment;
    if (Object.keys(patch).length) {
      [updatedAppointment] = await tx
        .update(appointments)
        .set(patch)
        .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id)))
        .returning();
    }
    const opportunitiesConverted = await this.convertPlacementOpportunitiesTx(tx, attached.id, appointment.id);
    return { appointment: updatedAppointment, service: attached, extendedMinutes: end.extendedMinutes, opportunitiesConverted };
  }

  // The rows of every service a change touched, before and after in one
  // list, so the audit diff shows a service leaving the visit as well as one
  // arriving.
  private async snapshotServicesTx(tx: DbTransaction, ids: string[]): Promise<Service[]> {
    const unique = Array.from(new Set(ids));
    return unique.length
      ? tx.select().from(services).where(and(eq(services.orgId, this.orgId), inArray(services.id, unique)))
      : [];
  }

  private async recordCompositionChangeTx(
    tx: DbTransaction,
    input: {
      actor?: AuditActor | null;
      appointmentBefore: Appointment;
      servicesBefore: Service[];
      appointmentAfter: Appointment;
      servicesAfter: Service[];
      composition: Record<string, unknown>;
    },
  ): Promise<void> {
    await this.recordAuditLogTx(tx, {
      entityType: "appointment",
      entityId: input.appointmentBefore.id,
      action: "appointment_composition_changed",
      actor: input.actor ?? null,
      before: appointmentAuditSnapshot(input.appointmentBefore, input.servicesBefore),
      after: { ...appointmentAuditSnapshot(input.appointmentAfter, input.servicesAfter), composition: input.composition },
    });
  }

  // Pass 29 (C4.3b; B13 "adding a service ... must not overlap the next
  // stop"): the technician's next stop after this visit - the next board
  // placement (isBoardPlacement's rule: not CANCELED) assigned to the same
  // technician on the visit's day, the day read as getTechnicianWork reads
  // it (local midnight to midnight; the day's list IS the next-stop source).
  // Null without a technician or when the visit is the day's last; a stop
  // on another day is never consulted.
  private async nextStopTx(tx: DbTransaction, appointment: Appointment): Promise<Appointment | null> {
    if (!appointment.assignedTechnicianId) {
      return null;
    }
    const start = new Date(appointment.scheduledDate);
    const dayEnd = new Date(start);
    dayEnd.setHours(23, 59, 59, 999);
    const [next] = await tx
      .select()
      .from(appointments)
      .where(and(
        eq(appointments.orgId, this.orgId),
        eq(appointments.assignedTechnicianId, appointment.assignedTechnicianId),
        ne(appointments.id, appointment.id),
        ne(appointments.status, "CANCELED"),
        gt(appointments.scheduledDate, start),
        lte(appointments.scheduledDate, dayEnd),
      ))
      .orderBy(asc(appointments.scheduledDate))
      .limit(1);
    return next ?? null;
  }

  // The next stop measured against the end an add of `deltaMinutes` would
  // give the visit (the shared extendPlannedEnd - the same arithmetic
  // attachServiceToAppointmentTx then writes). Null when there is no next
  // stop to measure against.
  private async resolveNextStopTx(
    tx: DbTransaction,
    appointment: Appointment,
    representative: Service | null,
    deltaMinutes: number,
  ): Promise<NextStopRef | null> {
    const next = await this.nextStopTx(tx, appointment);
    if (!next) {
      return null;
    }
    const end = extendPlannedEnd(appointment, representative?.expectedDurationMinutes ?? null, deltaMinutes);
    return {
      appointmentId: next.id,
      scheduledDate: next.scheduledDate,
      plannedEnd: end.scheduledEndDate,
      overlapped: overlapsNextStop(end.scheduledEndDate, next.scheduledDate, end.extendedMinutes),
    };
  }

  async addServiceToAppointment(input: AddServiceToAppointmentInput): Promise<AppointmentCompositionResult> {
    // Pass 29 (C4.3b): the add's origin decides three things - the field
    // adds one-time work only, is attributed to the session user and flagged
    // for office review, and is refused when the visit would run into the
    // technician's next stop. The office's add (the default) keeps Pass 28's
    // behavior and is told about the next stop, never refused for it.
    const origin: CompositionOrigin = input.origin === "FIELD" ? "FIELD" : "OFFICE";
    return db.transaction(async (tx) => {
      const { appointment, linked } = await this.loadComposableAppointmentTx(tx, input.appointmentId);
      await this.assertVisitNotInvoicedTx(tx, appointment, linked);
      if (!appointment.locationId) {
        throw new ServiceCompositionError(409, SERVICE_LOCATION_MISMATCH, "This visit has no location, so no service can be added to it");
      }
      if (origin === "FIELD" && input.serviceId) {
        throw new ServiceCompositionError(400, FIELD_ADD_NEW_ONLY, "From the field a new one-time service is added to the visit; a queued service is placed by the office");
      }
      if (origin === "FIELD" && !input.actor?.userId) {
        throw new ServiceCompositionError(400, FIELD_ACTOR_REQUIRED, "A service added from the field is attributed to the signed-in user, and this request has none");
      }
      const representative = linked.find((linkedService) => linkedService.id === appointment.serviceId && linkedService.appointmentId === appointment.id) ?? null;

      let service: Service;
      let nextStop: NextStopRef | null = null;
      if (input.serviceId) {
        const [queued] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, input.serviceId)));
        if (!queued) {
          throw new ServiceCompositionError(404, "SERVICE_NOT_FOUND", "Service not found");
        }
        if (queued.locationId !== appointment.locationId) {
          throw new ServiceCompositionError(409, SERVICE_LOCATION_MISMATCH, "Only a service at the visit's location can be added to it");
        }
        if (queued.appointmentId === appointment.id) {
          throw new ServiceCompositionError(409, SERVICE_NOT_PENDING, "This service is already on the visit");
        }
        if (queued.status !== "PENDING_SCHEDULING") {
          const state = queued.status === "COMPLETED"
            ? "completed"
            : queued.status === "CANCELLED"
              ? "cancelled"
              : queued.appointmentId
                ? "placed on another visit - return it to the queue from there first"
                : queued.status.toLowerCase().replace(/_/g, " ");
          throw new ServiceCompositionError(409, SERVICE_NOT_PENDING, `This service is ${state}, not pending scheduling`);
        }
        service = queued;
      } else if (input.service) {
        const [serviceType] = await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, input.service.serviceTypeId)));
        if (!serviceType) {
          throw new ServiceCompositionError(400, SERVICE_TYPE_UNKNOWN, "The service type is not one of this organization's");
        }
        // A new service on a visit is one-time MANUAL work (an agreement's
        // visits are generated by the agreement, never typed onto a card);
        // the type's duration and price are its defaults, as on the
        // customer form; it is due the day of the visit.
        const expectedDurationMinutes = input.service.expectedDurationMinutes !== undefined ? input.service.expectedDurationMinutes : serviceType.estimatedDuration ?? null;
        // Pass 29: B13's constraint, checked before the insert so a refusal
        // writes nothing - the would-be end (the shared rule) against the
        // technician's next stop. The office is told, never refused.
        nextStop = await this.resolveNextStopTx(tx, appointment, representative, expectedDurationMinutes ?? 0);
        if (origin === "FIELD" && nextStop?.overlapped && nextStop.plannedEnd) {
          throw new ServiceCompositionError(409, NEXT_STOP_OVERLAP, describeNextStopOverlap(nextStop.scheduledDate, nextStop.plannedEnd));
        }
        const payload = this.normalizeServiceInsert({
          customerId: appointment.customerId,
          locationId: appointment.locationId,
          appointmentId: null,
          agreementId: null,
          serviceTypeId: serviceType.id,
          dueDate: normalizeDateOnly(appointment.scheduledDate),
          expectedDurationMinutes,
          priceCents: input.service.priceCents !== undefined ? input.service.priceCents : serviceType.defaultPriceCents ?? null,
          timeWindow: input.service.timeWindow ?? null,
          status: "PENDING_SCHEDULING",
          assignedTechnicianId: null,
          source: "MANUAL",
          notes: input.service.notes ?? null,
        } as InsertService);
        const kind = await this.resolveServiceWorkKindTx(tx, {
          serviceId: null,
          locationId: payload.locationId,
          agreementId: null,
          source: "MANUAL",
          serviceTypeId: serviceType.id,
          requestedWorkKind: input.service.workKind,
          requestedAnswersServiceId: input.service.answersServiceId,
          current: null,
          actorRole: input.actorRole ?? null,
        });
        // Pass 29: a FIELD add is stamped with the session user - the flag
        // for office review, and who may edit its instructions in the field.
        const [created] = await tx
          .insert(services)
          .values({
            ...payload,
            workKind: kind.workKind,
            answersServiceId: kind.answersServiceId,
            orgId: this.orgId,
            addedInFieldByUserId: origin === "FIELD" ? input.actor?.userId ?? null : null,
          })
          .returning();
        service = created;
      } else {
        throw new ServiceCompositionError(400, ADD_SERVICE_TARGET_REQUIRED, "Name a pending service to add, or a new service to create on the visit");
      }
      if (input.serviceId) {
        // The office's add from the queue: measured and reported, never refused.
        nextStop = await this.resolveNextStopTx(tx, appointment, representative, service.expectedDurationMinutes ?? 0);
      }

      const attached = await this.attachServiceToAppointmentTx(tx, appointment, service, linked);
      const servicesAfter = await this.getLinkedServicesForAppointmentTx(tx, appointment.id, attached.appointment.serviceId);
      const flagged = origin === "FIELD";
      await this.recordCompositionChangeTx(tx, {
        actor: input.actor,
        appointmentBefore: appointment,
        servicesBefore: linked,
        appointmentAfter: attached.appointment,
        servicesAfter,
        composition: {
          action: "ADD",
          serviceId: service.id,
          from: input.serviceId ? "QUEUE" : "NEW",
          origin,
          flagged,
          scheduledEndDateExtendedMinutes: attached.extendedMinutes,
          opportunitiesConverted: attached.opportunitiesConverted,
          nextStop,
        },
      });
      return {
        appointment: attached.appointment,
        service: attached.service,
        services: servicesAfter,
        scheduledEndDateExtendedMinutes: attached.extendedMinutes,
        opportunitiesConverted: attached.opportunitiesConverted,
        flagged,
        nextStop,
      };
    });
  }

  // The RESCHEDULE semantics for one service: back to PENDING_SCHEDULING
  // with its dates kept (it is still due when it was due), off the
  // technician, lastAppointmentId stamped; the visit stays on the board with
  // the rest. Its planned end is left as it is (decision 3).
  async removeServiceFromAppointment(input: RemoveServiceFromAppointmentInput): Promise<AppointmentCompositionResult> {
    return db.transaction(async (tx) => {
      const { appointment, linked } = await this.loadComposableAppointmentTx(tx, input.appointmentId);
      const service = linked.find((linkedService) => linkedService.id === input.serviceId && linkedService.appointmentId === appointment.id);
      if (!service) {
        throw new ServiceCompositionError(404, SERVICE_NOT_ON_APPOINTMENT, "This service is not on the visit");
      }
      this.assertServiceUnsettled(service, "returned to the queue");
      await this.assertNoTicketTx(tx, service.id, "returned to the queue");
      await this.assertVisitNotInvoicedTx(tx, appointment, linked);
      const active = this.activeVisitServices(appointment, linked);
      if (active.length <= 1) {
        throw new ServiceCompositionError(409, LAST_SERVICE_ON_APPOINTMENT, "This is the only active service on the visit - reschedule or cancel the appointment instead; a visit leaves the board only through its disposition");
      }

      const [requeued] = await tx
        .update(services)
        .set({ status: "PENDING_SCHEDULING", appointmentId: null, assignedTechnicianId: null, lastAppointmentId: appointment.id, updatedAt: new Date() })
        .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
        .returning();
      let updatedAppointment = appointment;
      const representativeReassigned = appointment.serviceId === service.id;
      if (representativeReassigned) {
        updatedAppointment = await this.reassignRepresentativeTx(tx, appointment, active.filter((activeService) => activeService.id !== service.id));
      }

      const servicesAfter = await this.getLinkedServicesForAppointmentTx(tx, appointment.id, updatedAppointment.serviceId);
      const touched = await this.snapshotServicesTx(tx, [...linked.map((linkedService) => linkedService.id), service.id]);
      await this.recordCompositionChangeTx(tx, {
        actor: input.actor,
        appointmentBefore: appointment,
        servicesBefore: linked,
        appointmentAfter: updatedAppointment,
        servicesAfter: touched,
        composition: { action: "REMOVE", serviceId: service.id, representativeReassigned, scheduledEndDateExtendedMinutes: 0 },
      });
      return { appointment: updatedAppointment, service: requeued, services: servicesAfter, scheduledEndDateExtendedMinutes: 0, opportunitiesConverted: 0, flagged: false, nextStop: null };
    });
  }

  // The service's type (locked on agreement work; the ticket flow owns it
  // once a ticket exists) and its expected duration (a longer one extends the
  // planned end, decision 3). Nothing changed writes nothing.
  async updateAppointmentService(input: UpdateAppointmentServiceInput): Promise<AppointmentCompositionResult> {
    return db.transaction(async (tx) => {
      const { appointment, linked } = await this.loadComposableAppointmentTx(tx, input.appointmentId);
      const service = linked.find((linkedService) => linkedService.id === input.serviceId && linkedService.appointmentId === appointment.id);
      if (!service) {
        throw new ServiceCompositionError(404, SERVICE_NOT_ON_APPOINTMENT, "This service is not on the visit");
      }
      this.assertServiceUnsettled(service, "changed");

      const changes: Record<string, { before: unknown; after: unknown }> = {};
      const servicePatch: Partial<InsertService> = {};
      const appointmentPatch: Partial<typeof appointments.$inferInsert> = {};
      let extendedMinutes = 0;

      if (input.serviceTypeId !== undefined && input.serviceTypeId !== service.serviceTypeId) {
        await this.assertNoTicketTx(tx, service.id, "re-typed here");
        await this.assertVisitNotInvoicedTx(tx, appointment, linked);
        this.assertServiceTypeUnlocked(service, input.actorRole);
        const [serviceType] = await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, input.serviceTypeId)));
        if (!serviceType) {
          throw new ServiceCompositionError(400, SERVICE_TYPE_UNKNOWN, "The service type is not one of this organization's");
        }
        servicePatch.serviceTypeId = serviceType.id;
        changes.serviceTypeId = { before: service.serviceTypeId, after: serviceType.id };
        if (appointment.serviceId === service.id) {
          appointmentPatch.serviceTypeId = serviceType.id;
        }
      }

      if (input.expectedDurationMinutes !== undefined && (input.expectedDurationMinutes ?? null) !== (service.expectedDurationMinutes ?? null)) {
        const before = service.expectedDurationMinutes ?? 0;
        const after = input.expectedDurationMinutes ?? 0;
        servicePatch.expectedDurationMinutes = input.expectedDurationMinutes ?? null;
        changes.expectedDurationMinutes = { before: service.expectedDurationMinutes ?? null, after: input.expectedDurationMinutes ?? null };
        const representative = linked.find((linkedService) => linkedService.id === appointment.serviceId && linkedService.appointmentId === appointment.id) ?? null;
        const end = extendPlannedEnd(appointment, representative?.expectedDurationMinutes ?? null, after - before);
        if (end.extendedMinutes > 0 && end.scheduledEndDate) {
          appointmentPatch.scheduledEndDate = end.scheduledEndDate;
          extendedMinutes = end.extendedMinutes;
        }
      }

      if (!Object.keys(changes).length) {
        return { appointment, service, services: linked, scheduledEndDateExtendedMinutes: 0, opportunitiesConverted: 0, flagged: false, nextStop: null };
      }

      const [updatedService] = await tx
        .update(services)
        .set({ ...servicePatch, updatedAt: new Date() })
        .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
        .returning();
      let updatedAppointment = appointment;
      if (Object.keys(appointmentPatch).length) {
        [updatedAppointment] = await tx
          .update(appointments)
          .set(appointmentPatch)
          .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id)))
          .returning();
      }
      const servicesAfter = await this.getLinkedServicesForAppointmentTx(tx, appointment.id, updatedAppointment.serviceId);
      await this.recordCompositionChangeTx(tx, {
        actor: input.actor,
        appointmentBefore: appointment,
        servicesBefore: linked,
        appointmentAfter: updatedAppointment,
        servicesAfter,
        composition: { action: "UPDATE", serviceId: service.id, changes, scheduledEndDateExtendedMinutes: extendedMinutes },
      });
      return { appointment: updatedAppointment, service: updatedService, services: servicesAfter, scheduledEndDateExtendedMinutes: extendedMinutes, opportunitiesConverted: 0, flagged: false, nextStop: null };
    });
  }

  // ONE service cancelled outright - from the pending queue, the location's
  // Services tab or a live visit's sheet - with the disposition's CANCEL
  // semantics for that service: a reason from the settings list, a one-time
  // service CANCELLED, an agreement service recycled (PENDING_SCHEDULING with
  // its due date and window reset from today - ending the plan is the
  // agreement workflow), the opportunity choice (WINBACK for the cancelled
  // one-time service, RESCHEDULE for the recycled agreement one), one
  // service_cancelled audit row. Off a live visit the service is detached
  // (decision 2) and the representative reassigned (decision 1); the LAST
  // active service is refused. Before this pass the only way to cancel a
  // pending service was to place it and cancel the placement (the owner's
  // review of 2026-09-25, finding 5).
  async cancelService(input: CancelServiceInput): Promise<ServiceCancelResult | undefined> {
    const reasonCode = input.reasonCode?.trim() || null;
    if (!reasonCode) {
      throw new ServiceCompositionError(400, DISPOSITION_REASON_REQUIRED, "A cancel reason from the settings list is required");
    }
    const reasons = await this.getAppointmentCancelReasons();
    if (!reasons.includes(reasonCode)) {
      throw new ServiceCompositionError(400, DISPOSITION_REASON_NOT_ON_LIST, `"${reasonCode}" is not on the appointment cancel / reschedule reasons list`);
    }

    return db.transaction(async (tx) => {
      const [service] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, input.serviceId)));
      if (!service) return undefined;
      this.assertServiceUnsettled(service, "cancelled");
      await this.assertNoTicketTx(tx, service.id, "cancelled");

      let appointment: Appointment | null = null;
      let linked: Service[] = [];
      if (service.appointmentId) {
        const [placement] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, service.appointmentId)));
        if (placement && placement.status !== "CANCELED" && placement.status !== "COMPLETED") {
          appointment = placement;
          linked = await this.getLinkedServicesForAppointmentTx(tx, placement.id, placement.serviceId);
          await this.assertVisitNotInvoicedTx(tx, placement, linked);
          if (this.activeVisitServices(placement, linked).length <= 1) {
            throw new ServiceCompositionError(409, LAST_SERVICE_ON_APPOINTMENT, "This is the only active service on its visit - cancel or reschedule the appointment instead; a visit leaves the board only through its disposition");
          }
        }
      }

      const now = new Date();
      const today = normalizeDateOnly(now)!;
      const notes = input.notes?.trim() || null;
      // A stale link to a settled placement is cleared with the live one.
      const lastAppointmentId = service.appointmentId ?? service.lastAppointmentId ?? null;
      let effect: ServiceCancelEffect;
      let windowReset = false;
      let updated: Service;
      if (service.agreementId) {
        const window = await this.resolveAgreementWindowResetTx(tx, service.agreementId, today);
        [updated] = await tx
          .update(services)
          .set({
            status: "PENDING_SCHEDULING",
            appointmentId: null,
            assignedTechnicianId: null,
            lastAppointmentId,
            dueDate: window.dueDate,
            serviceWindowStart: window.serviceWindowStart,
            serviceWindowEnd: window.serviceWindowEnd,
            updatedAt: now,
          })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
          .returning();
        effect = "REQUEUED";
        windowReset = true;
      } else {
        [updated] = await tx
          .update(services)
          .set({ status: "CANCELLED", appointmentId: null, assignedTechnicianId: null, lastAppointmentId, updatedAt: now })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
          .returning();
        effect = "CANCELLED";
      }

      let updatedAppointment = appointment;
      const representativeReassigned = !!appointment && appointment.serviceId === service.id;
      if (appointment && representativeReassigned) {
        updatedAppointment = await this.reassignRepresentativeTx(
          tx,
          appointment,
          this.activeVisitServices(appointment, linked).filter((activeService) => activeService.id !== service.id),
        );
      }

      const opportunities = await this.applyServiceOpportunityChoiceTx(tx, {
        service,
        choice: input.opportunity,
        mode: "CANCEL",
        effect,
        windowReset,
        reasonCode,
        notes,
        actionLabel: "Service canceled",
        today,
        now,
      });

      await this.recordAuditLogTx(tx, {
        entityType: "service",
        entityId: service.id,
        action: "service_cancelled",
        actor: input.actor ?? null,
        before: serviceAuditSnapshot(service),
        after: {
          ...serviceAuditSnapshot(updated),
          cancel: {
            reasonCode,
            notes,
            opportunity: input.opportunity,
            effect,
            windowReset,
            appointmentId: appointment?.id ?? null,
            detached: !!appointment,
            representativeReassigned,
            opportunities,
          },
        },
      });

      return { service: updated, appointment: updatedAppointment, effect, windowReset, detached: !!appointment, opportunities };
    });
  }

  // Pass 29 (C4.3b; Part E answer 7 "flagged for review"): the office's
  // review of a service a technician added from the field. The stamp
  // (fieldReviewedAt / fieldReviewedByUserId / fieldReviewedByLabel) is set
  // once from the session actor; a service not added in the field, or one
  // already reviewed, is refused with its code. The add itself stays on the
  // visit's appointment_composition_changed row; this writes one
  // field_service_reviewed row on the service. Gated FINALIZE_TICKET at the
  // route - the office's review permission - so a technician cannot clear
  // their own flag.
  async markServiceFieldReviewed(input: FieldReviewServiceInput): Promise<Service | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, input.serviceId)));
      if (!existing) {
        return undefined;
      }
      if (!existing.addedInFieldByUserId) {
        throw new ServiceCompositionError(409, SERVICE_NOT_FIELD_ADDED, "This service was not added in the field - there is nothing to review");
      }
      if (existing.fieldReviewedAt) {
        throw new ServiceCompositionError(409, SERVICE_FIELD_REVIEWED, `This field-added service was already reviewed${existing.fieldReviewedByLabel ? ` by ${existing.fieldReviewedByLabel}` : ""}`);
      }
      const [updated] = await tx
        .update(services)
        .set({
          fieldReviewedAt: new Date(),
          fieldReviewedByUserId: input.actor?.userId ?? null,
          fieldReviewedByLabel: input.actor?.actorLabel ?? null,
          updatedAt: new Date(),
        })
        .where(and(eq(services.orgId, this.orgId), eq(services.id, existing.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "service",
        entityId: existing.id,
        action: "field_service_reviewed",
        actor: input.actor ?? null,
        before: fieldReviewSnapshot(existing),
        after: fieldReviewSnapshot(updated),
      });
      return updated;
    });
  }

  // Pass 32 (C5.1a): the technician's time-in is the visit's SCHEDULED ->
  // IN_PROGRESS (status_changed); the time-out moves the stamps (update). A
  // second press of either changes nothing and writes nothing.
  async timeInAppointment(id: string, actor?: AuditActor | null): Promise<Appointment | undefined> {
    return db.transaction(async (tx) => {
      const [existingAppointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)));
      if (!existingAppointment) return undefined;

      const [appointment] = await tx
        .update(appointments)
        .set({
          timeInAt: existingAppointment.timeInAt ?? new Date(),
          status: existingAppointment.status === "COMPLETED" ? existingAppointment.status : "IN_PROGRESS",
        })
        .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)))
        .returning();
      if (appointment) {
        await this.auditChangeTx(tx, "appointment", id, appointmentRowAuditSnapshot(existingAppointment), appointmentRowAuditSnapshot(appointment), actor);
      }
      return appointment;
    });
  }

  async timeOutAppointment(id: string, actor?: AuditActor | null): Promise<Appointment | undefined> {
    return db.transaction(async (tx) => {
      const [existingAppointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)));
      if (!existingAppointment) return undefined;

      const timeOutAt = existingAppointment.timeOutAt ?? new Date();
      const durationMinutes = calculateDurationMinutes(existingAppointment.timeInAt, timeOutAt);
      const [appointment] = await tx
        .update(appointments)
        .set({
          timeOutAt,
          durationMinutes,
        })
        .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, id)))
        .returning();
      if (appointment) {
        await this.auditChangeTx(tx, "appointment", id, appointmentRowAuditSnapshot(existingAppointment), appointmentRowAuditSnapshot(appointment), actor);
      }
      return appointment;
    });
  }

  async getTechnicianWork(technicianId: string, date: string): Promise<TechnicianWorkVisit[]> {
    const dayStart = new Date(`${date}T00:00:00`);
    const dayEnd = new Date(`${date}T23:59:59.999`);
    // Pass 30 (C4.4): the visits this technician supports (a SUPPORT row in
    // appointment_technicians) are listed beside the ones they lead - a crew
    // member must see the stop - marked crewRole SUPPORT; the page shows them
    // read-only and the ticket stays the lead's.
    const supportedAppointmentIds = db
      .select({ appointmentId: appointmentTechnicians.appointmentId })
      .from(appointmentTechnicians)
      .where(and(
        eq(appointmentTechnicians.orgId, this.orgId),
        eq(appointmentTechnicians.technicianId, technicianId),
        eq(appointmentTechnicians.role, "SUPPORT"),
      ));
    const technicianAppointments = await db
      .select()
      .from(appointments)
      .where(and(
        eq(appointments.orgId, this.orgId),
        or(eq(appointments.assignedTechnicianId, technicianId), inArray(appointments.id, supportedAppointmentIds)),
        gte(appointments.scheduledDate, dayStart),
        lte(appointments.scheduledDate, dayEnd),
        ne(appointments.status, "CANCELED"),
      ))
      .orderBy(asc(appointments.scheduledDate));

    const visits: TechnicianWorkVisit[] = [];

    for (const appointment of technicianAppointments) {
      const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, appointment.customerId)));
      const [location] = appointment.locationId
        ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, appointment.locationId)))
        : [undefined];
      const linkedServices = await this.getLinkedServicesForAppointmentTx(db as any, appointment.id, appointment.serviceId);
      const serviceIds = linkedServices.map((service) => service.id);
      const records = serviceIds.length
        ? await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.serviceId, serviceIds)))
        : [];
      const recordByServiceId = new Map(records.filter((record) => record.serviceId).map((record) => [record.serviceId!, record]));

      visits.push({
        appointment,
        customer: customer ?? null,
        location: location ?? null,
        services: linkedServices.map((service) => ({
          service,
          serviceRecord: recordByServiceId.get(service.id) ?? null,
        })),
        crewRole: appointment.assignedTechnicianId === technicianId ? "LEAD" : "SUPPORT",
        crew: await this.crewMembersTx(db, appointment.id),
      });
    }

    return visits;
  }

  async getServiceRecords(): Promise<ServiceRecord[]> {
    return db.select().from(serviceRecords).where(eq(serviceRecords.orgId, this.orgId));
  }

  async getServiceRecordsByLocation(locationId: string): Promise<ServiceRecord[]> {
    return db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.locationId, locationId)));
  }

  async getServiceRecord(id: string): Promise<ServiceRecord | undefined> {
    const [sr] = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id)));
    return sr;
  }

  // Pass 32 (C5.1a): the ticket itself is service_records' (D9, excluded from
  // this row); the Service's status / technician write it makes is recorded
  // when it moved something, signed by the poster.
  async createServiceRecord(data: InsertServiceRecord, actor?: AuditActor | null): Promise<ServiceRecord> {
    return db.transaction(async (tx) => {
      const technicianSnapshot = await this.resolveServiceRecordTechnicianSnapshot(tx, data);
      const [insertedRecord] = await tx.insert(serviceRecords).values({
        ...data,
        orgId: this.orgId,
        technicianId: technicianSnapshot.technicianId,
        technicianName: technicianSnapshot.technicianName,
        technicianLicenseNumber: technicianSnapshot.technicianLicenseNumber,
        notes: technicianSnapshot.notes,
      }).returning();
      const sr = await this.flagTicketIfVisitAlreadyInvoicedTx(tx, insertedRecord);

      if (sr.serviceId) {
        const [serviceBefore] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, sr.serviceId)));
        const [serviceAfter] = await tx
          .update(services)
          .set({
            status: "SCHEDULED",
            assignedTechnicianId: sr.technicianId || null,
            updatedAt: new Date(),
          })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, sr.serviceId)))
          .returning();
        if (serviceBefore && serviceAfter) {
          await this.auditChangeTx(tx, "service", sr.serviceId, serviceAuditSnapshot(serviceBefore), serviceAuditSnapshot(serviceAfter), actor);
        }
      }

      if (sr.appointmentId) {
        const [linkedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.initialAppointmentId, sr.appointmentId)));
        if (linkedAgreement?.startDateSource === "INITIAL_APPOINTMENT") {
          await this.syncAgreementInitialAppointmentDates(tx, linkedAgreement.id, actor);
        }
      }

      return sr;
    });
  }

  // D9 (Pass 16): the office's edit of a posted ticket. EDIT_TICKET is checked
  // at the route; here the ticket's state decides - a FINALIZED ticket refuses
  // ("reopen first"), anything else is editable, a technician's ticket
  // included (it is locked from the technician, not from the office). Only
  // the content moves (see UpdateServiceRecordInput); the Service's lifecycle
  // is untouched - this used to flip it to COMPLETED on `confirmed`, which
  // completed a Service without finalization. An edit that changes nothing
  // writes nothing (Pass 8's audit-only-on-change rule); one that does writes
  // `ticket_edited` with the ticket and its materials before and after, in
  // the same transaction. Pass 18 (C3.1b): the Service's price and type come
  // through here too, so the office's one save is one transaction - the
  // Service written and `price_overridden` logged as a post does it, then
  // the ticket.
  async updateServiceRecord(id: string, input: UpdateServiceRecordInput): Promise<ServiceRecord | undefined> {
    return db.transaction(async (tx) => {
      const [existingRecord] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id)));
      if (!existingRecord) {
        return undefined;
      }
      if (isTicketFinalized(existingRecord)) {
        throw new TicketLockedError("TICKET_FINALIZED", 409, "This ticket is finalized. Reopen it before editing it.");
      }

      // The Service's price and type (Pass 18), under the post's
      // allowFieldServiceOverride rule and checked before anything is
      // written: a body carrying either for an agreement-generated service
      // without ADJUST_PRICE_AGREEMENT is refused whole, whatever the values,
      // and told who may - support edits everything else on the ticket.
      const wantsServiceOverride = input.serviceTypeId !== undefined || input.priceCents !== undefined;
      let service: Service | undefined;
      let nextServiceTypeId = existingRecord.serviceTypeId;
      if (wantsServiceOverride) {
        [service] = existingRecord.serviceId
          ? await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, existingRecord.serviceId)))
          : [undefined];
        if (!service) {
          throw new TicketEditError(400, "SERVICE_NOT_FOUND", "This ticket is not linked to a service, so it has no price or type to change.");
        }
        const isAgreementGeneratedService = !!service.agreementId || service.source === "AGREEMENT_GENERATED";
        if (isAgreementGeneratedService && !can(input.actorRole ?? "", PERMISSIONS.ADJUST_PRICE_AGREEMENT)) {
          throw new TicketEditError(
            403,
            "PRICE_ADJUSTMENT_FORBIDDEN",
            `This service's price and type are set by its agreement. Changing them needs a ${rolesWithPermission(PERMISSIONS.ADJUST_PRICE_AGREEMENT).join(" or ")}; everything else on the ticket can be edited.`,
          );
        }
        nextServiceTypeId = input.serviceTypeId ?? service.serviceTypeId ?? null;
      }
      const nextPriceCents = service ? (input.priceCents === undefined ? service.priceCents : input.priceCents ?? null) : null;
      const serviceChanged = !!service && (nextServiceTypeId !== service.serviceTypeId || nextPriceCents !== service.priceCents);

      // Pass 23 (C3.6): the surcharge line. Omitted, it stays; sent, it is
      // normalized (no amount clears the label too) and, when that records,
      // changes or removes one, gated before anything is written - the same
      // gate as the post's, so the office edits under the technician's rule.
      const previousSurcharge = surchargeOf(existingRecord);
      const nextSurcharge = input.surchargeCents === undefined && input.surchargeLabel === undefined
        ? previousSurcharge
        : normalizeSurcharge({
          surchargeCents: input.surchargeCents === undefined ? existingRecord.surchargeCents : input.surchargeCents,
          surchargeLabel: input.surchargeLabel === undefined ? existingRecord.surchargeLabel : input.surchargeLabel,
        });
      const surchargeMoved = surchargeChanged(previousSurcharge, nextSurcharge);
      if (surchargeMoved) {
        const [surchargeService] = service
          ? [service]
          : existingRecord.serviceId
            ? await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, existingRecord.serviceId)))
            : [undefined];
        if (!surchargeService) {
          throw new TicketEditError(400, "SERVICE_NOT_FOUND", "This ticket is not linked to a service, so no surcharge line can sit beside its service line.");
        }
        const refusal = await this.resolveFieldSurchargeGateTx(tx, { actorRole: input.actorRole ?? "", service: surchargeService, adding: nextSurcharge.surchargeCents != null });
        if (refusal) {
          throw new TicketEditError(403, refusal.code, refusal.message);
        }
      }

      const previousApplications = await tx
        .select()
        .from(productApplications)
        .where(and(eq(productApplications.orgId, this.orgId), eq(productApplications.serviceRecordId, existingRecord.id)));

      // The compliance snapshot (canon §12) follows the technician: naming a
      // different one re-copies the display name and license from that
      // profile, exactly as a post does.
      const technicianId = input.technicianId === undefined ? existingRecord.technicianId : input.technicianId || null;
      let technicianName = existingRecord.technicianName;
      let technicianLicenseNumber = existingRecord.technicianLicenseNumber;
      if (technicianId !== existingRecord.technicianId) {
        const technician = await this.technicianProfileTx(tx, technicianId, true);
        if (technicianId && !technician) {
          throw new Error("Technician not found");
        }
        technicianName = technician?.displayName ?? null;
        technicianLicenseNumber = technician?.licenseId ?? null;
      }

      const followUpRequired = input.followUpRequired ?? existingRecord.followUpRequired;
      // Pass 20 (C3.4a): the materials in the org's vocabulary, and areas
      // serviced derived from them (canon §12) whenever they are sent - the
      // union of every row's areas in row order, else the body's own text,
      // else nothing. Without materials in the body the field is the content
      // edit it always was.
      const vocabulary = await this.readMaterialVocabularyTx(tx);
      const nextApplications = input.productApplications === undefined
        ? null
        : normalizeProductApplicationInputs(input.productApplications, vocabulary);
      const nextAreasServiced = nextApplications !== null
        ? deriveAreasServiced(nextApplications) ?? (input.areasServiced?.trim() || null)
        : input.areasServiced === undefined ? existingRecord.areasServiced : input.areasServiced?.trim() || null;
      // Pass 21 (C3.4b): the ticket's picks (the body's, else the stored set)
      // plus the pests of the rows the ticket ends up with.
      const nextTargetPests = deriveStoredTargetPests(
        vocabulary.pests,
        input.targetPests === undefined ? existingRecord.targetPests : input.targetPests,
        nextApplications ?? previousApplications,
      );
      const nextFields = {
        serviceDate: input.serviceDate ?? existingRecord.serviceDate,
        technicianId,
        technicianName,
        technicianLicenseNumber,
        notes: input.notes === undefined ? existingRecord.notes : input.notes?.trim() || null,
        targetPests: nextTargetPests,
        areasServiced: nextAreasServiced,
        conditionsFound: input.conditionsFound === undefined ? existingRecord.conditionsFound : input.conditionsFound?.trim() || null,
        recommendations: input.recommendations === undefined ? existingRecord.recommendations : input.recommendations?.trim() || null,
        followUpRequired,
        followUpNotes: !followUpRequired ? null : input.followUpNotes === undefined ? existingRecord.followUpNotes : input.followUpNotes?.trim() || null,
        customerSignature: input.customerSignature === undefined ? existingRecord.customerSignature : input.customerSignature ?? false,
        surchargeCents: nextSurcharge.surchargeCents,
        surchargeLabel: nextSurcharge.surchargeLabel,
        // The ticket's type is the Service's, copied at post; a type change
        // on the Service follows onto the ticket the same way.
        serviceTypeId: nextServiceTypeId,
      };

      const recordChanged = (Object.keys(nextFields) as Array<keyof typeof nextFields>).some((key) => !ticketFieldsEqual(nextFields[key], existingRecord[key]));
      const applicationsChanged = nextApplications !== null
        && !ticketFieldsEqual(nextApplications.map(snapshotProductApplication), previousApplications.map(snapshotProductApplication));
      if (!recordChanged && !applicationsChanged && !serviceChanged) {
        return existingRecord;
      }

      if (service && serviceChanged) {
        const [updatedService] = await tx
          .update(services)
          .set({ serviceTypeId: nextServiceTypeId, priceCents: nextPriceCents, updatedAt: new Date() })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
          .returning();
        // D7: the price is a financial mutation, logged as the post logs it -
        // only when it moved, the Service row before and after so a type
        // change made in the same save shows in the diff. A type-only change
        // is the ticket's own `ticket_edited` diff (its serviceTypeId follows).
        if (updatedService && updatedService.priceCents !== service.priceCents) {
          await this.recordAuditLogTx(tx, {
            entityType: "service",
            entityId: service.id,
            action: "price_overridden",
            actor: input.actor,
            before: service,
            after: updatedService,
          });
        }
      }

      const [record] = recordChanged
        ? await tx.update(serviceRecords).set(nextFields).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id))).returning()
        : [existingRecord];

      let applications: Array<Partial<Omit<InsertProductApplication, "serviceRecordId">>> = previousApplications;
      if (applicationsChanged && nextApplications) {
        await tx.delete(productApplications).where(and(eq(productApplications.orgId, this.orgId), eq(productApplications.serviceRecordId, record.id)));
        applications = nextApplications.length
          ? await tx
            .insert(productApplications)
            .values(nextApplications.map((application) => ({ ...application, orgId: this.orgId, serviceRecordId: record.id })))
            .returning()
          : [];
      }

      // A price-only save writes the Service and `price_overridden` above and
      // nothing here: the ticket did not change.
      if (recordChanged || applicationsChanged) {
        await this.recordAuditLogTx(tx, {
          entityType: "service_record",
          entityId: record.id,
          action: "ticket_edited",
          actor: input.actor,
          before: snapshotTicketForAudit(existingRecord, previousApplications),
          after: snapshotTicketForAudit(record, applications),
        });
        // Pass 22 (C3.5): the stored service report is the ticket as it
        // stood; an edit that changed it retires the report, and the next
        // request renders the ticket as it now stands.
        await this.invalidateServiceReportTx(tx, record.id);
      }

      // D7 (Pass 23): a surcharge recorded, changed or removed is a money
      // mutation of its own beside the content's `ticket_edited` - one row,
      // the two surcharge fields before and after, so the diff shows exactly
      // what moved.
      if (surchargeMoved) {
        await this.recordAuditLogTx(tx, {
          entityType: "service_record",
          entityId: record.id,
          action: "surcharge_recorded",
          actor: input.actor,
          before: previousSurcharge,
          after: nextSurcharge,
        });
      }

      if (record.serviceId && record.technicianId !== existingRecord.technicianId) {
        await tx
          .update(services)
          .set({ assignedTechnicianId: record.technicianId || null, updatedAt: new Date() })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, record.serviceId)));
      }

      // An agreement whose start date follows this visit (INITIAL_APPOINTMENT)
      // reads the ticket's service date, so a date edit re-syncs it as before.
      if (record.appointmentId && !ticketFieldsEqual(record.serviceDate, existingRecord.serviceDate)) {
        const [linkedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.initialAppointmentId, record.appointmentId)));
        if (linkedAgreement?.startDateSource === "INITIAL_APPOINTMENT") {
          await this.syncAgreementInitialAppointmentDates(tx, linkedAgreement.id, input.actor ?? undefined);
        }
      }

      return record;
    });
  }

  async completeService(input: CompleteServiceInput): Promise<CompleteServiceResult | undefined> {
    return db.transaction(async (tx) => {
      const [service] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, input.serviceId)));
      if (!service) {
        return undefined;
      }

      // D9 (Pass 16): the ticket's state decides who may post over it. A
      // FINALIZED ticket refuses everyone ("reopen first"); a ticket in office
      // review belongs to the office, so a re-post there needs EDIT_TICKET -
      // the technician waits for the office to reopen it and re-posts the
      // REOPENED ticket. Checked before anything is written, so a refused
      // post touches neither the Service's price nor its type.
      const [existingRecord] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.serviceId, service.id)));
      if (existingRecord && isTicketFinalized(existingRecord)) {
        throw new TicketLockedError("TICKET_FINALIZED", 409, "This ticket is finalized. Reopen it before posting it again.");
      }
      if (existingRecord && isTicketInOfficeReview(existingRecord) && !can(input.actorRole, PERMISSIONS.EDIT_TICKET)) {
        throw new TicketLockedError("TICKET_IN_REVIEW", 403, "This ticket is already in office review. The office reopens it before it can be posted again.");
      }
      const previousApplications = existingRecord
        ? await tx.select().from(productApplications).where(and(eq(productApplications.orgId, this.orgId), eq(productApplications.serviceRecordId, existingRecord.id)))
        : [];

      // Pass 23 (C3.6): the surcharge line as the body sends it - a post
      // writes the ticket whole, so an omitted amount means none and a
      // re-post without it removes one - gated before anything is written
      // whenever it records, changes or removes one (ADD_FIELD_SURCHARGE;
      // the agreement template's toggle when adding to an agreement service).
      const previousSurcharge = surchargeOf(existingRecord);
      const nextSurcharge = normalizeSurcharge(input);
      const surchargeMoved = surchargeChanged(previousSurcharge, nextSurcharge);
      if (surchargeMoved) {
        const refusal = await this.resolveFieldSurchargeGateTx(tx, { actorRole: input.actorRole, service, adding: nextSurcharge.surchargeCents != null });
        if (refusal) {
          throw new TicketEditError(403, refusal.code, refusal.message);
        }
      }

      let appointment: Appointment | undefined;
      const appointmentId = input.appointmentId || service.appointmentId || null;
      if (appointmentId) {
        [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
      } else {
        [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.serviceId, service.id)));
      }

      let effectiveService = service;
      const isAgreementGeneratedService = !!service.agreementId || service.source === "AGREEMENT_GENERATED";
      const allowFieldServiceOverride = !isAgreementGeneratedService || can(input.actorRole, PERMISSIONS.ADJUST_PRICE_AGREEMENT);
      // Pass 24: a type change here never re-derives the Service's work kind -
      // the kind is the instance's own once set, and a callback's link is
      // chosen at scheduling, not on the ticket.
      if (allowFieldServiceOverride && (input.serviceTypeId !== undefined || input.priceCents !== undefined)) {
        const [updatedService] = await tx
          .update(services)
          .set({
            serviceTypeId: input.serviceTypeId ?? service.serviceTypeId ?? null,
            priceCents: input.priceCents === undefined ? service.priceCents : input.priceCents ?? null,
            updatedAt: new Date(),
          })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
          .returning();
        effectiveService = updatedService ?? service;

        // D7: a price override is a financial mutation. Logged only when the
        // price actually moved - the ticket dialog sends the current price on
        // every post of a manual service, and a row per unchanged post would
        // bury the one override that matters. The snapshot is the Service
        // row, so a service-type change made in the same post shows in the
        // diff; a type-only change writes nothing (not a price override).
        if (updatedService && updatedService.priceCents !== service.priceCents) {
          await this.recordAuditLogTx(tx, {
            entityType: "service",
            entityId: service.id,
            action: "price_overridden",
            actor: input.actor,
            before: service,
            after: updatedService,
          });
        }
      }

      // Pass 20 (C3.4a): the materials in the org's vocabulary, and areas
      // serviced derived from them (canon §12) - the union of every row's
      // areas in row order; the body's own text only when no row names an
      // area (a post with no materials).
      const vocabulary = await this.readMaterialVocabularyTx(tx);
      const normalizedApplications = normalizeProductApplicationInputs(input.productApplications, vocabulary);
      const recordPayload: Omit<InsertServiceRecord, "orgId"> = {
        serviceId: effectiveService.id,
        appointmentId: appointment?.id ?? effectiveService.appointmentId ?? null,
        customerId: effectiveService.customerId,
        locationId: effectiveService.locationId,
        serviceTypeId: effectiveService.serviceTypeId ?? null,
        serviceDate: input.serviceDate,
        technicianId: input.technicianId || effectiveService.assignedTechnicianId || appointment?.assignedTechnicianId || null,
        technicianName: null,
        technicianLicenseNumber: null,
        notes: input.notes?.trim() || null,
        // Pass 21 (C3.4b): the technician's picks plus every row's pests.
        targetPests: deriveStoredTargetPests(vocabulary.pests, input.targetPests, normalizedApplications),
        areasServiced: deriveAreasServiced(normalizedApplications) ?? (input.areasServiced?.trim() || null),
        conditionsFound: input.conditionsFound?.trim() || null,
        recommendations: input.recommendations?.trim() || null,
        followUpRequired: input.followUpRequired ?? false,
        followUpNotes: input.followUpRequired ? input.followUpNotes?.trim() || null : null,
        customerSignature: input.customerSignature ?? false,
        surchargeCents: nextSurcharge.surchargeCents,
        surchargeLabel: nextSurcharge.surchargeLabel,
        confirmed: false,
        ticketStatus: "OFFICE_REVIEW_PENDING",
        postedAt: new Date(),
        finalizedAt: null,
        finalizedByUserId: null,
        finalizedByLabel: null,
        reopenedAt: null,
        reopenedByUserId: null,
        reopenedByLabel: null,
        reopenReason: null,
        reopenReasonCode: null,
        readyForBilling: false,
      };
      const technicianSnapshot = await this.resolveServiceRecordTechnicianSnapshot(tx, recordPayload, existingRecord);

      const [postedRecord] = existingRecord
        ? await tx
          .update(serviceRecords)
          .set({
            ...recordPayload,
            technicianId: technicianSnapshot.technicianId,
            technicianName: technicianSnapshot.technicianName,
            technicianLicenseNumber: technicianSnapshot.technicianLicenseNumber,
            notes: technicianSnapshot.notes,
          })
          .where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, existingRecord.id)))
          .returning()
        : await tx
          .insert(serviceRecords)
          .values({
            ...recordPayload,
            orgId: this.orgId,
            technicianId: technicianSnapshot.technicianId,
            technicianName: technicianSnapshot.technicianName,
            technicianLicenseNumber: technicianSnapshot.technicianLicenseNumber,
            notes: technicianSnapshot.notes,
          })
          .returning();

      // D3: a ticket entering office review on a visit whose invoice is
      // already issued (a manager's pre-finalization override, or a reopened
      // ticket re-posted after normal invoicing) enters flagged, so the
      // reviewer finalizes it knowing the customer already has a bill.
      const serviceRecord = await this.flagTicketIfVisitAlreadyInvoicedTx(tx, postedRecord);

      await tx.delete(productApplications).where(and(eq(productApplications.orgId, this.orgId), eq(productApplications.serviceRecordId, serviceRecord.id)));
      const validApplications = normalizedApplications
        .map((application) => ({ ...application, orgId: this.orgId, serviceRecordId: serviceRecord.id }));
      const savedApplications = validApplications.length
        ? await tx.insert(productApplications).values(validApplications).returning()
        : [];

      // D9 (Pass 16): a post over an existing record is an edit of a posted
      // ticket - a technician's re-post of a REOPENED one, the office's over
      // one in review - and is recorded as such, ticket and materials before
      // and after. `after` is the record as posted; the D3 flag step above
      // writes its own row when it applies.
      if (existingRecord) {
        await this.recordAuditLogTx(tx, {
          entityType: "service_record",
          entityId: postedRecord.id,
          action: "ticket_edited",
          actor: input.actor,
          before: snapshotTicketForAudit(existingRecord, previousApplications),
          after: snapshotTicketForAudit(postedRecord, savedApplications),
        });
        // Pass 22 (C3.5): a re-post rewrites the ticket, so its stored
        // service report is retired with it.
        await this.invalidateServiceReportTx(tx, serviceRecord.id);
      }

      // D7 (Pass 23): the surcharge recorded on a first post, or changed or
      // removed by a re-post - one row, the two fields before and after.
      if (surchargeMoved) {
        await this.recordAuditLogTx(tx, {
          entityType: "service_record",
          entityId: serviceRecord.id,
          action: "surcharge_recorded",
          actor: input.actor,
          before: previousSurcharge,
          after: nextSurcharge,
        });
      }

      const [postedService] = await tx
        .update(services)
        .set({
          status: service.status === "CANCELLED" ? "CANCELLED" : "SCHEDULED",
          appointmentId: appointment?.id ?? service.appointmentId ?? null,
          assignedTechnicianId: technicianSnapshot.technicianId || effectiveService.assignedTechnicianId || appointment?.assignedTechnicianId || null,
          updatedAt: new Date(),
        })
        .where(and(eq(services.orgId, this.orgId), eq(services.id, service.id)))
        .returning();
      // Pass 32 (C5.1a): the post's write to the Service (status, the visit,
      // the technician) - usually a no-op, recorded when it moved something;
      // the price is price_overridden's above (effectiveService is the row
      // after that override, so a priced post does not diff the price twice).
      if (postedService) {
        await this.auditChangeTx(tx, "service", service.id, serviceAuditSnapshot(effectiveService), serviceAuditSnapshot(postedService), input.actor ?? null);
      }

      let updatedAppointment: Appointment | undefined | null = appointment ?? null;
      if (appointment) {
        const trackingMode = await this.getServiceTimeTrackingMode();
        const timeOutAt = trackingMode === "AUTO_TIMEOUT_ON_TICKET_POST" && !appointment.timeOutAt ? new Date() : appointment.timeOutAt ?? null;
        const durationMinutes = timeOutAt ? calculateDurationMinutes(appointment.timeInAt, timeOutAt) : appointment.durationMinutes ?? null;
        const nextAppointmentStatus = appointment.status === "SCHEDULED" ? "IN_PROGRESS" : appointment.status;

        [updatedAppointment] = await tx
          .update(appointments)
          .set({
            status: nextAppointmentStatus,
            timeOutAt,
            durationMinutes,
          })
          .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id)))
          .returning();
        // Pass 32: the post's write to the visit (IN_PROGRESS, the auto
        // time-out) - status_changed or update when it moved something.
        if (updatedAppointment) {
          await this.auditChangeTx(tx, "appointment", appointment.id, appointmentRowAuditSnapshot(appointment), appointmentRowAuditSnapshot(updatedAppointment), input.actor ?? null);
        }

        const [linkedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.initialAppointmentId, appointment.id)));
        if (linkedAgreement?.startDateSource === "INITIAL_APPOINTMENT") {
          await this.syncAgreementInitialAppointmentDates(tx, linkedAgreement.id, input.actor ?? null);
        }
      }

      const finalService = postedService ?? effectiveService;
      let productionValueCents = finalService.priceCents;
      if (productionValueCents == null && finalService.agreementId) {
        const [relatedAgreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, finalService.agreementId)));
        productionValueCents = computeProductionValueCents(relatedAgreement?.priceCents, relatedAgreement?.expectedServiceCount);
      }

      return {
        service: finalService,
        appointment: updatedAppointment ?? null,
        serviceRecord,
        productApplications: savedApplications,
        productionValueCents,
      };
    });
  }

  async getProductApplications(): Promise<ProductApplication[]> {
    return db.select().from(productApplications).where(eq(productApplications.orgId, this.orgId));
  }

  async finalizeServiceRecord(id: string, actor?: AuditActor): Promise<FinalizeServiceRecordResult | undefined> {
    return db.transaction(async (tx) => {
      const [existingRecord] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id)));
      if (!existingRecord) return undefined;

      let invoicing: FinalizationInvoicingOutcome<Invoice> | null = null;

      const now = new Date();
      const [record] = await tx
        .update(serviceRecords)
        .set({
          confirmed: true,
          ticketStatus: "FINALIZED",
          finalizedAt: now,
          finalizedByUserId: actor?.userId ?? null,
          finalizedByLabel: actor?.actorLabel ?? "Office",
          readyForBilling: true,
        })
        .where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id)))
        .returning();

      let completedService: Service | undefined;
      if (record.serviceId) {
        const [serviceBefore] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, record.serviceId)));
        [completedService] = await tx
          .update(services)
          .set({
            status: "COMPLETED",
            assignedTechnicianId: record.technicianId || null,
            updatedAt: now,
          })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, record.serviceId)))
          .returning();
        // Pass 32 (C5.1a): the Service's COMPLETED (status_changed), signed by
        // the finalizer; the ticket's own finalization stamps stay on the
        // ticket (service_records is D9's, excluded here).
        if (serviceBefore && completedService) {
          await this.auditChangeTx(tx, "service", record.serviceId, serviceAuditSnapshot(serviceBefore), serviceAuditSnapshot(completedService), actor);
        }

        if (completedService && !existingRecord.confirmed) {
          await this.advanceAgreementForCompletedService(tx, completedService);
          await this.createProductionValueEntriesForFinalizedRecord(tx, record, completedService, now);
        }
      }

      if (!existingRecord.confirmed) {
        await this.ensureOpportunityForServiceRecordTx(tx, record);
      }

      if (record.appointmentId) {
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, record.appointmentId)));
        if (appointment) {
          // Pass 28 (decision 2): a CANCELLED service still linked to the
          // visit - the disposition's convention for a one-time service on a
          // visit it cancels, or a legacy row - does not hold the visit open;
          // the billing group (getAppointmentBillingGroupTx) excludes it too,
          // so the two rollups agree on what the visit is.
          const linkedServices = (await this.getLinkedServicesForAppointmentTx(tx, appointment.id, appointment.serviceId))
            .filter((service) => service.status !== "CANCELLED");
          const serviceIds = linkedServices.map((service) => service.id);
          const linkedRecords = serviceIds.length
            ? await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.serviceId, serviceIds)))
            : [];
          const finalizedServiceIds = new Set(linkedRecords.filter((serviceRecord) => serviceRecord.confirmed).map((serviceRecord) => serviceRecord.serviceId));
          const allFinalized = serviceIds.length > 0 && serviceIds.every((serviceId) => finalizedServiceIds.has(serviceId));
          if (allFinalized) {
            const timeOutAt = appointment.timeOutAt ?? now;
            const [completedAppointment] = await tx.update(appointments).set({
              status: "COMPLETED",
              timeOutAt,
              durationMinutes: calculateDurationMinutes(appointment.timeInAt, timeOutAt) ?? appointment.durationMinutes ?? null,
            }).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id))).returning();
            // Pass 32 (C5.1a): the visit's COMPLETED (status_changed).
            if (completedAppointment) {
              await this.auditChangeTx(tx, "appointment", appointment.id, appointmentRowAuditSnapshot(appointment), appointmentRowAuditSnapshot(completedAppointment), actor);
            }

            // D2: the finalization that completes the visit is the invoicing
            // moment. Same transaction, so an AUTO_DRAFT lands with the
            // finalization or not at all - but a refused draft never rolls
            // the finalization back (see resolveInvoiceOnFinalizeTx).
            invoicing = await this.resolveInvoiceOnFinalizeTx(tx, {
              appointment,
              serviceRecordIds: Array.from(new Set([record.id, ...linkedRecords.map((linkedRecord) => linkedRecord.id)])),
              actor,
            });
          }
        }
      }

      return { record, invoicing };
    });
  }

  // D2 (PLAN_BILLING_V1_1.md): generate-or-adopt, gated by the org's
  // invoiceOnFinalize setting. Called only once every active service on the
  // visit is finalized, from inside finalizeServiceRecord's transaction.
  //
  //   PROMPT      report the visit's DRAFT (if any) and let the reviewer choose
  //               Generate / Generate & Send / Later. Generate is the existing
  //               generateInvoiceFromServiceRecord(), which adopts a DRAFT.
  //   AUTO_DRAFT  create the DRAFT here if the visit has none. An existing
  //               DRAFT is kept as-is: issue re-prices it from the finalized
  //               tickets, so refreshing its preview here would be a second
  //               pricing pass with no reader.
  //   OFF         nothing. The visit stays on the ready-for-billing list.
  //
  // An already-ISSUED invoice on the visit (manager override, pre-D1 row) is
  // reported as ALREADY_INVOICED in every mode - there is nothing to generate,
  // and the tickets were flagged at posting time so the reviewer already knows.
  private async resolveInvoiceOnFinalizeTx(
    tx: DbTransaction,
    input: { appointment: Appointment; serviceRecordIds: string[]; actor?: AuditActor | null },
  ): Promise<FinalizationInvoicingOutcome<Invoice>> {
    const mode = await this.readInvoiceOnFinalizeModeTx(tx);
    const appointmentId = input.appointment.id;
    const existing = await this.findInvoiceForVisitTx(tx, appointmentId, input.serviceRecordIds);

    if (existing && isInvoiceIssued(existing.status)) {
      return { mode, action: "ALREADY_INVOICED", appointmentId, invoice: existing };
    }
    if (mode === "OFF") {
      return { mode, action: "OFF", appointmentId, invoice: existing ?? null };
    }
    if (mode === "PROMPT") {
      return { mode, action: "PROMPT", appointmentId, invoice: existing ?? null };
    }

    // AUTO_DRAFT
    if (existing) {
      return { mode, action: "DRAFTED", appointmentId, invoice: existing, created: false };
    }

    // Savepoint (a nested drizzle transaction), not a bare try/catch: a failed
    // statement aborts a Postgres transaction outright, and the finalization
    // above must survive whatever drafting does. Rolling back to the savepoint
    // leaves the outer transaction usable, so a refusal - an agreement with no
    // plan and no price, or a race lost on the appointment's unique index - is
    // reported on the response rather than undoing the finalization.
    try {
      const draft = await tx.transaction((savepoint) => this.createDraftInvoiceForAppointmentTx(savepoint, appointmentId, input.actor));
      return { mode, action: "DRAFTED", appointmentId, invoice: draft, created: true };
    } catch (err: any) {
      // Lost a race to a concurrent "Draft invoice" click: the unique index
      // made us wait for the winner to commit, so it is visible now.
      const raceWinner = err?.code === "23505" ? await this.findInvoiceForVisitTx(tx, appointmentId, input.serviceRecordIds) : undefined;
      if (raceWinner) {
        return { mode, action: "DRAFTED", appointmentId, invoice: raceWinner, created: false };
      }
      return {
        mode,
        action: "DRAFT_FAILED",
        appointmentId,
        invoice: null,
        message: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // Pass 17 (C3.2): the reason is a settings-list entry or OTHER with the
  // reason typed (shared/ticket-reopen.ts). Checked before the transaction,
  // the permission first - a support user is told who may reopen with Other
  // whatever they typed - then the text, then the list; each a coded 4xx.
  // The stored code is the list entry as written, or OTHER; the text is
  // required for OTHER and kept as optional detail beside a listed reason.
  async reopenServiceRecord(input: ReopenServiceRecordInput): Promise<ServiceRecord | undefined> {
    const { id, actor } = input;
    const reasonCode = input.reasonCode.trim();
    const reason = input.reason?.trim() || null;
    const isOther = isOtherReopenReason(reasonCode);
    if (isOther) {
      if (!can(input.actorRole, PERMISSIONS.REOPEN_TICKET_OTHER)) {
        const who = rolesWithPermission(PERMISSIONS.REOPEN_TICKET_OTHER).join(" or ");
        throw new TicketReopenError(403, REOPEN_OTHER_FORBIDDEN, `Reopening with "Other" needs a ${who}. Pick a reason from the list, or ask one of them to reopen it.`);
      }
      if (!reason) {
        throw new TicketReopenError(400, REOPEN_REASON_TEXT_REQUIRED, '"Other" needs the reason typed out');
      }
    } else {
      const reasons = await this.getTicketReopenReasons();
      if (!reasons.includes(reasonCode)) {
        throw new TicketReopenError(400, REOPEN_REASON_NOT_ON_LIST, `"${reasonCode}" is not on the ticket reopen reasons list`);
      }
    }

    return db.transaction(async (tx) => {
      const [existingRecord] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id)));
      if (!existingRecord) return undefined;

      const [record] = await tx
        .update(serviceRecords)
        .set({
          confirmed: false,
          ticketStatus: "REOPENED",
          reopenedAt: new Date(),
          reopenedByUserId: actor?.userId ?? null,
          reopenedByLabel: actor?.actorLabel ?? "Office",
          reopenReason: reason,
          reopenReasonCode: isOther ? REOPEN_REASON_OTHER : reasonCode,
          readyForBilling: false,
        })
        .where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, id)))
        .returning();

      // D7: reopening unlocks a ticket that finalization made immutable and
      // pulls it off the ready-for-billing list, so it is recorded with the
      // reason. The reopened* stamps on the row stay for display; this row is
      // the history (D7: "single last-actor stamps remain for display; the
      // log is the truth").
      await this.recordAuditLogTx(tx, {
        entityType: "service_record",
        entityId: record.id,
        action: "ticket_reopened",
        actor,
        before: existingRecord,
        after: record,
      });

      // Pass 32 (C5.1a): the reopen's resets of the Service (COMPLETED ->
      // SCHEDULED) and of the visit (COMPLETED -> IN_PROGRESS / SCHEDULED) are
      // status_changed rows beside the ticket's ticket_reopened above.
      if (record.serviceId) {
        const [serviceBefore] = await tx.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, record.serviceId)));
        const [reopenedService] = await tx
          .update(services)
          .set({
            status: "SCHEDULED",
            updatedAt: new Date(),
          })
          .where(and(eq(services.orgId, this.orgId), eq(services.id, record.serviceId)))
          .returning();
        if (serviceBefore && reopenedService) {
          await this.auditChangeTx(tx, "service", record.serviceId, serviceAuditSnapshot(serviceBefore), serviceAuditSnapshot(reopenedService), actor);
        }
      }

      if (record.appointmentId) {
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, record.appointmentId)));
        if (appointment?.status === "COMPLETED") {
          const [reopenedAppointment] = await tx
            .update(appointments)
            .set({ status: appointment.timeInAt ? "IN_PROGRESS" : "SCHEDULED" })
            .where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointment.id)))
            .returning();
          if (reopenedAppointment) {
            await this.auditChangeTx(tx, "appointment", appointment.id, appointmentRowAuditSnapshot(appointment), appointmentRowAuditSnapshot(reopenedAppointment), actor);
          }
        }
      }

      return record;
    });
  }

  async getMaterialProducts(includeInactive = false): Promise<MaterialProduct[]> {
    if (includeInactive) {
      return db.select().from(materialProducts).where(eq(materialProducts.orgId, this.orgId)).orderBy(asc(materialProducts.name));
    }
    return db.select().from(materialProducts).where(and(eq(materialProducts.orgId, this.orgId), eq(materialProducts.isActive, true))).orderBy(asc(materialProducts.name));
  }

  // Pass 20 (C3.4a): a product's default unit, allowed areas and default
  // area are written in the org's lists' spelling where they match an entry
  // (casing and whitespace aside) and kept as typed otherwise - never
  // refused; the form shows an off-list value marked (shared/material-lists.ts).
  private async normalizeMaterialProductInput<T extends Partial<InsertMaterialProduct>>(data: T): Promise<T> {
    const vocabulary = await this.readMaterialVocabularyTx(db as any);
    const next: Partial<InsertMaterialProduct> = { ...data };
    if (data.defaultUnit !== undefined) next.defaultUnit = toListSpelling(vocabulary.units, data.defaultUnit);
    if (data.allowedApplicationAreas !== undefined) {
      next.allowedApplicationAreas = data.allowedApplicationAreas === null ? null : toListSpellings(vocabulary.areas, data.allowedApplicationAreas);
    }
    if (data.defaultApplicationArea !== undefined) next.defaultApplicationArea = toListSpelling(vocabulary.areas, data.defaultApplicationArea);
    return next as T;
  }

  async createMaterialProduct(data: InsertMaterialProduct): Promise<MaterialProduct> {
    const normalized = await this.normalizeMaterialProductInput(data);
    const [product] = await db.insert(materialProducts).values({ ...normalized, orgId: this.orgId }).returning();
    return product;
  }

  async updateMaterialProduct(id: string, data: Partial<InsertMaterialProduct>): Promise<MaterialProduct | undefined> {
    const normalized = await this.normalizeMaterialProductInput(data);
    const [product] = await db
      .update(materialProducts)
      .set({ ...normalized, updatedAt: new Date() })
      .where(and(eq(materialProducts.orgId, this.orgId), eq(materialProducts.id, id)))
      .returning();
    return product;
  }

  async getTargetPests(includeInactive = false): Promise<TargetPest[]> {
    if (includeInactive) {
      return db.select().from(targetPests).where(eq(targetPests.orgId, this.orgId)).orderBy(asc(targetPests.sortOrder), asc(targetPests.label));
    }
    return db.select().from(targetPests).where(and(eq(targetPests.orgId, this.orgId), eq(targetPests.isActive, true))).orderBy(asc(targetPests.sortOrder), asc(targetPests.label));
  }

  async createTargetPest(data: InsertTargetPest): Promise<TargetPest> {
    const [pest] = await db.insert(targetPests).values({ ...data, orgId: this.orgId }).returning();
    return pest;
  }

  async updateTargetPest(id: string, data: Partial<InsertTargetPest>): Promise<TargetPest | undefined> {
    const [pest] = await db
      .update(targetPests)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(targetPests.orgId, this.orgId), eq(targetPests.id, id)))
      .returning();
    return pest;
  }

  async getServiceTimeTrackingMode(): Promise<ServiceTimeTrackingMode> {
    const [setting] = await db.select().from(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, "service_time_tracking_mode")));
    return normalizeServiceTimeTrackingMode(setting?.value);
  }

  // Pass 39 (C5.8): the one write path into app_settings. Every setter runs
  // in a transaction and records an `app_setting` audit row on the KEY
  // (canon §17; shared/audit.ts): { key, value } with the stored text before
  // and after - null for a row that did not exist or was deleted - and no
  // row at all when the value did not move (auditChangeTx's own rule), so an
  // unchanged save leaves nothing. The actor is the session's
  // (routes.ts getAuditActor); a bootstrap seed writes raw SQL and no row.
  private async readSettingValueTx(tx: DbReader, key: string): Promise<string | null> {
    const [row] = await tx.select({ value: appSettings.value }).from(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, key)));
    return row?.value ?? null;
  }

  private async upsertSettingTx(tx: DbTransaction, key: string, value: string, actor: AuditActor | null | undefined): Promise<AppSetting> {
    const before = await this.readSettingValueTx(tx, key);
    const [setting] = await tx
      .insert(appSettings)
      .values({ orgId: this.orgId, key, value })
      .onConflictDoUpdate({
        target: [appSettings.orgId, appSettings.key],
        set: { value, updatedAt: new Date() },
      })
      .returning();
    await this.auditChangeTx(tx, "app_setting", key, { key, value: before }, { key, value: setting.value }, actor);
    return setting;
  }

  private async clearSettingTx(tx: DbTransaction, key: string, actor: AuditActor | null | undefined): Promise<void> {
    const before = await this.readSettingValueTx(tx, key);
    if (before === null) return;
    await tx.delete(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, key)));
    await this.auditChangeTx(tx, "app_setting", key, { key, value: before }, { key, value: null }, actor);
  }

  async setServiceTimeTrackingMode(mode: ServiceTimeTrackingMode, actor?: AuditActor | null): Promise<AppSetting> {
    return db.transaction((tx) => this.upsertSettingTx(tx, "service_time_tracking_mode", mode, actor));
  }

  async getAppointmentCancelReasons(): Promise<string[]> {
    const [setting] = await db.select().from(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, "appointment_cancel_reschedule_reasons")));
    return normalizeAppointmentCancelReasons(setting?.value);
  }

  async setAppointmentCancelReasons(reasons: string[], actor?: AuditActor | null): Promise<AppSetting> {
    const normalized = Array.from(new Set(reasons.map((reason) => reason.trim()).filter(Boolean)));
    if (!normalized.length) {
      throw new Error("At least one appointment cancellation reason is required");
    }
    const value = JSON.stringify(normalized);
    return db.transaction((tx) => this.upsertSettingTx(tx, "appointment_cancel_reschedule_reasons", value, actor));
  }

  // Pass 17 (C3.2): the ticket reopen reasons list - one app_settings row in
  // the cancel list's shape. No row reads as the defaults, and "Other" is
  // never stored: the pop-up offers it itself, last (shared/ticket-reopen.ts).
  async getTicketReopenReasons(): Promise<string[]> {
    const [setting] = await db.select().from(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, TICKET_REOPEN_REASONS_SETTING_KEY)));
    return normalizeTicketReopenReasons(setting?.value);
  }

  async setTicketReopenReasons(reasons: string[], actor?: AuditActor | null): Promise<AppSetting> {
    const normalized = sanitizeTicketReopenReasons(reasons);
    if (!normalized.length) {
      throw new Error("At least one ticket reopen reason besides Other is required");
    }
    const value = JSON.stringify(normalized);
    return db.transaction((tx) => this.upsertSettingTx(tx, TICKET_REOPEN_REASONS_SETTING_KEY, value, actor));
  }

  // Pass 20 (C3.4a): the material unit list and the application-area list -
  // one app_settings row each, the reopen list's shape; no row reads as the
  // defaults (shared/material-lists.ts). Read inside a transaction by the
  // post and the office edit to put a row's vocabulary in the org's spelling.
  private async readMaterialVocabularyTx(tx: DbTransaction): Promise<MaterialVocabulary> {
    const rows = await tx
      .select()
      .from(appSettings)
      .where(and(eq(appSettings.orgId, this.orgId), inArray(appSettings.key, [MATERIAL_UNITS_SETTING_KEY, APPLICATION_AREAS_SETTING_KEY])));
    // Pass 21 (C3.4b): the pest list is a table, not a settings row - its
    // active rows, in the order GET /api/target-pests offers them, read in
    // the same transaction as the materials they spell.
    const pests = await tx
      .select({ label: targetPests.label })
      .from(targetPests)
      .where(and(eq(targetPests.orgId, this.orgId), eq(targetPests.isActive, true)))
      .orderBy(asc(targetPests.sortOrder), asc(targetPests.label));
    return {
      units: normalizeMaterialUnits(rows.find((row) => row.key === MATERIAL_UNITS_SETTING_KEY)?.value),
      areas: normalizeApplicationAreas(rows.find((row) => row.key === APPLICATION_AREAS_SETTING_KEY)?.value),
      pests: pests.map((row) => row.label),
    };
  }

  async getMaterialUnits(): Promise<string[]> {
    return (await this.readMaterialVocabularyTx(db as any)).units;
  }

  async setMaterialUnits(units: string[], actor?: AuditActor | null): Promise<AppSetting> {
    return this.writeMaterialList(MATERIAL_UNITS_SETTING_KEY, units, "At least one material unit is required", actor);
  }

  async getApplicationAreas(): Promise<string[]> {
    return (await this.readMaterialVocabularyTx(db as any)).areas;
  }

  async setApplicationAreas(areas: string[], actor?: AuditActor | null): Promise<AppSetting> {
    return this.writeMaterialList(APPLICATION_AREAS_SETTING_KEY, areas, "At least one application area is required", actor);
  }

  private async writeMaterialList(key: string, values: string[], emptyMessage: string, actor: AuditActor | null | undefined): Promise<AppSetting> {
    const normalized = sanitizeMaterialList(values);
    if (!normalized.length) {
      throw new Error(emptyMessage);
    }
    const value = JSON.stringify(normalized);
    return db.transaction((tx) => this.upsertSettingTx(tx, key, value, actor));
  }

  // D2: PROMPT | AUTO_DRAFT | OFF, default PROMPT. A missing or unrecognised
  // row reads as the default rather than failing finalization.
  async getInvoiceOnFinalizeMode(): Promise<InvoiceOnFinalizeMode> {
    return this.readInvoiceOnFinalizeModeTx(db as any);
  }

  private async readInvoiceOnFinalizeModeTx(tx: DbTransaction): Promise<InvoiceOnFinalizeMode> {
    const [setting] = await tx.select().from(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, INVOICE_ON_FINALIZE_SETTING_KEY)));
    return normalizeInvoiceOnFinalizeMode(setting?.value);
  }

  async setInvoiceOnFinalizeMode(mode: InvoiceOnFinalizeMode, actor?: AuditActor | null): Promise<AppSetting> {
    return db.transaction((tx) => this.upsertSettingTx(tx, INVOICE_ON_FINALIZE_SETTING_KEY, mode, actor));
  }

  // Pass 22 (C3.5; B11): "Attach service report to visit invoices", the
  // invoice-on-finalize shape - one app_settings row, default off, a missing
  // or unrecognised value reading as off rather than failing a render.
  async getAttachServiceReportToInvoices(): Promise<boolean> {
    return this.readAttachServiceReportTx(db);
  }

  private async readAttachServiceReportTx(reader: DbReader): Promise<boolean> {
    const [setting] = await reader.select().from(appSettings).where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, ATTACH_SERVICE_REPORT_SETTING_KEY)));
    return normalizeAttachServiceReport(setting?.value);
  }

  async setAttachServiceReportToInvoices(enabled: boolean, actor?: AuditActor | null): Promise<AppSetting> {
    const value = serializeAttachServiceReport(enabled);
    return db.transaction((tx) => this.upsertSettingTx(tx, ATTACH_SERVICE_REPORT_SETTING_KEY, value, actor));
  }

  // Pass 31 (C4.5): the dispatch board's four settings, read in one query
  // and normalized together (shared/dispatch-board.ts: an unrecognised value
  // reads as its default, a start / end pair out of order as the default
  // pair, a snap coarser than the view as the view). No seed row.
  async getDispatchBoardSettings(): Promise<DispatchBoardSettings> {
    return this.readDispatchBoardSettingsTx(db);
  }

  private async readDispatchBoardSettingsTx(reader: DbReader): Promise<DispatchBoardSettings> {
    const rows = await reader
      .select()
      .from(appSettings)
      .where(and(eq(appSettings.orgId, this.orgId), inArray(appSettings.key, DISPATCH_BOARD_SETTING_KEY_LIST)));
    const byKey = new Map(rows.map((row) => [row.key, row.value] as const));
    return normalizeDispatchBoardSettings({
      viewIntervalMinutes: byKey.get(DISPATCH_BOARD_SETTING_KEYS.viewIntervalMinutes),
      snapMinutes: byKey.get(DISPATCH_BOARD_SETTING_KEYS.snapMinutes),
      defaultStartHour: byKey.get(DISPATCH_BOARD_SETTING_KEYS.defaultStartHour),
      defaultEndHour: byKey.get(DISPATCH_BOARD_SETTING_KEYS.defaultEndHour),
    });
  }

  // The body is partial: the values given are laid over what is stored, the
  // four are checked together, and only the values given are upserted - one
  // transaction, so a refused change writes nothing.
  async setDispatchBoardSettings(patch: Partial<DispatchBoardSettings>, actor?: AuditActor | null): Promise<DispatchBoardSettings> {
    return db.transaction(async (tx) => {
      const current = await this.readDispatchBoardSettingsTx(tx);
      const next: DispatchBoardSettings = {
        viewIntervalMinutes: patch.viewIntervalMinutes ?? current.viewIntervalMinutes,
        snapMinutes: patch.snapMinutes ?? current.snapMinutes,
        defaultStartHour: patch.defaultStartHour ?? current.defaultStartHour,
        defaultEndHour: patch.defaultEndHour ?? current.defaultEndHour,
      };
      const changed = DISPATCH_BOARD_SETTING_FIELDS.filter((field) => patch[field] !== undefined);
      const problem = describeDispatchBoardProblem(next);
      if (problem) throw new DispatchBoardSettingsError(problem);
      // Pass 39: one app_setting audit row per key whose value moved.
      for (const field of changed) {
        await this.upsertSettingTx(tx, DISPATCH_BOARD_SETTING_KEYS[field], serializeDispatchBoardSetting(next[field]), actor);
      }
      return next;
    });
  }

  // Pass 34 (C5.2): the org default template - Pass 31's one-key pattern
  // (no seed row: no row reads as null, no default).
  async getBillingDefaults(): Promise<BillingDefaults> {
    return this.readBillingDefaultsTx(db);
  }

  private async readBillingDefaultsTx(reader: DbReader): Promise<BillingDefaults> {
    const [row] = await reader
      .select()
      .from(appSettings)
      .where(and(eq(appSettings.orgId, this.orgId), eq(appSettings.key, DEFAULT_BILLING_PROFILE_TEMPLATE_SETTING_KEY)));
    return normalizeBillingDefaults({ defaultBillingProfileTemplateId: row?.value });
  }

  // An id must name an ACTIVE template of the org (BillingDefaultsError, 400
  // BILLING_DEFAULTS_INVALID); null clears the default by deleting the row,
  // so "no row" stays the one representation of "none". The stored id is
  // answered as stored even if the template is later deactivated - the
  // creation path checks again and creates nothing then, and Settings says
  // so. Audited since Pass 39 (C5.8) like every settings write: an
  // `app_setting` row on the key, the cleared row reading value null.
  async setBillingDefaults(next: BillingDefaults, actor?: AuditActor | null): Promise<BillingDefaults> {
    return db.transaction(async (tx) => {
      const normalized = normalizeBillingDefaults(next);
      const templateId = normalized.defaultBillingProfileTemplateId;
      if (templateId) {
        const [template] = await tx
          .select({ id: billingProfileTemplates.id, isActive: billingProfileTemplates.isActive })
          .from(billingProfileTemplates)
          .where(and(eq(billingProfileTemplates.orgId, this.orgId), eq(billingProfileTemplates.id, templateId)));
        if (!template) throw new BillingDefaultsError("The default billing profile template was not found");
        if (!template.isActive) throw new BillingDefaultsError("The default billing profile template must be active");
        await this.upsertSettingTx(tx, DEFAULT_BILLING_PROFILE_TEMPLATE_SETTING_KEY, templateId, actor);
      } else {
        await this.clearSettingTx(tx, DEFAULT_BILLING_PROFILE_TEMPLATE_SETTING_KEY, actor);
      }
      return normalized;
    });
  }

  async getProductApplicationsByServiceRecord(serviceRecordId: string): Promise<ProductApplication[]> {
    return db.select().from(productApplications).where(and(eq(productApplications.orgId, this.orgId), eq(productApplications.serviceRecordId, serviceRecordId)));
  }

  async createProductApplication(data: InsertProductApplication): Promise<ProductApplication> {
    return db.transaction(async (tx) => {
      // The same vocabulary rule as a post's materials (Pass 20), so a row
      // written by this legacy route carries applicationAreas and (Pass 21)
      // targetPests in the lists' spelling too.
      const vocabulary = await this.readMaterialVocabularyTx(tx);
      const [normalized] = normalizeProductApplicationInputs([data], vocabulary);
      if (!normalized) {
        throw new Error("Product name is required");
      }
      const [pa] = await tx.insert(productApplications).values({ ...normalized, serviceRecordId: data.serviceRecordId, orgId: this.orgId }).returning();
      // Pass 22 (C3.5): a material row added is ticket content written -
      // the stored service report, if any, is retired.
      await this.invalidateServiceReportTx(tx, pa.serviceRecordId);
      // Pass 21 (C3.4b): the ticket's set names every row's pests, this
      // route's row included - the ticket keeps its own picks and gains the
      // row's. Not audited: this pre-Phase-1 route never was.
      if (targetPestsOf(pa).length) {
        const [record] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, pa.serviceRecordId)));
        if (record) {
          const nextTargetPests = deriveStoredTargetPests(vocabulary.pests, record.targetPests, [pa]);
          if (!ticketFieldsEqual(nextTargetPests, record.targetPests)) {
            await tx.update(serviceRecords).set({ targetPests: nextTargetPests }).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, record.id)));
          }
        }
      }
      return pa;
    });
  }

  async getOrganization(): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, this.orgId));
    return org;
  }

  async updateOrganizationBranding(data: Partial<InsertOrganization>): Promise<Organization | undefined> {
    const [org] = await db
      .update(organizations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(organizations.id, this.orgId))
      .returning();
    return org;
  }

  async getInvoices(): Promise<Invoice[]> {
    return db.select().from(invoices).where(eq(invoices.orgId, this.orgId));
  }

  async getInvoicesByLocation(locationId: string): Promise<Invoice[]> {
    return db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.locationId, locationId)));
  }

  // D5: balances come from the ledger's stored rollups, not from a status
  // label. Issued invoices only - a DRAFT is not a receivable and a VOID owes
  // nothing - and the location's unapplied balance (confirmed payments and
  // issued credit memos with value left to apply) rides along so the location
  // switcher can say "Open $120 / $50 on account" rather than only one side.
  async getLocationBalancesByCustomer(customerId: string): Promise<LocationBalanceSummary[]> {
    const customerInvoices = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.customerId, customerId)));
    const balances = new Map<string, LocationBalanceSummary>();
    const summaryFor = (locationId: string) => {
      const current = balances.get(locationId) ?? {
        locationId,
        openBalanceCents: 0,
        totalInvoicedCents: 0,
        invoiceCount: 0,
        unappliedBalanceCents: 0,
      };
      balances.set(locationId, current);
      return current;
    };

    for (const invoice of customerInvoices) {
      if (!invoice.locationId || !isInvoiceIssued(invoice.status)) {
        continue;
      }

      const current = summaryFor(invoice.locationId);
      current.totalInvoicedCents += invoice.totalAmountCents;
      current.invoiceCount += 1;
      current.openBalanceCents += invoice.balanceDueCents;
    }

    const customerPayments = await db.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.customerId, customerId)));
    const customerCredits = await db.select().from(creditMemos).where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.customerId, customerId)));
    const sources = await this.collectUnappliedSourcesTx(db, customerPayments, customerCredits);
    for (const source of sources) {
      if (!paymentCountsAsPaid(source.status) && source.status !== "ISSUED") {
        continue;
      }
      summaryFor(source.locationId).unappliedBalanceCents += source.unappliedCents;
    }

    return Array.from(balances.values());
  }

  // Aging (PLAN_ROADMAP_V2.md C2.4, Pass 14; B20): derived from the ledger's
  // stored rollups at read time, never stored. The rows are the issued
  // invoices still carrying a balance - the balanceDueCents filter already
  // leaves a DRAFT or VOID out (a non-receivable holds 0, D5) and
  // shared/aging.ts checks the status again - plus the unapplied pool the
  // location switcher and the ledger panel already read
  // (collectUnappliedSourcesTx), placed at each source's location. The
  // bucketing (Current 0-30 / 31-60 / 61-90 / Over 90 UTC calendar days
  // since issuedAt), the rollup and the ordering live in shared/aging.ts so
  // the customer screen, the org-wide report and a scratchpad script agree.
  // Nothing is netted: money on account and pending money ride beside the
  // aged balance.
  private agingSourcesOf(
    sources: Array<UnappliedSource & { locationId: string }>,
    customerIdOf: (source: UnappliedSource) => string | undefined,
  ): AgingOnAccountInput[] {
    const inputs: AgingOnAccountInput[] = [];
    for (const source of sources) {
      const customerId = customerIdOf(source);
      if (!customerId) continue;
      inputs.push({ customerId, locationId: source.locationId, status: source.status, unappliedCents: source.unappliedCents });
    }
    return inputs;
  }

  async getCustomerAging(customerId: string): Promise<CustomerAging | undefined> {
    const [customer] = await db.select({ id: customers.id }).from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, customerId)));
    if (!customer) {
      return undefined;
    }
    const asOf = agingAsOf();
    const owed = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.orgId, this.orgId), eq(invoices.customerId, customerId), gt(invoices.balanceDueCents, 0)));
    const customerPayments = await db.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.customerId, customerId)));
    const customerCredits = await db.select().from(creditMemos).where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.customerId, customerId)));
    const sources = await this.collectUnappliedSourcesTx(db, customerPayments, customerCredits);
    const byLocation = summarizeAgingByLocation(owed, this.agingSourcesOf(sources, () => customerId), asOf);
    return { customerId, asOf, rollup: rollupAging(byLocation), locations: byLocation };
  }

  async getAgingReport(): Promise<AgingReport> {
    const asOf = agingAsOf();
    const owed = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), gt(invoices.balanceDueCents, 0)));
    const orgPayments = await db.select().from(payments).where(eq(payments.orgId, this.orgId));
    const orgCredits = await db.select().from(creditMemos).where(eq(creditMemos.orgId, this.orgId));
    const sources = await this.collectUnappliedSourcesTx(db, orgPayments, orgCredits);
    // A source's customer is the row it came from (a payment or credit memo
    // carries customerId beside locationId, D4) - the pool helper drops it.
    const customerByPaymentId = new Map(orgPayments.map((payment) => [payment.id, payment.customerId]));
    const customerByCreditId = new Map(orgCredits.map((memo) => [memo.id, memo.customerId]));
    const byLocation = summarizeAgingByLocation(
      owed,
      this.agingSourcesOf(sources, (source) => (source.kind === "payment" ? customerByPaymentId.get(source.id) : customerByCreditId.get(source.id))),
      asOf,
    );

    const locationIds = Array.from(new Set(byLocation.map((entry) => entry.locationId).filter((id): id is string => !!id)));
    const locationRows = locationIds.length
      ? await db
          .select({ id: locations.id, name: locations.name, address: locations.address, city: locations.city, state: locations.state, zip: locations.zip, isPrimary: locations.isPrimary })
          .from(locations)
          .where(and(eq(locations.orgId, this.orgId), inArray(locations.id, locationIds)))
      : [];
    const locationById = new Map(locationRows.map((row) => [row.id, row]));
    const customerIds = Array.from(new Set(byLocation.map((entry) => entry.customerId)));
    const customerRows = customerIds.length
      ? await db
          .select({ id: customers.id, firstName: customers.firstName, lastName: customers.lastName, companyName: customers.companyName })
          .from(customers)
          .where(and(eq(customers.orgId, this.orgId), inArray(customers.id, customerIds)))
      : [];
    const customerById = new Map(customerRows.map((row) => [row.id, row]));

    const grouped = new Map<string, AgingReportLocation[]>();
    for (const entry of byLocation) {
      const location = entry.locationId ? locationById.get(entry.locationId) : undefined;
      const row: AgingReportLocation = {
        ...entry,
        name: location?.name ?? null,
        address: location ? `${location.address}, ${location.city}, ${location.state} ${location.zip}` : null,
        isPrimary: location?.isPrimary ?? false,
      };
      const list = grouped.get(entry.customerId) ?? [];
      list.push(row);
      grouped.set(entry.customerId, list);
    }
    const customersOut: AgingReportCustomer[] = [];
    for (const [customerId, list] of Array.from(grouped.entries())) {
      const customer = customerById.get(customerId);
      list.sort((a, b) => (a.isPrimary !== b.isPrimary ? (a.isPrimary ? -1 : 1) : compareLocationAging(a, b)));
      customersOut.push({
        ...agingFiguresOf(rollupAging(list)),
        customerId,
        firstName: customer?.firstName ?? "",
        lastName: customer?.lastName ?? "",
        companyName: customer?.companyName ?? null,
        locations: list,
      });
    }
    customersOut.sort(
      (a, b) =>
        b.openBalanceCents - a.openBalanceCents
        || b.onAccountCents - a.onAccountCents
        || `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`),
    );
    return { asOf, totals: rollupAging(byLocation), customers: customersOut };
  }

  async getInvoice(id: string): Promise<Invoice | undefined> {
    const [inv] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)));
    return inv;
  }

  async getInvoiceLineItems(invoiceId: string): Promise<InvoiceLineItem[]> {
    return db.select().from(invoiceLineItems).where(and(eq(invoiceLineItems.orgId, this.orgId), eq(invoiceLineItems.invoiceId, invoiceId))).orderBy(asc(invoiceLineItems.sortOrder));
  }

  // The invoice modal's one read (PLAN_ROADMAP_V2.md Part D, Pass 11a). The
  // row, its lines with what the ticket behind each one knows (service type,
  // service date, ticket status), and the customer, location and visit it
  // belongs to. Composed from the reads that already exist - getInvoice for
  // the org scope (an id outside the org is undefined, the route's 404),
  // getInvoiceLineItems, getAppointment - because there is no
  // single-appointment route and this is where the modal gets the visit.
  // Reads only; every act on an invoice keeps its own route.
  async getInvoiceDetail(id: string): Promise<InvoiceDetail | undefined> {
    const invoice = await this.getInvoice(id);
    if (!invoice) {
      return undefined;
    }

    const [lines, customer, location, appointment] = await Promise.all([
      this.getInvoiceLineItems(id),
      this.getCustomer(invoice.customerId),
      invoice.locationId ? this.getLocation(invoice.locationId) : Promise.resolve(undefined),
      invoice.appointmentId ? this.getAppointment(invoice.appointmentId) : Promise.resolve(undefined),
    ]);

    const recordIds = lines.map((line) => line.serviceRecordId).filter((value): value is string => !!value);
    const serviceIds = lines.map((line) => line.serviceId).filter((value): value is string => !!value);
    const records = recordIds.length
      ? await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.id, recordIds)))
      : [];
    const lineServices = serviceIds.length
      ? await db.select().from(services).where(and(eq(services.orgId, this.orgId), inArray(services.id, serviceIds)))
      : [];
    const recordById = new Map(records.map((record) => [record.id, record]));
    const serviceById = new Map(lineServices.map((service) => [service.id, service]));

    // The ticket's service type when there is a ticket, else the service's:
    // a DRAFT line may have been priced from a service with no ticket yet.
    const serviceTypeIdForLine = (line: InvoiceLineItem): string | null => {
      const record = line.serviceRecordId ? recordById.get(line.serviceRecordId) : undefined;
      const service = line.serviceId ? serviceById.get(line.serviceId) : undefined;
      return record?.serviceTypeId ?? service?.serviceTypeId ?? null;
    };
    const serviceTypeIds = Array.from(new Set(lines.map(serviceTypeIdForLine).filter((value): value is string => !!value)));
    const lineServiceTypes = serviceTypeIds.length
      ? await db.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), inArray(serviceTypes.id, serviceTypeIds)))
      : [];
    const serviceTypeNameById = new Map(lineServiceTypes.map((serviceType) => [serviceType.id, serviceType.name]));

    // Who ran the visit: the appointment's technician, falling back to the
    // name a ticket recorded (a technician row may have been deactivated).
    let technicianLabel: string | null = null;
    if (appointment?.assignedTechnicianId) {
      technicianLabel = (await this.technicianProfileTx(db, appointment.assignedTechnicianId))?.displayName ?? null;
    }
    if (!technicianLabel) {
      technicianLabel = records.find((record) => record.technicianName)?.technicianName ?? null;
    }

    const customerName = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "";

    return {
      invoice,
      lines: lines.map((line) => {
        const record = line.serviceRecordId ? recordById.get(line.serviceRecordId) : undefined;
        const serviceTypeId = serviceTypeIdForLine(line);
        return {
          ...line,
          serviceTypeName: serviceTypeId ? serviceTypeNameById.get(serviceTypeId) ?? null : null,
          serviceDate: record?.serviceDate ?? null,
          ticketStatus: record?.ticketStatus ?? null,
        };
      }),
      customer: { id: invoice.customerId, label: customerName || customer?.companyName || "Customer" },
      location: location
        ? { id: location.id, name: location.name, address: location.address, city: location.city, state: location.state, zip: location.zip }
        : null,
      appointment: appointment
        ? { id: appointment.id, scheduledDate: appointment.scheduledDate, status: appointment.status, technicianLabel }
        : null,
    };
  }

  // Where one visit stands with invoicing (PLAN_ROADMAP_V2.md C2.1b, Pass
  // 11b): the Service Ticket Review modal's invoice badge, and its Generate
  // for the visit the finalize prompt's Later left un-invoiced. Composed from
  // the helpers generation and issue already read, so the badge can never
  // disagree with what Generate would do: getAppointmentBillingGroupTx for
  // the visit's active services and their tickets, findInvoiceForVisitTx for
  // the invoice through either anchor (a DRAFT counts - it holds the anchor
  // and Generate adopts it - a VOID one does not), and the issue path's own
  // finalized test (every active service has a billing-ready ticket).
  // Reads only; Generate keeps its route.
  async getAppointmentInvoiceStatus(appointmentId: string): Promise<AppointmentInvoiceStatus | undefined> {
    const group = await this.getAppointmentBillingGroupTx(db as any, appointmentId);
    if (!group) {
      return undefined;
    }

    const recordByServiceId = new Map(group.records.filter((record) => record.serviceId).map((record) => [record.serviceId!, record]));
    const unfinalizedServices = group.services.filter((service) => !recordByServiceId.get(service.id)?.readyForBilling);
    const [invoice, unfinalizedTickets] = await Promise.all([
      this.findInvoiceForVisitTx(db as any, appointmentId, group.records.map((record) => record.id)),
      this.describeUnfinalizedTicketsTx(db as any, unfinalizedServices, recordByServiceId),
    ]);

    return {
      appointmentId,
      invoice: invoice ?? null,
      finalized: unfinalizedServices.length === 0,
      unfinalizedTickets,
    };
  }

  // Eligibility is per visit as of D1, not per ticket: a record is ready when
  // its appointment has no non-void invoice yet AND every non-cancelled service
  // on that appointment is finalized. Partial finalization does not invoice
  // (D1, "generation timing"), so a half-finished visit is withheld here rather
  // than listed and then rejected by generation.
  //
  // Agreement-generated services are no longer excluded (they used to be, since
  // generation rejected them outright). They now ride along on the visit
  // invoice, at $0 when the nightly run bills their plan and at a real amount
  // when it does not - see resolveServiceLineBillingTx, which owns that
  // decision. Listing them here is what makes a COD agreement's visits billable
  // at all; excluding them was why that work was never invoiced.
  async getServiceRecordsReadyForBilling(): Promise<ServiceRecord[]> {
    const readyRecords = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.readyForBilling, true)));
    // Issued invoices only. A DRAFT (D3) holds the visit's anchor so generation
    // adopts it, but the visit is still "ready to bill" - listing it is what
    // lets the office issue the draft from the same Generate action.
    const alreadyInvoiced = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), notInArray(invoices.status, ["VOID", "DRAFT"])));
    const invoicedServiceRecordIds = new Set(alreadyInvoiced.map((invoice) => invoice.serviceRecordId).filter((id): id is string => !!id));
    const invoicedAppointmentIds = new Set(alreadyInvoiced.map((invoice) => invoice.appointmentId).filter((id): id is string => !!id));

    // Pre-D1 invoices anchor on a service record even when that record sits on
    // an appointment. Such an invoice still covers the visit, so it blocks the
    // appointment too - otherwise the visit would look uninvoiced and generation
    // would issue a second invoice for the same work.
    for (const record of readyRecords) {
      if (record.appointmentId && invoicedServiceRecordIds.has(record.id)) {
        invoicedAppointmentIds.add(record.appointmentId);
      }
    }

    const uninvoiced = readyRecords.filter(
      (record) => !invoicedServiceRecordIds.has(record.id) && !(record.appointmentId && invoicedAppointmentIds.has(record.appointmentId)),
    );

    const appointmentIds = Array.from(new Set(uninvoiced.map((record) => record.appointmentId).filter((id): id is string => !!id)));
    if (!appointmentIds.length) {
      return uninvoiced;
    }

    const billingReadyServiceIds = new Set(readyRecords.map((record) => record.serviceId).filter((id): id is string => !!id));
    const appointmentRows = await db.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), inArray(appointments.id, appointmentIds)));

    const fullyFinalizedAppointmentIds = new Set<string>();
    for (const appointment of appointmentRows) {
      const linkedServices = await this.getLinkedServicesForAppointmentTx(db as any, appointment.id, appointment.serviceId);
      // No `length > 0` guard: an appointment with nothing active left on it is
      // orphaned, not half-finished. That happens when the visit is cancelled or
      // rescheduled after a ticket was finalized - dispositionAppointment (Pass 27)
      // detaches every active linked service (appointmentId: null) - and withholding
      // the finalized ticket would strand completed, billable work with no way
      // to invoice it from the UI. Generation treats the same case as billable
      // (its unfinalized check is vacuously satisfied), so eligibility has to
      // agree or the two disagree about the same record.
      const activeServices = linkedServices.filter((service) => service.status !== "CANCELLED");
      if (activeServices.every((service) => billingReadyServiceIds.has(service.id))) {
        fullyFinalizedAppointmentIds.add(appointment.id);
      }
    }

    return uninvoiced.filter((record) => !record.appointmentId || fullyFinalizedAppointmentIds.has(record.appointmentId));
  }

  // Same eligibility rule as getServiceRecordsReadyForBilling, narrowed to a
  // date range - the shared basis for both the batch-invoicing preview and
  // the actual generate step, so a record shown in preview is guaranteed to
  // still be eligible when generate runs moments later (unless someone
  // else invoiced it in between, which generateInvoiceFromServiceRecord's
  // own idempotency check still catches).
  // The batch's slice of the ready-to-bill list: tickets whose POSTING day -
  // postedAt, falling back to serviceDate, as a UTC calendar day - lands
  // inside the window (which is why the dialog says "posted between"), and,
  // when a technician is named (Pass 13), only that technician's tickets
  // (service_records.technicianId, the ticket's own stamp).
  async getServiceRecordsReadyForBillingInRange(filters: BatchInvoiceFilters): Promise<ServiceRecord[]> {
    const eligible = await this.getServiceRecordsReadyForBilling();
    return eligible.filter((record) => {
      if (filters.technicianId && record.technicianId !== filters.technicianId) return false;
      const dateOnly = new Date(record.postedAt ?? record.serviceDate).toISOString().slice(0, 10);
      return dateOnly >= filters.dateFrom && dateOnly <= filters.dateTo;
    });
  }

  // What the batch-invoicing dialog lists, with each ticket's billing resolved
  // SERVER-SIDE through the same resolveServiceLineBillingTx that generation
  // uses. The client must not re-derive coverage from `agreementId`: that is
  // the drift isScheduleBilledPlan exists to prevent, and a preview that says
  // "covered, $0" for a COD agreement ticket that then bills a real amount is
  // exactly the bug this pass fixed on the server.
  //
  // Since Pass 13 the preview also carries the down payments the visit
  // invoices will bill (Pass 11d's INITIAL_CHARGE line, which rides the
  // agreement's first invoiced visit): per visit, the agreements behind EVERY
  // finalized ticket on it - not only the tickets inside the window or the
  // technician filter, because generation bills the whole visit - are run
  // through resolvePendingInitialChargesTx, read-only (no lock). A deposit is
  // listed once, on the first visit in the batch that would carry it, since
  // generate attaches the event to that invoice and the next visit finds it
  // live. Before this the preview's per-ticket amounts were silent about a
  // deposit that generate then billed.
  async getBatchInvoicePreviewForDateRange(filters: BatchInvoiceFilters): Promise<BatchInvoicePreview> {
    const eligible = await this.getServiceRecordsReadyForBillingInRange(filters);
    if (!eligible.length) {
      return { tickets: [], charges: [] };
    }

    // The whole visit for every listed ticket, the way batchGenerate groups it.
    const allEligible = await this.getServiceRecordsReadyForBilling();
    const listedAppointmentIds = new Set(eligible.map((record) => record.appointmentId).filter((id): id is string => !!id));
    const visitRecords = allEligible.filter((record) => record.appointmentId && listedAppointmentIds.has(record.appointmentId));
    const recordsInPlay = new Map<string, ServiceRecord>();
    for (const record of [...eligible, ...visitRecords]) {
      recordsInPlay.set(record.id, record);
    }

    const serviceIds = Array.from(recordsInPlay.values(), (record) => record.serviceId).filter((id): id is string => !!id);
    const eligibleServices = serviceIds.length
      ? await db.select().from(services).where(and(eq(services.orgId, this.orgId), inArray(services.id, serviceIds)))
      : [];
    const serviceById = new Map(eligibleServices.map((service) => [service.id, service]));
    const agreementContextById = await this.resolveAgreementBillingContextTx(
      db as any,
      eligibleServices.map((service) => service.agreementId).filter((id): id is string => !!id),
    );

    const tickets: BatchInvoicePreviewTicket[] = [];
    for (const record of eligible) {
      const service = record.serviceId ? serviceById.get(record.serviceId) : undefined;
      try {
        const billing = await this.resolveServiceLineBillingTx({
          service,
          agreementContext: service?.agreementId ? agreementContextById.get(service.agreementId) : undefined,
        });
        tickets.push({ ...record, billingLineType: billing.lineType, billableAmountCents: billing.amountCents, billingNote: billing.coverageNote });
      } catch (err: any) {
        // Preview must show the ticket that will fail, not hide it - generate
        // would report the same reason as a skip.
        tickets.push({ ...record, billingLineType: null, billableAmountCents: null, billingNote: err?.message ?? "Cannot be billed" });
      }
    }

    // Visits in the listed tickets' order - generate's order - each with its
    // finalized tickets (the whole visit, as generate bills it) and the
    // agreements behind them.
    const visits = new Map<string, { appointmentId: string | null; serviceRecordId: string | null; locationId: string | null; members: ServiceRecord[]; agreementIds: Set<string> }>();
    for (const record of eligible) {
      const key = record.appointmentId ? `appointment:${record.appointmentId}` : `serviceRecord:${record.id}`;
      if (visits.has(key)) continue;
      const members = record.appointmentId ? Array.from(recordsInPlay.values()).filter((candidate) => candidate.appointmentId === record.appointmentId) : [record];
      const agreementIds = new Set<string>();
      for (const member of members) {
        const service = member.serviceId ? serviceById.get(member.serviceId) : undefined;
        if (service?.agreementId) agreementIds.add(service.agreementId);
      }
      visits.set(key, {
        appointmentId: record.appointmentId ?? null,
        serviceRecordId: record.appointmentId ? null : record.id,
        locationId: record.locationId ?? null,
        members,
        agreementIds,
      });
    }

    const locationIds = Array.from(new Set(Array.from(visits.values(), (visit) => visit.locationId).filter((id): id is string => !!id)));
    const locationRows = locationIds.length
      ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), inArray(locations.id, locationIds)))
      : [];
    const accountIdByLocationId = new Map(locationRows.map((location) => [location.id, location.accountId ?? null]));

    // Pass 23 (C3.6): the service type names the surcharge descriptions carry.
    const surchargeTypeIds = Array.from(new Set(
      Array.from(recordsInPlay.values())
        .filter((record) => surchargeOf(record).surchargeCents != null)
        .map((record) => record.serviceTypeId)
        .filter((id): id is string => !!id),
    ));
    const surchargeTypeRows = surchargeTypeIds.length
      ? await db.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), inArray(serviceTypes.id, surchargeTypeIds)))
      : [];
    const serviceTypeNameById = new Map(surchargeTypeRows.map((row) => [row.id, row.name]));

    const charges: BatchInvoicePreviewCharge[] = [];
    const chargedAgreementIds = new Set<string>();
    for (const visit of Array.from(visits.values())) {
      const accountId = visit.locationId ? accountIdByLocationId.get(visit.locationId) ?? null : null;

      // Pass 23 (C3.6): each finalized ticket's field surcharge - the
      // SURCHARGE line generate appends beside its service line, taxed the
      // same way - listed on its visit, in ticket order.
      for (const member of visit.members) {
        const surcharge = surchargeOf(member);
        if (surcharge.surchargeCents == null) continue;
        const taxDecision = await this.resolveTaxDecision(db as any, {
          accountId,
          locationId: member.locationId ?? null,
          serviceTypeId: member.serviceTypeId ?? null,
          amountCents: surcharge.surchargeCents,
        });
        charges.push({
          kind: "SURCHARGE",
          appointmentId: visit.appointmentId,
          serviceRecordId: visit.serviceRecordId,
          agreementId: null,
          agreementName: null,
          ticketServiceRecordId: member.id,
          description: surchargeLineDescription(
            surcharge.surchargeLabel ?? DEFAULT_SURCHARGE_LABEL,
            serviceTypeNameById.get(member.serviceTypeId ?? "") ?? "Service",
            new Date(member.serviceDate).toLocaleDateString(),
          ),
          amountCents: surcharge.surchargeCents,
          taxCents: taxDecision.taxCents,
        });
      }

      const candidates = Array.from(visit.agreementIds)
        .filter((agreementId) => !chargedAgreementIds.has(agreementId))
        .map((agreementId) => agreementContextById.get(agreementId)?.agreement)
        .filter((agreement): agreement is Agreement => !!agreement);
      if (!candidates.length) continue;
      const pending = await this.resolvePendingInitialChargesTx(db, { agreements: candidates, accountId });
      for (const charge of pending) {
        chargedAgreementIds.add(charge.agreement.id);
        charges.push({
          kind: "INITIAL_CHARGE",
          appointmentId: visit.appointmentId,
          serviceRecordId: visit.serviceRecordId,
          agreementId: charge.agreement.id,
          agreementName: charge.agreement.agreementName,
          ticketServiceRecordId: null,
          description: charge.description,
          amountCents: charge.amountCents,
          taxCents: charge.taxDecision.taxCents,
        });
      }
    }

    return { tickets, charges };
  }

  // PLAN_BILLING_V1_1.md D6 - what the field sees about money on a visit:
  // Price / COA applied / Due today per service, BILLABLE vs PRODUCTION, and
  // the sum of due-today amounts for appointment details. Read-only.
  //
  // Two sources, never mixed. Once the visit's invoice is ISSUED its lines
  // and applications are the facts, allotted to services in invoice order so
  // the per-service figures sum to the invoice's. Before that (no invoice, or
  // a DRAFT) every service is priced through resolveServiceLineBillingTx and
  // the tax engine - the same calls generation will make - and "COA" is what
  // the location's unapplied pool could cover at invoicing, in D4's order.
  // The client renders this and derives nothing from agreementId itself; a
  // client-side guess is how a ticket says "covered" for COD agreement work.
  //
  // COA is payment application. Nothing here touches a price: priceCents is
  // the line amount, and the COA figures only reduce what is left to collect.
  //
  // Pass 19 (C3.3): `draft` is the price typed on the technician's ticket
  // and not yet posted. It reaches resolveServiceLineBillingTx as the
  // Service's priceCents and nothing else changes - the same branches (COD,
  // a plan the nightly run does not bill, a covered plan that stays $0
  // whatever is stamped) and the same tax call price it, so there is no
  // second pricing path and nothing is written. It is subject to the post's
  // rule: an agreement-generated service is re-priced only for a role that
  // may stamp it (ADJUST_PRICE_AGREEMENT), and a draft the role may not apply
  // is IGNORED, not refused - the figures preview what Post will produce, and
  // completeService ignores that price too. An issued invoice's figures are
  // the invoice's and are never re-priced. `draft` on the result says which.
  async getVisitBillingSummary(appointmentId: string, draft?: VisitBillingDraftInput | null): Promise<VisitBillingSummary | undefined> {
    const group = await this.getAppointmentBillingGroupTx(db as any, appointmentId);
    if (!group) {
      return undefined;
    }
    const { appointment, services: visitServices, records } = group;
    const recordByServiceId = new Map(records.filter((record) => record.serviceId).map((record) => [record.serviceId!, record]));
    const serviceTypeIds = Array.from(new Set(visitServices.map((service) => service.serviceTypeId).filter((id): id is string => !!id)));
    const serviceTypeRows = serviceTypeIds.length
      ? await db.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), inArray(serviceTypes.id, serviceTypeIds)))
      : [];
    const serviceTypeNameById = new Map(serviceTypeRows.map((serviceType) => [serviceType.id, serviceType.name]));
    const locationId = appointment.locationId ?? null;

    const invoice = await this.findInvoiceForVisitTx(db as any, appointment.id, records.map((record) => record.id));
    const invoiced = !!invoice && isInvoiceIssued(invoice.status);

    let draftEcho: VisitBillingDraft | null = null;
    if (draft) {
      const draftService = visitServices.find((service) => service.id === draft.serviceId);
      if (!draftService) {
        throw new VisitBillingDraftError(400, "DRAFT_SERVICE_NOT_ON_VISIT", "That service is not on this visit's billing, so its draft price cannot be priced here.");
      }
      const isAgreementGeneratedService = !!draftService.agreementId || draftService.source === "AGREEMENT_GENERATED";
      const mayReprice = !isAgreementGeneratedService || can(draft.actorRole, PERMISSIONS.ADJUST_PRICE_AGREEMENT);
      const invoicedNote = invoice && invoiced
        ? `The visit is invoiced (${invoice.invoiceNumber}): the figures are the invoice's, and a price difference is a correction on the invoice.`
        : null;
      const lockedNote = `Agreement price is locked - ${rolesWithPermission(PERMISSIONS.ADJUST_PRICE_AGREEMENT).join(" or ")} may re-price it; the stored figures stand.`;
      // Pass 23 (C3.6): the surcharge half under the post's own gate, so the
      // figures preview exactly what Post will accept or refuse.
      const surchargeRefusal = draft.surchargeCents === undefined || invoicedNote
        ? null
        : await this.resolveFieldSurchargeGateTx(db as any, { actorRole: draft.actorRole, service: draftService, adding: draft.surchargeCents > 0 });
      draftEcho = {
        serviceId: draft.serviceId,
        priceCents: draft.priceCents ?? null,
        applied: draft.priceCents !== undefined && !invoicedNote && mayReprice,
        note: draft.priceCents === undefined ? null : invoicedNote ?? (mayReprice ? null : lockedNote),
        surchargeCents: draft.surchargeCents ?? null,
        surchargeApplied: draft.surchargeCents !== undefined && !invoicedNote && !surchargeRefusal,
        surchargeNote: draft.surchargeCents === undefined ? null : invoicedNote ?? surchargeRefusal?.message ?? null,
      };
    }

    const baseLine = (service: Service): Pick<VisitServiceBilling, "serviceId" | "serviceRecordId" | "serviceTypeName" | "agreementId"> => ({
      serviceId: service.id,
      serviceRecordId: recordByServiceId.get(service.id)?.id ?? null,
      serviceTypeName: serviceTypeNameById.get(service.serviceTypeId ?? "") ?? "Service",
      agreementId: service.agreementId ?? null,
    });
    const unresolved = (service: Service, note: string): VisitServiceBilling => ({
      ...baseLine(service),
      designation: "BILLABLE",
      priceCents: null,
      taxCents: 0,
      coaAppliedCents: 0,
      coaAvailableCents: 0,
      dueTodayCents: null,
      note,
    });

    const lines: VisitServiceBilling[] = [];
    const charges: VisitChargeBilling[] = [];
    let coaPendingCents = 0;

    if (invoice && invoiced) {
      const lineItems = await db
        .select()
        .from(invoiceLineItems)
        .where(and(eq(invoiceLineItems.orgId, this.orgId), eq(invoiceLineItems.invoiceId, invoice.id)))
        .orderBy(asc(invoiceLineItems.sortOrder));
      const sums = await this.sumInvoiceApplicationsTx(db as unknown as DbTransaction, invoice.id);
      coaPendingCents = sums.pendingCents;

      // Applications are against the invoice, not a line. Allot them in line
      // order across EVERY line (so the sum still equals the invoice's) and
      // then read each service's line; a pending payment counts here because
      // a check the office has not cleared is still not money to collect twice.
      let remainingAppliedCents = sums.allCents;
      const appliedByLineId = new Map<string, number>();
      for (const line of lineItems) {
        const grossCents = line.amountCents + line.taxCents;
        const take = Math.max(Math.min(grossCents, remainingAppliedCents), 0);
        appliedByLineId.set(line.id, take);
        remainingAppliedCents -= take;
      }

      for (const service of visitServices) {
        const record = recordByServiceId.get(service.id);
        // The service's own line - a SURCHARGE line carries the same ids and
        // is paired below.
        const line = lineItems.find((item) => item.lineType !== "SURCHARGE" && item.serviceId === service.id)
          ?? (record ? lineItems.find((item) => item.lineType !== "SURCHARGE" && item.serviceRecordId === record.id) : undefined);
        if (!line) {
          // A service that joined the visit after it was invoiced (its ticket
          // is FLAGGED_FOR_REVIEW, Pass 4). Its price is unknown here, not $0.
          lines.push(unresolved(service, `Not on invoice ${invoice.invoiceNumber} - flagged for office review`));
          continue;
        }
        const appliedCents = appliedByLineId.get(line.id) ?? 0;
        const noteMatch = /\(([^()]*)\)\s*$/.exec(line.description);
        lines.push({
          ...baseLine(service),
          designation: line.lineType === "AGREEMENT_COVERED" ? "PRODUCTION" : "BILLABLE",
          priceCents: line.amountCents,
          taxCents: line.taxCents,
          coaAppliedCents: appliedCents,
          coaAvailableCents: 0,
          dueTodayCents: Math.max(line.amountCents + line.taxCents - appliedCents, 0),
          note: noteMatch?.[1] ?? null,
        });
      }

      // Pass 23 (C3.6): each ticket's SURCHARGE line, paired with its service
      // by the ids the line carries, in line order.
      for (const line of lineItems.filter((item) => item.lineType === "SURCHARGE")) {
        const service = visitServices.find((candidate) => candidate.id === line.serviceId)
          ?? visitServices.find((candidate) => !!line.serviceRecordId && recordByServiceId.get(candidate.id)?.id === line.serviceRecordId);
        const record = line.serviceRecordId ? records.find((candidate) => candidate.id === line.serviceRecordId) : undefined;
        const appliedCents = appliedByLineId.get(line.id) ?? 0;
        charges.push({
          kind: "SURCHARGE",
          serviceId: service?.id ?? line.serviceId ?? "",
          serviceRecordId: line.serviceRecordId ?? null,
          serviceTypeName: service ? baseLine(service).serviceTypeName : "Service",
          label: surchargeOf(record).surchargeLabel ?? line.description.split(" - ")[0],
          description: line.description,
          collectedBy: null,
          priceCents: line.amountCents,
          taxCents: line.taxCents,
          coaAppliedCents: appliedCents,
          coaAvailableCents: 0,
          dueTodayCents: Math.max(line.amountCents + line.taxCents - appliedCents, 0),
        });
      }

      // The down payment that rode this invoice (Pass 11d): its INITIAL_CHARGE
      // line, paired with its agreement through the INITIAL_CHARGE event the
      // issuing path attached, so the field can say whose deposit it is and
      // who may collect it. Lines and events are both in insertion order.
      const chargeLines = lineItems.filter((line) => line.lineType === "INITIAL_CHARGE");
      if (chargeLines.length) {
        const chargeEvents = await db
          .select()
          .from(billingEvents)
          .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.invoiceId, invoice.id), eq(billingEvents.source, "INITIAL_CHARGE")))
          .orderBy(asc(billingEvents.createdAt));
        const chargeAgreementIds = chargeEvents.map((event) => event.agreementId);
        const chargeAgreements = chargeAgreementIds.length
          ? await db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), inArray(agreements.id, chargeAgreementIds)))
          : [];
        const chargeAgreementById = new Map(chargeAgreements.map((agreement) => [agreement.id, agreement]));
        chargeLines.forEach((line, index) => {
          const event = chargeEvents[index];
          const agreement = event ? chargeAgreementById.get(event.agreementId) : undefined;
          const appliedCents = appliedByLineId.get(line.id) ?? 0;
          charges.push({
            kind: "INITIAL_CHARGE",
            agreementId: agreement?.id ?? event?.agreementId ?? "",
            agreementName: agreement?.agreementName ?? line.description.replace(/^[^-]*-\s*/, ""),
            description: line.description,
            collectedBy: agreement?.initialChargeCollectedBy ?? null,
            priceCents: line.amountCents,
            taxCents: line.taxCents,
            coaAppliedCents: appliedCents,
            coaAvailableCents: 0,
            dueTodayCents: Math.max(line.amountCents + line.taxCents - appliedCents, 0),
          });
        });
      }
    } else {
      const agreementIds = visitServices.map((service) => service.agreementId).filter((id): id is string => !!id);
      const agreementContextById = await this.resolveAgreementBillingContextTx(db as any, agreementIds);
      const [location] = locationId
        ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)))
        : [undefined];
      const accountId = location?.accountId ?? null;

      for (const service of visitServices) {
        const record = recordByServiceId.get(service.id);
        // The draft price (Pass 19) is the Service's price for this pricing
        // and nothing more; the resolver decides what it means.
        const pricedService = draftEcho?.applied && service.id === draftEcho.serviceId
          ? { ...service, priceCents: draftEcho.priceCents }
          : service;
        try {
          const billing = await this.resolveServiceLineBillingTx({
            service: pricedService,
            agreementContext: service.agreementId ? agreementContextById.get(service.agreementId) : undefined,
          });
          const taxCents = billing.lineType === "AGREEMENT_COVERED"
            ? 0
            : (await this.resolveTaxDecision(db as any, {
              accountId,
              locationId: record?.locationId ?? service.locationId ?? locationId,
              serviceTypeId: record?.serviceTypeId ?? service.serviceTypeId ?? null,
              amountCents: billing.amountCents,
            })).taxCents;
          lines.push({
            ...baseLine(service),
            designation: billing.lineType === "AGREEMENT_COVERED" ? "PRODUCTION" : "BILLABLE",
            priceCents: billing.amountCents,
            taxCents,
            coaAppliedCents: 0,
            coaAvailableCents: 0,
            dueTodayCents: billing.amountCents + taxCents,
            note: billing.coverageNote,
          });
        } catch (err: any) {
          // Show the service that generation will refuse, with its reason,
          // rather than a $0 the technician would read as "nothing to collect".
          lines.push(unresolved(service, err?.message ?? "Cannot be billed"));
        }

        // Pass 23 (C3.6): the ticket's field surcharge - the dialog's unposted
        // one when the draft carries it and the gate allows (0 previews its
        // removal), else the record's - priced as the SURCHARGE line the
        // invoice will carry, taxed as the service line is, BILLABLE even when
        // the service itself is covered. Independent of the service line: a
        // service that cannot be priced can still carry one.
        const draftSurcharge = draftEcho?.surchargeApplied && service.id === draftEcho.serviceId ? draftEcho.surchargeCents : null;
        const storedSurcharge = surchargeOf(record);
        const surchargeCents = draftSurcharge ?? storedSurcharge.surchargeCents;
        if (surchargeCents != null && surchargeCents > 0) {
          const label = storedSurcharge.surchargeLabel ?? DEFAULT_SURCHARGE_LABEL;
          const serviceTypeName = baseLine(service).serviceTypeName;
          const serviceDate = record ? new Date(record.serviceDate) : new Date(appointment.scheduledDate);
          const surchargeTax = (await this.resolveTaxDecision(db as any, {
            accountId,
            locationId: record?.locationId ?? service.locationId ?? locationId,
            serviceTypeId: record?.serviceTypeId ?? service.serviceTypeId ?? null,
            amountCents: surchargeCents,
          })).taxCents;
          charges.push({
            kind: "SURCHARGE",
            serviceId: service.id,
            serviceRecordId: record?.id ?? null,
            serviceTypeName,
            label,
            description: surchargeLineDescription(label, serviceTypeName, serviceDate.toLocaleDateString()),
            collectedBy: null,
            priceCents: surchargeCents,
            taxCents: surchargeTax,
            coaAppliedCents: 0,
            coaAvailableCents: 0,
            dueTodayCents: surchargeCents + surchargeTax,
          });
        }
      }

      // A draft handed to the resolver on a covered visit stays $0 (the
      // resolver's rule, as at Post): say so rather than let "applied" read
      // as "billed".
      if (draftEcho?.applied) {
        const draftLine = lines.find((line) => line.serviceId === draftEcho?.serviceId);
        if (draftLine?.designation === "PRODUCTION") {
          draftEcho = { ...draftEcho, note: "Covered by agreement: the price is recorded at Post, but this visit bills $0 for the service." };
        }
      }

      // The down payment this visit's invoice will carry (Pass 11d): the same
      // resolver generation reads, so the figures here are what the invoice
      // will say. After the service lines, as the invoice orders them.
      for (const pending of await this.resolvePendingInitialChargesTx(db, {
        agreements: Array.from(agreementContextById.values(), (context) => context.agreement),
        accountId,
      })) {
        charges.push({
          kind: "INITIAL_CHARGE",
          agreementId: pending.agreement.id,
          agreementName: pending.agreement.agreementName,
          description: pending.description,
          collectedBy: pending.agreement.initialChargeCollectedBy ?? null,
          priceCents: pending.amountCents,
          taxCents: pending.taxDecision.taxCents,
          coaAppliedCents: 0,
          coaAvailableCents: 0,
          dueTodayCents: pending.amountCents + pending.taxDecision.taxCents,
        });
      }

      // What the location already holds that this visit could draw on when it
      // is invoiced - D4's order, D4's eligibility (money designated to another
      // agreement is never offered), capped at what the visit would owe. The
      // services draw first, then the down payment: invoice line order.
      if (locationId) {
        const { eligible } = await this.orderSourcesForAgreementsTx(db, locationId, new Set(agreementIds), appointment.id);
        let poolCents = eligible.reduce((sum, source) => sum + source.unappliedCents, 0);
        for (const line of [...lines, ...charges]) {
          if (line.priceCents == null || poolCents <= 0) continue;
          const grossCents = line.priceCents + line.taxCents;
          const take = Math.min(grossCents, poolCents);
          line.coaAvailableCents = take;
          line.dueTodayCents = grossCents - take;
          poolCents -= take;
        }
      }
    }

    const totals = [...lines, ...charges].reduce(
      (acc, line) => ({
        priceCents: acc.priceCents + (line.priceCents ?? 0),
        taxCents: acc.taxCents + line.taxCents,
        coaAppliedCents: acc.coaAppliedCents + line.coaAppliedCents,
        coaPendingCents,
        coaAvailableCents: acc.coaAvailableCents + line.coaAvailableCents,
        dueTodayCents: acc.dueTodayCents + (line.dueTodayCents ?? 0),
        unresolvedCount: acc.unresolvedCount + (line.priceCents == null ? 1 : 0),
      }),
      { priceCents: 0, taxCents: 0, coaAppliedCents: 0, coaPendingCents, coaAvailableCents: 0, dueTodayCents: 0, unresolvedCount: 0 },
    );

    return {
      appointmentId: appointment.id,
      locationId,
      invoice: invoice
        ? {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          totalAmountCents: invoice.totalAmountCents,
          amountPaidCents: invoice.amountPaidCents,
          balanceDueCents: invoice.balanceDueCents,
        }
        : null,
      invoiced,
      draft: draftEcho,
      services: lines,
      charges,
      totals,
    };
  }

  // Idempotent by construction (PLAN_BILLING_V1.md §1.6.1): reuses
  // generateInvoiceFromServiceRecord's own pre-check + unique-index catch
  // for every anchor, so running this twice over the same date range
  // produces zero duplicate invoices - the second run simply finds nothing
  // left in getServiceRecordsReadyForBillingInRange to generate. One
  // visit's failure doesn't abort the batch; it's collected in `skipped`
  // with the reason so the office can see exactly what needs attention.
  // The technician filter (Pass 13) picks which VISITS are in the batch -
  // those with a ticket of that technician's posted in the window; a visit,
  // once in, bills every finalized ticket on it, whoever posted them, exactly
  // as the range boundary below is handled.
  async batchGenerateInvoicesForDateRange(filters: BatchInvoiceFilters, actor?: AuditActor | null): Promise<BatchGenerateResult> {
    const eligible = await this.getServiceRecordsReadyForBillingInRange(filters);

    // Group by billing anchor before looping (§2.3). Idempotency would stop the
    // second call for a shared appointment from duplicating anything, but it
    // would still be a wasted round-trip reported as a skip, and "1 invoiced,
    // 1 skipped" reads like a failure for what is one clean visit invoice.
    // Grouped from the FULL eligible set, not just the in-range slice: a visit
    // straddling the range boundary (two tickets posted either side of
    // midnight) is still one appointment, and generation bills every finalized
    // ticket on it regardless of the range. Grouping only the in-range records
    // would promise the office one ticket and hand them an invoice covering
    // two.
    const allEligible = await this.getServiceRecordsReadyForBilling();
    const eligibleByAppointmentId = new Map<string, ServiceRecord[]>();
    for (const record of allEligible) {
      if (!record.appointmentId) continue;
      const siblings = eligibleByAppointmentId.get(record.appointmentId) ?? [];
      siblings.push(record);
      eligibleByAppointmentId.set(record.appointmentId, siblings);
    }

    const groups = new Map<string, { appointmentId: string | null; records: ServiceRecord[] }>();
    for (const record of eligible) {
      const key = record.appointmentId ? `appointment:${record.appointmentId}` : `serviceRecord:${record.id}`;
      if (groups.has(key)) continue;
      groups.set(key, {
        appointmentId: record.appointmentId ?? null,
        records: record.appointmentId ? eligibleByAppointmentId.get(record.appointmentId) ?? [record] : [record],
      });
    }

    // Counted from the groups, so it matches what actually gets invoiced when a
    // visit reaches past the range boundary rather than under-reporting it.
    const totalEligible = Array.from(groups.values()).reduce((sum, group) => sum + group.records.length, 0);
    const result: BatchGenerateResult = { totalEligible, totalVisits: groups.size, invoiced: [], skipped: [], totalAmountCents: 0 };

    for (const group of Array.from(groups.values())) {
      const serviceRecordIds = group.records.map((record) => record.id);
      try {
        const invoice = await this.generateInvoiceFromServiceRecord(group.records[0].id, actor);
        result.invoiced.push({
          appointmentId: group.appointmentId,
          serviceRecordIds,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          totalAmountCents: invoice.totalAmountCents,
        });
        result.totalAmountCents += invoice.totalAmountCents;
      } catch (err: any) {
        result.skipped.push({ appointmentId: group.appointmentId, serviceRecordIds, reason: err?.message ?? "Unknown error" });
      }
    }

    return result;
  }

  // The MANUAL Sent stamp - "Mark as sent without emailing" since Pass 46
  // (C6.3), for an invoice delivered on paper or by hand; an email stamps
  // the invoice itself when the vendor accepts it (runSendEmailJob). It pins
  // the document: the stored PDF is created here if no request has rendered
  // it yet, so "what you sent is what you can always re-produce"
  // (PLAN_BILLING_V1.md §1.7) holds from the moment the invoice is marked
  // sent. Already sent (sentAt set) stays as it was; the stamp is never
  // moved. Pass 46: a stamp that lands writes `invoice_marked_sent` on the
  // invoice's History (before it, the stamp left no trace).
  async batchSendInvoices(invoiceIds: string[], actor?: AuditActor | null): Promise<Invoice[]> {
    const sent: Invoice[] = [];
    for (const id of invoiceIds) {
      const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)));
      // A DRAFT is not a bill yet (D3); sending one would tell the customer
      // they owe a number that issue may still change.
      if (!invoice || !isInvoiceIssued(invoice.status)) {
        continue;
      }

      // Before the stamp, so a render failure leaves the invoice unsent
      // rather than sent with nothing to reproduce.
      await this.getOrCreateInvoiceDocument(invoice.id);

      const updated = await db.transaction(async (tx) => {
        const locked = await this.lockInvoiceTx(tx, id);
        if (!locked || !isInvoiceIssued(locked.status)) {
          return undefined;
        }
        if (locked.sentAt) {
          return locked;
        }
        const [stamped] = await tx
          .update(invoices)
          .set({ sentAt: new Date() })
          .where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)))
          .returning();
        await this.recordAuditLogTx(tx, {
          entityType: "invoice",
          entityId: id,
          action: "invoice_marked_sent",
          actor,
          after: { invoiceNumber: stamped.invoiceNumber, sentAt: stamped.sentAt },
        });
        return stamped;
      });
      if (updated) {
        sent.push(updated);
      }
    }

    return sent;
  }

  // Atomic per-org counter: the first call for an org takes the plain
  // insert path (nextNumber = 1); every call after that hits the conflict
  // and increments in the same statement. No separate SELECT ... FOR UPDATE
  // needed - the upsert itself is the lock.
  private async getNextInvoiceNumber(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]): Promise<string> {
    const [counter] = await tx
      .insert(invoiceCounters)
      .values({ orgId: this.orgId, nextNumber: 1 })
      .onConflictDoUpdate({
        target: invoiceCounters.orgId,
        set: { nextNumber: sql`${invoiceCounters.nextNumber} + 1` },
      })
      .returning();

    return `INV-${String(counter.nextNumber).padStart(6, "0")}`;
  }

  // Preserves the existing manual/ad-hoc invoice path (not tied to a
  // Service Record) as an ADJUSTMENT line item, per PLAN_BILLING_V1.md
  // §1.3's line-type taxonomy. Issued directly (no DRAFT), so it is an
  // "invoice issue" in D7's sense and writes invoice_issued like the other
  // issuing paths - it was the one that did not until Pass 10.
  async createManualInvoice(input: CreateManualInvoiceInput): Promise<Invoice> {
    if (!input.locationId) {
      throw new Error("A manual invoice must be billed to a location");
    }

    return db.transaction(async (tx) => {
      // The location is the customer record (canon rule 1), so the invoice
      // must land on one of this customer's locations - never on another
      // customer's, and never on none.
      const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      if (!location) {
        throw new Error("Location not found");
      }
      if (location.customerId !== input.customerId) {
        throw new Error("The location belongs to a different customer");
      }

      const taxCents = input.taxCents ?? 0;
      const totalAmountCents = input.amountCents + taxCents;
      const invoiceNumber = await this.getNextInvoiceNumber(tx);
      // The parties and profile terms are frozen here like on every other
      // issuing path (Pass 11c). The office may type its own due date; left
      // blank, the location's billing terms decide it (Pass 13, the default
      // Pass 11c left for C2.3), and no resolved terms means no due date.
      // The tax entry stays the office's own, below.
      const terms = await this.resolveInvoiceTermsForLocationTx(tx, location.id);

      const [invoice] = await tx
        .insert(invoices)
        .values({
          orgId: this.orgId,
          customerId: input.customerId,
          locationId: location.id,
          serviceRecordId: null,
          invoiceNumber,
          billingProfileSnapshot: terms.billingProfileSnapshot,
          // The manual/ad-hoc path keeps its direct tax entry rather than
          // running the tax engine: it has a location now, but no service
          // type for a tax rule to key off, and the office types the tax it
          // means to charge. Snapshotted as "manual" so it's still visible
          // in the invoice's tax history, just not engine-derived.
          taxSnapshot: { taxable: taxCents > 0, reason: "MANUAL", taxCents, snapshottedAt: new Date().toISOString() },
          amountCents: input.amountCents,
          taxCents,
          totalAmountCents,
          status: deriveInvoiceStatus({ totalAmountCents }),
          balanceDueCents: totalAmountCents,
          issuedAt: new Date(),
          dueDate: input.dueDate ?? terms.dueDate ?? null,
          notes: input.notes?.trim() || null,
        })
        .returning();

      await tx.insert(invoiceLineItems).values({
        orgId: this.orgId,
        invoiceId: invoice.id,
        lineType: "ADJUSTMENT",
        description: input.description?.trim() || "Manual adjustment",
        quantity: 1,
        unitPriceCents: input.amountCents,
        amountCents: input.amountCents,
        taxable: taxCents > 0,
        taxCents,
        sortOrder: 0,
      });

      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "invoice_issued",
        actor: input.actor,
        before: null,
        after: invoice,
      });

      return invoice;
    });
  }

  // Decision order per PLAN_BILLING_V1.md §1.5: exemption certificate ->
  // tax rule (service type x location type, most specific wins) -> tax
  // rate -> snapshot everything onto the invoice. Never recomputed once
  // snapshotted (see the tax_snapshot column comment in shared/schema.ts).
  // No rule match defaults to taxable=true (safer against under-collecting
  // than silently exempting); no active rate on a taxable line snapshots
  // taxable=true with $0 tax rather than guessing a rate, so a missing
  // Settings configuration is visible instead of silently wrong.
  private async resolveTaxDecision(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    input: { accountId: string | null; locationId: string | null; serviceTypeId: string | null; amountCents: number },
  ): Promise<{ taxable: boolean; taxCents: number; snapshot: Record<string, unknown> }> {
    const today = new Date().toISOString().slice(0, 10);

    if (input.accountId) {
      const certificates = await tx.select().from(taxExemptionCertificates).where(and(eq(taxExemptionCertificates.orgId, this.orgId), eq(taxExemptionCertificates.accountId, input.accountId)));
      const activeCertificate = certificates.find((cert) => !cert.expiresAt || cert.expiresAt >= today);
      if (activeCertificate) {
        return {
          taxable: false,
          taxCents: 0,
          snapshot: {
            taxable: false,
            reason: "EXEMPTION_CERTIFICATE",
            certificateId: activeCertificate.id,
            certificateNumber: activeCertificate.certificateNumber,
            snapshottedAt: new Date().toISOString(),
          },
        };
      }
    }

    let locationType: string | null = null;
    if (input.locationId) {
      const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      locationType = location?.propertyType ?? null;
    }

    const rules = await tx.select().from(taxRules).where(and(eq(taxRules.orgId, this.orgId), eq(taxRules.isActive, true)));
    const matchedRule =
      rules.find((r) => r.serviceTypeId && r.serviceTypeId === input.serviceTypeId && r.locationType && r.locationType === locationType) ??
      rules.find((r) => r.serviceTypeId && r.serviceTypeId === input.serviceTypeId && !r.locationType) ??
      rules.find((r) => !r.serviceTypeId && r.locationType && r.locationType === locationType) ??
      rules.find((r) => !r.serviceTypeId && !r.locationType);

    const taxable = matchedRule ? matchedRule.taxable : true;
    if (!taxable) {
      return {
        taxable: false,
        taxCents: 0,
        snapshot: {
          taxable: false,
          reason: "TAX_RULE",
          ruleId: matchedRule!.id,
          snapshottedAt: new Date().toISOString(),
        },
      };
    }

    const rates = await tx.select().from(taxRates).where(and(eq(taxRates.orgId, this.orgId), eq(taxRates.isActive, true)));
    const activeRates = rates.filter((r) => r.effectiveFrom <= today && (!r.effectiveTo || r.effectiveTo >= today));
    const applicableRate = activeRates.find((r) => r.isDefault) ?? activeRates[0];

    if (!applicableRate) {
      return {
        taxable: true,
        taxCents: 0,
        snapshot: { taxable: true, reason: "NO_ACTIVE_RATE", ruleId: matchedRule?.id ?? null, snapshottedAt: new Date().toISOString() },
      };
    }

    const taxCents = Math.round((input.amountCents * applicableRate.rateBasisPoints) / 10000);
    return {
      taxable: true,
      taxCents,
      snapshot: {
        taxable: true,
        reason: matchedRule ? "TAX_RULE" : "DEFAULT",
        ruleId: matchedRule?.id ?? null,
        rateId: applicableRate.id,
        rateName: applicableRate.name,
        jurisdiction: applicableRate.jurisdiction,
        rateBasisPoints: applicableRate.rateBasisPoints,
        snapshottedAt: new Date().toISOString(),
      },
    };
  }

  async getTaxRates(includeInactive = false): Promise<TaxRate[]> {
    if (includeInactive) {
      return db.select().from(taxRates).where(eq(taxRates.orgId, this.orgId)).orderBy(asc(taxRates.name));
    }
    return db.select().from(taxRates).where(and(eq(taxRates.orgId, this.orgId), eq(taxRates.isActive, true))).orderBy(asc(taxRates.name));
  }

  async createTaxRate(data: InsertTaxRate): Promise<TaxRate> {
    const [rate] = await db.insert(taxRates).values({ ...data, orgId: this.orgId }).returning();
    return rate;
  }

  async updateTaxRate(id: string, data: Partial<InsertTaxRate>): Promise<TaxRate | undefined> {
    const [rate] = await db
      .update(taxRates)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(taxRates.orgId, this.orgId), eq(taxRates.id, id)))
      .returning();
    return rate;
  }

  async getTaxRules(includeInactive = false): Promise<TaxRule[]> {
    if (includeInactive) {
      return db.select().from(taxRules).where(eq(taxRules.orgId, this.orgId));
    }
    return db.select().from(taxRules).where(and(eq(taxRules.orgId, this.orgId), eq(taxRules.isActive, true)));
  }

  async createTaxRule(data: InsertTaxRule): Promise<TaxRule> {
    const [rule] = await db.insert(taxRules).values({ ...data, orgId: this.orgId }).returning();
    return rule;
  }

  async updateTaxRule(id: string, data: Partial<InsertTaxRule>): Promise<TaxRule | undefined> {
    const [rule] = await db
      .update(taxRules)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(taxRules.orgId, this.orgId), eq(taxRules.id, id)))
      .returning();
    return rule;
  }

  async getTaxExemptionCertificates(accountId: string): Promise<TaxExemptionCertificate[]> {
    return db.select().from(taxExemptionCertificates).where(and(eq(taxExemptionCertificates.orgId, this.orgId), eq(taxExemptionCertificates.accountId, accountId)));
  }

  async createTaxExemptionCertificate(data: InsertTaxExemptionCertificate): Promise<TaxExemptionCertificate> {
    const [certificate] = await db.insert(taxExemptionCertificates).values({ ...data, orgId: this.orgId }).returning();
    return certificate;
  }

  // Every non-cancelled Service on the appointment, paired with its finalized
  // Service Record. The appointment->services half reuses
  // getLinkedServicesForAppointmentTx (canon rule 10: one resolver, no parallel
  // join) so the visit rollup here agrees exactly with the one
  // finalizeServiceRecord uses to decide an appointment is complete.
  private async getAppointmentBillingGroupTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    appointmentId: string,
  ): Promise<{ appointment: Appointment; services: Service[]; records: ServiceRecord[] } | null> {
    const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)));
    if (!appointment) {
      return null;
    }

    const linkedServices = await this.getLinkedServicesForAppointmentTx(tx, appointment.id, appointment.serviceId);
    const activeServices = linkedServices.filter((service) => service.status !== "CANCELLED");
    const serviceIds = activeServices.map((service) => service.id);
    const records = serviceIds.length
      ? await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.serviceId, serviceIds)))
      : [];

    return { appointment, services: activeServices, records };
  }

  // Each agreement behind a visit's services, paired with its live Billing
  // Plan. Deliberately the LIVE plan row rather than agreement.billingPlanSnapshot:
  // the nightly run reads the live plan too (server/jobs/billing-run.ts), and if
  // these two read different sources, editing a plan in Settings would silently
  // desync what the run charges from what the visit invoice zeroes out.
  private async resolveAgreementBillingContextTx(
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    agreementIds: string[],
  ): Promise<Map<string, { agreement: Agreement; plan: BillingPlan | undefined }>> {
    const uniqueIds = Array.from(new Set(agreementIds));
    if (!uniqueIds.length) {
      return new Map();
    }

    const agreementRows = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), inArray(agreements.id, uniqueIds)));
    const planIds = agreementRows.map((agreement) => agreement.billingPlanId).filter((id): id is string => !!id);
    const planRows = planIds.length
      ? await tx.select().from(billingPlans).where(and(eq(billingPlans.orgId, this.orgId), inArray(billingPlans.id, Array.from(new Set(planIds)))))
      : [];
    const planById = new Map(planRows.map((plan) => [plan.id, plan]));

    return new Map(
      agreementRows.map((agreement) => [
        agreement.id,
        { agreement, plan: agreement.billingPlanId ? planById.get(agreement.billingPlanId) : undefined },
      ]),
    );
  }

  // What one finalized Service Record contributes to its visit invoice.
  //
  // The rule is a single question: does the nightly run bill this agreement's
  // plan (isScheduleBilledPlan)? If yes, the customer already pays on the plan's
  // cadence and the visit line is $0. If no - COD, per-service, charge-at-start,
  // installment, or no plan at all - the VISIT is the billing event and the line
  // must carry a real amount. Getting this wrong in the permissive direction is
  // how work gets silently performed for free, so the fallbacks below only ever
  // reach $0 by an explicit decision, never by absence of data.
  //
  // Callbacks (Pass 24, PLAN_ROADMAP_V2.md C3.7; canon §10): a CALLBACK is
  // what the Service's work kind SAYS it is, read here before any plan is
  // consulted - the same kind the production ledger credits from, so billable
  // and production always agree on what a callback is while staying free to
  // diverge on amounts (D6: production is technician credit, billable is what
  // the customer owes). No price means warranty work at no charge - an
  // AGREEMENT_COVERED "warranty callback - no charge" line on every plan,
  // schedule-billed or not, agreement or not (a warranty return on a
  // one-time job is a callback too): the more specific truth than "covered
  // by agreement", and what the batch preview's CALLBACK kind and the
  // ticket's note read. A price means the office decided to charge for this
  // callback (non-compliance), and that bills as a SERVICE "callback" line on
  // every plan - it is not one of the plan's paid visits. Reading the kind
  // rather than a production entry is also what lets a DRAFT (D3) price a
  // callback $0 before its ticket exists; before this pass the DRAFT showed
  // the contracted amount and only issue corrected it.
  private async resolveServiceLineBillingTx(
    input: {
      service: Service | undefined;
      agreementContext: { agreement: Agreement; plan: BillingPlan | undefined } | undefined;
    },
  ): Promise<{ lineType: "SERVICE" | "AGREEMENT_COVERED"; amountCents: number; coverageNote: string | null }> {
    const { service, agreementContext } = input;

    if (isCallbackKind(service?.workKind)) {
      const callbackPriceCents = service?.priceCents ?? null;
      return callbackPriceCents != null && callbackPriceCents > 0
        ? { lineType: "SERVICE", amountCents: callbackPriceCents, coverageNote: "callback" }
        : { lineType: "AGREEMENT_COVERED", amountCents: 0, coverageNote: "warranty callback - no charge" };
    }

    if (!agreementContext) {
      // Non-agreement / COD work: the service's own price is the only source.
      const priceCents = service?.priceCents ?? null;
      if (priceCents == null) {
        throw new Error("Service has no price set; cannot generate an invoice");
      }
      return { lineType: "SERVICE", amountCents: priceCents, coverageNote: null };
    }

    if (isScheduleBilledPlan(agreementContext.plan)) {
      // Visible as work performed, never chargeable, never a billing_events row.
      // A price stamped on the service is deliberately ignored here rather than
      // charged - the customer is already paying for this visit on the plan's
      // schedule, so honoring it would bill them twice. Extra work on a covered
      // visit belongs on an ADDON line, which Phase 1 does not build.
      return { lineType: "AGREEMENT_COVERED", amountCents: 0, coverageNote: "covered by agreement" };
    }

    const priceCents = service?.priceCents ?? null;

    // A contracted visit on a plan the nightly run does not bill. The per-visit
    // price is the contract price spread across the agreement's snapshotted
    // expected service count - the same arithmetic production value uses, but
    // resolved here as a BILLABLE amount in its own right so the two can be
    // changed independently later. "Contract price" here is what REMAINS
    // after the initial charge (D4 owner review: a down payment counts toward
    // the price, so $400 with $100 down bills $300 across the visits).
    // Production value is untouched by this - it still derives from the full
    // price, because the technician's work is the same whatever was collected.
    const billableCents = priceCents ?? computeProductionValueCents(
      resolveRemainingContractPriceCents(agreementContext.agreement, agreementContext.agreement.priceCents),
      agreementContext.agreement.expectedServiceCount,
    );
    if (billableCents == null) {
      // Name the actual missing piece. A plan-less agreement and an agreement on
      // a plan the nightly run skips (INSTALLMENT, ON_AGREEMENT_START) both land
      // here, and telling an operator "no billing plan" when one is plainly set
      // sends them to the wrong screen.
      throw new Error(
        agreementContext.plan
          ? `Agreement is on the "${agreementContext.plan.name}" billing plan, which is not billed by the nightly run, and has no price to bill per visit; set the agreement's price or the service's price before invoicing`
          : "Agreement has no billing plan and no price to bill per visit; set the agreement's billing plan or price before invoicing",
      );
    }

    return { lineType: "SERVICE", amountCents: billableCents, coverageNote: null };
  }

  // D1: the customer experienced one visit, so the invoice anchors on the
  // APPOINTMENT and carries one line per finalized Service Record on it. Work
  // with no appointment (direct one-offs) keeps the old per-service-record
  // anchor as a fallback; an invoice sets exactly one of the two, never both.
  //
  // Agreement-generated services are no longer rejected outright. Whether one
  // is chargeable is decided per line by resolveServiceLineBillingTx, keyed on
  // the single question of whether the nightly run bills that agreement's plan.
  // Schedule-billed work becomes a $0, non-taxable AGREEMENT_COVERED line -
  // visible to the customer as work performed, structurally incapable of being
  // charged, and never written to billing_events, so the nightly run
  // (server/jobs/billing-run.ts) stays the one and only source of agreement
  // revenue (§2.1). Everything else - COD, per-service, no plan - is billed
  // here, because for those plans the visit IS the billing event.
  //
  // Idempotent: a double-click or re-run against any ticket on the visit
  // returns the existing invoice instead of erroring or duplicating, via a
  // pre-check on both anchors plus a catch on the partial unique index in case
  // of a genuine race.
  async generateInvoiceFromServiceRecord(serviceRecordId: string, actor?: AuditActor | null): Promise<Invoice> {
    try {
      return await this.generateInvoiceFromServiceRecordTx(serviceRecordId, actor);
    } catch (err: any) {
      // Race recovery, deliberately OUT here rather than inside the
      // transaction: a unique-index violation aborts the whole transaction in
      // Postgres, so any statement after it fails 25P02 and a recovery lookup
      // in that block could never return the winner. By this point the failed
      // transaction has rolled back, so a fresh read succeeds.
      if (err?.code === "23505") {
        const raceWinner = await this.findExistingInvoiceForVisit(serviceRecordId);
        if (raceWinner) {
          return raceWinner;
        }
      }
      throw err;
    }
  }

  // Whichever anchor already carries a non-void invoice for this ticket's
  // visit - the same two-anchor lookup generation does as its pre-check, run on
  // a fresh connection so it is usable after a rolled-back attempt.
  private async findExistingInvoiceForVisit(serviceRecordId: string): Promise<Invoice | undefined> {
    const [record] = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, serviceRecordId)));
    if (!record) {
      return undefined;
    }

    const group = record.appointmentId ? await this.getAppointmentBillingGroupTx(db as any, record.appointmentId) : null;
    const recordIds = Array.from(new Set([record.id, ...(group?.records ?? []).map((linkedRecord) => linkedRecord.id)]));
    return this.findInvoiceForVisitTx(db as any, record.appointmentId ?? null, recordIds);
  }

  // Whichever anchor already carries a non-void invoice for a visit: the
  // appointment first, then any of the visit's tickets (the pre-D1 shape, whose
  // rows were never re-anchored - see the index comment in invoice-bootstrap.ts).
  // A DRAFT counts: it holds the anchor so that generation adopts it rather
  // than issuing a second invoice beside it (D2/D3). Callers that mean "is this
  // visit billed" must additionally check isInvoiceIssued().
  private async findInvoiceForVisitTx(tx: DbTransaction, appointmentId: string | null, serviceRecordIds: string[]): Promise<Invoice | undefined> {
    if (appointmentId) {
      const [byAppointment] = await tx
        .select()
        .from(invoices)
        .where(and(eq(invoices.orgId, this.orgId), eq(invoices.appointmentId, appointmentId), ne(invoices.status, "VOID")));
      if (byAppointment) {
        return byAppointment;
      }
    }

    if (!serviceRecordIds.length) {
      return undefined;
    }

    const [byServiceRecord] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.orgId, this.orgId), inArray(invoices.serviceRecordId, serviceRecordIds), ne(invoices.status, "VOID")));
    return byServiceRecord;
  }

  // The customer identity for a location (canon rule 3: the primary location
  // is the customer identity), the way the customer-detail compat read finds
  // it: the account's primaryLocationId, else the account's isPrimary row,
  // else - for a location still without an account (transitional nullable
  // accountId) - the customer's isPrimary row. Falls back to the location
  // itself when no primary exists, so a caller always has a party to bill;
  // ensurePrimaryLocationInvariant keeps that fallback from being reached
  // for any account that has locations.
  private async getPrimaryLocationTx(reader: DbReader, location: Location): Promise<Location> {
    if (location.accountId) {
      const [account] = await reader.select().from(accounts).where(and(eq(accounts.orgId, this.orgId), eq(accounts.id, location.accountId)));
      const accountLocations = await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.accountId, location.accountId)));
      const primary =
        (account?.primaryLocationId && accountLocations.find((candidate) => candidate.id === account.primaryLocationId)) ||
        accountLocations.find((candidate) => candidate.isPrimary);
      if (primary) {
        return primary;
      }
    }
    const customerLocations = await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.customerId, location.customerId)));
    return customerLocations.find((candidate) => candidate.isPrimary) ?? location;
  }

  // The invoice's parties at issue (Pass 11c, owner review 2026-09-21 item 1).
  // Bill To: the profile's own billingAddress when it has one; else, for a
  // location-level override profile, that location's own address (the
  // override says "bill this location"); else the customer's primary
  // location's address (canon §4 / §5: billing defaults come from the
  // primary location / account context). The name is the profile's
  // billingName, else the customer's name, else their company - the order
  // the document always used. Service Location is the invoice's location as
  // it stands now. Both are frozen into the snapshot so a later move or
  // profile edit never changes an issued invoice.
  private async resolveInvoicePartiesTx(
    reader: DbReader,
    location: Location,
    profile: BillingProfile | null,
  ): Promise<{ billTo: InvoiceBillToSnapshot; serviceLocation: InvoiceServiceLocationSnapshot }> {
    const [customer] = await reader.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, location.customerId)));
    const customerName = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "";
    const name = profile?.billingName?.trim() || customerName || customer?.companyName?.trim() || "Customer";

    let billTo: InvoiceBillToSnapshot;
    if (profile?.billingAddress?.trim()) {
      billTo = { name, address: profile.billingAddress.trim(), source: "PROFILE" };
    } else if (profile && profile.locationId === location.id) {
      billTo = { name, address: formatLocationAddress(location), source: "LOCATION_OVERRIDE" };
    } else {
      const primary = await this.getPrimaryLocationTx(reader, location);
      billTo = { name, address: formatLocationAddress(primary), source: "PRIMARY_LOCATION" };
    }

    return { billTo, serviceLocation: describeServiceLocation(location) };
  }

  // Billing terms for an invoice at the moment it is created or issued: the
  // location's account (tax resolution keys off it), the resolved billing
  // profile frozen as a snapshot together with the invoice's parties (Bill To
  // and Service Location - resolveInvoicePartiesTx), and the due date those
  // terms imply. A DRAFT resolves these for its preview and again at issue,
  // because terms run from the issue date, not the drafting date. Since Pass
  // 11c the snapshot is written whenever there is a location, profile or
  // not: `profileId` and the profile keys are null when none resolved, and
  // the parties are always there. Null only when the invoice has no
  // location, which no current path allows (Pass 10) - it survives for the
  // pre-Pass-10 rows the render fallback covers.
  private async resolveInvoiceTermsForLocationTx(
    tx: DbTransaction,
    locationId: string | null | undefined,
  ): Promise<{ accountId: string | null; billingProfileSnapshot: Record<string, unknown> | null; dueDate: Date | null }> {
    if (!locationId) {
      return { accountId: null, billingProfileSnapshot: null, dueDate: null };
    }

    const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) {
      return { accountId: null, billingProfileSnapshot: null, dueDate: null };
    }
    const resolvedProfile = (await this.resolveBillingProfileForLocationTx(tx, location)) ?? null;
    const parties = await this.resolveInvoicePartiesTx(tx, location, resolvedProfile);

    return {
      accountId: location.accountId ?? null,
      billingProfileSnapshot: {
        profileId: resolvedProfile?.id ?? null,
        label: resolvedProfile?.label ?? null,
        billingType: resolvedProfile?.billingType ?? null,
        invoiceTerms: resolvedProfile?.invoiceTerms ?? null,
        billingName: resolvedProfile?.billingName ?? null,
        billingAddress: resolvedProfile?.billingAddress ?? null,
        // Pass 42 (C6.2b): the profile's auto-charge instruction, frozen with
        // the terms - what the batch charge prompt reads for this invoice.
        autoChargeOnFile: resolvedProfile?.autoChargeOnFile === true,
        billTo: parties.billTo,
        serviceLocation: parties.serviceLocation,
        snapshottedAt: new Date().toISOString(),
      },
      dueDate: resolvedProfile ? computeDueDateFromInvoiceTerms(resolvedProfile.invoiceTerms) : null,
    };
  }

  // Prices every unit of a visit through resolveServiceLineBillingTx and the
  // tax engine, and shapes the tax snapshot. Shared by generation, DRAFT
  // creation and issue, so a draft previews exactly what issue will charge
  // given the same facts, and there is one place a new line type gets added.
  private async buildVisitInvoiceLinesTx(
    tx: DbTransaction,
    input: { units: VisitBillingUnit[]; accountId: string | null; locationId: string | null },
  ): Promise<PricedVisitInvoice> {
    const serviceTypeIds = Array.from(
      new Set(
        input.units
          .flatMap((unit) => [unit.record?.serviceTypeId ?? null, unit.service?.serviceTypeId ?? null])
          .filter((id): id is string => !!id),
      ),
    );
    const serviceTypeRows = serviceTypeIds.length
      ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), inArray(serviceTypes.id, serviceTypeIds)))
      : [];
    const serviceTypeById = new Map(serviceTypeRows.map((serviceType) => [serviceType.id, serviceType]));

    const agreementContextById = await this.resolveAgreementBillingContextTx(
      tx,
      input.units.map((unit) => unit.service?.agreementId).filter((id): id is string => !!id),
    );

    const lines: VisitInvoiceLine[] = [];
    const taxSnapshots: Array<Record<string, unknown>> = [];

    for (const unit of input.units) {
      const { service, record } = unit;
      const serviceTypeId = record?.serviceTypeId ?? service?.serviceTypeId ?? null;
      const serviceType = serviceTypeId ? serviceTypeById.get(serviceTypeId) : undefined;
      const baseDescription = `${serviceType?.name ?? "Service"} - ${unit.serviceDate.toLocaleDateString()}`;
      const billing = await this.resolveServiceLineBillingTx({
        service,
        agreementContext: service?.agreementId ? agreementContextById.get(service.agreementId) : undefined,
      });
      const description = billing.coverageNote ? `${baseDescription} (${billing.coverageNote})` : baseDescription;

      if (billing.lineType === "AGREEMENT_COVERED") {
        lines.push({
          serviceId: service?.id ?? null,
          serviceRecordId: record?.id ?? null,
          lineType: "AGREEMENT_COVERED",
          description,
          unitPriceCents: 0,
          amountCents: 0,
          taxable: false,
          taxCents: 0,
        });
      } else {
        const taxDecision = await this.resolveTaxDecision(tx, {
          accountId: input.accountId,
          locationId: record?.locationId ?? service?.locationId ?? input.locationId,
          serviceTypeId,
          amountCents: billing.amountCents,
        });
        taxSnapshots.push({ serviceRecordId: record?.id ?? null, ...taxDecision.snapshot });

        lines.push({
          serviceId: service?.id ?? null,
          serviceRecordId: record?.id ?? null,
          lineType: "SERVICE",
          description,
          unitPriceCents: billing.amountCents,
          amountCents: billing.amountCents,
          taxable: taxDecision.taxable,
          taxCents: taxDecision.taxCents,
        });
      }

      // Pass 23 (C3.6): the ticket's field surcharge as its own SURCHARGE
      // line right after the service line - "<label> - <service type> -
      // <date>", carrying the same service and ticket ids, taxed as a
      // SERVICE line is (the same rule, the same service type), chargeable
      // even when the service is covered: it is owed in addition to the
      // contract price (D6) and never reduces it (it is not an initial
      // charge, so resolveRemainingContractPriceCents never sees it). Only
      // a ticket carries one - a DRAFT priced before the ticket exists has
      // no surcharge line, and issue re-prices from the finalized ticket.
      const surcharge = surchargeOf(record);
      if (surcharge.surchargeCents != null) {
        const surchargeTax = await this.resolveTaxDecision(tx, {
          accountId: input.accountId,
          locationId: record?.locationId ?? service?.locationId ?? input.locationId,
          serviceTypeId,
          amountCents: surcharge.surchargeCents,
        });
        taxSnapshots.push({ serviceRecordId: record?.id ?? null, lineType: "SURCHARGE", ...surchargeTax.snapshot });
        lines.push({
          serviceId: service?.id ?? null,
          serviceRecordId: record?.id ?? null,
          lineType: "SURCHARGE",
          description: surchargeLineDescription(surcharge.surchargeLabel ?? DEFAULT_SURCHARGE_LABEL, serviceType?.name ?? "Service", unit.serviceDate.toLocaleDateString()),
          unitPriceCents: surcharge.surchargeCents,
          amountCents: surcharge.surchargeCents,
          taxable: surchargeTax.taxable,
          taxCents: surchargeTax.taxCents,
        });
      }
    }

    // Pass 11d: the down payment of each agreement behind the visit rides
    // this invoice as its own line when it has no live INITIAL_CHARGE event -
    // after the service lines, taxed as the standalone path taxes it. The
    // agreement rows are locked for the transaction so two visits of one
    // agreement invoiced at once cannot both carry it; the event the issuing
    // path attaches (attachInitialChargeEventsTx) is what makes it fire once.
    const initialCharges: PricedVisitInvoice["initialCharges"] = [];
    for (const pending of await this.resolvePendingInitialChargesTx(tx, {
      agreements: Array.from(agreementContextById.values(), (context) => context.agreement),
      accountId: input.accountId,
      lock: true,
    })) {
      taxSnapshots.push({ agreementId: pending.agreement.id, lineType: "INITIAL_CHARGE", ...pending.taxDecision.snapshot });
      lines.push({
        serviceId: null,
        serviceRecordId: null,
        lineType: "INITIAL_CHARGE",
        description: pending.description,
        unitPriceCents: pending.amountCents,
        amountCents: pending.amountCents,
        taxable: pending.taxDecision.taxable,
        taxCents: pending.taxDecision.taxCents,
      });
      initialCharges.push({ agreementId: pending.agreement.id, amountCents: pending.amountCents });
    }

    const amountCents = lines.reduce((sum, line) => sum + line.amountCents, 0);
    const taxCents = lines.reduce((sum, line) => sum + line.taxCents, 0);

    // A single chargeable line keeps the pre-D1 snapshot shape verbatim, so
    // nothing reading an existing invoice's tax history has to learn a second
    // format. Multi-line visits snapshot each line's decision; a fully
    // agreement-covered visit has no decision to make.
    const taxSnapshot =
      taxSnapshots.length === 1
        ? taxSnapshots[0]
        : taxSnapshots.length === 0
          ? { taxable: false, reason: "AGREEMENT_COVERED", taxCents: 0, snapshottedAt: new Date().toISOString() }
          : { taxable: taxCents > 0, reason: "PER_LINE", taxCents, lines: taxSnapshots, snapshottedAt: new Date().toISOString() };

    return { lines, amountCents, taxCents, taxSnapshot, initialCharges };
  }

  private async insertInvoiceLineItemsTx(tx: DbTransaction, invoiceId: string, lines: VisitInvoiceLine[]): Promise<void> {
    if (!lines.length) {
      return;
    }
    await tx.insert(invoiceLineItems).values(
      lines.map((line, index) => ({
        orgId: this.orgId,
        invoiceId,
        serviceId: line.serviceId,
        serviceRecordId: line.serviceRecordId,
        lineType: line.lineType,
        description: line.description,
        quantity: 1,
        unitPriceCents: line.unitPriceCents,
        amountCents: line.amountCents,
        taxable: line.taxable,
        taxCents: line.taxCents,
        sortOrder: index,
      })),
    );
  }

  private async generateInvoiceFromServiceRecordTx(serviceRecordId: string, actor?: AuditActor | null): Promise<Invoice> {
    return db.transaction(async (tx) => {
      const [record] = await tx.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, serviceRecordId)));
      if (!record) {
        throw new Error("Service record not found");
      }
      if (!record.readyForBilling) {
        throw new Error("Service record is not finalized/ready for billing");
      }

      const group = record.appointmentId ? await this.getAppointmentBillingGroupTx(tx, record.appointmentId) : null;

      // Anchor resolution. A record whose appointment row has vanished falls
      // back to the per-record anchor rather than failing the invoice.
      const anchorAppointmentId = group?.appointment.id ?? null;
      let billingRecords: ServiceRecord[] = [record];

      if (group) {
        const finalizedByServiceId = new Map(
          group.records.filter((linkedRecord) => linkedRecord.readyForBilling && linkedRecord.serviceId).map((linkedRecord) => [linkedRecord.serviceId!, linkedRecord]),
        );
        const unfinalized = group.services.filter((service) => !finalizedByServiceId.has(service.id));
        if (unfinalized.length) {
          // Partial finalization does not invoice (D1). Withholding here is
          // what makes "one visit, one invoice" true - invoicing the finalized
          // half would strand the rest of the visit with no anchor left.
          throw new Error(
            `Appointment has ${group.services.length - unfinalized.length} of ${group.services.length} services finalized; all must be finalized before the visit is invoiced`,
          );
        }

        billingRecords = group.services
          .map((service) => finalizedByServiceId.get(service.id)!)
          .sort((a, b) => new Date(a.serviceDate).getTime() - new Date(b.serviceDate).getTime() || a.id.localeCompare(b.id));

        // The triggering record can sit on the appointment without a linked
        // service (legacy data); bill it anyway rather than dropping it.
        if (!billingRecords.some((billingRecord) => billingRecord.id === record.id)) {
          billingRecords = [...billingRecords, record];
        }
      }

      const billingRecordIds = billingRecords.map((billingRecord) => billingRecord.id);

      // Both anchors, appointment first. An invoice anchored to any one ticket
      // on this visit (the pre-D1 shape) already bills that visit and is
      // returned instead of joined by a second one.
      const existing = await this.findInvoiceForVisitTx(tx, anchorAppointmentId, billingRecordIds);
      if (existing) {
        // D2/D3 adopt: a DRAFT prepared before finalization is the visit's
        // invoice - issue it (re-priced from the now-finalized records) rather
        // than returning an unissued draft to a caller that asked for a bill.
        // Every ticket is finalized at this point (checked above), so the
        // pre-finalization gate cannot fire.
        return existing.status === "DRAFT" ? this.issueInvoiceTx(tx, existing, { actor, prefinalization: "REFUSE" }) : existing;
      }

      const billingServiceIds = billingRecords.map((billingRecord) => billingRecord.serviceId).filter((id): id is string => !!id);
      const billingServices = billingServiceIds.length
        ? await tx.select().from(services).where(and(eq(services.orgId, this.orgId), inArray(services.id, billingServiceIds)))
        : [];
      const serviceById = new Map(billingServices.map((service) => [service.id, service]));

      const terms = await this.resolveInvoiceTermsForLocationTx(tx, record.locationId);
      const priced = await this.buildVisitInvoiceLinesTx(tx, {
        units: billingRecords.map((billingRecord) => ({
          record: billingRecord,
          service: billingRecord.serviceId ? serviceById.get(billingRecord.serviceId) : undefined,
          serviceDate: new Date(billingRecord.serviceDate),
        })),
        accountId: terms.accountId,
        locationId: record.locationId ?? null,
      });

      const insertInvoiceRow = async () => {
        const invoiceNumber = await this.getNextInvoiceNumber(tx);
        const [invoice] = await tx
          .insert(invoices)
          .values({
            orgId: this.orgId,
            customerId: record.customerId,
            locationId: record.locationId ?? null,
            appointmentId: anchorAppointmentId,
            serviceRecordId: anchorAppointmentId ? null : record.id,
            invoiceNumber,
            billingProfileSnapshot: terms.billingProfileSnapshot,
            taxSnapshot: priced.taxSnapshot,
            amountCents: priced.amountCents,
            taxCents: priced.taxCents,
            totalAmountCents: priced.amountCents + priced.taxCents,
            // Derived, never assigned (shared/invoice-status.ts). A fully
            // agreement-covered visit totals $0, so this yields PAID on exactly
            // the same rule that marks a settled invoice - no branch on
            // coverage anywhere. Customer-facing documents render such an
            // invoice as "No Charge - Covered by Service Agreement" rather than
            // "PAID"; that story belongs at the render layer, not this column.
            status: deriveInvoiceStatus({ totalAmountCents: priced.amountCents + priced.taxCents }),
            balanceDueCents: priced.amountCents + priced.taxCents,
            issuedAt: new Date(),
            dueDate: terms.dueDate,
            notes: null,
          })
          .returning();
        return invoice;
      };

      // No 23505 catch here on purpose. Postgres aborts the whole transaction
      // on a constraint violation - every later statement fails 25P02 ("current
      // transaction is aborted") - so a recovery SELECT inside this block can
      // never run. The losing side of a race is recovered by the caller below,
      // after the transaction has rolled back.
      const invoice = await insertInvoiceRow();

      await this.insertInvoiceLineItemsTx(tx, invoice.id, priced.lines);
      await this.attachInitialChargeEventsTx(tx, invoice, priced.initialCharges);

      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "invoice_issued",
        actor,
        after: invoice,
      });

      return invoice;
    });
  }

  // D3: an invoice may be CREATED against an unfinalized appointment - office
  // prep or a preview for the customer - but only as a DRAFT. It prices every
  // active service on the visit as it stands today (a service with no ticket
  // yet is priced from its contract; a posted-but-unfinalized ticket the same
  // way, since finalization is what fixes the amount) and holds the visit's
  // anchor so generation adopts it. It is not a receivable: no issuedAt, no
  // due date, not sendable, not payable, not counted in balances.
  async createDraftInvoiceForAppointment(appointmentId: string, actor?: AuditActor | null): Promise<Invoice> {
    try {
      return await db.transaction((tx) => this.createDraftInvoiceForAppointmentTx(tx, appointmentId, actor));
    } catch (err: any) {
      // Same race shape as generation: the appointment's partial unique index
      // rejects the loser, whose transaction has rolled back by the time we
      // look the winner up here.
      if (err?.code === "23505") {
        const [raceWinner] = await db
          .select()
          .from(invoices)
          .where(and(eq(invoices.orgId, this.orgId), eq(invoices.appointmentId, appointmentId), ne(invoices.status, "VOID")));
        if (raceWinner) {
          return raceWinner;
        }
      }
      throw err;
    }
  }

  // Runs inside the caller's transaction: the public route wraps it in its own,
  // and D2's finalization hook (resolveInvoiceOnFinalizeTx) calls it under a
  // savepoint of the finalize transaction.
  private async createDraftInvoiceForAppointmentTx(tx: DbTransaction, appointmentId: string, actor?: AuditActor | null): Promise<Invoice> {
    const group = await this.getAppointmentBillingGroupTx(tx, appointmentId);
    if (!group) {
      throw new Error("Appointment not found");
    }
    if (group.appointment.status === "CANCELED") {
      throw new Error("Cannot draft an invoice for a cancelled appointment");
    }
    if (!group.services.length) {
      throw new Error("Appointment has no active services to invoice");
    }

    const existing = await this.findInvoiceForVisitTx(tx, group.appointment.id, group.records.map((record) => record.id));
    if (existing) {
      if (existing.status === "DRAFT") {
        return existing;
      }
      throw new Error(`Appointment already has invoice ${existing.invoiceNumber}`);
    }

    const recordByServiceId = new Map(group.records.filter((record) => record.serviceId).map((record) => [record.serviceId!, record]));
    const terms = await this.resolveInvoiceTermsForLocationTx(tx, group.appointment.locationId);
    const priced = await this.buildVisitInvoiceLinesTx(tx, {
      units: group.services.map((service) => {
        const record = recordByServiceId.get(service.id);
        return { service, record, serviceDate: record ? new Date(record.serviceDate) : new Date(group.appointment.scheduledDate) };
      }),
      accountId: terms.accountId,
      locationId: group.appointment.locationId ?? null,
    });

    const invoiceNumber = await this.getNextInvoiceNumber(tx);
    const [draft] = await tx
      .insert(invoices)
      .values({
        orgId: this.orgId,
        customerId: group.appointment.customerId,
        locationId: group.appointment.locationId ?? null,
        appointmentId: group.appointment.id,
        serviceRecordId: null,
        invoiceNumber,
        billingProfileSnapshot: terms.billingProfileSnapshot,
        taxSnapshot: priced.taxSnapshot,
        amountCents: priced.amountCents,
        taxCents: priced.taxCents,
        totalAmountCents: priced.amountCents + priced.taxCents,
        // The one place DRAFT is written. It is a lifecycle state, not an
        // amount-derived one - deriveInvoiceStatus passes it through
        // untouched, and issueInvoiceTx is the only exit from it.
        status: "DRAFT",
        issuedAt: null,
        dueDate: null,
        notes: null,
      })
      .returning();

    await this.insertInvoiceLineItemsTx(tx, draft.id, priced.lines);

    await this.recordAuditLogTx(tx, {
      entityType: "invoice",
      entityId: draft.id,
      action: "invoice_drafted",
      actor,
      after: draft,
    });

    return draft;
  }

  // D3: the DRAFT -> issued transition. Refuses while any active service on
  // the visit lacks a finalized ticket unless the caller overrides, in which
  // case those tickets are flagged for review. Re-prices from the visit as it
  // stands NOW - lines, tax, billing terms and due date - because the draft's
  // numbers were a preview and the finalized records are the truth.
  async issueInvoice(id: string, input: IssueInvoiceInput): Promise<Invoice | undefined> {
    return db.transaction(async (tx) => {
      const [invoice] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)));
      if (!invoice) {
        return undefined;
      }
      return this.issueInvoiceTx(tx, invoice, input);
    });
  }

  private async issueInvoiceTx(tx: DbTransaction, draft: Invoice, input: IssueInvoiceInput): Promise<Invoice> {
    if (draft.status === "VOID") {
      throw new Error("A voided invoice cannot be issued");
    }
    if (draft.status !== "DRAFT") {
      // Already issued - a double-click, or generation adopting an invoice
      // that issue beat it to. Nothing to redo.
      return draft;
    }
    if (!draft.appointmentId) {
      throw new Error("Draft invoice is not anchored to an appointment");
    }

    const group = await this.getAppointmentBillingGroupTx(tx, draft.appointmentId);
    if (!group) {
      throw new Error("Appointment not found");
    }
    if (!group.services.length) {
      throw new Error("Appointment has no active services to invoice");
    }

    const recordByServiceId = new Map(group.records.filter((record) => record.serviceId).map((record) => [record.serviceId!, record]));
    const unfinalizedServices = group.services.filter((service) => !recordByServiceId.get(service.id)?.readyForBilling);
    if (unfinalizedServices.length) {
      if (input.prefinalization !== "OVERRIDE") {
        throw new PrefinalizationIssueError(await this.describeUnfinalizedTicketsTx(tx, unfinalizedServices, recordByServiceId));
      }
      await this.flagTicketsForPrefinalizationIssueTx(tx, {
        invoice: draft,
        records: unfinalizedServices.map((service) => recordByServiceId.get(service.id)).filter((record): record is ServiceRecord => !!record),
        actor: input.actor ?? null,
      });
    }

    const terms = await this.resolveInvoiceTermsForLocationTx(tx, draft.locationId);
    const priced = await this.buildVisitInvoiceLinesTx(tx, {
      units: group.services.map((service) => {
        const record = recordByServiceId.get(service.id);
        return { service, record, serviceDate: record ? new Date(record.serviceDate) : new Date(group.appointment.scheduledDate) };
      }),
      accountId: terms.accountId,
      locationId: draft.locationId ?? null,
    });

    // A draft's lines are a preview, not history: replace them wholesale.
    // Once issued the lines are frozen like any other invoice's.
    await tx.delete(invoiceLineItems).where(and(eq(invoiceLineItems.orgId, this.orgId), eq(invoiceLineItems.invoiceId, draft.id)));
    await this.insertInvoiceLineItemsTx(tx, draft.id, priced.lines);
    // Issue, not draft, is when the down payment's event is attached (Pass 11d).
    await this.attachInitialChargeEventsTx(tx, draft, priced.initialCharges);

    const totalAmountCents = priced.amountCents + priced.taxCents;
    // Leaving DRAFT: derive from the amounts with no currentStatus, so a $0
    // covered visit lands PAID on the same rule as generation. A draft holds
    // no applications (they are refused on a DRAFT), so nothing is paid yet
    // and the whole total is due from here.
    const rollup = computeInvoiceRollup({ totalAmountCents, amountPaidCents: 0 });
    const [issued] = await tx
      .update(invoices)
      .set({
        billingProfileSnapshot: terms.billingProfileSnapshot,
        taxSnapshot: priced.taxSnapshot,
        amountCents: priced.amountCents,
        taxCents: priced.taxCents,
        totalAmountCents,
        status: rollup.status,
        amountPaidCents: rollup.amountPaidCents,
        balanceDueCents: rollup.balanceDueCents,
        pendingAppliedCents: rollup.pendingAppliedCents,
        issuedAt: new Date(),
        dueDate: terms.dueDate,
      })
      .where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, draft.id)))
      .returning();

    await this.recordAuditLogTx(tx, {
      entityType: "invoice",
      entityId: issued.id,
      action: "invoice_issued",
      actor: input.actor,
      before: draft,
      after: issued,
    });

    return issued;
  }

  private async describeUnfinalizedTicketsTx(
    tx: DbTransaction,
    unfinalizedServices: Service[],
    recordByServiceId: Map<string, ServiceRecord>,
  ): Promise<UnfinalizedTicketRef[]> {
    const serviceTypeIds = Array.from(new Set(unfinalizedServices.map((service) => service.serviceTypeId).filter((id): id is string => !!id)));
    const serviceTypeRows = serviceTypeIds.length
      ? await tx.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), inArray(serviceTypes.id, serviceTypeIds)))
      : [];
    const serviceTypeById = new Map(serviceTypeRows.map((serviceType) => [serviceType.id, serviceType]));

    return unfinalizedServices.map((service) => {
      const record = recordByServiceId.get(service.id);
      const name = (service.serviceTypeId ? serviceTypeById.get(service.serviceTypeId)?.name : null) ?? "Service";
      return {
        serviceId: service.id,
        serviceRecordId: record?.id ?? null,
        ticketStatus: record?.ticketStatus ?? null,
        description: record ? `${name} - ticket posted, awaiting office finalization` : `${name} - no ticket posted yet`,
      };
    });
  }

  // The D3 review flag. ticketStatus becomes FLAGGED_FOR_REVIEW for a ticket
  // awaiting review; a REOPENED ticket keeps REOPENED (the technician still
  // owes an edit, and REOPENED is what lets them make it) and carries only the
  // flag columns until it is re-posted, at which point
  // flagTicketIfVisitAlreadyInvoicedTx flags it properly. Already-flagged
  // tickets are left alone so the original who/when/why survives.
  private async flagTicketsForPrefinalizationIssueTx(
    tx: DbTransaction,
    input: { invoice: Invoice; records: ServiceRecord[]; actor: AuditActor | null },
  ): Promise<void> {
    const now = new Date();
    for (const record of input.records) {
      if (record.readyForBilling || record.flaggedAt) {
        continue;
      }
      const [flagged] = await tx
        .update(serviceRecords)
        .set({
          ticketStatus: record.ticketStatus === "REOPENED" ? "REOPENED" : "FLAGGED_FOR_REVIEW",
          flaggedAt: now,
          flaggedByUserId: input.actor?.userId ?? null,
          flaggedByLabel: input.actor?.actorLabel ?? null,
          flagReason: `Invoice ${input.invoice.invoiceNumber} was issued before this ticket was finalized`,
        })
        .where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, record.id)))
        .returning();

      await this.recordAuditLogTx(tx, {
        entityType: "service_record",
        entityId: record.id,
        action: "prefinalization_issue_override",
        actor: input.actor,
        before: record,
        after: flagged,
      });
    }
  }

  // The posting-side half of the D3 flag: a ticket entering office review on
  // a visit whose invoice is already ISSUED (never a DRAFT - drafting a visit
  // and then posting its tickets is the normal order) is flagged on the way
  // in. Covers the service that had no ticket when a manager issued early, and
  // a reopened ticket re-posted after the visit was invoiced normally. System
  // actor: no person chose this, the rule did.
  private async flagTicketIfVisitAlreadyInvoicedTx(tx: DbTransaction, record: ServiceRecord): Promise<ServiceRecord> {
    if (!record.appointmentId || record.ticketStatus !== "OFFICE_REVIEW_PENDING" || record.readyForBilling) {
      return record;
    }

    const group = await this.getAppointmentBillingGroupTx(tx, record.appointmentId);
    const siblingRecordIds = Array.from(new Set([record.id, ...(group?.records ?? []).map((sibling) => sibling.id)]));
    const invoice = await this.findInvoiceForVisitTx(tx, record.appointmentId, siblingRecordIds);
    if (!invoice || !isInvoiceIssued(invoice.status)) {
      return record;
    }

    const [flagged] = await tx
      .update(serviceRecords)
      .set({
        ticketStatus: "FLAGGED_FOR_REVIEW",
        flaggedAt: new Date(),
        flaggedByUserId: null,
        flaggedByLabel: null,
        flagReason: `Invoice ${invoice.invoiceNumber} was issued before this ticket was finalized`,
      })
      .where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, record.id)))
      .returning();

    await this.recordAuditLogTx(tx, {
      entityType: "service_record",
      entityId: record.id,
      action: "prefinalization_issue_override",
      before: record,
      after: flagged,
    });

    return flagged;
  }

  // Q3, shared by the two appointment-cancel paths (the disposition, both
  // modes, and the agreement cancellation). Undefined decision with drafts
  // present throws so the caller can prompt; true voids them inside this
  // same transaction (audit-logged like any void); false leaves them as
  // DRAFTs on a cancelled visit - an explicit choice, visible on the invoice
  // list, voidable later, never a silent orphan. Returns how many were voided.
  private async resolveDraftInvoicesOnCancelTx(
    tx: DbTransaction,
    appointmentIds: string[],
    voidDraftInvoices: boolean | undefined,
    actor: AuditActor | null,
  ): Promise<number> {
    if (!appointmentIds.length) {
      return 0;
    }

    const drafts = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.orgId, this.orgId), inArray(invoices.appointmentId, appointmentIds), eq(invoices.status, "DRAFT")));
    if (!drafts.length) {
      return 0;
    }

    if (voidDraftInvoices === undefined) {
      throw new DraftInvoiceDecisionRequiredError(
        drafts.map((draft) => ({ id: draft.id, invoiceNumber: draft.invoiceNumber, appointmentId: draft.appointmentId, totalAmountCents: draft.totalAmountCents })),
      );
    }
    if (!voidDraftInvoices) {
      return 0;
    }

    for (const draft of drafts) {
      await this.voidInvoiceTx(tx, draft, actor);
    }
    return drafts.length;
  }

  // The one place VOID is written. Idempotent: voiding a void is a no-op with
  // no second audit row. Money applied to the invoice is released back to the
  // location's unapplied balance first (each release audit-logged with the
  // void as its reason) - a VOID invoice owes nothing and can hold nothing,
  // and stranding a payment on one would make it vanish from every balance.
  // All three stored rollups are zeroed here by hand (what computeInvoiceRollup
  // answers for VOID): pendingAppliedCents was missed when Pass 7.6 added it,
  // so an invoice voided while a PENDING payment was applied kept that amount
  // as "pending confirmation" after the release - the Phase 1 verification
  // defect, fixed in Pass 10 with a one-shot backfill in payments-bootstrap.ts.
  private async voidInvoiceTx(tx: DbTransaction, invoice: Invoice, actor: AuditActor | null | undefined): Promise<Invoice> {
    if (invoice.status === "VOID") {
      return invoice;
    }

    await this.releaseAllApplicationsForInvoiceTx(tx, invoice, `Invoice ${invoice.invoiceNumber} voided`, actor ?? null);

    const [voided] = await tx
      .update(invoices)
      .set({ status: "VOID", amountPaidCents: 0, balanceDueCents: 0, pendingAppliedCents: 0, paidDate: null })
      .where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoice.id)))
      .returning();

    await this.recordAuditLogTx(tx, {
      entityType: "invoice",
      entityId: invoice.id,
      action: "invoice_voided",
      actor,
      before: invoice,
      after: voided,
    });

    return voided;
  }

  // Schedule-driven per PLAN_BILLING_V1.md §1.6 path 2 - the primary path
  // for agreement revenue. Called by the nightly billing run
  // (server/jobs/billing-run.ts) once per due period; idempotent via the
  // permanent unique index on billing_events (agreementId, periodKey), with
  // both a pre-check and a catch on a genuine race, same shape as
  // generateInvoiceFromServiceRecord.
  async generateScheduleDrivenInvoice(input: GenerateScheduleDrivenInvoiceInput): Promise<Invoice> {
    return db.transaction(async (tx) => {
      const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, input.agreementId)));
      if (!agreement) {
        throw new Error("Agreement not found");
      }

      const [existingEvent] = await tx
        .select()
        .from(billingEvents)
        .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.agreementId, input.agreementId), eq(billingEvents.periodKey, input.periodKey)));
      if (existingEvent?.invoiceId) {
        const [existingInvoice] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, existingEvent.invoiceId)));
        if (existingInvoice) {
          // Still advance nextBillingDate even on this already-billed path -
          // it should be a no-op in normal operation (creating the event and
          // advancing the date are atomic in the same transaction below), but
          // if this period is ever revisited with a stale nextBillingDate
          // anyway (a manual re-trigger, a bug elsewhere), the agreement must
          // not get stuck re-attempting an already-billed period forever.
          if (agreement.nextBillingDate !== input.nextBillingDate) {
            const [advancedAgreement] = await tx
              .update(agreements)
              .set({ nextBillingDate: input.nextBillingDate as any, updatedAt: new Date() })
              .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)))
              .returning();
            if (advancedAgreement) {
              await this.auditAgreementAdvanceTx(tx, agreement, advancedAgreement);
            }
          }
          return existingInvoice;
        }
      }

      // The same resolver every other issuing path uses (Pass 11c replaced an
      // inline copy of the snapshot here, which would have missed the parties).
      const { accountId, billingProfileSnapshot, dueDate } = await this.resolveInvoiceTermsForLocationTx(tx, agreement.locationId);

      const taxDecision = await this.resolveTaxDecision(tx, {
        accountId,
        locationId: agreement.locationId,
        serviceTypeId: agreement.serviceTypeId,
        amountCents: input.amountCents,
      });

      const insertInvoiceRow = async () => {
        const invoiceNumber = await this.getNextInvoiceNumber(tx);
        const [invoice] = await tx
          .insert(invoices)
          .values({
            orgId: this.orgId,
            customerId: agreement.customerId,
            locationId: agreement.locationId ?? null,
            serviceRecordId: null,
            invoiceNumber,
            billingProfileSnapshot,
            taxSnapshot: taxDecision.snapshot,
            amountCents: input.amountCents,
            taxCents: taxDecision.taxCents,
            totalAmountCents: input.amountCents + taxDecision.taxCents,
            status: deriveInvoiceStatus({ totalAmountCents: input.amountCents + taxDecision.taxCents }),
            balanceDueCents: input.amountCents + taxDecision.taxCents,
            issuedAt: new Date(),
            dueDate,
            notes: null,
          })
          .returning();
        return invoice;
      };

      let invoice: Invoice;
      let billingEvent: BillingEvent;
      try {
        invoice = await insertInvoiceRow();
        [billingEvent] = await tx
          .insert(billingEvents)
          .values({
            orgId: this.orgId,
            agreementId: agreement.id,
            source: "SCHEDULE_DRIVEN",
            periodKey: input.periodKey,
            amountCents: input.amountCents,
            invoiceId: invoice.id,
          })
          .returning();
      } catch (err: any) {
        if (err?.code === "23505") {
          const [raceWinner] = await tx
            .select()
            .from(billingEvents)
            .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.agreementId, input.agreementId), eq(billingEvents.periodKey, input.periodKey)));
          if (raceWinner?.invoiceId) {
            const [raceInvoice] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, raceWinner.invoiceId)));
            if (raceInvoice) {
              return raceInvoice;
            }
          }
        }
        throw err;
      }
      void billingEvent;

      await tx.insert(invoiceLineItems).values({
        orgId: this.orgId,
        invoiceId: invoice.id,
        lineType: "SERVICE",
        description: `${agreement.agreementName} - scheduled charge (${input.periodKey})`,
        quantity: 1,
        unitPriceCents: input.amountCents,
        amountCents: input.amountCents,
        taxable: taxDecision.taxable,
        taxCents: taxDecision.taxCents,
        sortOrder: 0,
      });

      // Pass 32 (C5.1a): the billing run advancing nextBillingDate is the
      // agreement's schedule executing - its `update`, System (the invoice
      // row beside it is audited already).
      const [advancedAgreement] = await tx
        .update(agreements)
        .set({ nextBillingDate: input.nextBillingDate as any, updatedAt: new Date() })
        .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id)))
        .returning();
      if (advancedAgreement) {
        await this.auditAgreementAdvanceTx(tx, agreement, advancedAgreement);
      }

      return invoice;
    });
  }

  // Notes and due date only. Status, amount paid and balance due are derived
  // from the ledger (D5) and cannot be set here - "Mark Paid" ended with
  // Pass 6; recording a payment is what marks an invoice paid now.
  //
  // D7 (Pass 8): the due date is a term of the receivable, so a change here
  // is recorded as an `update` on the invoice, in the same transaction. A
  // PATCH that changes nothing writes no row.
  async updateInvoice(id: string, data: Partial<InsertInvoice>, actor?: AuditActor | null): Promise<Invoice | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)));
      if (!existing) {
        return undefined;
      }
      if (existing.status === "VOID") {
        throw new Error("Voided invoices cannot be changed");
      }
      if (data.status !== undefined || data.amountPaidCents !== undefined || data.balanceDueCents !== undefined || data.paidDate !== undefined) {
        throw new Error("Invoice status and paid amounts are derived from recorded payments; record a payment instead");
      }

      const [inv] = await tx.update(invoices).set(data).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id))).returning();
      const dueDateChanged = (existing.dueDate?.getTime() ?? null) !== (inv.dueDate?.getTime() ?? null);
      if (dueDateChanged || (existing.notes ?? null) !== (inv.notes ?? null)) {
        await this.recordAuditLogTx(tx, {
          entityType: "invoice",
          entityId: inv.id,
          action: "update",
          actor,
          before: existing,
          after: inv,
        });
      }
      return inv;
    });
  }

  // Pass 11b (PLAN_ROADMAP_V2.md C2.1b): the repair for an invoice created
  // before a manual invoice required a location - INV-000001 and INV-000072
  // on the dev DB, each on a two-location customer, which is why Pass 10
  // reported them instead of guessing. The office picks the location, under
  // the rule createManualInvoice applies: one of THIS customer's locations
  // (canon rule 1), never another customer's, never none. Not a transfer: an
  // invoice that already has a location is refused, since moving one would
  // move it between two location balances and nothing here re-resolves the
  // terms it was issued under - the snapshots stay frozen. The rollups do not
  // depend on the location, so nothing is recomputed. Recorded as an
  // `update` on the invoice with the before / after rows, like the notes /
  // due-date PATCH (Pass 8).
  async assignInvoiceLocation(id: string, locationId: string, actor?: AuditActor | null): Promise<Invoice | undefined> {
    return db.transaction(async (tx) => {
      const [existing] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)));
      if (!existing) {
        return undefined;
      }
      if (existing.status === "VOID") {
        throw new Error("Voided invoices cannot be changed");
      }
      if (existing.locationId) {
        throw new Error(`Invoice ${existing.invoiceNumber} already has a location; assigning one is only for invoices that have none`);
      }

      const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
      if (!location) {
        throw new Error("Location not found");
      }
      if (location.customerId !== existing.customerId) {
        throw new Error("The location belongs to a different customer");
      }

      const [updated] = await tx
        .update(invoices)
        .set({ locationId: location.id })
        .where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: updated.id,
        action: "update",
        actor,
        before: existing,
        after: updated,
      });
      return updated;
    });
  }

  async voidInvoice(id: string, actor?: AuditActor | null): Promise<Invoice | undefined> {
    return db.transaction(async (tx) => {
      const [invoice] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, id)));
      if (!invoice) {
        return undefined;
      }
      return this.voidInvoiceTx(tx, invoice, actor);
    });
  }

  // ---------------------------------------------------------------------------
  // Payments ledger - PLAN_BILLING_V1_1.md D5, with D4's location-level
  // unapplied balance and the initial-charge receivable.
  //
  // Discipline, in one place:
  // - Append-only. A payment / credit memo is recorded once; its lifecycle
  //   (confirm, void, refund) is a stamped transition, never an edit of the
  //   amount. An application is released, never deleted (§2.5).
  // - The invoice rollup is recomputed from the ledger inside the same
  //   transaction as every change that affects it, under a row lock on the
  //   invoice, so two concurrent applications cannot jointly overpay.
  // - PENDING payments can be applied (they show on the invoice) but do not
  //   count toward amountPaidCents until confirmed; confirmation is what flips
  //   the invoice, atomically, for every invoice the payment sits on.
  // - Every act is audit-logged: lifecycle on the payment / credit memo
  //   entity, application and release on the invoice entity (the invoice is
  //   what changed), carrying the application row so the reason is in the
  //   trail.
  // ---------------------------------------------------------------------------

  async getPaymentsByLocation(locationId: string): Promise<Payment[]> {
    return db
      .select()
      .from(payments)
      .where(and(eq(payments.orgId, this.orgId), eq(payments.locationId, locationId)))
      .orderBy(desc(payments.receivedAt), desc(payments.createdAt));
  }

  // Only payments that NAMED the visit at collection. Not a guess by location,
  // date and technician - that misleads on a day with two visits at one
  // location, which is why the column exists.
  async getPaymentsByAppointment(appointmentId: string): Promise<Payment[]> {
    return db
      .select()
      .from(payments)
      .where(and(eq(payments.orgId, this.orgId), eq(payments.appointmentId, appointmentId)))
      .orderBy(asc(payments.receivedAt), asc(payments.createdAt));
  }

  async getPayment(id: string): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.id, id)));
    return payment;
  }

  // The Payments screen's org-wide read (D5 owner review of Pass 7.5, item
  // 4). Filters are applied in SQL so the office can narrow a year of
  // payments without downloading it; the page is capped and `total` says
  // when the cap cut it. The summary deliberately ignores the STATUS filter:
  // the tiles report what is pending and what is confirmed for the range /
  // collector / method / search in view, whichever status the list shows.
  // Dates are UTC calendar days, the clock every date-only value here keeps.
  async listPayments(filters: PaymentListFilters): Promise<PaymentListResult> {
    const limit = Math.min(Math.max(Math.trunc(filters.limit ?? PAYMENT_LIST_DEFAULT_LIMIT), 1), PAYMENT_LIST_MAX_LIMIT);

    const scope: SQL[] = [eq(payments.orgId, this.orgId)];
    if (filters.method?.length) scope.push(inArray(payments.method, filters.method));
    if (filters.receivedFrom) scope.push(gte(payments.receivedAt, utcDayRange(filters.receivedFrom, filters.receivedFrom).start));
    if (filters.receivedTo) scope.push(lt(payments.receivedAt, utcDayRange(filters.receivedTo, filters.receivedTo).endExclusive));
    if (filters.collectedByUserId) scope.push(eq(payments.collectedByUserId, filters.collectedByUserId));
    const term = filters.search?.trim();
    if (term) {
      // The customer and location matches are subqueries rather than joins so
      // the count and the summary below can run on `payments` alone.
      const pattern = `%${term.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;
      scope.push(
        or(
          inArray(
            payments.customerId,
            db
              .select({ id: customers.id })
              .from(customers)
              .where(and(eq(customers.orgId, this.orgId), or(ilike(sql`${customers.firstName} || ' ' || ${customers.lastName}`, pattern), ilike(customers.companyName, pattern)))),
          ),
          inArray(
            payments.locationId,
            db
              .select({ id: locations.id })
              .from(locations)
              .where(and(eq(locations.orgId, this.orgId), or(ilike(locations.name, pattern), ilike(locations.address, pattern), ilike(locations.city, pattern)))),
          ),
          ilike(payments.checkNumber, pattern),
          ilike(payments.referenceNumber, pattern),
          ilike(payments.memo, pattern),
        )!,
      );
    }
    const listed: SQL[] = filters.status?.length ? [...scope, inArray(payments.status, filters.status)] : scope;

    const rows = await db
      .select({
        payment: payments,
        customer: { firstName: customers.firstName, lastName: customers.lastName, companyName: customers.companyName },
        location: { name: locations.name, address: locations.address, city: locations.city },
        appointmentScheduledDate: appointments.scheduledDate,
      })
      .from(payments)
      .innerJoin(customers, eq(payments.customerId, customers.id))
      .innerJoin(locations, eq(payments.locationId, locations.id))
      .leftJoin(appointments, eq(payments.appointmentId, appointments.id))
      .where(and(...listed))
      .orderBy(desc(payments.receivedAt), desc(payments.createdAt))
      .limit(limit);

    const [{ total }] = await db.select({ total: count() }).from(payments).where(and(...listed));

    // Pass 45: a payment refunded in part counts for what is left of it.
    const summaryRows = await db
      .select({ status: payments.status, method: payments.method, cents: sql<string>`coalesce(sum(${payments.amountCents} - ${payments.refundedCents}), 0)`, n: count() })
      .from(payments)
      .where(and(...scope))
      .groupBy(payments.status, payments.method);
    const summary: PaymentListSummary = { pendingCents: 0, pendingCount: 0, pendingCashCents: 0, pendingCashCount: 0, confirmedCents: 0, confirmedCount: 0 };
    for (const row of summaryRows) {
      const cents = Number(row.cents ?? 0);
      const n = Number(row.n);
      if (row.status === "PENDING") {
        summary.pendingCents += cents;
        summary.pendingCount += n;
        if (row.method === "CASH") {
          summary.pendingCashCents += cents;
          summary.pendingCashCount += n;
        }
      } else if (paymentCountsAsPaid(row.status)) {
        // CONFIRMED cash / check and CAPTURED card charges (Pass 41): money that counts.
        summary.confirmedCents += cents;
        summary.confirmedCount += n;
      }
    }

    // Everyone who has recorded a payment, newest label per user (a renamed
    // user keeps one entry), independent of the filters so the dropdown does
    // not shrink as the office narrows the list.
    const collectorRows = await db
      .select({ userId: payments.collectedByUserId, label: payments.collectedByLabel, latest: max(payments.createdAt) })
      .from(payments)
      .where(and(eq(payments.orgId, this.orgId), isNotNull(payments.collectedByUserId)))
      .groupBy(payments.collectedByUserId, payments.collectedByLabel)
      .orderBy(desc(max(payments.createdAt)));
    const collectorById = new Map<string, PaymentCollectorOption>();
    for (const row of collectorRows) {
      if (!row.userId || collectorById.has(row.userId)) continue;
      collectorById.set(row.userId, { userId: row.userId, label: row.label || row.userId });
    }
    const collectors = Array.from(collectorById.values()).sort((a, b) => a.label.localeCompare(b.label));

    const applied = await this.appliedCentsByPaymentTx(db, rows.map((row) => row.payment.id));
    const listRows: PaymentListRow[] = rows.map(({ payment, customer, location, appointmentScheduledDate }) => ({
      id: payment.id,
      customerId: payment.customerId,
      locationId: payment.locationId,
      appointmentId: payment.appointmentId ?? null,
      designatedAgreementId: payment.designatedAgreementId ?? null,
      method: payment.method,
      status: payment.status,
      amountCents: payment.amountCents,
      refundedCents: payment.refundedCents,
      appliedCents: applied.get(payment.id) ?? 0,
      checkNumber: payment.checkNumber ?? null,
      referenceNumber: payment.referenceNumber ?? null,
      memo: payment.memo ?? null,
      receivedAt: payment.receivedAt.toISOString(),
      createdAt: payment.createdAt.toISOString(),
      collectedByUserId: payment.collectedByUserId ?? null,
      collectedByLabel: payment.collectedByLabel ?? null,
      confirmedByLabel: payment.confirmedByLabel ?? null,
      confirmedAt: payment.confirmedAt ? payment.confirmedAt.toISOString() : null,
      voidReason: payment.voidReason ?? null,
      refundReason: payment.refundReason ?? null,
      failureMessage: payment.failureMessage ?? null,
      customerLabel: `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim() || customer.companyName || location.name,
      locationName: location.name,
      locationAddress: [location.address, location.city].filter(Boolean).join(", "),
      appointmentScheduledAt: appointmentScheduledDate ? appointmentScheduledDate.toISOString() : null,
    }));

    return { payments: listRows, total: Number(total), limit, summary, collectors };
  }

  // The deposit-slip view: what was collected in a range, grouped in
  // summarizeCollections() (shared, pure) so a script can exercise the
  // grouping without a server. Nothing is stored.
  async getCollectionsReport(range: { receivedFrom: string; receivedTo: string }): Promise<CollectionsReport> {
    const { start, endExclusive } = utcDayRange(range.receivedFrom, range.receivedTo);
    const rows = await db
      .select({
        id: payments.id,
        status: payments.status,
        method: payments.method,
        amountCents: payments.amountCents,
        refundedCents: payments.refundedCents,
        receivedAt: payments.receivedAt,
        collectedByUserId: payments.collectedByUserId,
        collectedByLabel: payments.collectedByLabel,
      })
      .from(payments)
      .where(and(eq(payments.orgId, this.orgId), gte(payments.receivedAt, start), lt(payments.receivedAt, endExclusive)));
    return summarizeCollections(
      rows.map((row) => ({ ...row, receivedAt: row.receivedAt.toISOString() })),
      range,
    );
  }

  async getCreditMemosByLocation(locationId: string): Promise<CreditMemo[]> {
    return db
      .select()
      .from(creditMemos)
      .where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.locationId, locationId)))
      .orderBy(desc(creditMemos.issuedAt));
  }

  async getCreditMemo(id: string): Promise<CreditMemo | undefined> {
    const [memo] = await db.select().from(creditMemos).where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.id, id)));
    return memo;
  }

  // §2.5's row lock. Applications decrement a running balance by variable
  // amounts, which the unique-index-plus-23505 pattern used elsewhere cannot
  // protect; SELECT ... FOR UPDATE serializes them on the invoice row.
  private async lockInvoiceTx(tx: DbTransaction, invoiceId: string): Promise<Invoice | undefined> {
    const [invoice] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)))
      .for("update");
    return invoice;
  }

  private async lockPaymentTx(tx: DbTransaction, paymentId: string): Promise<Payment | undefined> {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.orgId, this.orgId), eq(payments.id, paymentId)))
      .for("update");
    return payment;
  }

  private async lockCreditMemoTx(tx: DbTransaction, creditMemoId: string): Promise<CreditMemo | undefined> {
    const [memo] = await tx
      .select()
      .from(creditMemos)
      .where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.id, creditMemoId)))
      .for("update");
    return memo;
  }

  // Unreleased applications on one invoice, split by whether they count yet.
  // CONFIRMED payments and ISSUED credit memos count toward amount paid;
  // PENDING payments are shown but not counted (D5). `allCents` caps further
  // applications - pending included, so two pending payments cannot jointly
  // overpay an invoice that will later confirm both.
  private async sumInvoiceApplicationsTx(
    tx: DbTransaction,
    invoiceId: string,
  ): Promise<{ paidCents: number; pendingCents: number; allCents: number }> {
    const paymentRows = await tx
      .select({ amountCents: paymentApplications.amountCents, status: payments.status })
      .from(paymentApplications)
      .innerJoin(payments, eq(paymentApplications.paymentId, payments.id))
      .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.invoiceId, invoiceId), eq(paymentApplications.released, false)));
    const creditRows = await tx
      .select({ amountCents: creditApplications.amountCents, status: creditMemos.status })
      .from(creditApplications)
      .innerJoin(creditMemos, eq(creditApplications.creditMemoId, creditMemos.id))
      .where(and(eq(creditApplications.orgId, this.orgId), eq(creditApplications.invoiceId, invoiceId), eq(creditApplications.released, false)));

    let paidCents = 0;
    let pendingCents = 0;
    for (const row of paymentRows) {
      if (paymentCountsAsPaid(row.status)) {
        paidCents += row.amountCents;
      } else if (paymentHoldsValue(row.status)) {
        pendingCents += row.amountCents;
      }
    }
    for (const row of creditRows) {
      if (row.status === "ISSUED") {
        paidCents += row.amountCents;
      }
    }
    return { paidCents, pendingCents, allCents: paidCents + pendingCents };
  }

  // §2.5: recompute the invoice's rollup from the ledger - fresh, never
  // incremented, so a missed update heals on the next one. The caller holds
  // the row lock. paidDate is stamped the first time the rollup lands on PAID
  // and cleared if a release reopens the balance; display only.
  private async recomputeInvoiceRollupTx(tx: DbTransaction, invoice: Invoice): Promise<Invoice> {
    const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
    const rollup = computeInvoiceRollup({
      totalAmountCents: invoice.totalAmountCents,
      amountPaidCents: sums.paidCents,
      pendingAppliedCents: sums.pendingCents,
      currentStatus: invoice.status,
    });
    const [updated] = await tx
      .update(invoices)
      .set({
        amountPaidCents: rollup.amountPaidCents,
        balanceDueCents: rollup.balanceDueCents,
        pendingAppliedCents: rollup.pendingAppliedCents,
        status: rollup.status,
        paidDate: rollup.status === "PAID" ? invoice.paidDate ?? new Date() : null,
      })
      .where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoice.id)))
      .returning();
    return updated;
  }

  // sum of unreleased applications per source, for "how much is left".
  private async appliedCentsByPaymentTx(reader: Pick<typeof db, "select">, paymentIds: string[]): Promise<Map<string, number>> {
    if (!paymentIds.length) {
      return new Map();
    }
    const rows = await reader
      .select({ paymentId: paymentApplications.paymentId, appliedCents: sql<number>`coalesce(sum(${paymentApplications.amountCents}), 0)::int` })
      .from(paymentApplications)
      .where(and(eq(paymentApplications.orgId, this.orgId), inArray(paymentApplications.paymentId, paymentIds), eq(paymentApplications.released, false)))
      .groupBy(paymentApplications.paymentId);
    return new Map(rows.map((row) => [row.paymentId, row.appliedCents]));
  }

  private async appliedCentsByCreditMemoTx(reader: Pick<typeof db, "select">, creditMemoIds: string[]): Promise<Map<string, number>> {
    if (!creditMemoIds.length) {
      return new Map();
    }
    const rows = await reader
      .select({ creditMemoId: creditApplications.creditMemoId, appliedCents: sql<number>`coalesce(sum(${creditApplications.amountCents}), 0)::int` })
      .from(creditApplications)
      .where(and(eq(creditApplications.orgId, this.orgId), inArray(creditApplications.creditMemoId, creditMemoIds), eq(creditApplications.released, false)))
      .groupBy(creditApplications.creditMemoId);
    return new Map(rows.map((row) => [row.creditMemoId, row.appliedCents]));
  }

  // The unapplied pool (§5 Q2: payments and credit memos are one pool).
  // Every payment that still holds value (PENDING or CONFIRMED) and every
  // ISSUED credit memo with money left on it, oldest first. Callers filter
  // by status: the location switcher counts only confirmed money, the D4
  // prompt offers pending too and says so.
  private async collectUnappliedSourcesTx(
    reader: Pick<typeof db, "select">,
    paymentRows: Payment[],
    creditRows: CreditMemo[],
  ): Promise<Array<UnappliedSource & { locationId: string }>> {
    const livePayments = paymentRows.filter((payment) => paymentHoldsValue(payment.status));
    const liveCredits = creditRows.filter((memo) => memo.status === "ISSUED");
    const appliedByPayment = await this.appliedCentsByPaymentTx(reader, livePayments.map((payment) => payment.id));
    const appliedByCredit = await this.appliedCentsByCreditMemoTx(reader, liveCredits.map((memo) => memo.id));

    const sources: Array<UnappliedSource & { locationId: string }> = [];
    for (const payment of livePayments) {
      // Pass 45: what the payment is still worth (amount less refunds) less what is applied.
      const unappliedCents = paymentNetCents(payment) - (appliedByPayment.get(payment.id) ?? 0);
      if (unappliedCents <= 0) continue;
      sources.push({
        kind: "payment",
        id: payment.id,
        status: payment.status,
        label: payment.method,
        amountCents: payment.amountCents,
        unappliedCents,
        designatedAgreementId: payment.designatedAgreementId ?? null,
        appointmentId: payment.appointmentId ?? null,
        recordedAt: payment.receivedAt.toISOString(),
        locationId: payment.locationId,
      });
    }
    for (const memo of liveCredits) {
      const unappliedCents = memo.amountCents - (appliedByCredit.get(memo.id) ?? 0);
      if (unappliedCents <= 0) continue;
      sources.push({
        kind: "credit_memo",
        id: memo.id,
        status: memo.status,
        label: memo.reasonCode,
        amountCents: memo.amountCents,
        unappliedCents,
        designatedAgreementId: null,
        appointmentId: null,
        recordedAt: memo.issuedAt.toISOString(),
        locationId: memo.locationId,
      });
    }
    return sources.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  }

  private async unappliedSourcesForLocationTx(reader: Pick<typeof db, "select">, locationId: string): Promise<Array<UnappliedSource & { locationId: string }>> {
    const locationPayments = await reader.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.locationId, locationId)));
    const locationCredits = await reader.select().from(creditMemos).where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.locationId, locationId)));
    return this.collectUnappliedSourcesTx(reader, locationPayments, locationCredits);
  }

  async recordPayment(input: RecordPaymentInput): Promise<RecordPaymentResult> {
    if (!isManualPaymentMethod(input.method)) {
      throw new Error("Only cash, check and other payments can be recorded until card processing lands");
    }
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error("Payment amount must be greater than zero");
    }

    return db.transaction(async (tx) => {
      const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      if (!location) {
        throw new Error("Location not found");
      }
      if (input.designatedAgreementId) {
        const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, input.designatedAgreementId)));
        if (!agreement) {
          throw new Error("Designated agreement not found");
        }
        if (agreement.locationId !== location.id) {
          throw new Error("The designated agreement belongs to a different location");
        }
      }
      if (input.appointmentId) {
        // Validated the way the agreement designation is: the visit must exist
        // and sit at the location the money lands on. appointments.locationId
        // is nullable, so an appointment without one is placed by its
        // services (the same join every other visit rollup uses).
        const [appointment] = await tx.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, input.appointmentId)));
        if (!appointment) {
          throw new Error("Appointment not found");
        }
        const appointmentLocationIds = new Set<string>();
        if (appointment.locationId) {
          appointmentLocationIds.add(appointment.locationId);
        } else {
          const linkedServices = await this.getLinkedServicesForAppointmentTx(tx, appointment.id, appointment.serviceId);
          for (const service of linkedServices) appointmentLocationIds.add(service.locationId);
        }
        if (!appointmentLocationIds.has(location.id)) {
          throw new Error("The appointment is at a different location than the payment");
        }
      }

      const [payment] = await tx
        .insert(payments)
        .values({
          orgId: this.orgId,
          customerId: location.customerId,
          locationId: location.id,
          method: input.method,
          amountCents: input.amountCents,
          // Cash and check post PENDING (D5); confirmation is a separate,
          // permission-gated act.
          status: "PENDING",
          designatedAgreementId: input.designatedAgreementId ?? null,
          appointmentId: input.appointmentId ?? null,
          checkNumber: input.checkNumber?.trim() || null,
          referenceNumber: input.referenceNumber?.trim() || null,
          memo: input.memo?.trim() || null,
          receivedAt: input.receivedAt ?? new Date(),
          collectedByUserId: input.actor?.userId ?? null,
          collectedByLabel: input.actor?.actorLabel ?? null,
        })
        .returning();

      await this.recordAuditLogTx(tx, {
        entityType: "payment",
        entityId: payment.id,
        action: "payment_recorded",
        actor: input.actor,
        after: payment,
      });

      if (!input.applyToInvoiceId) {
        // Pass 48: money taken at a visit is a payment for service, so its
        // receipt may go out by itself; money put straight on the account
        // never sends one (decision 1d) - the office sends it when asked.
        if (payment.appointmentId) {
          await this.queueAutomaticPaymentEmailTx(tx, { payment });
        }
        return { payment, application: null, invoice: null };
      }

      const invoice = await this.lockInvoiceTx(tx, input.applyToInvoiceId);
      if (!invoice) {
        throw new Error("Invoice not found");
      }
      const applied = await this.applyPaymentTx(tx, payment, invoice, null, input.actor ?? null);
      await this.queueAutomaticPaymentEmailTx(tx, { payment });
      return { payment, application: applied.application, invoice: applied.invoice };
    });
  }

  // Refuses anything that would make the ledger lie: a source with no value,
  // an invoice that is not a receivable, a mismatch of customer / location,
  // more than the source has, more than the invoice can take. `amountCents`
  // null means "as much as possible", which is what the D4 prompt and the
  // record-and-apply path want.
  private async assertApplicableTx(
    tx: DbTransaction,
    source: { customerId: string; locationId: string; unappliedCents: number; describe: string },
    invoice: Invoice,
    amountCents: number | null,
  ): Promise<number> {
    if (!isInvoiceIssued(invoice.status)) {
      throw new Error(
        invoice.status === "DRAFT"
          ? "A draft invoice is not a receivable; issue it before applying money to it"
          : "A voided invoice cannot receive payments",
      );
    }
    if (invoice.customerId !== source.customerId) {
      throw new Error(`${source.describe} and invoice ${invoice.invoiceNumber} belong to different customers`);
    }
    if (invoice.locationId && invoice.locationId !== source.locationId) {
      throw new Error(`${source.describe} and invoice ${invoice.invoiceNumber} belong to different locations`);
    }

    const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
    const capacityCents = Math.max(invoice.totalAmountCents - sums.allCents, 0);
    const requested = amountCents ?? Math.min(source.unappliedCents, capacityCents);
    if (!Number.isInteger(requested) || requested <= 0) {
      if (source.unappliedCents <= 0) {
        throw new Error(`${source.describe} has no unapplied balance left`);
      }
      if (capacityCents <= 0) {
        throw new Error(`Invoice ${invoice.invoiceNumber} has no balance left to apply against`);
      }
      throw new Error("Application amount must be greater than zero");
    }
    if (requested > source.unappliedCents) {
      throw new Error(`Only ${formatCents(source.unappliedCents)} of ${source.describe.toLowerCase()} is unapplied`);
    }
    if (requested > capacityCents) {
      throw new Error(`Invoice ${invoice.invoiceNumber} can take at most ${formatCents(capacityCents)} more (pending applications included)`);
    }
    return requested;
  }

  private async applyPaymentTx(
    tx: DbTransaction,
    payment: Payment,
    invoice: Invoice,
    amountCents: number | null,
    actor: AuditActor | null,
  ): Promise<{ application: PaymentApplication; invoice: Invoice }> {
    if (!paymentHoldsValue(payment.status)) {
      throw new Error(`A ${payment.status.toLowerCase()} payment cannot be applied`);
    }
    const appliedCents = (await this.appliedCentsByPaymentTx(tx, [payment.id])).get(payment.id) ?? 0;
    const requested = await this.assertApplicableTx(
      tx,
      { customerId: payment.customerId, locationId: payment.locationId, unappliedCents: Math.max(paymentNetCents(payment) - appliedCents, 0), describe: "This payment" },
      invoice,
      amountCents,
    );

    const [application] = await tx
      .insert(paymentApplications)
      .values({
        orgId: this.orgId,
        paymentId: payment.id,
        invoiceId: invoice.id,
        amountCents: requested,
        appliedByUserId: actor?.userId ?? null,
        appliedByLabel: actor?.actorLabel ?? null,
      })
      .returning();
    const updated = await this.recomputeInvoiceRollupTx(tx, invoice);

    await this.recordAuditLogTx(tx, {
      entityType: "invoice",
      entityId: invoice.id,
      action: "payment_applied",
      actor,
      before: invoice,
      after: { ...updated, application },
    });

    return { application, invoice: updated };
  }

  private async applyCreditMemoTx(
    tx: DbTransaction,
    memo: CreditMemo,
    invoice: Invoice,
    amountCents: number | null,
    actor: AuditActor | null,
  ): Promise<{ application: CreditApplication; invoice: Invoice }> {
    if (memo.status !== "ISSUED") {
      throw new Error(`A ${memo.status.toLowerCase()} credit memo cannot be applied`);
    }
    const appliedCents = (await this.appliedCentsByCreditMemoTx(tx, [memo.id])).get(memo.id) ?? 0;
    const requested = await this.assertApplicableTx(
      tx,
      { customerId: memo.customerId, locationId: memo.locationId, unappliedCents: memo.amountCents - appliedCents, describe: "This credit memo" },
      invoice,
      amountCents,
    );

    const [application] = await tx
      .insert(creditApplications)
      .values({
        orgId: this.orgId,
        creditMemoId: memo.id,
        invoiceId: invoice.id,
        amountCents: requested,
        appliedByUserId: actor?.userId ?? null,
        appliedByLabel: actor?.actorLabel ?? null,
      })
      .returning();
    const updated = await this.recomputeInvoiceRollupTx(tx, invoice);

    await this.recordAuditLogTx(tx, {
      entityType: "invoice",
      entityId: invoice.id,
      action: "credit_memo_applied",
      actor,
      before: invoice,
      after: { ...updated, application },
    });

    return { application, invoice: updated };
  }

  async applyPayment(paymentId: string, input: ApplyLedgerSourceInput): Promise<{ application: PaymentApplication; invoice: Invoice } | undefined> {
    return db.transaction(async (tx) => {
      const payment = await this.lockPaymentTx(tx, paymentId);
      if (!payment) {
        return undefined;
      }
      const invoice = await this.lockInvoiceTx(tx, input.invoiceId);
      if (!invoice) {
        throw new Error("Invoice not found");
      }
      return this.applyPaymentTx(tx, payment, invoice, input.amountCents ?? null, input.actor ?? null);
    });
  }

  async applyCreditMemo(creditMemoId: string, input: ApplyLedgerSourceInput): Promise<{ application: CreditApplication; invoice: Invoice } | undefined> {
    return db.transaction(async (tx) => {
      const memo = await this.lockCreditMemoTx(tx, creditMemoId);
      if (!memo) {
        return undefined;
      }
      const invoice = await this.lockInvoiceTx(tx, input.invoiceId);
      if (!invoice) {
        throw new Error("Invoice not found");
      }
      return this.applyCreditMemoTx(tx, memo, invoice, input.amountCents ?? null, input.actor ?? null);
    });
  }

  // Release: the application row stays, flagged with who/when/why, and the
  // rollup stops counting it. Idempotent - releasing a released application
  // returns it as-is with no second audit row.
  async releasePaymentApplication(input: ReleaseApplicationInput): Promise<{ application: PaymentApplication; invoice: Invoice } | undefined> {
    const reason = input.reason?.trim();
    if (!reason) {
      throw new Error("A reason is required to release a payment application");
    }
    return db.transaction(async (tx) => {
      const [application] = await tx
        .select()
        .from(paymentApplications)
        .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.id, input.applicationId)));
      if (!application) {
        return undefined;
      }
      const invoice = await this.lockInvoiceTx(tx, application.invoiceId);
      if (!invoice) {
        throw new Error("Invoice not found");
      }
      if (application.released) {
        return { application, invoice };
      }

      const [released] = await tx
        .update(paymentApplications)
        .set({
          released: true,
          releasedByUserId: input.actor?.userId ?? null,
          releasedByLabel: input.actor?.actorLabel ?? null,
          releasedAt: new Date(),
          releaseReason: reason,
        })
        .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.id, application.id)))
        .returning();
      const updated = await this.recomputeInvoiceRollupTx(tx, invoice);

      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "payment_released",
        actor: input.actor,
        before: invoice,
        after: { ...updated, application: released },
      });

      return { application: released, invoice: updated };
    });
  }

  async releaseCreditApplication(input: ReleaseApplicationInput): Promise<{ application: CreditApplication; invoice: Invoice } | undefined> {
    const reason = input.reason?.trim();
    if (!reason) {
      throw new Error("A reason is required to release a credit application");
    }
    return db.transaction(async (tx) => {
      const [application] = await tx
        .select()
        .from(creditApplications)
        .where(and(eq(creditApplications.orgId, this.orgId), eq(creditApplications.id, input.applicationId)));
      if (!application) {
        return undefined;
      }
      const invoice = await this.lockInvoiceTx(tx, application.invoiceId);
      if (!invoice) {
        throw new Error("Invoice not found");
      }
      if (application.released) {
        return { application, invoice };
      }

      const [released] = await tx
        .update(creditApplications)
        .set({
          released: true,
          releasedByUserId: input.actor?.userId ?? null,
          releasedByLabel: input.actor?.actorLabel ?? null,
          releasedAt: new Date(),
          releaseReason: reason,
        })
        .where(and(eq(creditApplications.orgId, this.orgId), eq(creditApplications.id, application.id)))
        .returning();
      const updated = await this.recomputeInvoiceRollupTx(tx, invoice);

      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "credit_memo_released",
        actor: input.actor,
        before: invoice,
        after: { ...updated, application: released },
      });

      return { application: released, invoice: updated };
    });
  }

  // Used by voidInvoiceTx: everything applied to the invoice goes back to the
  // location's unapplied pool. No rollup recompute here - the void that
  // follows zeroes the invoice's amounts itself.
  private async releaseAllApplicationsForInvoiceTx(tx: DbTransaction, invoice: Invoice, reason: string, actor: AuditActor | null): Promise<void> {
    const stamps = {
      released: true,
      releasedByUserId: actor?.userId ?? null,
      releasedByLabel: actor?.actorLabel ?? null,
      releasedAt: new Date(),
      releaseReason: reason,
    };
    const paymentRows = await tx
      .select()
      .from(paymentApplications)
      .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.invoiceId, invoice.id), eq(paymentApplications.released, false)));
    for (const application of paymentRows) {
      const [released] = await tx
        .update(paymentApplications)
        .set(stamps)
        .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.id, application.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "payment_released",
        actor,
        before: invoice,
        after: { ...invoice, application: released },
      });
    }
    const creditRows = await tx
      .select()
      .from(creditApplications)
      .where(and(eq(creditApplications.orgId, this.orgId), eq(creditApplications.invoiceId, invoice.id), eq(creditApplications.released, false)));
    for (const application of creditRows) {
      const [released] = await tx
        .update(creditApplications)
        .set(stamps)
        .where(and(eq(creditApplications.orgId, this.orgId), eq(creditApplications.id, application.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "credit_memo_released",
        actor,
        before: invoice,
        after: { ...invoice, application: released },
      });
    }
  }

  // PENDING -> CONFIRMED. This is the moment the money counts: every invoice
  // the payment is applied to is re-rolled in the same transaction and gets
  // its own audit row, so an invoice's trail shows why it flipped to PAID.
  // Who may confirm (cash vs. check) is the route's decision.
  async confirmPayment(id: string, actor?: AuditActor | null): Promise<Payment | undefined> {
    return db.transaction(async (tx) => {
      const payment = await this.lockPaymentTx(tx, id);
      if (!payment) {
        return undefined;
      }
      if (payment.status === "CONFIRMED") {
        return payment;
      }
      // Pass 41: a card charge is settled by the provider's answer (CAPTURED
      // or FAILED), never by a user's word.
      if (isProviderBackedPaymentMethod(payment.method)) {
        throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.PROVIDER_BACKED, "A card payment is settled by the payment provider and cannot be confirmed by hand");
      }
      if (payment.status !== "PENDING") {
        throw new Error(`A ${payment.status.toLowerCase()} payment cannot be confirmed`);
      }

      const [confirmed] = await tx
        .update(payments)
        .set({
          status: "CONFIRMED",
          confirmedByUserId: actor?.userId ?? null,
          confirmedByLabel: actor?.actorLabel ?? null,
          confirmedAt: new Date(),
        })
        .where(and(eq(payments.orgId, this.orgId), eq(payments.id, payment.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "payment",
        entityId: payment.id,
        action: "payment_confirmed",
        actor,
        before: payment,
        after: confirmed,
      });

      const applications = await tx
        .select({ invoiceId: paymentApplications.invoiceId })
        .from(paymentApplications)
        .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.paymentId, payment.id), eq(paymentApplications.released, false)));
      for (const invoiceId of Array.from(new Set(applications.map((row) => row.invoiceId)))) {
        const invoice = await this.lockInvoiceTx(tx, invoiceId);
        if (!invoice) continue;
        const updated = await this.recomputeInvoiceRollupTx(tx, invoice);
        await this.recordAuditLogTx(tx, {
          entityType: "invoice",
          entityId: invoice.id,
          action: "payment_confirmed",
          actor,
          before: invoice,
          after: { ...updated, paymentId: payment.id },
        });
      }

      return confirmed;
    });
  }

  // Batch confirmation for the Payments screen's queue. Each payment goes
  // through confirmPayment() above - its own transaction, its own audit rows,
  // the invoices it sits on re-rolled - so one refusal never rolls back the
  // rest, and the result says which were skipped and why. `allowCash` is the
  // route's permission decision (CONFIRM_CASH_PAYMENT), applied here per row
  // because only this loop sees each payment's method: a support user's cash
  // is skipped and reported, not a 403 for the whole batch. A payment that
  // changes state between the read here and the lock in confirmPayment() is
  // handled by confirmPayment()'s own checks (an already-confirmed one is
  // returned as-is and writes no second audit row).
  async confirmPayments(paymentIds: string[], input: { actor?: AuditActor | null; allowCash: boolean }): Promise<BatchConfirmResult> {
    const result: BatchConfirmResult = { confirmed: [], skipped: [] };
    for (const id of Array.from(new Set(paymentIds))) {
      const payment = await this.getPayment(id);
      if (!payment) {
        result.skipped.push({ id, reason: "Payment not found" });
        continue;
      }
      if (payment.status === "CONFIRMED") {
        result.skipped.push({ id, reason: "Already confirmed" });
        continue;
      }
      if (payment.status !== "PENDING") {
        result.skipped.push({ id, reason: `A ${payment.status.toLowerCase()} payment cannot be confirmed` });
        continue;
      }
      if (payment.method === "CASH" && !input.allowCash) {
        result.skipped.push({ id, reason: CASH_CONFIRM_AUTHORITY_MESSAGE });
        continue;
      }
      try {
        const confirmed = await this.confirmPayment(id, input.actor);
        if (!confirmed) {
          result.skipped.push({ id, reason: "Payment not found" });
          continue;
        }
        result.confirmed.push({ id: confirmed.id, method: confirmed.method, amountCents: confirmed.amountCents, status: confirmed.status });
      } catch (error) {
        result.skipped.push({ id, reason: error instanceof Error ? error.message : String(error) });
      }
    }
    return result;
  }

  // A payment recorded in error. It must hold no applications - release them
  // first, explicitly, so where the money was sitting is on the record too.
  async voidPayment(id: string, reason: string, actor?: AuditActor | null): Promise<Payment | undefined> {
    const trimmed = reason?.trim();
    if (!trimmed) {
      throw new Error("A reason is required to void a payment");
    }
    return db.transaction(async (tx) => {
      const payment = await this.lockPaymentTx(tx, id);
      if (!payment) {
        return undefined;
      }
      if (payment.status === "VOIDED") {
        return payment;
      }
      if (!paymentHoldsValue(payment.status)) {
        throw new Error(`A ${payment.status.toLowerCase()} payment cannot be voided`);
      }
      // Pass 41: money a card was charged goes back through a refund, never a
      // void. The one card row a void may close is an attempt that never
      // reached the provider (still PENDING with no provider reference - the
      // server stopped between writing the row and asking for the money).
      if (isProviderBackedPaymentMethod(payment.method)) {
        const [charge] = await tx
          .select()
          .from(paymentProviderCharges)
          .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.paymentId, payment.id)));
        if (payment.status !== "PENDING" || charge?.providerPaymentId) {
          throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.PROVIDER_BACKED, "A card payment is not voided - refund it, and the money goes back to the card");
        }
      }
      // Pass 45: money already returned in part is not "recorded in error" -
      // the rest is refunded, so the record says where every cent went.
      if (payment.refundedCents > 0) {
        throw new Error(`${formatCents(payment.refundedCents)} of this payment has been refunded; refund the rest instead of voiding it`);
      }
      const appliedCents = (await this.appliedCentsByPaymentTx(tx, [payment.id])).get(payment.id) ?? 0;
      if (appliedCents > 0) {
        throw new Error(`Release the ${formatCents(appliedCents)} applied from this payment before voiding it`);
      }

      const [voided] = await tx
        .update(payments)
        .set({
          status: "VOIDED",
          voidedByUserId: actor?.userId ?? null,
          voidedByLabel: actor?.actorLabel ?? null,
          voidedAt: new Date(),
          voidReason: trimmed,
        })
        .where(and(eq(payments.orgId, this.orgId), eq(payments.id, payment.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "payment",
        entityId: payment.id,
        action: "payment_voided",
        actor,
        before: payment,
        after: voided,
      });
      return voided;
    });
  }

  // =========================================================================
  // Pass 45 (PLAN_ROADMAP_V2.md C6.2e): refunds, whole or in PART.
  //
  // A refund is its own payment_refunds row - amount, reason, who, when -
  // and the payment's `amountCents` never changes: its value is amount less
  // refunds (shared/payments.ts paymentNetCents), `refundedCents` is the
  // stored sum of the rows that hold their amount, and the status turns
  // REFUNDED only when nothing is left. Only money that counted can be
  // refunded: a CONFIRMED cash / check / other payment (the refund happens
  // outside the app and this records it) or a CAPTURED card charge (the
  // money goes back to the card through the provider - refundCardPayment).
  //
  // Applied money (the owner's decision 2-B): a refund takes the payment's
  // unapplied part first. When it needs more, the request names the
  // invoice(s) to take it from; each named application is released whole
  // and what the refund does not need is applied back to the same invoice,
  // so the invoice reopens for exactly the refunded amount - a release, a
  // refund and an application, each its own record. A request that needs
  // applied money and names no invoice that covers it is refused (409
  // REFUND_NEEDS_RELEASE): nothing is released the office did not agree to.
  // =========================================================================

  /** Why nothing can be refunded from this payment, in words; null when something can. */
  private describeRefundBlock(payment: Payment): string | null {
    const card = isProviderBackedPaymentMethod(payment.method);
    if (payment.status === "REFUNDED") {
      return "This payment has already been refunded in full";
    }
    if (!paymentCountsAsPaid(payment.status)) {
      if (card) {
        return payment.status === "FAILED"
          ? "This card charge failed, so there is nothing to refund"
          : payment.status === "PENDING"
            ? "This card charge has not settled yet; it can be refunded once it has"
            : `A ${payment.status.toLowerCase()} payment cannot be refunded`;
      }
      return payment.status === "PENDING"
        ? "A pending payment has not been confirmed as received; void it instead of refunding it"
        : `A ${payment.status.toLowerCase()} payment cannot be refunded`;
    }
    if (paymentNetCents(payment) <= 0) {
      return "Nothing is left to refund on this payment";
    }
    return null;
  }

  /** The payment's unreleased applications with their invoice numbers, newest first. */
  private async liveApplicationsOfPaymentTx(reader: DbReader, paymentId: string): Promise<Array<{ application: PaymentApplication; invoiceNumber: string }>> {
    return reader
      .select({ application: paymentApplications, invoiceNumber: invoices.invoiceNumber })
      .from(paymentApplications)
      .innerJoin(invoices, eq(paymentApplications.invoiceId, invoices.id))
      .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.paymentId, paymentId), eq(paymentApplications.released, false)))
      .orderBy(desc(paymentApplications.appliedAt), desc(paymentApplications.id));
  }

  // payments.refundedCents from the payment's refund rows - fresh, never
  // incremented (the invoice rollup's rule). A PENDING row holds its amount
  // (it reserves it while the provider is asked); only COMPLETED rows can
  // close the payment, which then takes the closing refund's stamps.
  private async recomputePaymentRefundsTx(
    tx: DbTransaction,
    payment: Payment,
    closing?: PaymentRefund | null,
  ): Promise<{ payment: Payment; completedCents: number }> {
    const rows = await tx
      .select({ amountCents: paymentRefunds.amountCents, status: paymentRefunds.status })
      .from(paymentRefunds)
      .where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.paymentId, payment.id)));
    let heldCents = 0;
    let completedCents = 0;
    for (const row of rows) {
      if (refundHoldsAmount(row.status)) heldCents += row.amountCents;
      if (row.status === "COMPLETED") completedCents += row.amountCents;
    }
    const closes = !!closing && completedCents >= payment.amountCents && payment.status !== "REFUNDED";
    const [updated] = await tx
      .update(payments)
      .set({
        refundedCents: Math.min(heldCents, payment.amountCents),
        ...(closes
          ? {
              status: "REFUNDED",
              refundedByUserId: closing!.refundedByUserId,
              refundedByLabel: closing!.refundedByLabel,
              refundedAt: new Date(),
              refundReason: closing!.reason,
            }
          : {}),
      })
      .where(and(eq(payments.orgId, this.orgId), eq(payments.id, payment.id)))
      .returning();
    return { payment: updated, completedCents };
  }

  // The ledger's own checks for a refund request, then the row that
  // reserves it. The caller holds no lock; this takes the payment's. `guard`
  // runs after the checks and before the row is written (the card path's
  // provider checks). A request key seen before answers the first request.
  private async prepareRefundTx(
    tx: DbTransaction,
    paymentId: string,
    request: { reason: string; amountCents: number | null; releaseFromInvoiceIds: string[]; idempotencyKey: string | null; actor: AuditActor | null },
    guard?: (payment: Payment) => Promise<void>,
  ): Promise<{ payment: Payment; refund: PaymentRefund; repeat: boolean } | undefined> {
    const payment = await this.lockPaymentTx(tx, paymentId);
    if (!payment) {
      return undefined;
    }
    if (request.idempotencyKey) {
      const [prior] = await tx
        .select()
        .from(paymentRefunds)
        .where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.idempotencyKey, request.idempotencyKey)));
      if (prior) {
        if (prior.paymentId !== payment.id || (request.amountCents !== null && prior.amountCents !== request.amountCents)) {
          throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.REFUND_KEY_REUSED, "This request key was already used for a different refund");
        }
        return { payment, refund: prior, repeat: true };
      }
    }
    const blocked = this.describeRefundBlock(payment);
    if (blocked) {
      throw new Error(blocked);
    }
    // refundedCents counts a refund still being sent to the provider, so two
    // requests cannot jointly refund more than the payment holds.
    const refundableCents = paymentNetCents(payment);
    const amountCents = request.amountCents ?? refundableCents;
    if (amountCents > refundableCents) {
      throw new Error(`Only ${formatCents(refundableCents)} of this payment is left to refund`);
    }

    const live = await this.liveApplicationsOfPaymentTx(tx, payment.id);
    const appliedCents = live.reduce((sum, row) => sum + row.application.amountCents, 0);
    const unappliedCents = Math.max(refundableCents - appliedCents, 0);
    const named = request.releaseFromInvoiceIds.flatMap((invoiceId) => live.filter((row) => row.application.invoiceId === invoiceId));
    const plan = planRefundRelease({
      amountCents,
      unappliedCents,
      applications: named.map((row) => ({ invoiceId: row.application.invoiceId, amountCents: row.application.amountCents })),
    });
    if (plan.shortCents > 0) {
      const numbers = Array.from(new Set(live.map((row) => row.invoiceNumber))).join(", ");
      throw new PaymentChargeError(
        409,
        PAYMENT_CHARGE_ERROR_CODES.REFUND_NEEDS_RELEASE,
        `${formatCents(unappliedCents)} of this payment is unapplied; the other ${formatCents(amountCents - unappliedCents)} of this refund is applied to ${numbers}. Name the invoice(s) to take it from.`,
        { unappliedCents, shortCents: plan.shortCents },
      );
    }
    if (guard) {
      await guard(payment);
    }

    const [refund] = await tx
      .insert(paymentRefunds)
      .values({
        orgId: this.orgId,
        paymentId: payment.id,
        amountCents,
        status: "PENDING",
        reason: request.reason,
        refundedByUserId: request.actor?.userId ?? null,
        refundedByLabel: request.actor?.actorLabel ?? null,
        idempotencyKey: request.idempotencyKey,
        releaseFromInvoiceIds: plan.steps.length ? plan.steps.map((step) => step.invoiceId) : null,
      })
      .returning();
    const reserved = await this.recomputePaymentRefundsTx(tx, payment);
    return { payment: reserved.payment, refund, repeat: false };
  }

  // Applications follow a completed refund: while more is applied from the
  // payment than it is still worth, an application is released whole - the
  // invoices the refund named first, then newest first - and what the refund
  // did not need of the last one is applied back to the same invoice. Each
  // release and each re-application is its own row and its own audit row on
  // the invoice, as a hand release and a hand application write.
  private async releaseForRefundTx(
    tx: DbTransaction,
    payment: Payment,
    input: { completedCents: number; preferInvoiceIds: string[]; reason: string; actor: AuditActor | null },
  ): Promise<void> {
    const live = await this.liveApplicationsOfPaymentTx(tx, payment.id);
    const appliedCents = live.reduce((sum, row) => sum + row.application.amountCents, 0);
    let shortCents = appliedCents - Math.max(payment.amountCents - input.completedCents, 0);
    if (shortCents <= 0) {
      return;
    }
    const rank = (invoiceId: string) => {
      const index = input.preferInvoiceIds.indexOf(invoiceId);
      return index < 0 ? input.preferInvoiceIds.length : index;
    };
    const ordered = live.map((row) => row.application).sort((a, b) => rank(a.invoiceId) - rank(b.invoiceId));
    for (const application of ordered) {
      if (shortCents <= 0) break;
      const invoice = await this.lockInvoiceTx(tx, application.invoiceId);
      if (!invoice) continue;
      const [released] = await tx
        .update(paymentApplications)
        .set({
          released: true,
          releasedByUserId: input.actor?.userId ?? null,
          releasedByLabel: input.actor?.actorLabel ?? null,
          releasedAt: new Date(),
          releaseReason: input.reason,
        })
        .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.id, application.id)))
        .returning();
      const reopened = await this.recomputeInvoiceRollupTx(tx, invoice);
      await this.recordAuditLogTx(tx, { entityType: "invoice", entityId: invoice.id, action: "payment_released", actor: input.actor, before: invoice, after: { ...reopened, application: released } });
      const surplusCents = application.amountCents - shortCents;
      shortCents -= application.amountCents;
      if (surplusCents > 0 && paymentHoldsValue(payment.status)) {
        // Measured against the refunds that are done, so a second refund
        // still being sent to the provider does not shrink what goes back.
        await this.applyPaymentTx(tx, { ...payment, refundedCents: Math.min(input.completedCents, payment.amountCents) }, reopened, surplusCents, input.actor);
      }
    }
  }

  // A refund row becomes COMPLETED: the payment's total and (when nothing
  // is left) its status follow, the applications follow, and the audit row
  // is written - "payment_partially_refunded", or "payment_refunded" for the
  // one that leaves nothing - carrying the refund row, which holds no
  // provider id. Shared by the office's request and the provider's webhook,
  // which can arrive in either order: whoever is first completes the row,
  // the other finds it done and only adds the provider's reference.
  private async completeRefundTx(
    tx: DbTransaction,
    payment: Payment,
    refund: PaymentRefund,
    providerRefund?: { provider: string; livemode: boolean; providerRefundId: string } | null,
  ): Promise<Payment> {
    if (providerRefund) {
      await tx
        .insert(paymentProviderRefunds)
        .values({ orgId: this.orgId, refundId: refund.id, provider: providerRefund.provider, livemode: providerRefund.livemode, providerRefundId: providerRefund.providerRefundId })
        .onConflictDoNothing();
    }
    if (refund.status === "COMPLETED") {
      return payment;
    }
    const heldBefore = refundHoldsAmount(refund.status);
    const [completed] = await tx
      .update(paymentRefunds)
      .set({ status: "COMPLETED", completedAt: new Date(), failureMessage: null })
      .where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.id, refund.id)))
      .returning();
    const actor: AuditActor = { userId: completed.refundedByUserId, actorLabel: completed.refundedByLabel };
    const rolled = await this.recomputePaymentRefundsTx(tx, payment, completed);
    await this.releaseForRefundTx(tx, rolled.payment, {
      completedCents: rolled.completedCents,
      preferInvoiceIds: completed.releaseFromInvoiceIds ?? [],
      reason: `Refunded ${formatCents(completed.amountCents)} - ${completed.reason}`,
      actor,
    });
    await this.recordAuditLogTx(tx, {
      entityType: "payment",
      entityId: payment.id,
      action: rolled.payment.status === "REFUNDED" ? "payment_refunded" : "payment_partially_refunded",
      actor,
      // What the payment was before THIS refund (the row reserved its amount when it was written).
      before: { ...payment, refundedCents: Math.max(payment.refundedCents - (heldBefore ? completed.amountCents : 0), 0) },
      after: { ...rolled.payment, refund: completed },
    });
    // Pass 48: every refund completes here once - the office's, a recorded cash / check one, the provider dashboard's.
    await this.queueAutomaticPaymentEmailTx(tx, { payment: rolled.payment, refund: completed });
    return rolled.payment;
  }

  /** The provider refused: the row stays as the record of the attempt, holds nothing, and the payment is as it was. */
  private async failRefund(paymentId: string, refundId: string, message: string): Promise<void> {
    await db.transaction(async (tx) => {
      const payment = await this.lockPaymentTx(tx, paymentId);
      if (!payment) return;
      const failed = await tx
        .update(paymentRefunds)
        .set({ status: "FAILED", failureMessage: message })
        .where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.id, refundId), eq(paymentRefunds.status, "PENDING")))
        .returning();
      if (failed.length) {
        await this.recomputePaymentRefundsTx(tx, payment);
      }
    });
  }

  async refundPayment(id: string, input: RefundPaymentInput, actor?: AuditActor | null): Promise<Payment | undefined> {
    const reason = input.reason?.trim();
    if (!reason) {
      throw new Error("A reason is required to refund a payment");
    }
    if (input.amountCents != null && (!Number.isInteger(input.amountCents) || input.amountCents <= 0)) {
      throw new Error("The refund amount must be greater than zero");
    }
    const request = {
      reason,
      amountCents: input.amountCents ?? null,
      releaseFromInvoiceIds: Array.from(new Set(input.releaseFromInvoiceIds ?? [])),
      idempotencyKey: input.idempotencyKey?.trim() || null,
      actor: actor ?? null,
    };
    const current = await this.getPayment(id);
    if (!current) {
      return undefined;
    }
    try {
      if (isProviderBackedPaymentMethod(current.method)) {
        return await this.refundCardPayment(current.id, request);
      }
      // Cash, check and "other": the refund itself happened outside the app;
      // one transaction records it.
      return await db.transaction(async (tx) => {
        const prepared = await this.prepareRefundTx(tx, id, request);
        if (!prepared) {
          return undefined;
        }
        if (prepared.repeat) {
          return prepared.payment;
        }
        return this.completeRefundTx(tx, prepared.payment, prepared.refund);
      });
    } catch (error) {
      // Two requests with the same key raced: the unique index refused the
      // second, which answers the payment as the first left it.
      if (request.idempotencyKey && (error as { code?: string } | null)?.code === "23505") {
        return this.getPayment(id);
      }
      throw error;
    }
  }

  async getPaymentRefundOptions(id: string): Promise<PaymentRefundOptions | undefined> {
    const payment = await this.getPayment(id);
    if (!payment) {
      return undefined;
    }
    const blockedReason = this.describeRefundBlock(payment);
    const refundableCents = blockedReason ? 0 : paymentNetCents(payment);
    const live = await this.liveApplicationsOfPaymentTx(db, payment.id);
    const appliedCents = live.reduce((sum, row) => sum + row.application.amountCents, 0);
    return {
      paymentId: payment.id,
      method: payment.method,
      status: payment.status,
      amountCents: payment.amountCents,
      refundedCents: payment.refundedCents,
      refundableCents,
      unappliedCents: Math.max(refundableCents - appliedCents, 0),
      throughProvider: isProviderBackedPaymentMethod(payment.method),
      blockedReason,
      applications: live.map((row) => ({
        applicationId: row.application.id,
        invoiceId: row.application.invoiceId,
        invoiceNumber: row.invoiceNumber,
        amountCents: row.application.amountCents,
        appliedAt: row.application.appliedAt.toISOString(),
      })),
    };
  }

  async getPaymentRefundsByLocation(locationId: string): Promise<PaymentRefundInfo[]> {
    const rows = await db
      .select({ refund: paymentRefunds })
      .from(paymentRefunds)
      .innerJoin(payments, eq(paymentRefunds.paymentId, payments.id))
      .where(and(eq(paymentRefunds.orgId, this.orgId), eq(payments.locationId, locationId), eq(paymentRefunds.status, "COMPLETED")))
      .orderBy(desc(paymentRefunds.completedAt), desc(paymentRefunds.createdAt));
    return rows.map(({ refund }) => ({
      id: refund.id,
      paymentId: refund.paymentId,
      amountCents: refund.amountCents,
      reason: refund.reason,
      refundedByLabel: refund.refundedByLabel ?? null,
      refundedAt: (refund.completedAt ?? refund.createdAt).toISOString(),
    }));
  }

  // =========================================================================
  // Pass 41 (PLAN_ROADMAP_V2.md C6.2a): charging an invoice to a card on
  // file. PLAN_BILLING_V1.md §1.4: "Card -> Stripe PaymentIntent; approval /
  // decline is authoritative" and a card needs no office confirmation.
  //
  // Shape of a charge: (1) one transaction locks the invoice, checks it and
  // the card, and writes a CARD payment PENDING with its provider-side row
  // (payment_provider_charges - the client's idempotency key, later the
  // provider's payment id); (2) OUTSIDE any transaction the provider is
  // asked for the money, keyed by the payment's own id so a retried request
  // is the same charge; (3) a second transaction records the answer -
  // CAPTURED and applied to the invoice (as much as it can take; the rest
  // stays on the location's account - owner, 2026-12-03, paid-in-advance
  // customers), or FAILED with the bank's reason. A charge the bank would
  // only approve with the cardholder present is cancelled and recorded
  // FAILED: nothing in PestFlow can complete it, and an open attempt would
  // hold the invoice. The webhook (handlePaymentProviderWebhook) records the
  // same answers when they arrive that way, and refunds made at the provider.
  //
  // The provider's ids are written to payment_provider_charges only; the
  // payments row every ledger read and audit snapshot returns whole carries
  // PestFlow's own card id and the failure text, nothing of the provider's.
  // =========================================================================

  private async readInvoiceChargeContextTx(
    reader: DbReader,
    invoice: Invoice,
  ): Promise<{
    location: Location | null;
    accountId: string | null;
    cards: StoredPaymentMethod[];
    resolved: StoredPaymentMethod | null;
    /** Where `resolved` came from (Pass 42); null when no card resolved. */
    source: ChargeCardSource | null;
    /** The agreement whose card `resolved` is (source "agreement"). */
    agreement: Agreement | null;
    /** Pass 42: the invoice is eligible for the batch charge prompt - its agreement names a card, or its profile had auto-charge on at issue. */
    autoCharge: boolean;
  }> {
    const none = { cards: [] as StoredPaymentMethod[], resolved: null, source: null, agreement: null, autoCharge: false };
    if (!invoice.locationId) {
      return { location: null, accountId: null, ...none };
    }
    const [location] = await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, invoice.locationId)));
    if (!location?.accountId) {
      return { location: location ?? null, accountId: null, ...none };
    }
    const cards = await this.listActivePaymentMethodsTx(reader, location.accountId);
    // Pass 42 (C6.2b; FB-023), the owner's order: the agreement's card first -
    // when the whole invoice is that one agreement's (resolveInvoiceAgreementTx)
    // and the card it names is still an active card of this account. Naming a
    // card on the agreement is itself the auto-charge instruction.
    const agreement = await this.resolveInvoiceAgreementTx(reader, invoice);
    const agreementCard = agreement?.paymentMethodId ? cards.find((card) => card.id === agreement.paymentMethodId) ?? null : null;
    if (agreement && agreementCard) {
      return { location, accountId: location.accountId, cards, resolved: agreementCard, source: "agreement", agreement, autoCharge: true };
    }
    const profile = await this.resolveBillingProfileForLocationTx(reader, location);
    // Then the profile's card, else the account's default. A location with no billing
    // profile at all still charges its account's default card (the cards belong
    // to the account; resolveProfilePaymentMethod answers none without a profile).
    const summaries = cards.map(summarizeStoredPaymentMethod);
    const resolvedSummary = resolveProfilePaymentMethod(profile ?? null, summaries) ?? pickDefaultPaymentMethod(summaries);
    const resolved = cards.find((card) => card.id === resolvedSummary?.id) ?? null;
    const source: ChargeCardSource | null = !resolved ? null : profile?.defaultPaymentMethodId === resolved.id ? "profile" : "account_default";
    // The profile's instruction as it stood when the invoice was issued.
    const autoCharge = readBillingProfileSnapshot(invoice.billingProfileSnapshot)?.autoChargeOnFile === true;
    return { location, accountId: location.accountId, cards, resolved, source, agreement: null, autoCharge };
  }

  // Pass 42, decision 1b: the ONE agreement an invoice belongs to, or null.
  // The rule is shared/auto-charge.ts resolveInvoiceAgreementId - every line
  // with an amount traces to the same agreement, through its service or
  // through the invoice's billing event (the nightly run's charge, an initial
  // charge issued up front, a down payment riding a visit).
  private async resolveInvoiceAgreementTx(reader: DbReader, invoice: Invoice): Promise<Agreement | null> {
    const lines = await reader
      .select({ serviceId: invoiceLineItems.serviceId, amountCents: invoiceLineItems.amountCents })
      .from(invoiceLineItems)
      .where(and(eq(invoiceLineItems.orgId, this.orgId), eq(invoiceLineItems.invoiceId, invoice.id)));
    const chargeable = lines.filter((line) => line.amountCents !== 0);
    const serviceIds = Array.from(new Set(chargeable.map((line) => line.serviceId).filter((id): id is string => !!id)));
    const serviceRows = serviceIds.length
      ? await reader.select({ id: services.id, agreementId: services.agreementId }).from(services).where(and(eq(services.orgId, this.orgId), inArray(services.id, serviceIds)))
      : [];
    const agreementByService = new Map(serviceRows.map((row) => [row.id, row.agreementId ?? null]));
    const events = await reader
      .select({ agreementId: billingEvents.agreementId })
      .from(billingEvents)
      .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.invoiceId, invoice.id)));
    const agreementId = resolveInvoiceAgreementId(
      chargeable.map((line) => ({ serviceId: line.serviceId, agreementId: line.serviceId ? agreementByService.get(line.serviceId) ?? null : null })),
      events.map((event) => event.agreementId),
    );
    if (!agreementId) {
      return null;
    }
    const [agreement] = await reader.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
    return agreement ?? null;
  }

  async getInvoiceChargeOptions(invoiceId: string): Promise<InvoiceChargeOptions | undefined> {
    return db.transaction(async (tx) => {
      const [invoice] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
      if (!invoice) {
        return undefined;
      }
      const context = await this.readInvoiceChargeContextTx(tx, invoice);
      const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
      const issued = isInvoiceIssued(invoice.status);
      const capacityCents = issued ? Math.max(invoice.totalAmountCents - sums.allCents, 0) : 0;
      const providerRow = await this.readActivePaymentProviderAccountTx(tx);
      const providerConfigured = !!providerRow?.secretKeyEncrypted;
      let blockedReason: string | null = null;
      if (!issued) {
        blockedReason = invoice.status === "DRAFT" ? "A draft invoice is not a receivable; issue it first." : "A voided invoice cannot be charged.";
      } else if (!context.accountId) {
        blockedReason = "This invoice has no location with an account, so there is no card on file to charge.";
      } else if (!providerConfigured) {
        blockedReason = "No payment provider is connected - connect one under Settings -> Payments.";
      } else if (!context.cards.length) {
        blockedReason = "This account has no card on file. Add one from Edit Location.";
      } else if (capacityCents <= 0) {
        blockedReason = "Nothing is left to pay on this invoice (pending payments included).";
      }
      return {
        invoiceId: invoice.id,
        accountId: context.accountId,
        balanceDueCents: invoice.balanceDueCents,
        capacityCents,
        cards: context.cards.map(summarizeStoredPaymentMethod),
        defaultPaymentMethodId: context.resolved?.id ?? null,
        defaultCardSource: context.source,
        agreementName: context.agreement?.agreementName ?? null,
        providerConfigured,
        providerMode: providerRow ? (providerRow.mode === "live" ? "live" : "test") : null,
        blockedReason,
      };
    });
  }

  /** The charge route's answer, read back from the ledger - used for a fresh attempt and for a repeat alike. */
  private async describeChargeResult(paymentId: string, invoiceId: string, repeated: boolean): Promise<ChargeInvoiceResult> {
    const [payment] = await db.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.id, paymentId)));
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!payment || !invoice) {
      throw new PaymentChargeError(404, PAYMENT_CHARGE_ERROR_CODES.INVOICE_NOT_FOUND, "Invoice not found");
    }
    const applications = await db
      .select({ invoiceId: paymentApplications.invoiceId, amountCents: paymentApplications.amountCents })
      .from(paymentApplications)
      .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.paymentId, payment.id), eq(paymentApplications.released, false)));
    const appliedHere = applications.filter((row) => row.invoiceId === invoice.id).reduce((sum, row) => sum + row.amountCents, 0);
    const appliedAll = applications.reduce((sum, row) => sum + row.amountCents, 0);
    const [card] = payment.paymentMethodId
      ? await db.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, payment.paymentMethodId)))
      : [];
    const holdsValue = paymentHoldsValue(payment.status);
    return {
      outcome: payment.status === "CAPTURED" ? "captured" : payment.status === "FAILED" ? "failed" : "pending",
      repeated,
      paymentId: payment.id,
      paymentStatus: payment.status,
      amountCents: payment.amountCents,
      appliedCents: appliedHere,
      unappliedCents: holdsValue ? Math.max(paymentNetCents(payment) - appliedAll, 0) : 0,
      card: card ? summarizeStoredPaymentMethod(card) : null,
      failureCode: payment.failureCode,
      failureMessage: payment.failureMessage,
      invoice: { id: invoice.id, invoiceNumber: invoice.invoiceNumber, status: invoice.status, balanceDueCents: invoice.balanceDueCents, amountPaidCents: invoice.amountPaidCents },
    };
  }

  // Record what the provider said about a card charge. Shared by the charge
  // itself and the webhook, so the two can arrive in either order: whoever
  // is first settles the payment, the other finds it settled and changes
  // nothing. Returns whether the payment's status moved.
  private async settleCardChargeTx(
    tx: DbTransaction,
    paymentId: string,
    outcome: { status: "succeeded" | "failed" | "pending"; externalChargeId: string | null; failureCode?: string | null; failureMessage?: string | null },
    actor: AuditActor | null,
    /** Pass 48: a pay-link bank debit settling later - the address its payer typed for a receipt. */
    receiptTo: string | null = null,
  ): Promise<boolean> {
    const payment = await this.lockPaymentTx(tx, paymentId);
    if (!payment) {
      return false;
    }
    if (outcome.externalChargeId) {
      await tx
        .update(paymentProviderCharges)
        .set({ providerPaymentId: outcome.externalChargeId, updatedAt: new Date() })
        .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.paymentId, payment.id)));
    }
    if (outcome.status === "pending") {
      return false;
    }
    if (outcome.status === "failed") {
      if (payment.status !== "PENDING") {
        return false;
      }
      const [failed] = await tx
        .update(payments)
        .set({ status: "FAILED", failureCode: outcome.failureCode ?? "card_declined", failureMessage: outcome.failureMessage ?? "The card was declined" })
        .where(and(eq(payments.orgId, this.orgId), eq(payments.id, payment.id)))
        .returning();
      await this.recordAuditLogTx(tx, { entityType: "payment", entityId: payment.id, action: "payment_failed", actor, before: payment, after: failed });
      return true;
    }
    // succeeded. A PENDING attempt, or one recorded FAILED because the
    // provider could not be reached and which the provider now reports paid.
    if (payment.status !== "PENDING" && !(payment.status === "FAILED" && payment.failureCode === CHARGE_FAILURE_PROVIDER_ERROR)) {
      return false;
    }
    const [captured] = await tx
      .update(payments)
      .set({ status: "CAPTURED", failureCode: null, failureMessage: null })
      .where(and(eq(payments.orgId, this.orgId), eq(payments.id, payment.id)))
      .returning();
    await this.recordAuditLogTx(tx, { entityType: "payment", entityId: payment.id, action: "payment_captured", actor, before: payment, after: captured });

    const [charge] = await tx
      .select()
      .from(paymentProviderCharges)
      .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.paymentId, payment.id)));
    if (charge?.invoiceId) {
      const invoice = await this.lockInvoiceTx(tx, charge.invoiceId);
      if (invoice && isInvoiceIssued(invoice.status) && invoice.customerId === captured.customerId && (!invoice.locationId || invoice.locationId === captured.locationId)) {
        const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
        // Whatever the invoice cannot take (an overpayment, or an invoice
        // paid by other money while the charge was in flight) stays on the
        // location's account as unapplied money.
        if (invoice.totalAmountCents - sums.allCents > 0) {
          await this.applyPaymentTx(tx, captured, invoice, null, actor);
        }
      }
    }
    await this.queueAutomaticPaymentEmailTx(tx, { payment: captured, receiptTo });
    return true;
  }

  async chargeInvoiceWithStoredCard(invoiceId: string, input: ChargeInvoiceInput, actor?: AuditActor | null): Promise<ChargeInvoiceResult> {
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new PaymentChargeError(400, PAYMENT_CHARGE_ERROR_CODES.AMOUNT_INVALID, "The amount to charge must be greater than zero");
    }
    const idempotencyKey = input.idempotencyKey.trim();
    const findRepeat = async (): Promise<ChargeInvoiceResult | null> => {
      const [existing] = await db
        .select()
        .from(paymentProviderCharges)
        .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.idempotencyKey, idempotencyKey)));
      if (!existing) {
        return null;
      }
      const prior = await this.getPayment(existing.paymentId);
      if (existing.invoiceId !== invoiceId || prior?.amountCents !== input.amountCents || (input.paymentMethodId && prior?.paymentMethodId !== input.paymentMethodId)) {
        throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.KEY_REUSED, "This request key was already used for a different charge");
      }
      return this.describeChargeResult(existing.paymentId, invoiceId, true);
    };
    const repeat = await findRepeat();
    if (repeat) {
      return repeat;
    }

    const { provider } = await this.requirePaymentProviderTx(db);
    const livemode = provider.mode === "live";

    let prepared: { invoice: Invoice; card: StoredPaymentMethod; payment: Payment };
    try {
      prepared = await db.transaction(async (tx) => {
        const invoice = await this.lockInvoiceTx(tx, invoiceId);
        if (!invoice) {
          throw new PaymentChargeError(404, PAYMENT_CHARGE_ERROR_CODES.INVOICE_NOT_FOUND, "Invoice not found");
        }
        if (!isInvoiceIssued(invoice.status)) {
          throw new PaymentChargeError(
            409,
            PAYMENT_CHARGE_ERROR_CODES.INVOICE_NOT_CHARGEABLE,
            invoice.status === "DRAFT" ? "A draft invoice is not a receivable; issue it before charging a card for it" : "A voided invoice cannot be charged",
          );
        }
        const context = await this.readInvoiceChargeContextTx(tx, invoice);
        if (!context.location || !context.accountId) {
          throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.NO_ACCOUNT, `Invoice ${invoice.invoiceNumber} has no location with an account, so there is no card on file to charge`);
        }
        let card: StoredPaymentMethod | null;
        if (input.paymentMethodId) {
          card = context.cards.find((row) => row.id === input.paymentMethodId) ?? null;
          if (!card) {
            throw new PaymentChargeError(400, PAYMENT_CHARGE_ERROR_CODES.CARD_UNKNOWN, "That card is not an active card on file of this invoice's account");
          }
        } else {
          card = context.resolved;
          if (!card) {
            throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.NO_CARD, "This account has no card on file to charge");
          }
        }
        if (card.provider !== provider.name || card.livemode !== livemode) {
          throw new PaymentChargeError(
            409,
            PAYMENT_CHARGE_ERROR_CODES.CARD_MODE_MISMATCH,
            `This card was saved in ${card.livemode ? "live" : "test"} mode under ${card.provider}; the connected provider is ${provider.name} in ${provider.mode} mode`,
          );
        }
        const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
        if (invoice.totalAmountCents - sums.allCents <= 0) {
          throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.INVOICE_NO_BALANCE, `Invoice ${invoice.invoiceNumber} has nothing left to pay (pending payments included)`);
        }

        const [payment] = await tx
          .insert(payments)
          .values({
            orgId: this.orgId,
            customerId: invoice.customerId,
            locationId: context.location.id,
            method: "CARD",
            amountCents: input.amountCents,
            // PENDING only until the provider answers, a moment later.
            status: "PENDING",
            // The card as the office reads it ("Visa •••• 4242") - what a check number is to a check.
            referenceNumber: describeStoredPaymentMethodShort(summarizeStoredPaymentMethod(card)),
            memo: `Card charge for invoice ${invoice.invoiceNumber}`,
            receivedAt: new Date(),
            collectedByUserId: actor?.userId ?? null,
            collectedByLabel: actor?.actorLabel ?? null,
            paymentMethodId: card.id,
          })
          .returning();
        await tx.insert(paymentProviderCharges).values({ orgId: this.orgId, paymentId: payment.id, invoiceId: invoice.id, provider: provider.name, livemode, idempotencyKey });
        await this.recordAuditLogTx(tx, { entityType: "payment", entityId: payment.id, action: "payment_recorded", actor, after: payment });
        return { invoice, card, payment };
      });
    } catch (error) {
      // Two requests with the same key raced: the unique index refused the
      // second, which answers the first's result.
      if ((error as { code?: string } | null)?.code === "23505") {
        const raced = await findRepeat();
        if (raced) return raced;
      }
      throw error;
    }

    let result: ChargeResult;
    try {
      result = await provider.charge(
        { externalCustomerId: prepared.card.providerCustomerId },
        {
          amountCents: prepared.payment.amountCents,
          externalPaymentMethodId: prepared.card.providerPaymentMethodId,
          idempotencyKey: prepared.payment.id,
          description: `Invoice ${prepared.invoice.invoiceNumber}`,
          metadata: { pestflowOrgId: this.orgId, pestflowInvoiceId: prepared.invoice.id, pestflowPaymentId: prepared.payment.id },
        },
      );
    } catch (error) {
      // The request itself failed (the provider unreachable, or refusing the
      // call). Recorded FAILED; should the provider later report the charge
      // paid after all, the webhook captures it (settleCardChargeTx).
      result = {
        externalChargeId: null,
        amountCents: prepared.payment.amountCents,
        status: "failed",
        failureCode: CHARGE_FAILURE_PROVIDER_ERROR,
        failureMessage: error instanceof Error ? error.message : "The payment provider could not be reached",
      };
    }
    let outcome: { status: "succeeded" | "failed" | "pending"; externalChargeId: string | null; failureCode?: string | null; failureMessage?: string | null };
    if (result.status === "requires_action") {
      if (result.externalChargeId) {
        await provider.cancelCharge(result.externalChargeId).catch(() => undefined);
      }
      outcome = { status: "failed", externalChargeId: result.externalChargeId, failureCode: CHARGE_FAILURE_AUTHENTICATION_REQUIRED, failureMessage: CHARGE_AUTHENTICATION_REQUIRED_MESSAGE };
    } else {
      outcome = { status: result.status, externalChargeId: result.externalChargeId, failureCode: result.failureCode ?? null, failureMessage: result.failureMessage ?? null };
    }
    await db.transaction(async (tx) => {
      await this.settleCardChargeTx(tx, prepared.payment.id, outcome, actor ?? null);
    });
    return this.describeChargeResult(prepared.payment.id, invoiceId, false);
  }

  // The office's refund of a card payment, whole or in part (Pass 45): the
  // money goes back to the card through the provider. Shape, the charge's
  // own: (1) one transaction runs the ledger's checks and writes the refund
  // row PENDING, which reserves the amount; (2) OUTSIDE any transaction the
  // provider is asked, keyed on that row's id so a retried request is one
  // refund; (3) a second transaction completes the row - or, when the
  // provider refuses, marks it FAILED: the attempt stays on record, holds
  // nothing, and the payment is untouched. A refund the provider reports as
  // "pending" on its side counts at once (decision 5c). The provider's
  // refund id goes to payment_provider_refunds only.
  private async refundCardPayment(
    id: string,
    request: { reason: string; amountCents: number | null; releaseFromInvoiceIds: string[]; idempotencyKey: string | null; actor: AuditActor | null },
  ): Promise<Payment | undefined> {
    // Resolved before the transaction (it reads and decrypts the account);
    // a missing provider is reported only after the ledger's own refusals.
    let provider: PaymentProvider | null = null;
    let providerError: unknown = null;
    try {
      provider = (await this.requirePaymentProviderTx(db)).provider;
    } catch (error) {
      providerError = error;
    }
    let providerPaymentId = "";
    const prepared = await db.transaction(async (tx) =>
      this.prepareRefundTx(tx, id, request, async (payment) => {
        const [charge] = await tx
          .select()
          .from(paymentProviderCharges)
          .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.paymentId, payment.id)));
        if (!charge?.providerPaymentId) {
          throw new PaymentChargeError(409, PAYMENT_CHARGE_ERROR_CODES.REFUND_UNAVAILABLE, "This card payment has no provider reference, so it cannot be refunded from here");
        }
        if (!provider) {
          throw providerError;
        }
        if (provider.name !== charge.provider || (provider.mode === "live") !== charge.livemode) {
          throw new PaymentChargeError(
            409,
            PAYMENT_CHARGE_ERROR_CODES.REFUND_UNAVAILABLE,
            `This payment was charged through ${charge.provider} in ${charge.livemode ? "live" : "test"} mode; the connected provider is ${provider.name} in ${provider.mode} mode`,
          );
        }
        providerPaymentId = charge.providerPaymentId;
      }),
    );
    if (!prepared) {
      return undefined;
    }
    if (prepared.repeat || !provider) {
      return prepared.payment;
    }
    const refundRow = prepared.refund;

    let result: RefundResult;
    try {
      result = await provider.refund(providerPaymentId, refundRow.amountCents, `refund-${refundRow.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The payment provider could not be reached";
      await this.failRefund(id, refundRow.id, message);
      throw new PaymentChargeError(502, PAYMENT_CHARGE_ERROR_CODES.REFUND_FAILED, `The provider did not complete the refund: ${message}`);
    }
    if (result.status === "failed") {
      await this.failRefund(id, refundRow.id, result.failureMessage ?? "The provider refused the refund");
      throw new PaymentChargeError(502, PAYMENT_CHARGE_ERROR_CODES.REFUND_FAILED, `The provider did not complete the refund${result.failureMessage ? `: ${result.failureMessage}` : ""}`);
    }
    const providerName = provider.name;
    const livemode = provider.mode === "live";
    return db.transaction(async (tx) => {
      const payment = await this.lockPaymentTx(tx, id);
      if (!payment) {
        return undefined;
      }
      const [row] = await tx.select().from(paymentRefunds).where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.id, refundRow.id)));
      if (!row) {
        return payment;
      }
      return this.completeRefundTx(tx, payment, row, { provider: providerName, livemode, providerRefundId: result.externalRefundId });
    });
  }

  // One webhook delivery. The route found the org from the provider-account
  // id in the URL (the request has no session); here the signature is
  // verified against THAT account's signing secret before anything is read
  // from the body, the event is recorded once (unique on the provider's
  // event id - a redelivery changes nothing), and the ledger change it
  // causes commits in the same transaction, signed "System".
  async handlePaymentProviderWebhook(providerAccountId: string, rawBody: Buffer, signature: string): Promise<{ outcome: string; duplicate: boolean }> {
    const [row] = await db
      .select()
      .from(paymentProviderAccounts)
      .where(and(eq(paymentProviderAccounts.orgId, this.orgId), eq(paymentProviderAccounts.id, providerAccountId)));
    if (!row || row.status !== "active" || !row.secretKeyEncrypted) {
      throw new PaymentProviderError(409, PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED, "This payment provider account is not connected");
    }
    const provider = createPaymentProvider(this.toPaymentProviderCredentials(row));
    const event = await provider.handleWebhook(rawBody, signature);
    if (!event.eventId) {
      throw new PaymentProviderError(400, PAYMENT_PROVIDER_ERROR_CODES.WEBHOOK_SIGNATURE_INVALID, "The webhook event carries no id");
    }
    // Pass 43 (C6.2c), the owner's decision 2c: the safety net for "Process
    // card". Its payment is normally written by the complete route when the
    // browser reports back; an event about such an intent that finds no
    // payment (the browser died after the bank answered) records it here.
    // The intent is read back from the provider BEFORE the transaction - the
    // event does not carry the card's display fields - and the collector is
    // the user the intent's metadata names.
    let processIntent: PaymentIntentResult | null = null;
    if (
      (event.kind === "charge_succeeded" || event.kind === "charge_failed") &&
      event.externalChargeId &&
      // Pass 44 (C6.2d): the pay-link page's intent has the same safety net.
      (event.metadata.pestflowFlow === PROCESS_CARD_FLOW || event.metadata.pestflowFlow === PAY_LINK_FLOW) &&
      event.metadata.pestflowOrgId === this.orgId
    ) {
      processIntent = await provider.retrievePaymentIntent(event.externalChargeId).catch(() => null);
      if (processIntent && (processIntent.metadata.pestflowFlow !== event.metadata.pestflowFlow || processIntent.metadata.pestflowOrgId !== this.orgId)) {
        processIntent = null;
      }
    }

    return db.transaction(async (tx) => {
      const inserted = await tx
        .insert(paymentProviderEvents)
        .values({ orgId: this.orgId, provider: provider.name, eventId: event.eventId, eventType: event.eventType, livemode: event.livemode, outcome: "received" })
        .onConflictDoNothing()
        .returning();
      if (!inserted.length) {
        return { outcome: "duplicate", duplicate: true };
      }
      const finish = async (outcome: string, note: string | null, paymentId: string | null = null) => {
        await tx.update(paymentProviderEvents).set({ outcome, note, paymentId }).where(eq(paymentProviderEvents.id, inserted[0].id));
        return { outcome, duplicate: false };
      };
      if (event.kind === "other") {
        return finish("ignored", `Event type ${event.eventType} is not handled`);
      }
      if (event.metadata.pestflowOrgId && event.metadata.pestflowOrgId !== this.orgId) {
        return finish("ignored", "The event names another organization");
      }

      let [charge] = event.externalChargeId
        ? await tx
            .select()
            .from(paymentProviderCharges)
            .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.provider, provider.name), eq(paymentProviderCharges.providerPaymentId, event.externalChargeId)))
        : [];
      if (!charge && event.metadata.pestflowPaymentId) {
        // The provider's answer can arrive before the charge's own
        // transaction has stored the provider's id; the metadata the charge
        // was created with names the payment.
        [charge] = await tx
          .select()
          .from(paymentProviderCharges)
          .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.provider, provider.name), eq(paymentProviderCharges.paymentId, event.metadata.pestflowPaymentId)));
      }
      if (!charge && processIntent && processIntent.metadata.pestflowFlow === PAY_LINK_FLOW) {
        // The customer's browser never reported back: the payment is written
        // here exactly as the complete route writes it, signed the same way.
        const recorded = await this.recordPayLinkIntentTx(tx, provider.name, processIntent);
        if (!recorded) {
          return finish("ignored", "The pay-link payment was never attempted - nothing to record");
        }
        return finish(recorded.repeated ? "ignored" : "recorded", recorded.repeated ? "The payment was already recorded" : "Recorded from the provider - the customer's browser never reported this pay-link payment", recorded.paymentId);
      }
      if (!charge && processIntent) {
        let actor: AuditActor = SYSTEM_AUDIT_ACTOR;
        const userId = processIntent.metadata.pestflowUserId;
        if (userId) {
          const [user] = await tx.select({ id: users.id }).from(users).where(and(eq(users.orgId, this.orgId), eq(users.id, userId)));
          if (user) actor = { userId: user.id, actorLabel: processIntent.metadata.pestflowUserLabel || null };
        }
        const recorded = await this.recordProcessCardIntentTx(tx, provider.name, processIntent, { actor });
        if (!recorded) {
          return finish("ignored", "The card payment was never attempted - nothing to record");
        }
        return finish(recorded.repeated ? "ignored" : "recorded", recorded.repeated ? "The payment was already recorded" : "Recorded from the provider - the browser never reported this card payment", recorded.paymentId);
      }
      if (!charge) {
        return finish("unmatched", "No PestFlow card payment carries this provider payment");
      }

      if (event.kind === "charge_succeeded") {
        const receiptTo = event.metadata.pestflowFlow === PAY_LINK_FLOW ? event.metadata[PAY_LINK_RECEIPT_EMAIL_KEY] ?? null : null;
        const moved = await this.settleCardChargeTx(tx, charge.paymentId, { status: "succeeded", externalChargeId: event.externalChargeId }, SYSTEM_AUDIT_ACTOR, receiptTo);
        return finish(moved ? "settled" : "ignored", moved ? null : "The payment was already settled", charge.paymentId);
      }
      if (event.kind === "charge_failed") {
        const moved = await this.settleCardChargeTx(
          tx,
          charge.paymentId,
          { status: "failed", externalChargeId: event.externalChargeId, failureCode: event.failureCode, failureMessage: event.failureMessage },
          SYSTEM_AUDIT_ACTOR,
        );
        return finish(moved ? "failed" : "ignored", moved ? null : "The payment was already settled", charge.paymentId);
      }
      // charge_refunded. Pass 45 (C6.2e, the owner's decisions 6a / 6b): the
      // event carries the charge's RUNNING refunded total, so what is new is
      // that total less what PestFlow already knows - a refund the office
      // sent from here is never counted twice. Whatever is new was made at
      // the provider (its dashboard): it is applied, signed "System", and
      // when it is more than the payment's unapplied part the applications
      // follow, newest first (releaseForRefundTx) - the money is already
      // gone, so the ledger must say so.
      const payment = await this.lockPaymentTx(tx, charge.paymentId);
      if (!payment) {
        return finish("unmatched", "The payment row is gone");
      }
      if (payment.status === "REFUNDED") {
        return finish("ignored", "The payment was already refunded", payment.id);
      }
      if (payment.status !== "CAPTURED") {
        return finish("ignored", `A ${payment.status.toLowerCase()} payment cannot be refunded`, payment.id);
      }
      const reportedCents = Math.min(event.fullyRefunded ? payment.amountCents : Math.max(event.refundedCents ?? 0, 0), payment.amountCents);
      const refundRows = await tx
        .select()
        .from(paymentRefunds)
        .where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.paymentId, payment.id)))
        .orderBy(asc(paymentRefunds.createdAt));
      const completedCents = refundRows.filter((row) => row.status === "COMPLETED").reduce((sum, row) => sum + row.amountCents, 0);
      const sending = refundRows.filter((row) => row.status === "PENDING");
      const sendingCents = sending.reduce((sum, row) => sum + row.amountCents, 0);
      let current = payment;
      let settledCents = 0;
      if (reportedCents >= completedCents + sendingCents) {
        // The provider's total covers refunds PestFlow sent and has not
        // finished recording: record them now, under the user who made them
        // (their own request finds the row done and changes nothing).
        for (const row of sending) {
          current = await this.completeRefundTx(tx, current, row);
          settledCents += row.amountCents;
        }
      }
      const newCents = reportedCents - completedCents - sendingCents;
      if (newCents <= 0) {
        return settledCents > 0
          ? finish("refunded", `Recorded the ${formatCents(settledCents)} refund PestFlow sent`, payment.id)
          : finish("ignored", `The provider's refunded total of ${formatCents(reportedCents)} is already recorded`, payment.id);
      }
      const [reported] = await tx
        .insert(paymentRefunds)
        .values({
          orgId: this.orgId,
          paymentId: payment.id,
          amountCents: newCents,
          status: "PENDING",
          reason: "Refunded at the payment provider",
          refundedByUserId: SYSTEM_AUDIT_ACTOR.userId ?? null,
          refundedByLabel: SYSTEM_AUDIT_ACTOR.actorLabel ?? null,
        })
        .returning();
      current = (await this.recomputePaymentRefundsTx(tx, current)).payment;
      current = await this.completeRefundTx(tx, current, reported);
      return finish(
        "refunded",
        current.status === "REFUNDED"
          ? null
          : `${formatCents(newCents)} of ${formatCents(payment.amountCents)} was refunded at the provider; ${formatCents(paymentNetCents(current))} of the payment is left`,
        payment.id,
      );
    });
  }

  // The card a location's invoices would charge: its resolved billing
  // profile's card, else the account's default (resolveProfilePaymentMethod).
  // undefined = no such location; null = no card resolves.
  private async resolveLocationCardOnFile(locationId: string): Promise<StoredPaymentMethodSummary | null | undefined> {
    const [location] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) {
      return undefined;
    }
    if (!location.accountId) {
      return null;
    }
    const cards = (await this.listActivePaymentMethodsTx(db, location.accountId)).map(summarizeStoredPaymentMethod);
    const profile = await this.resolveBillingProfileForLocationTx(db, location);
    return resolveProfilePaymentMethod(profile ?? null, cards) ?? pickDefaultPaymentMethod(cards);
  }

  /** The icon: whether a card resolves and its brand - open to every role, nothing that identifies the card. */
  async getLocationCardOnFile(locationId: string): Promise<LocationCardOnFile | undefined> {
    const card = await this.resolveLocationCardOnFile(locationId);
    if (card === undefined) {
      return undefined;
    }
    return { locationId, hasCard: !!card, type: card?.type ?? null, brand: card?.brand ?? null };
  }

  /** The card behind the icon - the route gates it with VIEW_CARD_ON_FILE. */
  async getLocationCardOnFileDetails(locationId: string): Promise<LocationCardOnFileDetails | undefined> {
    const card = await this.resolveLocationCardOnFile(locationId);
    if (card === undefined) {
      return undefined;
    }
    return { locationId, card: card ?? null };
  }

  // =========================================================================
  // Pass 43 (PLAN_ROADMAP_V2.md C6.2c): "Process card" - a card keyed in for
  // ONE payment, from the Balance card of the location's Invoices tab
  // (shared/process-card.ts tells the whole flow). Nothing is written when
  // the intent is created: an abandoned dialog leaves no record (owner,
  // decision 2a). The payment is written once, from the intent as the
  // PROVIDER holds it - by the complete route when the browser reports back,
  // or by the webhook when the browser never does - keyed on the intent's id
  // (payment_provider_charges.idempotency_key "process:<intent>", unique per
  // org), so the two can never write it twice. The money lands unapplied on
  // the location's account; no invoice is named.
  // =========================================================================

  async createProcessCardIntent(locationId: string, input: ProcessCardIntentInput, actor?: AuditActor | null): Promise<ProcessCardSession> {
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new PaymentChargeError(400, PROCESS_CARD_ERROR_CODES.AMOUNT_INVALID, "The amount to charge must be greater than zero");
    }
    const { provider, account: providerAccount } = await this.requirePaymentProviderTx(db);
    const [location] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) {
      throw new PaymentChargeError(404, PROCESS_CARD_ERROR_CODES.LOCATION_NOT_FOUND, "Location not found");
    }
    if (!location.accountId) {
      throw new PaymentChargeError(409, PROCESS_CARD_ERROR_CODES.NO_ACCOUNT, "This location has no account, so a card payment cannot be taken for it");
    }
    const designatedAgreementId = input.designatedAgreementId?.trim() || null;
    if (designatedAgreementId) {
      const [agreement] = await db.select({ locationId: agreements.locationId }).from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, designatedAgreementId)));
      if (!agreement) {
        throw new PaymentChargeError(400, PROCESS_CARD_ERROR_CODES.AGREEMENT_INVALID, "Designated agreement not found");
      }
      if (agreement.locationId !== location.id) {
        throw new PaymentChargeError(400, PROCESS_CARD_ERROR_CODES.AGREEMENT_INVALID, "The designated agreement belongs to a different location");
      }
    }
    const account = await this.requireAccountTx(db, location.accountId);
    const mapping = await this.ensureProviderCustomer(provider, account);
    // The metadata is the server's own note to itself: it is what the
    // complete route and the webhook read the location, the designation, the
    // collector and the save instruction from - never the browser.
    const intent = await provider.createPaymentIntent(
      { externalCustomerId: mapping.providerCustomerId },
      {
        amountCents: input.amountCents,
        saveForFutureUse: input.saveCard === true,
        idempotencyKey: `process-card-${randomBytes(16).toString("hex")}`,
        description: "Card payment on account",
        // Pass 44 (decision 7a): the dashboard configuration named for this form in Settings -> Payments; null = the account's default.
        paymentMethodConfigurationId: providerAccount.processCardConfigurationId,
        metadata: {
          pestflowOrgId: this.orgId,
          pestflowFlow: PROCESS_CARD_FLOW,
          pestflowLocationId: location.id,
          pestflowAccountId: account.id,
          pestflowUserId: actor?.userId ?? "",
          pestflowUserLabel: (actor?.actorLabel ?? "").slice(0, 200),
          pestflowAgreementId: designatedAgreementId ?? "",
          pestflowSaveCard: input.saveCard === true ? "1" : "0",
        },
      },
    );
    return {
      paymentIntentId: intent.paymentIntentId,
      clientSecret: intent.clientSecret,
      provider: provider.name,
      mode: provider.mode,
      publishableKey: providerAccount.publishableKey,
      livemode: intent.livemode,
      amountCents: input.amountCents,
    };
  }

  /** The payment a "Process card" intent was recorded as, if it was. */
  private async findProcessCardPaymentIdTx(reader: DbReader, paymentIntentId: string): Promise<string | null> {
    const [row] = await reader
      .select({ paymentId: paymentProviderCharges.paymentId })
      .from(paymentProviderCharges)
      .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.idempotencyKey, `process:${paymentIntentId}`)));
    return row?.paymentId ?? null;
  }

  private async describeProcessCardPayment(paymentId: string, repeated: boolean): Promise<ProcessCardResult> {
    const [payment] = await db.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.id, paymentId)));
    if (!payment) {
      throw new PaymentChargeError(404, PROCESS_CARD_ERROR_CODES.LOCATION_NOT_FOUND, "Payment not found");
    }
    const [card] = payment.paymentMethodId
      ? await db.select().from(paymentMethods).where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.id, payment.paymentMethodId)))
      : [];
    return {
      outcome: payment.status === "FAILED" ? "failed" : payment.status === "PENDING" ? "pending" : "captured",
      repeated,
      paymentId: payment.id,
      paymentStatus: payment.status,
      method: payment.method,
      amountCents: payment.amountCents,
      reference: payment.referenceNumber,
      failureCode: payment.failureCode,
      failureMessage: payment.failureMessage,
      savedCard: card ? summarizeStoredPaymentMethod(card) : null,
    };
  }

  // What the ledger records for an intent in the state the provider reports:
  // CAPTURED (the money moved), PENDING (a bank debit still settling - the
  // webhook settles it), FAILED (a decline, or a 3-D Secure prompt left
  // open), or null - never attempted, nothing to record.
  private processCardLedgerStatus(intent: PaymentIntentResult): { status: "CAPTURED" | "PENDING" | "FAILED"; failureCode: string | null; failureMessage: string | null } | null {
    if (intent.status === "succeeded") return { status: "CAPTURED", failureCode: null, failureMessage: null };
    if (intent.status === "processing") return { status: "PENDING", failureCode: null, failureMessage: null };
    if (intent.status === "requires_action") {
      return { status: "FAILED", failureCode: CHARGE_FAILURE_AUTHENTICATION_REQUIRED, failureMessage: PROCESS_CARD_AUTHENTICATION_INCOMPLETE_MESSAGE };
    }
    if (intent.failureCode || intent.failureMessage) {
      return { status: "FAILED", failureCode: intent.failureCode ?? "card_declined", failureMessage: intent.failureMessage ?? "The card was declined" };
    }
    return null;
  }

  // The one writer of a "Process card" payment. Returns the payment's id and
  // whether it already existed; null when the intent's state records nothing.
  private async recordProcessCardIntentTx(
    tx: DbTransaction,
    providerName: string,
    intent: PaymentIntentResult,
    extras: { actor: AuditActor | null; nickname?: string | null; cardholderName?: string | null },
  ): Promise<{ paymentId: string; repeated: boolean } | null> {
    const existing = await this.findProcessCardPaymentIdTx(tx, intent.paymentIntentId);
    if (existing) {
      return { paymentId: existing, repeated: true };
    }
    const ledger = this.processCardLedgerStatus(intent);
    if (!ledger) {
      return null;
    }
    const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, intent.metadata.pestflowLocationId ?? "")));
    if (!location) {
      throw new PaymentChargeError(400, PROCESS_CARD_ERROR_CODES.INTENT_MISMATCH, "The card payment names a location this organization does not have");
    }
    // The designation was checked when the intent was created; an agreement
    // that has since left the location is dropped rather than refused - the
    // money has moved and must be recorded.
    let designatedAgreementId: string | null = null;
    if (intent.metadata.pestflowAgreementId) {
      const [agreement] = await tx
        .select({ id: agreements.id, locationId: agreements.locationId })
        .from(agreements)
        .where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, intent.metadata.pestflowAgreementId)));
      if (agreement && agreement.locationId === location.id) designatedAgreementId = agreement.id;
    }

    const instrument = intent.paymentMethod;
    const isBankDebit = intent.methodType === "us_bank_account" || instrument?.type === "ach";
    const reference = instrument
      ? `${describeCardBrand(instrument.brand, instrument.type)} •••• ${instrument.last4}`
      : intent.methodType
        ? intent.methodType.replace(/_/g, " ")
        : null;

    // "Also save this card on file" (decision 5): only a card, only once the
    // charge succeeded, only when the server itself asked the provider to
    // keep it, and only against the account's own provider customer.
    let savedCard: StoredPaymentMethod | null = null;
    if (ledger.status === "CAPTURED" && intent.savedForFutureUse && intent.metadata.pestflowSaveCard === "1" && instrument?.type === "card" && location.accountId) {
      const [mapping] = await tx
        .select()
        .from(paymentProviderCustomers)
        .where(and(
          eq(paymentProviderCustomers.orgId, this.orgId),
          eq(paymentProviderCustomers.accountId, location.accountId),
          eq(paymentProviderCustomers.provider, providerName),
          eq(paymentProviderCustomers.providerCustomerId, intent.externalCustomerId ?? ""),
        ));
      if (mapping) {
        const [known] = await tx
          .select()
          .from(paymentMethods)
          .where(and(eq(paymentMethods.orgId, this.orgId), eq(paymentMethods.providerPaymentMethodId, instrument.externalPaymentMethodId)));
        if (known) {
          savedCard = known.accountId === location.accountId && known.status === "active" ? known : null;
        } else {
          const active = await this.listActivePaymentMethodsTx(tx, location.accountId);
          const [inserted] = await tx
            .insert(paymentMethods)
            .values({
              orgId: this.orgId,
              accountId: location.accountId,
              locationId: location.id,
              provider: providerName,
              providerCustomerId: mapping.providerCustomerId,
              providerPaymentMethodId: instrument.externalPaymentMethodId,
              type: "card",
              brand: instrument.brand,
              last4: instrument.last4,
              expMonth: instrument.expMonth,
              expYear: instrument.expYear,
              // Today's rule (Pass 40): the account's first active card is its default; nothing else is pointed at it.
              isDefault: active.length === 0,
              status: "active",
              livemode: intent.livemode,
              nickname: normalizePaymentMethodNickname(extras.nickname),
              cardholderName: normalizeCardholderName(instrument.cardholderName) ?? normalizeCardholderName(extras.cardholderName),
              addedByUserId: extras.actor?.userId ?? null,
              addedByLabel: extras.actor?.actorLabel ?? null,
            })
            .returning();
          await this.auditCreatedTx(tx, "payment_method", inserted.id, paymentMethodAuditSnapshot(inserted), extras.actor);
          savedCard = inserted;
        }
      }
    }

    const [payment] = await tx
      .insert(payments)
      .values({
        orgId: this.orgId,
        customerId: location.customerId,
        locationId: location.id,
        // A bank debit the provider's dashboard offered is recorded as what it is (decision 3e).
        method: isBankDebit ? "ACH" : "CARD",
        amountCents: intent.amountCents,
        status: ledger.status,
        designatedAgreementId,
        referenceNumber: reference,
        memo: isBankDebit ? "Bank debit taken through Process card" : "Card keyed in at the office (Process card)",
        receivedAt: new Date(),
        collectedByUserId: extras.actor?.userId ?? null,
        collectedByLabel: extras.actor?.actorLabel ?? null,
        paymentMethodId: savedCard?.id ?? null,
        failureCode: ledger.failureCode,
        failureMessage: ledger.failureMessage,
      })
      .returning();
    await tx.insert(paymentProviderCharges).values({
      orgId: this.orgId,
      paymentId: payment.id,
      invoiceId: null,
      provider: providerName,
      livemode: intent.livemode,
      providerPaymentId: intent.paymentIntentId,
      idempotencyKey: `process:${intent.paymentIntentId}`,
    });
    await this.recordAuditLogTx(tx, {
      entityType: "payment",
      entityId: payment.id,
      action: ledger.status === "CAPTURED" ? "payment_captured" : ledger.status === "FAILED" ? "payment_failed" : "payment_recorded",
      actor: extras.actor,
      after: payment,
    });
    if (ledger.status === "CAPTURED") {
      await this.queueAutomaticPaymentEmailTx(tx, { payment });
    }
    return { paymentId: payment.id, repeated: false };
  }

  async completeProcessCardPayment(locationId: string, input: ProcessCardCompleteInput, actor?: AuditActor | null): Promise<ProcessCardResult> {
    const { provider } = await this.requirePaymentProviderTx(db);
    const paymentIntentId = input.paymentIntentId.trim();
    const intent = await provider.retrievePaymentIntent(paymentIntentId);
    if (intent.metadata.pestflowOrgId !== this.orgId || intent.metadata.pestflowFlow !== PROCESS_CARD_FLOW || intent.metadata.pestflowLocationId !== locationId) {
      throw new PaymentChargeError(400, PROCESS_CARD_ERROR_CODES.INTENT_MISMATCH, "That card payment was not started for this location");
    }
    // Anything short of approved (or still settling) is closed at the
    // provider before it is recorded, so a declined or abandoned intent can
    // never be confirmed later behind the ledger's back.
    if (intent.status !== "succeeded" && intent.status !== "processing" && intent.status !== "canceled") {
      await provider.cancelCharge(intent.paymentIntentId).catch(() => undefined);
    }
    const extras = { actor: actor ?? null, nickname: input.nickname ?? null, cardholderName: input.cardholderName ?? null };
    let recorded: { paymentId: string; repeated: boolean } | null;
    try {
      recorded = await db.transaction((tx) => this.recordProcessCardIntentTx(tx, provider.name, intent, extras));
    } catch (error) {
      // The webhook recorded the same intent at the same moment: the unique key refused this write, so answer the webhook's row.
      if ((error as { code?: string } | null)?.code !== "23505") throw error;
      const paymentId = await this.findProcessCardPaymentIdTx(db, intent.paymentIntentId);
      if (!paymentId) throw error;
      recorded = { paymentId, repeated: true };
    }
    if (!recorded) {
      return {
        outcome: "not_charged",
        repeated: false,
        paymentId: null,
        paymentStatus: null,
        method: null,
        amountCents: intent.amountCents,
        reference: null,
        failureCode: null,
        failureMessage: null,
        savedCard: null,
      };
    }
    return this.describeProcessCardPayment(recorded.paymentId, recorded.repeated);
  }

  // =========================================================================
  // Pass 44 (PLAN_ROADMAP_V2.md C6.2d): the "pay this invoice" link - the
  // first credential that is not a staff login (shared/pay-link.ts tells the
  // whole flow; PLAN_BILLING_V1.md §1.8's access_tokens). The office mints a
  // link from the invoice modal; the public page reads the invoice and pays
  // it through Pass 43's on-session intent, here WITH an invoice: the payment
  // is written once, from the intent as the PROVIDER holds it - by the
  // complete route or by the webhook - keyed "paylink:<intent>" on
  // payment_provider_charges (unique per org), collected by "Customer (pay
  // link)", and applied to the invoice at once. Every public method takes
  // the token's HASH; a link that is unknown, expired, revoked or whose
  // invoice is not a receivable is `null` here and one 404 at the route.
  // =========================================================================

  private async listLivePayLinksTx(reader: DbReader, invoiceId: string): Promise<AccessToken[]> {
    return reader
      .select()
      .from(accessTokens)
      .where(and(
        eq(accessTokens.orgId, this.orgId),
        eq(accessTokens.purpose, PAY_LINK_PURPOSE),
        eq(accessTokens.invoiceId, invoiceId),
        isNull(accessTokens.revokedAt),
        gt(accessTokens.expiresAt, new Date()),
      ));
  }

  /** Why a NEW link cannot be made for this invoice right now; null = it can. */
  private async describePayLinkBlockTx(reader: DbReader, invoice: Invoice): Promise<{ code: PayLinkErrorCode | typeof PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED; message: string } | null> {
    if (!isInvoiceIssued(invoice.status)) {
      return {
        code: PAY_LINK_ERROR_CODES.INVOICE_NOT_ISSUED,
        message: invoice.status === "DRAFT" ? "A draft invoice has no pay link; issue it first." : "A voided invoice has no pay link.",
      };
    }
    if (invoice.balanceDueCents <= 0) {
      return { code: PAY_LINK_ERROR_CODES.INVOICE_PAID, message: "This invoice has no balance, so there is nothing for a pay link to collect." };
    }
    const [location] = invoice.locationId
      ? await reader.select({ accountId: locations.accountId }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, invoice.locationId)))
      : [];
    if (!location?.accountId) {
      return { code: PAY_LINK_ERROR_CODES.INVOICE_NO_ACCOUNT, message: "This invoice has no location with an account, so an online payment could not be recorded for it." };
    }
    const providerRow = await this.readActivePaymentProviderAccountTx(reader);
    if (!providerRow?.secretKeyEncrypted) {
      return { code: PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED, message: "No payment provider is connected - connect one under Settings -> Payments." };
    }
    if (!getAppBaseUrl()) {
      return { code: PAY_LINK_ERROR_CODES.BASE_URL_MISSING, message: `The server does not know its own public address: set ${APP_BASE_URL_ENV} in .env (PROJECT_MAP.md) and restart, then copy the link.` };
    }
    return null;
  }

  private async describeInvoicePayLinksTx(reader: DbReader, invoice: Invoice): Promise<InvoicePayLinkStatus> {
    const live = await this.listLivePayLinksTx(reader, invoice.id);
    const latest = live.reduce<Date | null>((max, row) => (!max || row.expiresAt > max ? row.expiresAt : max), null);
    const block = await this.describePayLinkBlockTx(reader, invoice);
    return { invoiceId: invoice.id, liveCount: live.length, latestExpiresAt: latest, blockedReason: block?.message ?? null };
  }

  async getInvoicePayLinkStatus(invoiceId: string): Promise<InvoicePayLinkStatus | undefined> {
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!invoice) {
      return undefined;
    }
    return this.describeInvoicePayLinksTx(db, invoice);
  }

  // Each call mints a NEW link (decision 1b): the token cannot be shown
  // again, and a link already sent must keep working. The stored PDF is
  // pinned first (decision 1d - what the customer opens from the page is
  // what the office saw when it handed the link out); the invoice is NOT
  // stamped Sent.
  async createInvoicePayLink(invoiceId: string, actor?: AuditActor | null): Promise<InvoicePayLinkCreated> {
    const [found] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!found) {
      throw new PaymentChargeError(404, PAY_LINK_ERROR_CODES.INVOICE_NOT_FOUND, "Invoice not found");
    }
    const early = await this.describePayLinkBlockTx(db, found);
    if (early) {
      if (early.code === PAYMENT_PROVIDER_ERROR_CODES.NOT_CONFIGURED) {
        throw new PaymentProviderError(409, early.code, early.message);
      }
      throw new PaymentChargeError(409, early.code, early.message);
    }
    await this.getOrCreateInvoiceDocument(found.id);
    const baseUrl = getAppBaseUrl()!;
    const { token, tokenHash } = mintPayLinkToken();
    const expiresAt = new Date(Date.now() + PAY_LINK_TTL_DAYS * 24 * 60 * 60 * 1000);
    return db.transaction(async (tx) => {
      const invoice = await this.lockInvoiceTx(tx, invoiceId);
      if (!invoice || !isInvoiceIssued(invoice.status) || invoice.balanceDueCents <= 0) {
        throw new PaymentChargeError(409, PAY_LINK_ERROR_CODES.INVOICE_NOT_ISSUED, "The invoice changed while the link was being made - reopen it and try again.");
      }
      await tx.insert(accessTokens).values({
        orgId: this.orgId,
        purpose: PAY_LINK_PURPOSE,
        invoiceId: invoice.id,
        tokenHash,
        expiresAt,
        createdByUserId: actor?.userId ?? null,
        createdByLabel: actor?.actorLabel ?? null,
      });
      const status = await this.describeInvoicePayLinksTx(tx, invoice);
      // The History row says a link exists and until when - never the token or its hash.
      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "pay_link_created",
        actor,
        after: { invoiceNumber: invoice.invoiceNumber, expiresAt, liveLinks: status.liveCount },
      });
      return { ...status, payLinkUrl: `${baseUrl}${PAY_LINK_PAGE_PREFIX}${token}`, expiresAt };
    });
  }

  /** Withdraw every live link of the invoice (decision 1b). Nothing live = nothing written. */
  async revokeInvoicePayLinks(invoiceId: string, actor?: AuditActor | null): Promise<InvoicePayLinkRevoked> {
    return db.transaction(async (tx) => {
      const invoice = await this.lockInvoiceTx(tx, invoiceId);
      if (!invoice) {
        throw new PaymentChargeError(404, PAY_LINK_ERROR_CODES.INVOICE_NOT_FOUND, "Invoice not found");
      }
      const live = await this.listLivePayLinksTx(tx, invoice.id);
      if (live.length) {
        const revokedAt = new Date();
        await tx
          .update(accessTokens)
          .set({ revokedAt, revokedByUserId: actor?.userId ?? null, revokedByLabel: actor?.actorLabel ?? null })
          .where(and(eq(accessTokens.orgId, this.orgId), inArray(accessTokens.id, live.map((row) => row.id))));
        await this.recordAuditLogTx(tx, {
          entityType: "invoice",
          entityId: invoice.id,
          action: "pay_link_revoked",
          actor,
          before: { invoiceNumber: invoice.invoiceNumber, liveLinks: live.length },
          after: { invoiceNumber: invoice.invoiceNumber, liveLinks: 0, revokedLinks: live.length },
        });
      }
      const status = await this.describeInvoicePayLinksTx(tx, invoice);
      return { ...status, revokedCount: live.length };
    });
  }

  // The link and its invoice when the link opens anything: live (not
  // revoked, not expired) and the invoice still a receivable - a voided or
  // draft invoice is as dead as an unknown token (decision 2e).
  private async readLivePayLinkTx(reader: DbReader, tokenHash: string): Promise<{ link: AccessToken; invoice: Invoice } | null> {
    const [link] = await reader
      .select()
      .from(accessTokens)
      .where(and(
        eq(accessTokens.orgId, this.orgId),
        eq(accessTokens.purpose, PAY_LINK_PURPOSE),
        eq(accessTokens.tokenHash, tokenHash),
        isNull(accessTokens.revokedAt),
        gt(accessTokens.expiresAt, new Date()),
      ));
    if (!link) {
      return null;
    }
    const [invoice] = await reader.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, link.invoiceId)));
    if (!invoice || !isInvoiceIssued(invoice.status)) {
      return null;
    }
    return { link, invoice };
  }

  // What the page may still charge: the total less every unreleased
  // application (pending ones included - Pass 42's rule) and less any card /
  // bank payment made FOR this invoice that the provider has not settled yet
  // and that is therefore not applied (a bank debit taken through this page
  // while it settles), so the page never asks twice for the same money.
  private async payLinkPayableCentsTx(tx: DbTransaction, invoice: Invoice): Promise<number> {
    const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
    const unsettled = await tx
      .select({ id: payments.id, amountCents: payments.amountCents })
      .from(paymentProviderCharges)
      .innerJoin(payments, eq(paymentProviderCharges.paymentId, payments.id))
      .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.invoiceId, invoice.id), eq(payments.status, "PENDING")));
    const applied = unsettled.length ? await this.appliedCentsByPaymentTx(tx, unsettled.map((row) => row.id)) : new Map<string, number>();
    const unsettledCents = unsettled.reduce((sum, row) => sum + Math.max(row.amountCents - (applied.get(row.id) ?? 0), 0), 0);
    return Math.max(invoice.totalAmountCents - sums.allCents - unsettledCents, 0);
  }

  private async buildPublicPayView(link: AccessToken, invoice: Invoice): Promise<PublicPayView> {
    const context = await this.getInvoiceDocumentContext(invoice.id);
    const { payableCents, providerRow } = await db.transaction(async (tx) => ({
      payableCents: await this.payLinkPayableCentsTx(tx, invoice),
      providerRow: await this.readActivePaymentProviderAccountTx(tx),
    }));
    const configured = !!providerRow?.secretKeyEncrypted;
    const state: PublicPayView["state"] = invoice.balanceDueCents <= 0 ? "paid" : payableCents <= 0 ? "processing" : configured ? "payable" : "unavailable";
    return {
      state,
      company: {
        name: context?.branding.orgName ?? "",
        logoUrl: context?.branding.logoUrl ?? null,
        primaryColorHex: context?.branding.primaryColorHex ?? null,
        phone: context?.branding.remitToPhone ?? null,
        email: context?.branding.remitToEmail ?? null,
      },
      invoice: {
        invoiceNumber: invoice.invoiceNumber,
        issuedAt: invoice.issuedAt,
        dueDate: invoice.dueDate,
        billToName: context?.billToName ?? null,
        totalCents: invoice.totalAmountCents,
        paidCents: invoice.amountPaidCents,
        balanceCents: invoice.balanceDueCents,
        payableCents,
      },
      payment:
        state === "payable" && providerRow
          ? {
              provider: providerRow.provider,
              mode: providerRow.mode === "live" ? "live" : "test",
              publishableKey: providerRow.publishableKey,
              paymentMethodConfigurationId: providerRow.payLinkConfigurationId,
              currency: PAY_LINK_CURRENCY,
            }
          : null,
      receiptEmailOffered: state === "payable" && !!(await this.readActiveEmailProviderAccountTx(db)),
      expiresAt: link.expiresAt,
    };
  }

  async getPublicPayView(tokenHash: string): Promise<PublicPayView | undefined> {
    const live = await this.readLivePayLinkTx(db, tokenHash);
    if (!live) {
      return undefined;
    }
    return this.buildPublicPayView(live.link, live.invoice);
  }

  /** The stored invoice PDF behind the same token (decision 2c). */
  async getPublicPayDocument(tokenHash: string): Promise<{ document: Document; invoiceNumber: string } | undefined> {
    const live = await this.readLivePayLinkTx(db, tokenHash);
    if (!live) {
      return undefined;
    }
    const document = await this.getOrCreateInvoiceDocument(live.invoice.id);
    return document ? { document, invoiceNumber: live.invoice.invoiceNumber } : undefined;
  }

  // The intent, created only when Pay is clicked. Nothing is written here
  // (Pass 43, decision 2a). The amount is the server's: what the page showed
  // must equal what the invoice can take now, or the page is told to reload.
  async createPayLinkIntent(tokenHash: string, input: PublicPayIntentInput): Promise<PublicPaySession> {
    const live = await this.readLivePayLinkTx(db, tokenHash);
    if (!live) {
      throw new PaymentChargeError(404, PAY_LINK_ERROR_CODES.NOT_FOUND, PAY_LINK_GENERIC_MESSAGE);
    }
    const payerName = (input.payerName ?? "").trim().replace(/\s+/g, " ").slice(0, PAY_LINK_PAYER_NAME_MAX);
    if (!payerName) {
      throw new PaymentChargeError(400, PAY_LINK_ERROR_CODES.PAYER_NAME_REQUIRED, "Enter the name on the card.");
    }
    const receiptEmail = input.receiptEmail?.trim() ? normalizeEmailAddress(input.receiptEmail) : null;
    if (input.receiptEmail?.trim() && !receiptEmail) {
      throw new PaymentChargeError(400, PAY_LINK_ERROR_CODES.RECEIPT_EMAIL_INVALID, "The email address for your receipt does not look right. Please check it, or leave it blank.");
    }
    const { invoice, link } = live;
    const payableCents = await db.transaction((tx) => this.payLinkPayableCentsTx(tx, invoice));
    if (invoice.balanceDueCents <= 0 || payableCents <= 0) {
      throw new PaymentChargeError(409, PAY_LINK_ERROR_CODES.NOTHING_DUE, "Nothing is left to pay on this invoice.");
    }
    if (input.amountCents !== payableCents) {
      throw new PaymentChargeError(409, PAY_LINK_ERROR_CODES.AMOUNT_CHANGED, "The amount due on this invoice has changed. The page will show the new amount.");
    }
    const providerRow = await this.readActivePaymentProviderAccountTx(db);
    const [location] = invoice.locationId
      ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, invoice.locationId)))
      : [];
    if (!providerRow?.secretKeyEncrypted || !location?.accountId) {
      throw new PaymentChargeError(409, PAY_LINK_ERROR_CODES.UNAVAILABLE, "Online payment is not available for this invoice right now.");
    }
    const provider = createPaymentProvider(this.toPaymentProviderCredentials(providerRow));
    const account = await this.requireAccountTx(db, location.accountId);
    const mapping = await this.ensureProviderCustomer(provider, account);
    // The metadata is the server's note to itself: the complete route and the
    // webhook read the invoice and the payer's name from it, never the browser.
    const intent = await provider.createPaymentIntent(
      { externalCustomerId: mapping.providerCustomerId },
      {
        amountCents: payableCents,
        saveForFutureUse: false,
        idempotencyKey: `pay-link-${randomBytes(16).toString("hex")}`,
        description: `Invoice ${invoice.invoiceNumber}`,
        paymentMethodConfigurationId: providerRow.payLinkConfigurationId,
        allowRedirects: true,
        metadata: {
          pestflowOrgId: this.orgId,
          pestflowFlow: PAY_LINK_FLOW,
          pestflowInvoiceId: invoice.id,
          pestflowLocationId: location.id,
          pestflowAccountId: account.id,
          pestflowAccessTokenId: link.id,
          pestflowPayerName: payerName,
          // Pass 48: travels with the intent, so the webhook can send the receipt too.
          ...(receiptEmail ? { [PAY_LINK_RECEIPT_EMAIL_KEY]: receiptEmail } : {}),
        },
      },
    );
    return { paymentIntentId: intent.paymentIntentId, clientSecret: intent.clientSecret, amountCents: payableCents };
  }

  /** The payment a pay-link intent was recorded as, if it was. */
  private async findPayLinkPaymentIdTx(reader: DbReader, paymentIntentId: string): Promise<string | null> {
    const [row] = await reader
      .select({ paymentId: paymentProviderCharges.paymentId })
      .from(paymentProviderCharges)
      .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.idempotencyKey, `paylink:${paymentIntentId}`)));
    return row?.paymentId ?? null;
  }

  // The one writer of a pay-link payment (the complete route and the webhook
  // both come here). Returns the payment's id and whether it already existed;
  // null when the intent's state records nothing. CAPTURED money is applied
  // to the invoice as far as it can still take it (decision 3c: the rest
  // stays unapplied on the location's account); a payment still settling is
  // applied by settleCardChargeTx when the provider confirms it.
  private async recordPayLinkIntentTx(tx: DbTransaction, providerName: string, intent: PaymentIntentResult): Promise<{ paymentId: string; repeated: boolean } | null> {
    const existing = await this.findPayLinkPaymentIdTx(tx, intent.paymentIntentId);
    if (existing) {
      return { paymentId: existing, repeated: true };
    }
    const ledger = this.processCardLedgerStatus(intent);
    if (!ledger) {
      return null;
    }
    const invoice = await this.lockInvoiceTx(tx, intent.metadata.pestflowInvoiceId ?? "");
    if (!invoice || !invoice.locationId) {
      throw new PaymentChargeError(400, PAY_LINK_ERROR_CODES.INTENT_MISMATCH, "The payment names an invoice this organization does not have");
    }
    const instrument = intent.paymentMethod;
    const isBankDebit = intent.methodType === "us_bank_account" || instrument?.type === "ach";
    const reference = instrument
      ? `${describeCardBrand(instrument.brand, instrument.type)} •••• ${instrument.last4}`
      : intent.methodType
        ? intent.methodType.replace(/_/g, " ")
        : null;
    const payerName = (intent.metadata.pestflowPayerName ?? "").trim();
    const [payment] = await tx
      .insert(payments)
      .values({
        orgId: this.orgId,
        customerId: invoice.customerId,
        locationId: invoice.locationId,
        method: isBankDebit ? "ACH" : "CARD",
        amountCents: intent.amountCents,
        status: ledger.status,
        referenceNumber: reference,
        // Decision 4c: the name typed on the page is kept here, so the office can tell who paid.
        memo: `Pay link, invoice ${invoice.invoiceNumber}${payerName ? ` - name on card: ${payerName}` : ""}`,
        receivedAt: new Date(),
        collectedByUserId: null,
        collectedByLabel: PAY_LINK_COLLECTOR_LABEL,
        paymentMethodId: null,
        failureCode: ledger.failureCode,
        failureMessage: ledger.failureMessage,
      })
      .returning();
    await tx.insert(paymentProviderCharges).values({
      orgId: this.orgId,
      paymentId: payment.id,
      invoiceId: invoice.id,
      provider: providerName,
      livemode: intent.livemode,
      providerPaymentId: intent.paymentIntentId,
      idempotencyKey: `paylink:${intent.paymentIntentId}`,
    });
    await this.recordAuditLogTx(tx, {
      entityType: "payment",
      entityId: payment.id,
      action: ledger.status === "CAPTURED" ? "payment_captured" : ledger.status === "FAILED" ? "payment_failed" : "payment_recorded",
      actor: PAY_LINK_AUDIT_ACTOR,
      after: payment,
    });
    if (ledger.status === "CAPTURED" && isInvoiceIssued(invoice.status)) {
      const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
      if (invoice.totalAmountCents - sums.allCents > 0) {
        await this.applyPaymentTx(tx, payment, invoice, null, PAY_LINK_AUDIT_ACTOR);
      }
    }
    if (ledger.status === "CAPTURED") {
      await this.queueAutomaticPaymentEmailTx(tx, { payment, receiptTo: intent.metadata[PAY_LINK_RECEIPT_EMAIL_KEY] ?? null });
    }
    return { paymentId: payment.id, repeated: false };
  }

  // After the browser's form confirmed (or came back from a redirect): the
  // intent is read BACK from the provider - the body names it and nothing
  // else - and must be one this organization started for THIS link's invoice.
  async completePayLinkPayment(tokenHash: string, input: PublicPayCompleteInput): Promise<PublicPayResult> {
    const live = await this.readLivePayLinkTx(db, tokenHash);
    if (!live) {
      throw new PaymentChargeError(404, PAY_LINK_ERROR_CODES.NOT_FOUND, PAY_LINK_GENERIC_MESSAGE);
    }
    const { provider } = await this.requirePaymentProviderTx(db);
    const intent = await provider.retrievePaymentIntent(input.paymentIntentId.trim());
    if (intent.metadata.pestflowOrgId !== this.orgId || intent.metadata.pestflowFlow !== PAY_LINK_FLOW || intent.metadata.pestflowInvoiceId !== live.invoice.id) {
      throw new PaymentChargeError(400, PAY_LINK_ERROR_CODES.INTENT_MISMATCH, "That payment was not started from this link.");
    }
    // As "Process card": anything short of approved (or still settling) is
    // closed at the provider before it is recorded - each attempt is its own intent.
    if (intent.status !== "succeeded" && intent.status !== "processing" && intent.status !== "canceled") {
      await provider.cancelCharge(intent.paymentIntentId).catch(() => undefined);
    }
    let recorded: { paymentId: string; repeated: boolean } | null;
    try {
      recorded = await db.transaction((tx) => this.recordPayLinkIntentTx(tx, provider.name, intent));
    } catch (error) {
      // The webhook recorded the same intent at the same moment: answer its row.
      if ((error as { code?: string } | null)?.code !== "23505") throw error;
      const paymentId = await this.findPayLinkPaymentIdTx(db, intent.paymentIntentId);
      if (!paymentId) throw error;
      recorded = { paymentId, repeated: true };
    }
    const [payment] = recorded
      ? await db.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.id, recorded.paymentId)))
      : [];
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, live.invoice.id)));
    const view = await this.buildPublicPayView(live.link, invoice ?? live.invoice);
    if (!payment) {
      return { outcome: "not_charged", amountCents: intent.amountCents, reference: null, receivedAt: null, failureMessage: null, receiptEmailed: false, view };
    }
    const [receipt] = intent.metadata[PAY_LINK_RECEIPT_EMAIL_KEY]
      ? await db
          .select({ status: emailMessages.status })
          .from(emailMessages)
          .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.idempotencyKey, this.automaticPaymentEmailKey(payment.id, null))))
      : [];
    return {
      outcome: payment.status === "FAILED" ? "failed" : payment.status === "PENDING" ? "pending" : "captured",
      amountCents: payment.amountCents,
      reference: payment.referenceNumber,
      receivedAt: payment.receivedAt,
      failureMessage: payment.failureMessage,
      receiptEmailed: !!receipt && !emailMessageHasProblem(receipt.status),
      view,
    };
  }

  // =========================================================================
  // Pass 42 (PLAN_ROADMAP_V2.md C6.2b; B19 "auto-process with a
  // confirmation"): the batch card charge. Nothing here charges by itself -
  // the office confirms a list (the Batch Invoice result view, or "Charge
  // cards on file" on the Invoices screen), the confirmation enqueues one
  // outbox job per invoice in one transaction, and the outbox worker
  // (server/jobs/outbox-worker.ts) runs each through the SAME charge the
  // invoice modal uses (chargeInvoiceWithStoredCard), so every rule, audit
  // row and provider key is Pass 41's. Which invoices and which card are
  // shared/auto-charge.ts and readInvoiceChargeContextTx above.
  // =========================================================================

  // Every invoice the prompt may offer, with the reason for each one it may
  // not. `invoiceIds` null = every issued invoice with a balance (the read);
  // a list = exactly those (the confirmation, which re-resolves on the server
  // and trusts no amount or card from the client).
  private async collectAutoChargeTx(
    reader: DbTransaction,
    invoiceIds: string[] | null,
    connected: { provider: string; livemode: boolean },
  ): Promise<{ offered: AutoChargeCandidate[]; skipped: Array<{ invoiceId: string; invoiceNumber: string | null; reason: string }>; inFlight: number }> {
    const offered: AutoChargeCandidate[] = [];
    const skipped: Array<{ invoiceId: string; invoiceNumber: string | null; reason: string }> = [];
    let inFlight = 0;
    if (invoiceIds && !invoiceIds.length) {
      return { offered, skipped, inFlight };
    }
    const rows = await reader
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.orgId, this.orgId),
          invoiceIds ? inArray(invoices.id, invoiceIds) : and(gt(invoices.balanceDueCents, 0), notInArray(invoices.status, ["DRAFT", "VOID"])),
        ),
      )
      .orderBy(invoices.invoiceNumber);
    if (!rows.length) {
      return { offered, skipped, inFlight };
    }

    // A charge already queued or being worked for the invoice.
    const liveJobs = await reader
      .select({ payload: outboxEvents.payload })
      .from(outboxEvents)
      .where(
        and(
          eq(outboxEvents.orgId, this.orgId),
          eq(outboxEvents.port, "payments"),
          eq(outboxEvents.eventType, CHARGE_INVOICE_EVENT_TYPE),
          inArray(outboxEvents.status, ["PENDING", "PROCESSING"]),
        ),
      );
    const queuedInvoiceIds = new Set(liveJobs.map((job) => (job.payload as { invoiceId?: string } | null)?.invoiceId).filter((id): id is string => !!id));

    // The latest card attempt per invoice: PENDING = in flight, FAILED = the
    // decline the list shows (and leaves unchecked).
    const attempts = await reader
      .select({ invoiceId: paymentProviderCharges.invoiceId, status: payments.status, createdAt: payments.createdAt, failureMessage: payments.failureMessage })
      .from(paymentProviderCharges)
      .innerJoin(payments, eq(payments.id, paymentProviderCharges.paymentId))
      .where(and(eq(paymentProviderCharges.orgId, this.orgId), inArray(paymentProviderCharges.invoiceId, rows.map((row) => row.id))))
      .orderBy(desc(payments.createdAt));
    const latestAttempt = new Map<string, (typeof attempts)[number]>();
    for (const attempt of attempts) {
      if (attempt.invoiceId && !latestAttempt.has(attempt.invoiceId)) {
        latestAttempt.set(attempt.invoiceId, attempt);
      }
    }

    const customerIds = Array.from(new Set(rows.map((row) => row.customerId)));
    const customerRows = await reader.select().from(customers).where(and(eq(customers.orgId, this.orgId), inArray(customers.id, customerIds)));
    const customerById = new Map(customerRows.map((customer) => [customer.id, customer]));

    for (const invoice of rows) {
      const skip = (reason: string) => skipped.push({ invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, reason });
      if (!isInvoiceIssued(invoice.status)) {
        skip(invoice.status === "DRAFT" ? "A draft invoice is not a receivable" : "A voided invoice cannot be charged");
        continue;
      }
      const context = await this.readInvoiceChargeContextTx(reader, invoice);
      if (!context.accountId) {
        skip("The invoice has no location with an account");
        continue;
      }
      if (!context.autoCharge) {
        skip("Auto-charge is not on for this invoice (its billing profile at issue, or an agreement card)");
        continue;
      }
      if (!context.resolved || !context.source) {
        skip("The account has no card on file");
        continue;
      }
      if (context.resolved.provider !== connected.provider || context.resolved.livemode !== connected.livemode) {
        skip(`The card was saved in ${context.resolved.livemode ? "live" : "test"} mode under ${context.resolved.provider}, not the provider connected now`);
        continue;
      }
      const sums = await this.sumInvoiceApplicationsTx(reader, invoice.id);
      const capacityCents = invoice.totalAmountCents - sums.allCents;
      if (capacityCents <= 0) {
        skip("Nothing is left to pay on this invoice (pending payments included)");
        continue;
      }
      const attempt = latestAttempt.get(invoice.id);
      if (queuedInvoiceIds.has(invoice.id) || attempt?.status === "PENDING") {
        inFlight += 1;
        skip("A card charge for this invoice is already queued or in flight");
        continue;
      }
      offered.push({
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        customerId: invoice.customerId,
        customerName: this.customerDisplayName(customerById.get(invoice.customerId)),
        locationId: context.location?.id ?? null,
        locationName: context.location?.name ?? null,
        amountCents: capacityCents,
        card: summarizeStoredPaymentMethod(context.resolved),
        cardSource: context.source,
        agreementName: context.agreement?.agreementName ?? null,
        lastDecline: attempt?.status === "FAILED" ? { at: attempt.createdAt, message: attempt.failureMessage } : null,
      });
    }
    return { offered, skipped, inFlight };
  }

  /** What the prompt lists: every open invoice with auto-charge on, a card and something left to pay. */
  async getAutoChargeCandidates(): Promise<AutoChargeCandidates> {
    const providerRow = await this.readActivePaymentProviderAccountTx(db);
    const providerConfigured = !!providerRow?.secretKeyEncrypted;
    const providerMode = providerRow ? (providerRow.mode === "live" ? "live" : "test") : null;
    if (!providerRow || !providerConfigured) {
      return {
        providerConfigured: false,
        providerMode,
        blockedReason: "No payment provider is connected - connect one under Settings -> Payments.",
        candidates: [],
        inFlight: 0,
        totalCents: 0,
      };
    }
    const { offered, inFlight } = await db.transaction((tx) => this.collectAutoChargeTx(tx, null, { provider: providerRow.provider, livemode: providerRow.mode === "live" }));
    return {
      providerConfigured,
      providerMode,
      blockedReason: null,
      candidates: offered,
      inFlight,
      totalCents: offered.reduce((sum, candidate) => sum + candidate.amountCents, 0),
    };
  }

  // The confirmation. One outbox job per eligible invoice, all in one
  // transaction; the amount and the card are what THIS resolves, never the
  // body's. A repeated submit of the same batch key enqueues nothing more
  // (and each job's key is unique per org besides). Two different
  // confirmations racing for one invoice can both enqueue it - the second
  // job then finds nothing left to pay and is recorded "not charged".
  async enqueueBatchCharge(input: BatchChargeInput, actor?: AuditActor | null): Promise<BatchChargeEnqueueResult> {
    const invoiceIds = Array.from(new Set(input.invoiceIds));
    const { provider } = await this.requirePaymentProviderTx(db);
    return db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: outboxEvents.id })
        .from(outboxEvents)
        .where(and(eq(outboxEvents.orgId, this.orgId), eq(outboxEvents.batchKey, input.batchKey)));
      if (existing.length) {
        return { batchKey: input.batchKey, queued: existing.length, skipped: [] };
      }
      const { offered, skipped } = await this.collectAutoChargeTx(tx, invoiceIds, { provider: provider.name, livemode: provider.mode === "live" });
      const seen = new Set<string>([...offered.map((candidate) => candidate.invoiceId), ...skipped.map((row) => row.invoiceId)]);
      for (const invoiceId of invoiceIds) {
        if (!seen.has(invoiceId)) {
          skipped.push({ invoiceId, invoiceNumber: null, reason: "Invoice not found" });
        }
      }
      for (const candidate of offered) {
        const payload: ChargeInvoiceJobPayload = {
          invoiceId: candidate.invoiceId,
          invoiceNumber: candidate.invoiceNumber,
          customerName: candidate.customerName,
          paymentMethodId: candidate.card.id,
          cardLabel: describeStoredPaymentMethod(candidate.card),
          amountCents: candidate.amountCents,
          actorUserId: actor?.userId ?? null,
          actorLabel: actor?.actorLabel ?? null,
        };
        await recordOutboxEvent(tx, {
          orgId: this.orgId,
          port: "payments",
          eventType: CHARGE_INVOICE_EVENT_TYPE,
          payload,
          idempotencyKey: `${input.batchKey}:${candidate.invoiceId}`,
          batchKey: input.batchKey,
        });
      }
      return { batchKey: input.batchKey, queued: offered.length, skipped };
    });
  }

  /** Where one confirmation's charges stand - polled by the dialog. Undefined when the key names no batch of this org. */
  async getBatchChargeProgress(batchKey: string): Promise<BatchChargeProgress | undefined> {
    const rows = await db
      .select()
      .from(outboxEvents)
      .where(and(eq(outboxEvents.orgId, this.orgId), eq(outboxEvents.batchKey, batchKey), eq(outboxEvents.eventType, CHARGE_INVOICE_EVENT_TYPE)));
    if (!rows.length) {
      return undefined;
    }
    const items: BatchChargeItem[] = rows.map((row) => {
      const payload = row.payload as ChargeInvoiceJobPayload;
      const result = (row.result ?? null) as ChargeInvoiceJobResult | null;
      let state: BatchChargeItemState;
      let message: string | null = null;
      if (row.status === "PENDING") {
        state = "queued";
        message = row.attempts > 0 && row.lastError ? `Retrying after an error: ${row.lastError}` : null;
      } else if (row.status === "PROCESSING") {
        state = "processing";
      } else if (row.status === "FAILED") {
        state = "error";
        message = row.lastError ?? "The charge could not be run";
      } else {
        state = result?.state ?? "skipped";
        message = result?.message ?? null;
      }
      return {
        invoiceId: payload.invoiceId,
        invoiceNumber: payload.invoiceNumber,
        customerName: payload.customerName,
        amountCents: result?.amountCents ?? payload.amountCents,
        cardLabel: payload.cardLabel,
        state,
        message,
        paymentId: result?.paymentId ?? null,
      };
    });
    items.sort((a, b) => a.invoiceNumber.localeCompare(b.invoiceNumber));
    const settled = items.filter((item) => item.state !== "queued" && item.state !== "processing");
    const captured = items.filter((item) => item.state === "captured");
    return {
      batchKey,
      total: items.length,
      done: settled.length,
      captured: captured.length,
      failed: items.filter((item) => item.state === "failed").length,
      capturedCents: captured.reduce((sum, item) => sum + item.amountCents, 0),
      finished: settled.length === items.length,
      items,
    };
  }

  // The outbox worker's handler for one charge_invoice job. Answers what
  // happened (stored as the event's result); THROWS only for something worth
  // retrying (the database, an unexpected fault) - a decline, a 3-D Secure
  // demand and every rule refusal are final answers and never retried. A
  // retry can never charge twice: the charge's request key is the job's id,
  // so a job that already wrote its payment answers that payment.
  async runChargeInvoiceJob(eventId: string, payload: ChargeInvoiceJobPayload): Promise<ChargeInvoiceJobResult> {
    const describe = (result: ChargeInvoiceResult): ChargeInvoiceJobResult => ({
      state: result.outcome,
      message: result.outcome === "failed" ? result.failureMessage ?? "The card was declined" : result.outcome === "pending" ? "The provider has not settled this charge yet; see the Payments screen" : null,
      paymentId: result.paymentId,
      amountCents: result.amountCents,
    });
    const skippedResult = (message: string): ChargeInvoiceJobResult => ({ state: "skipped", message, paymentId: null, amountCents: payload.amountCents });
    const idempotencyKey = `outbox:${eventId}`;
    const [prior] = await db
      .select()
      .from(paymentProviderCharges)
      .where(and(eq(paymentProviderCharges.orgId, this.orgId), eq(paymentProviderCharges.idempotencyKey, idempotencyKey)));
    if (prior) {
      return describe(await this.describeChargeResult(prior.paymentId, payload.invoiceId, true));
    }
    const options = await this.getInvoiceChargeOptions(payload.invoiceId);
    if (!options) {
      return skippedResult("Invoice not found");
    }
    if (options.blockedReason) {
      return skippedResult(options.blockedReason);
    }
    // Never more than the office confirmed, never more than the invoice can
    // take now (money may have arrived since the confirmation).
    const amountCents = Math.min(payload.amountCents, options.capacityCents);
    try {
      return describe(
        await this.chargeInvoiceWithStoredCard(
          payload.invoiceId,
          { amountCents, paymentMethodId: payload.paymentMethodId, idempotencyKey },
          { userId: payload.actorUserId, actorLabel: payload.actorLabel },
        ),
      );
    } catch (error) {
      if (error instanceof PaymentChargeError || error instanceof PaymentProviderError) {
        return skippedResult(error.message);
      }
      throw error;
    }
  }

  // =========================================================================
  // Pass 46 (PLAN_ROADMAP_V2.md C6.3): email delivery. shared/email.ts tells
  // the flow; the vendor is behind integrations/email/index.ts. The org's
  // account row holds the key (encrypted), the sender and the test redirect;
  // a message is an email_messages row written QUEUED with one outbox job,
  // sent by the worker (runSendEmailJob), and moved on by the vendor's
  // webhook. The vendor's message id lives in email_provider_messages and
  // never leaves this class. Audit (canon §17): email_provider_account
  // created / update / status_changed with the fingerprints; on the invoice,
  // invoice_emailed / invoice_email_failed / invoice_email_bounced /
  // invoice_email_complained / invoice_marked_sent.
  // =========================================================================

  private async summarizeEmailProviderAccount(row: EmailProviderAccount | undefined): Promise<EmailProviderAccountSummary> {
    const configured = !!row && row.status === "active" && !!row.apiKeyEncrypted && !!row.fromAddress;
    const [org] = await db.select({ remitToEmail: organizations.remitToEmail }).from(organizations).where(eq(organizations.id, this.orgId));
    return {
      configured,
      provider: row?.provider ?? null,
      status: row ? (row.status === "inactive" ? "inactive" : "active") : null,
      fromName: row?.fromName ?? null,
      fromAddress: row?.fromAddress ?? null,
      replyTo: row?.replyTo ?? null,
      effectiveReplyTo: row?.replyTo ?? normalizeEmailAddress(org?.remitToEmail),
      redirectTo: row?.redirectTo ?? null,
      hasWebhookSecret: !!row?.webhookSecretEncrypted,
      webhookPath: configured && row ? `/webhooks/email/${row.id}` : null,
      encryptionReady: credentialsEncryptionReady(),
      fakeAllowed: fakeEmailProviderAllowed(),
      updatedAt: row?.updatedAt ?? null,
    };
  }

  /** The org's connected email account - active, with a key and a sender - or undefined. */
  private async readActiveEmailProviderAccountTx(reader: DbReader): Promise<EmailProviderAccount | undefined> {
    const [row] = await reader
      .select()
      .from(emailProviderAccounts)
      .where(and(eq(emailProviderAccounts.orgId, this.orgId), eq(emailProviderAccounts.status, "active")))
      .orderBy(desc(emailProviderAccounts.updatedAt))
      .limit(1);
    return row && row.apiKeyEncrypted && row.fromAddress ? row : undefined;
  }

  private buildEmailProvider(row: EmailProviderAccount): EmailProvider {
    if (!row.apiKeyEncrypted) {
      throw new EmailProviderError(409, EMAIL_ERROR_CODES.NOT_CONFIGURED, "The email provider has no API key - connect it under Settings -> Email");
    }
    return createEmailProvider({
      provider: row.provider,
      apiKey: decryptCredential(row.apiKeyEncrypted),
      webhookSecret: row.webhookSecretEncrypted ? decryptCredential(row.webhookSecretEncrypted) : null,
    });
  }

  async getEmailProviderAccount(): Promise<EmailProviderAccountSummary> {
    const [row] = await db
      .select()
      .from(emailProviderAccounts)
      .where(eq(emailProviderAccounts.orgId, this.orgId))
      // The ACTIVE row first ("active" sorts before "inactive"), then the one saved last.
      .orderBy(asc(emailProviderAccounts.status), desc(emailProviderAccounts.updatedAt))
      .limit(1);
    return this.summarizeEmailProviderAccount(row);
  }

  // The one write into email_provider_accounts. The API key is required on a
  // first save and after a disconnect, and absent otherwise keeps the stored
  // one - so a Save that only changes the sender never needs the key pasted
  // again. Encrypted before the row is touched; 503 when the server cannot
  // encrypt. Whether the From address's domain is verified at the vendor is
  // NOT checked here: the vendor refuses the message and that refusal is
  // what the office reads.
  async setEmailProviderAccount(input: EmailProviderAccountInput, actor?: AuditActor | null): Promise<EmailProviderAccountSummary> {
    const provider = input.provider.trim();
    if (!isSupportedEmailProvider(provider)) {
      throw new EmailProviderError(
        400,
        EMAIL_ERROR_CODES.UNSUPPORTED,
        provider === FAKE_EMAIL_PROVIDER
          ? `The fake email provider is only available on a dev boot started with ${EMAIL_PROVIDER_FAKE_ALLOWED_ENV}=1`
          : `"${provider}" is not a supported email provider`,
      );
    }
    const apiKey = input.apiKey?.trim() || undefined;
    if (apiKey && provider === "resend" && !isResendApiKey(apiKey)) {
      throw new EmailProviderError(400, EMAIL_ERROR_CODES.KEY_INVALID, "The API key should be a Resend API key (re_...)");
    }
    const fromAddress = normalizeEmailAddress(input.fromAddress);
    if (!fromAddress) {
      throw new EmailProviderError(400, EMAIL_ERROR_CODES.FROM_INVALID, "The From address must be one email address on a domain verified at the email provider");
    }
    const optionalAddress = (value: string | null | undefined, field: string): string | null => {
      if (!value?.trim()) return null;
      const address = normalizeEmailAddress(value);
      if (!address) {
        throw new EmailProviderError(400, EMAIL_ERROR_CODES.ADDRESS_INVALID, `${field} is not an email address`);
      }
      return address;
    };
    const replyTo = optionalAddress(input.replyTo, "Reply-To");
    const redirectTo = optionalAddress(input.redirectTo, "The test redirect address");
    // A display name only: nothing that could close the quoted name or start a second header.
    const fromName = input.fromName?.replace(/[<>"\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 100) || null;
    if (!credentialsEncryptionReady()) {
      throw new PaymentProviderError(503, PAYMENT_PROVIDER_ERROR_CODES.ENCRYPTION_KEY_MISSING, "The server has no usable PAYMENT_CREDENTIALS_KEY, so provider keys cannot be stored - set it in .env and restart");
    }

    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(emailProviderAccounts)
        .where(and(eq(emailProviderAccounts.orgId, this.orgId), eq(emailProviderAccounts.provider, provider)));
      const storedUsable = !!existing && existing.status === "active" && !!existing.apiKeyEncrypted;
      if (!apiKey && !storedUsable) {
        throw new EmailProviderError(400, EMAIL_ERROR_CODES.KEY_REQUIRED, "An API key is required to connect the email provider");
      }
      const webhookSecret = input.webhookSecret === undefined ? undefined : input.webhookSecret?.trim() || null;
      const values = {
        apiKeyEncrypted: apiKey ? encryptCredential(apiKey) : existing!.apiKeyEncrypted,
        apiKeyFingerprint: apiKey ? fingerprintCredential(apiKey) : existing!.apiKeyFingerprint,
        webhookSecretEncrypted: webhookSecret === undefined ? (storedUsable ? existing!.webhookSecretEncrypted : null) : webhookSecret ? encryptCredential(webhookSecret) : null,
        webhookSecretFingerprint: webhookSecret === undefined ? (storedUsable ? existing!.webhookSecretFingerprint : null) : webhookSecret ? fingerprintCredential(webhookSecret) : null,
        fromName,
        fromAddress,
        replyTo,
        redirectTo,
        status: "active",
        updatedAt: new Date(),
      };
      const [row] = await tx
        .insert(emailProviderAccounts)
        .values({ orgId: this.orgId, provider, ...values })
        .onConflictDoUpdate({ target: [emailProviderAccounts.orgId, emailProviderAccounts.provider], set: values })
        .returning();
      if (existing) {
        await this.auditChangeTx(tx, "email_provider_account", row.id, emailProviderAccountAuditSnapshot(existing), emailProviderAccountAuditSnapshot(row), actor);
      } else {
        await this.auditCreatedTx(tx, "email_provider_account", row.id, emailProviderAccountAuditSnapshot(row), actor);
      }
      return this.summarizeEmailProviderAccount(row);
    });
  }

  /** Disconnect: the secrets are cleared and the row made inactive - kept, never deleted. Messages still queued fail with "no email provider is connected". */
  async disconnectEmailProviderAccount(actor?: AuditActor | null): Promise<EmailProviderAccountSummary> {
    return db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(emailProviderAccounts)
        .where(and(eq(emailProviderAccounts.orgId, this.orgId), eq(emailProviderAccounts.status, "active")))
        .orderBy(desc(emailProviderAccounts.updatedAt))
        .limit(1);
      if (!existing) {
        throw new EmailProviderError(409, EMAIL_ERROR_CODES.NOT_CONFIGURED, "No email provider is connected");
      }
      const [row] = await tx
        .update(emailProviderAccounts)
        .set({ status: "inactive", apiKeyEncrypted: null, apiKeyFingerprint: null, webhookSecretEncrypted: null, webhookSecretFingerprint: null, updatedAt: new Date() })
        .where(and(eq(emailProviderAccounts.orgId, this.orgId), eq(emailProviderAccounts.id, existing.id)))
        .returning();
      await this.auditChangeTx(tx, "email_provider_account", row.id, emailProviderAccountAuditSnapshot(existing), emailProviderAccountAuditSnapshot(row), actor);
      return this.summarizeEmailProviderAccount(row);
    });
  }

  // Decision 3b: who an invoice's email goes to, by the Bill To rule
  // (resolveInvoicePartiesTx) - the billing profile's own billing email; else
  // the primary contact of the location whose profile it is (the invoice's
  // own location when that location has an override profile, otherwise the
  // account's primary location); else the customer's email. Never the
  // service location's contact when the account pays - that contact is the
  // tenant of FB-023's example. Read live, not from the invoice's snapshot:
  // an address corrected today is where today's message should go.
  private async resolveInvoiceEmailRecipientTx(reader: DbReader, invoice: Pick<Invoice, "locationId" | "customerId">): Promise<InvoiceEmailRecipient> {
    const [location] = invoice.locationId
      ? await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, invoice.locationId)))
      : [];
    if (location) {
      const profile = await this.resolveBillingProfileForLocationTx(reader, location);
      const billingEmail = normalizeEmailAddress(profile?.billingEmail);
      if (profile && billingEmail) {
        return { address: billingEmail, source: "BILLING_PROFILE", sourceLabel: `Billing email of the billing profile "${profile.label}"` };
      }
      const billed = profile && profile.locationId === location.id ? location : await this.getPrimaryLocationTx(reader, location);
      const [contact] = await reader
        .select()
        .from(contacts)
        .where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, billed.id), eq(contacts.isPrimary, true)));
      const contactEmail = normalizeEmailAddress(contact?.email);
      if (contact && contactEmail) {
        const name = `${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim();
        const place = billed.name?.trim() || billed.address?.trim() || "the billed location";
        return { address: contactEmail, source: "PRIMARY_CONTACT", sourceLabel: `Primary contact${name ? ` (${name})` : ""} of ${place}` };
      }
    }
    const [customer] = await reader.select({ email: customers.email }).from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, invoice.customerId)));
    const customerEmail = normalizeEmailAddress(customer?.email);
    if (customerEmail) {
      return { address: customerEmail, source: "CUSTOMER", sourceLabel: "The customer's email" };
    }
    return { address: null, source: null, sourceLabel: null };
  }

  /** The default recipient for the invoices of a location - what the finalize prompt names before the invoice exists. */
  async getLocationInvoiceEmailRecipient(locationId: string): Promise<InvoiceEmailRecipient | undefined> {
    const [location] = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, locationId)));
    if (!location) return undefined;
    return this.resolveInvoiceEmailRecipientTx(db, { locationId: location.id, customerId: location.customerId });
  }

  private describeEmailMessage(row: EmailMessageRow, invoiceNumber: string | null, aboutLabel: string | null = invoiceNumber): EmailMessageInfo {
    return {
      id: row.id,
      kind: row.kind,
      invoiceId: row.invoiceId,
      invoiceNumber,
      statementId: row.kind === "STATEMENT" ? row.documentId : null,
      serviceRecordId: row.serviceRecordId,
      paymentId: row.paymentId,
      paymentRefundId: row.paymentRefundId,
      aboutLabel,
      to: row.toAddresses ?? [],
      cc: row.ccAddresses ?? [],
      subject: row.subject,
      status: (EMAIL_MESSAGE_STATUSES as readonly string[]).includes(row.status) ? (row.status as EmailMessageStatus) : "FAILED",
      failureMessage: row.failureMessage,
      payLinkIncluded: row.payLinkIncluded,
      redirectedTo: row.redirectedTo,
      sentByLabel: row.sentByLabel,
      createdAt: row.createdAt,
      sentAt: row.sentAt,
      statusAt: row.statusAt,
    };
  }

  private describeInvoiceEmailBlock(invoice: Invoice, account: EmailProviderAccount | undefined): string | null {
    if (!isInvoiceIssued(invoice.status)) {
      return invoice.status === "DRAFT" ? "A draft invoice cannot be emailed; issue it first." : "A voided invoice cannot be emailed.";
    }
    if (!account) {
      return "No email provider is connected - connect one under Settings -> Email.";
    }
    return null;
  }

  async getInvoiceEmailOptions(invoiceId: string): Promise<InvoiceEmailOptions | undefined> {
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!invoice) return undefined;
    const account = await this.readActiveEmailProviderAccountTx(db);
    const summary = account ? await this.summarizeEmailProviderAccount(account) : null;
    const payLinkBlock = await this.describePayLinkBlockTx(db, invoice);
    const rows = await db
      .select()
      .from(emailMessages)
      .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.invoiceId, invoice.id)))
      .orderBy(desc(emailMessages.createdAt));
    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      sentAt: invoice.sentAt,
      blockedReason: this.describeInvoiceEmailBlock(invoice, account),
      providerConfigured: !!account,
      fromLabel: account ? formatEmailSender(account.fromName, account.fromAddress!) : null,
      replyTo: summary?.effectiveReplyTo ?? null,
      redirectTo: account?.redirectTo ?? null,
      defaultTo: await this.resolveInvoiceEmailRecipientTx(db, invoice),
      payLinkBlockedReason: payLinkBlock?.message ?? null,
      messages: rows.map((row) => this.describeEmailMessage(row, invoice.invoiceNumber)),
    };
  }

  private async emailSubjectForInvoiceTx(reader: DbReader, invoice: Pick<Invoice, "invoiceNumber">): Promise<string> {
    const [org] = await reader.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, this.orgId));
    return invoiceEmailSubject(org?.name ?? "PestFlow", invoice.invoiceNumber);
  }

  /** The message row and its outbox job, in the caller's transaction. */
  private async enqueueInvoiceEmailTx(
    tx: DbTransaction,
    invoice: Invoice,
    input: { to: string[]; cc: string[]; note: string | null; includePayLink: boolean; idempotencyKey: string; batchKey: string | null },
    actor: AuditActor | null | undefined,
  ): Promise<EmailMessageRow> {
    const [row] = await tx
      .insert(emailMessages)
      .values({
        orgId: this.orgId,
        kind: "INVOICE",
        invoiceId: invoice.id,
        toAddresses: input.to,
        ccAddresses: input.cc,
        subject: await this.emailSubjectForInvoiceTx(tx, invoice),
        note: input.note,
        includePayLink: input.includePayLink,
        status: "QUEUED",
        batchKey: input.batchKey,
        idempotencyKey: input.idempotencyKey,
        sentByUserId: actor?.userId ?? null,
        sentByLabel: actor?.actorLabel ?? null,
      })
      .returning();
    const payload: SendEmailJobPayload = { messageId: row.id };
    await recordOutboxEvent(tx, {
      orgId: this.orgId,
      port: EMAIL_OUTBOX_PORT,
      eventType: EMAIL_SEND_EVENT_TYPE,
      payload,
      idempotencyKey: `email:${row.id}`,
      batchKey: input.batchKey ?? undefined,
    });
    return row;
  }

  // "Send to customer" for one invoice (decision 5a's dialog). Writes the
  // message QUEUED with its job and answers at once; the worker sends it.
  // Nothing is stamped here: the invoice is marked Sent when the vendor
  // accepts the message (decision 5b). The request key makes a double click
  // one message; the same key for another invoice is refused.
  async sendInvoiceEmail(invoiceId: string, input: SendInvoiceEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo> {
    const { to, cc, note } = this.normalizeEmailRecipients(input);
    const [found] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!found) {
      throw new EmailProviderError(404, EMAIL_ERROR_CODES.INVOICE_NOT_FOUND, "Invoice not found");
    }
    const block = this.describeInvoiceEmailBlock(found, await this.readActiveEmailProviderAccountTx(db));
    if (block) {
      throw new EmailProviderError(409, isInvoiceIssued(found.status) ? EMAIL_ERROR_CODES.NOT_CONFIGURED : EMAIL_ERROR_CODES.INVOICE_NOT_ISSUED, block);
    }
    const answerExisting = async (): Promise<EmailMessageInfo | null> => {
      const [existing] = await db
        .select()
        .from(emailMessages)
        .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.idempotencyKey, input.idempotencyKey)));
      if (!existing) return null;
      if (existing.invoiceId !== found.id) {
        throw new EmailProviderError(409, EMAIL_ERROR_CODES.KEY_REUSED, "This request key was already used for another message - reopen the dialog and send again");
      }
      return this.describeEmailMessage(existing, found.invoiceNumber);
    };
    const repeated = await answerExisting();
    if (repeated) return repeated;
    try {
      const row = await db.transaction((tx) =>
        this.enqueueInvoiceEmailTx(tx, found, { to, cc, note, includePayLink: input.includePayLink !== false, idempotencyKey: input.idempotencyKey, batchKey: null }, actor),
      );
      return this.describeEmailMessage(row, found.invoiceNumber);
    } catch (err: any) {
      // Two requests with one key at the same instant: the loser answers the winner's message.
      const winner = err?.code === "23505" ? await answerExisting() : null;
      if (winner) return winner;
      throw err;
    }
  }

  // "Email all" (decision 6a) and the finalize prompt's "Generate & Send"
  // (6b): invoice ids only - each one's address is the server's default
  // recipient, each message carries the pay link when the invoice can take
  // one. An invoice with no address is skipped and listed, never stamped.
  // The batch key makes a repeated confirmation enqueue nothing new.
  async enqueueBatchEmail(input: BatchEmailInput, actor?: AuditActor | null): Promise<BatchEmailEnqueueResult> {
    const invoiceIds = Array.from(new Set(input.invoiceIds));
    if (!(await this.readActiveEmailProviderAccountTx(db))) {
      throw new EmailProviderError(409, EMAIL_ERROR_CODES.NOT_CONFIGURED, "No email provider is connected - connect one under Settings -> Email.");
    }
    return db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: emailMessages.id })
        .from(emailMessages)
        .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.batchKey, input.batchKey)));
      if (existing.length) {
        return { batchKey: input.batchKey, queued: existing.length, skipped: [] };
      }
      const rows = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), inArray(invoices.id, invoiceIds)));
      const byId = new Map(rows.map((row) => [row.id, row]));
      const customerIds = Array.from(new Set(rows.map((row) => row.customerId)));
      const customerRows = customerIds.length
        ? await tx.select().from(customers).where(and(eq(customers.orgId, this.orgId), inArray(customers.id, customerIds)))
        : [];
      const customerName = (id: string): string | null => {
        const customer = customerRows.find((row) => row.id === id);
        if (!customer) return null;
        return `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim() || customer.companyName?.trim() || null;
      };
      const skipped: BatchEmailSkipped[] = [];
      let queued = 0;
      for (const invoiceId of invoiceIds) {
        const invoice = byId.get(invoiceId);
        if (!invoice) {
          skipped.push({ invoiceId, invoiceNumber: null, customerName: null, reason: "Invoice not found" });
          continue;
        }
        const skip = (reason: string) => skipped.push({ invoiceId, invoiceNumber: invoice.invoiceNumber, customerName: customerName(invoice.customerId), reason });
        if (!isInvoiceIssued(invoice.status)) {
          skip(invoice.status === "DRAFT" ? "A draft - issue it first" : "Voided");
          continue;
        }
        const recipient = await this.resolveInvoiceEmailRecipientTx(tx, invoice);
        if (!recipient.address) {
          skip("No email address on file - add a billing email, a primary contact's email or the customer's email, or send it from the invoice");
          continue;
        }
        await this.enqueueInvoiceEmailTx(tx, invoice, { to: [recipient.address], cc: [], note: null, includePayLink: true, idempotencyKey: `${input.batchKey}:${invoice.id}`, batchKey: input.batchKey }, actor);
        queued += 1;
      }
      return { batchKey: input.batchKey, queued, skipped };
    });
  }

  /** Where one "Email all" stands - polled by the dialog. Undefined when the key names no batch of this org. */
  async getBatchEmailProgress(batchKey: string): Promise<BatchEmailProgress | undefined> {
    const rows = await db
      .select({ message: emailMessages, invoiceNumber: invoices.invoiceNumber })
      .from(emailMessages)
      .leftJoin(invoices, eq(invoices.id, emailMessages.invoiceId))
      .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.batchKey, batchKey)));
    if (!rows.length) return undefined;
    const items: BatchEmailItem[] = rows
      .map(({ message, invoiceNumber }) => ({
        messageId: message.id,
        invoiceId: message.invoiceId,
        invoiceNumber,
        to: message.toAddresses ?? [],
        state: batchEmailItemState(message.status),
        message: message.failureMessage,
      }))
      .sort((a, b) => (a.invoiceNumber ?? "").localeCompare(b.invoiceNumber ?? ""));
    const done = items.filter((item) => item.state !== "queued").length;
    return {
      batchKey,
      total: items.length,
      done,
      sent: items.filter((item) => item.state === "sent").length,
      failed: items.filter((item) => item.state === "failed").length,
      finished: done === items.length,
      items,
    };
  }

  /** The org's recent messages, newest first (decision 8c) - the Settings card's log. */
  async listEmailMessages(options: { problemsOnly?: boolean; limit?: number } = {}): Promise<EmailMessageInfo[]> {
    const limit = Math.min(Math.max(options.limit ?? EMAIL_LOG_DEFAULT_LIMIT, 1), EMAIL_LOG_MAX_LIMIT);
    const rows = await db
      .select({ message: emailMessages, invoiceNumber: invoices.invoiceNumber })
      .from(emailMessages)
      .leftJoin(invoices, eq(invoices.id, emailMessages.invoiceId))
      .where(and(
        eq(emailMessages.orgId, this.orgId),
        options.problemsOnly ? inArray(emailMessages.status, ["BOUNCED", "COMPLAINED", "FAILED"]) : undefined,
      ))
      .orderBy(desc(emailMessages.createdAt))
      .limit(limit);
    const about = await this.emailAboutLabels(rows.map((row) => row.message));
    return rows.map(({ message, invoiceNumber }) => this.describeEmailMessage(message, invoiceNumber, about.get(message.id) ?? invoiceNumber));
  }

  // ---------------------------------------------------------------------------
  // Pass 47 (PLAN_ROADMAP_V2.md C6.3b): statements and service reports by
  // email. The same row (email_messages, its kind saying which), the same
  // outbox job and the same port as an invoice's message; what differs is
  // who it goes to, what it says, what it points at, and that nothing is
  // stamped - neither document has a sent stamp, so the message log is the
  // record (decision 5a). SEND_INVOICE gates all four routes (decision 7).
  // ---------------------------------------------------------------------------

  /** What each non-invoice message was about, for a list: "Account statement 2026-12-01 to 2026-12-15 - Golden Gate Foods", "Service report 2026-12-10 - Main Office", "Receipt $120.00 - Main Office". */
  private async emailAboutLabels(rows: EmailMessageRow[]): Promise<Map<string, string>> {
    const labels = new Map<string, string>();
    const others = rows.filter((row) => row.kind !== "INVOICE");
    if (!others.length) return labels;
    const ids = (pick: (row: EmailMessageRow) => string | null) => Array.from(new Set(others.map(pick).filter((id): id is string => !!id)));
    const documentIds = ids((row) => (row.kind === "STATEMENT" ? row.documentId : null));
    const recordIds = ids((row) => row.serviceRecordId);
    const paymentIds = ids((row) => (row.kind === "PAYMENT_RECEIPT" ? row.paymentId : null));
    const refundIds = ids((row) => row.paymentRefundId);
    const paymentRows = paymentIds.length
      ? await db.select({ id: payments.id, amountCents: payments.amountCents }).from(payments).where(and(eq(payments.orgId, this.orgId), inArray(payments.id, paymentIds)))
      : [];
    const refundRows = refundIds.length
      ? await db.select({ id: paymentRefunds.id, amountCents: paymentRefunds.amountCents }).from(paymentRefunds).where(and(eq(paymentRefunds.orgId, this.orgId), inArray(paymentRefunds.id, refundIds)))
      : [];
    const customerIds = ids((row) => row.customerId);
    const locationIds = ids((row) => row.locationId);
    const documentRows = documentIds.length
      ? await db.select(this.statementInfoColumns).from(documents).where(and(eq(documents.orgId, this.orgId), inArray(documents.id, documentIds)))
      : [];
    const recordRows = recordIds.length
      ? await db.select({ id: serviceRecords.id, serviceDate: serviceRecords.serviceDate }).from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), inArray(serviceRecords.id, recordIds)))
      : [];
    const customerRows = customerIds.length
      ? await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), inArray(customers.id, customerIds)))
      : [];
    const locationRows = locationIds.length
      ? await db.select({ id: locations.id, name: locations.name }).from(locations).where(and(eq(locations.orgId, this.orgId), inArray(locations.id, locationIds)))
      : [];
    for (const row of others) {
      const location = row.locationId ? locationRows.find((candidate) => candidate.id === row.locationId) : undefined;
      const customer = row.customerId ? customerRows.find((candidate) => candidate.id === row.customerId) : undefined;
      const whose = location?.name.trim() || (customer ? this.customerDisplayName(customer) : null);
      let what: string;
      if (row.kind === "STATEMENT") {
        const document = documentRows.find((candidate) => candidate.id === row.documentId);
        what = document ? this.statementLabelOf(this.statementInfoOf(document)) : "Statement";
      } else if (row.kind === "PAYMENT_RECEIPT") {
        const payment = paymentRows.find((candidate) => candidate.id === row.paymentId);
        what = payment ? `Receipt ${formatCents(payment.amountCents)}` : "Receipt";
      } else if (row.kind === "REFUND_NOTICE") {
        const refund = refundRows.find((candidate) => candidate.id === row.paymentRefundId);
        what = refund ? `Refund notice ${formatCents(refund.amountCents)}` : "Refund notice";
      } else {
        const record = recordRows.find((candidate) => candidate.id === row.serviceRecordId);
        what = record ? `Service report ${serviceReportDay(record.serviceDate)}` : "Service report";
      }
      labels.set(row.id, whose ? `${what} - ${whose}` : what);
    }
    return labels;
  }

  /** "Account statement 2026-12-01 to 2026-12-15", "Paid-in-full letter as of 2026-12-15". */
  private statementLabelOf(info: Pick<StatementInfo, "variant" | "periodFrom" | "periodTo">): string {
    const period = describeStatementPeriod(info);
    return `${STATEMENT_VARIANT_LABELS[info.variant]} ${period.charAt(0).toLowerCase()}${period.slice(1)}`;
  }

  // Decision 2a: a statement - any variant - goes where the invoice's would,
  // by the Bill To rule; it is a bill, and its PDF is addressed by the same
  // rule (statementBillToTx). An account statement has no location of its
  // own: it resolves from the account's primary location, as its Bill To does.
  private async resolveStatementEmailRecipientTx(reader: DbReader, statement: Pick<Document, "customerId" | "locationId">): Promise<InvoiceEmailRecipient> {
    const customerId = statement.customerId ?? "";
    let locationId = statement.locationId ?? null;
    if (!locationId && customerId) {
      const customerLocations = await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.customerId, customerId)));
      const anchor = customerLocations.find((location) => location.isPrimary) ?? customerLocations[0];
      locationId = anchor ? (await this.getPrimaryLocationTx(reader, anchor)).id : null;
    }
    return this.resolveInvoiceEmailRecipientTx(reader, { locationId, customerId });
  }

  // Decision 3b: a service report goes to the SERVICE location's primary
  // contact - the report says what was applied at that address, and its
  // reader is whoever lives or works there - else the customer's email, else
  // nobody. Never the billing email: that is the payer's, offered as a CC.
  private async resolveServiceReportEmailRecipientTx(reader: DbReader, record: Pick<ServiceRecord, "customerId" | "locationId">): Promise<InvoiceEmailRecipient> {
    const [location] = record.locationId
      ? await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, record.locationId)))
      : [];
    if (location) {
      const [contact] = await reader
        .select()
        .from(contacts)
        .where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, location.id), eq(contacts.isPrimary, true)));
      const contactEmail = normalizeEmailAddress(contact?.email);
      if (contact && contactEmail) {
        const name = `${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim();
        const place = location.name?.trim() || location.address?.trim() || "the service location";
        return { address: contactEmail, source: "PRIMARY_CONTACT", sourceLabel: `Primary contact${name ? ` (${name})` : ""} of ${place}, the service location` };
      }
    }
    const [customer] = await reader.select({ email: customers.email }).from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, record.customerId)));
    const customerEmail = normalizeEmailAddress(customer?.email);
    if (customerEmail) {
      return { address: customerEmail, source: "CUSTOMER", sourceLabel: "The customer's email (the service location's primary contact has none)" };
    }
    return { address: null, source: null, sourceLabel: null };
  }

  /** The parts of the Send dialog's read that do not depend on the document. */
  private async documentEmailOptionsBase(): Promise<Pick<DocumentEmailOptions, "blockedReason" | "providerConfigured" | "fromLabel" | "replyTo" | "redirectTo">> {
    const account = await this.readActiveEmailProviderAccountTx(db);
    const summary = account ? await this.summarizeEmailProviderAccount(account) : null;
    return {
      blockedReason: account ? null : "No email provider is connected - connect one under Settings -> Email.",
      providerConfigured: !!account,
      fromLabel: account ? formatEmailSender(account.fromName, account.fromAddress!) : null,
      replyTo: summary?.effectiveReplyTo ?? null,
      redirectTo: account?.redirectTo ?? null,
    };
  }

  private async describeDocumentEmailMessages(rows: EmailMessageRow[]): Promise<EmailMessageInfo[]> {
    const about = await this.emailAboutLabels(rows);
    return rows.map((row) => this.describeEmailMessage(row, null, about.get(row.id) ?? null));
  }

  async getStatementEmailOptions(statementId: string): Promise<DocumentEmailOptions | undefined> {
    const document = await this.getStatementDocument(statementId);
    if (!document) return undefined;
    const info = this.statementInfoOf(document);
    const rows = await db
      .select()
      .from(emailMessages)
      .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.kind, "STATEMENT"), eq(emailMessages.documentId, document.id)))
      .orderBy(desc(emailMessages.createdAt));
    return {
      kind: "STATEMENT",
      documentLabel: this.statementLabelOf(info),
      ...(await this.documentEmailOptionsBase()),
      defaultTo: await this.resolveStatementEmailRecipientTx(db, document),
      payer: null,
      attachmentName: statementFileName(info),
      messages: await this.describeDocumentEmailMessages(rows),
    };
  }

  async getServiceReportEmailOptions(serviceRecordId: string): Promise<DocumentEmailOptions | undefined> {
    const [record] = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, serviceRecordId)));
    if (!record) return undefined;
    const rows = await db
      .select()
      .from(emailMessages)
      .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.kind, "SERVICE_REPORT"), eq(emailMessages.serviceRecordId, record.id)))
      .orderBy(desc(emailMessages.createdAt));
    const defaultTo = await this.resolveServiceReportEmailRecipientTx(db, record);
    // Decision 3c: the payer, when that is somebody else - a property manager
    // who wants proof of service. Offered, never copied by default.
    const payer = await this.resolveInvoiceEmailRecipientTx(db, { locationId: record.locationId ?? null, customerId: record.customerId });
    return {
      kind: "SERVICE_REPORT",
      documentLabel: `Service report ${serviceReportDay(record.serviceDate)}`,
      ...(await this.documentEmailOptionsBase()),
      defaultTo,
      payer: payer.address && payer.address !== defaultTo.address ? payer : null,
      attachmentName: await this.serviceReportFileNameTx(db, record),
      messages: await this.describeDocumentEmailMessages(rows),
    };
  }

  private normalizeEmailRecipients(input: { to: string[]; cc?: string[]; note?: string | null }): { to: string[]; cc: string[]; note: string | null } {
    const normalize = (values: string[] | undefined, field: string): string[] => {
      const out: string[] = [];
      for (const value of values ?? []) {
        const address = normalizeEmailAddress(value);
        if (!address) {
          throw new EmailProviderError(400, EMAIL_ERROR_CODES.ADDRESS_INVALID, `${field}: "${String(value).slice(0, 80)}" is not an email address`);
        }
        if (!out.includes(address)) out.push(address);
      }
      return out;
    };
    const to = normalize(input.to, "To");
    const cc = normalize(input.cc, "CC").filter((address) => !to.includes(address));
    if (!to.length) {
      throw new EmailProviderError(400, EMAIL_ERROR_CODES.NO_RECIPIENT, "Enter at least one address to send to");
    }
    if (to.length + cc.length > EMAIL_MAX_RECIPIENTS) {
      throw new EmailProviderError(400, EMAIL_ERROR_CODES.TOO_MANY_RECIPIENTS, `A message takes at most ${EMAIL_MAX_RECIPIENTS} addresses`);
    }
    return { to, cc, note: input.note?.trim() ? input.note.trim().slice(0, EMAIL_NOTE_MAX) : null };
  }

  // The message row and its outbox job for a statement, a service report, a
  // receipt or a refund notice.
  // Writes QUEUED and answers at once; the worker sends it and stamps
  // nothing. The request key makes a double click one message; the same key
  // for another document is refused.
  private async enqueueDocumentEmail(
    target: {
      kind: DocumentEmailOptions["kind"];
      documentId?: string | null;
      serviceRecordId?: string | null;
      paymentId?: string | null;
      paymentRefundId?: string | null;
      customerId: string | null;
      locationId: string | null;
      subject: string;
    },
    input: SendDocumentEmailInput,
    actor: AuditActor | null | undefined,
  ): Promise<EmailMessageInfo> {
    const { to, cc, note } = this.normalizeEmailRecipients(input);
    if (!(await this.readActiveEmailProviderAccountTx(db))) {
      throw new EmailProviderError(409, EMAIL_ERROR_CODES.NOT_CONFIGURED, "No email provider is connected - connect one under Settings -> Email.");
    }
    const answer = async (row: EmailMessageRow) => (await this.describeDocumentEmailMessages([row]))[0];
    const answerExisting = async (): Promise<EmailMessageInfo | null> => {
      const [existing] = await db
        .select()
        .from(emailMessages)
        .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.idempotencyKey, input.idempotencyKey)));
      if (!existing) return null;
      if (
        existing.kind !== target.kind ||
        existing.documentId !== (target.documentId ?? null) ||
        existing.serviceRecordId !== (target.serviceRecordId ?? null) ||
        existing.paymentId !== (target.paymentId ?? null) ||
        existing.paymentRefundId !== (target.paymentRefundId ?? null)
      ) {
        throw new EmailProviderError(409, EMAIL_ERROR_CODES.KEY_REUSED, "This request key was already used for another message - reopen the dialog and send again");
      }
      return answer(existing);
    };
    const repeated = await answerExisting();
    if (repeated) return repeated;
    try {
      const row = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(emailMessages)
          .values({
            orgId: this.orgId,
            kind: target.kind,
            invoiceId: null,
            documentId: target.documentId ?? null,
            serviceRecordId: target.serviceRecordId ?? null,
            paymentId: target.paymentId ?? null,
            paymentRefundId: target.paymentRefundId ?? null,
            customerId: target.customerId,
            locationId: target.locationId,
            toAddresses: to,
            ccAddresses: cc,
            subject: target.subject,
            note,
            includePayLink: false,
            status: "QUEUED",
            idempotencyKey: input.idempotencyKey,
            sentByUserId: actor?.userId ?? null,
            sentByLabel: actor?.actorLabel ?? null,
          })
          .returning();
        const payload: SendEmailJobPayload = { messageId: inserted.id };
        await recordOutboxEvent(tx, { orgId: this.orgId, port: EMAIL_OUTBOX_PORT, eventType: EMAIL_SEND_EVENT_TYPE, payload, idempotencyKey: `email:${inserted.id}` });
        return inserted;
      });
      return answer(row);
    } catch (err: any) {
      // Two requests with one key at the same instant: the loser answers the winner's message.
      const winner = err?.code === "23505" ? await answerExisting() : null;
      if (winner) return winner;
      throw err;
    }
  }

  private async orgNameTx(reader: DbReader): Promise<string> {
    const [org] = await reader.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, this.orgId));
    return org?.name ?? "PestFlow";
  }

  async sendStatementEmail(statementId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo> {
    const document = await this.getStatementDocument(statementId);
    if (!document) {
      throw new EmailProviderError(404, EMAIL_ERROR_CODES.STATEMENT_NOT_FOUND, "Statement not found");
    }
    const info = this.statementInfoOf(document);
    return this.enqueueDocumentEmail(
      {
        kind: "STATEMENT",
        documentId: document.id,
        serviceRecordId: null,
        customerId: document.customerId ?? null,
        locationId: document.locationId ?? null,
        subject: statementEmailSubject(await this.orgNameTx(db), info.variant, info.periodFrom, info.periodTo),
      },
      input,
      actor,
    );
  }

  async sendServiceReportEmail(serviceRecordId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo> {
    const [record] = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, serviceRecordId)));
    if (!record) {
      throw new EmailProviderError(404, EMAIL_ERROR_CODES.SERVICE_RECORD_NOT_FOUND, "Service record not found");
    }
    return this.enqueueDocumentEmail(
      {
        kind: "SERVICE_REPORT",
        documentId: null,
        serviceRecordId: record.id,
        customerId: record.customerId,
        locationId: record.locationId ?? null,
        subject: serviceReportEmailSubject(await this.orgNameTx(db), serviceReportDay(record.serviceDate)),
      },
      input,
      actor,
    );
  }

  // ---------------------------------------------------------------------------
  // Pass 48 (PLAN_ROADMAP_V2.md C6.3c): payment receipts and refund notices.
  // The same row, job and port again; words only (decision 4a). One is sent
  // by hand from the payment's row (SEND_INVOICE), or by itself when the
  // org's switch is on - queueAutomaticPaymentEmailTx, called where money is
  // TAKEN (recordPayment against an invoice or at a visit, and the three
  // card writers) and where a refund completes. An office confirmation sends
  // nothing: the receipt belongs to the moment of payment (owner, 2026-12-16).
  // ---------------------------------------------------------------------------

  async getPaymentEmailSettings(): Promise<PaymentEmailSettings> {
    return this.readPaymentEmailSettingsTx(db);
  }

  private async readPaymentEmailSettingsTx(reader: DbReader): Promise<PaymentEmailSettings> {
    return {
      receipts: normalizePaymentEmailSetting(await this.readSettingValueTx(reader, PAYMENT_EMAIL_SETTING_KEYS.receipts)),
      refundNotices: normalizePaymentEmailSetting(await this.readSettingValueTx(reader, PAYMENT_EMAIL_SETTING_KEYS.refundNotices)),
    };
  }

  // Turning one ON needs a connected provider (decision 11c); turning one off
  // never does. Nothing is sent for payments already taken.
  async setPaymentEmailSettings(patch: Partial<PaymentEmailSettings>, actor?: AuditActor | null): Promise<PaymentEmailSettings> {
    return db.transaction(async (tx) => {
      if ((patch.receipts || patch.refundNotices) && !(await this.readActiveEmailProviderAccountTx(tx))) {
        throw new EmailProviderError(409, EMAIL_ERROR_CODES.NOT_CONFIGURED, "No email provider is connected - connect one before turning this on.");
      }
      for (const field of ["receipts", "refundNotices"] as const) {
        const value = patch[field];
        if (value !== undefined) await this.upsertSettingTx(tx, PAYMENT_EMAIL_SETTING_KEYS[field], value ? "on" : "off", actor);
      }
      return this.readPaymentEmailSettingsTx(tx);
    });
  }

  /** The request key of the ONE automatic message a payment or a refund can have (decision 11d). */
  private automaticPaymentEmailKey(paymentId: string, refundId: string | null): string {
    return refundId ? `refund-notice:${refundId}` : `payment-receipt:${paymentId}`;
  }

  // The message nobody clicked, written in the transaction that took or
  // returned the money. It runs in a savepoint and swallows its own failure:
  // email trouble never blocks a payment (decision 11c). Nothing is written
  // without a connected provider, or with the switch off - except a receipt
  // the payer asked for on the pay page (`receiptTo`), which is sent either
  // way, to that address only. With nobody to write to, the row is FAILED
  // from the start so the office sees it (decision 11b).
  private async queueAutomaticPaymentEmailTx(tx: DbTransaction, source: { payment: Payment; refund?: PaymentRefund | null; receiptTo?: string | null }): Promise<void> {
    const { payment } = source;
    const refund = source.refund ?? null;
    try {
      await tx.transaction(async (savepoint) => {
        if (!(await this.readActiveEmailProviderAccountTx(savepoint))) return;
        const receiptTo = normalizeEmailAddress(source.receiptTo);
        if (!receiptTo) {
          const settings = await this.readPaymentEmailSettingsTx(savepoint);
          if (!(refund ? settings.refundNotices : settings.receipts)) return;
        }
        const address = receiptTo ?? (await this.resolveInvoiceEmailRecipientTx(savepoint, payment)).address;
        const orgName = await this.orgNameTx(savepoint);
        const signer = receiptTo ? PAY_LINK_AUDIT_ACTOR : SYSTEM_AUDIT_ACTOR;
        const [row] = await savepoint
          .insert(emailMessages)
          .values({
            orgId: this.orgId,
            kind: refund ? "REFUND_NOTICE" : "PAYMENT_RECEIPT",
            paymentId: payment.id,
            paymentRefundId: refund?.id ?? null,
            customerId: payment.customerId,
            locationId: payment.locationId,
            toAddresses: address ? [address] : [],
            subject: refund ? refundNoticeEmailSubject(orgName, refund.amountCents) : paymentReceiptEmailSubject(orgName, payment.amountCents),
            includePayLink: false,
            status: address ? "QUEUED" : "FAILED",
            ...(address ? {} : { failureMessage: EMAIL_NO_ADDRESS_MESSAGE, statusAt: new Date() }),
            idempotencyKey: this.automaticPaymentEmailKey(payment.id, refund?.id ?? null),
            sentByUserId: signer.userId ?? null,
            sentByLabel: signer.actorLabel ?? null,
          })
          .onConflictDoNothing()
          .returning();
        if (!row) return;
        if (address) {
          const payload: SendEmailJobPayload = { messageId: row.id };
          await recordOutboxEvent(savepoint, { orgId: this.orgId, port: EMAIL_OUTBOX_PORT, eventType: EMAIL_SEND_EVENT_TYPE, payload, idempotencyKey: `email:${row.id}` });
          return;
        }
        const target = await this.emailAuditTargetTx(savepoint, row);
        if (target) {
          await this.recordAuditLogTx(savepoint, {
            entityType: target.entityType,
            entityId: target.entityId,
            action: target.actions.failed,
            actor: SYSTEM_AUDIT_ACTOR,
            after: { ...target.about, to: [], cc: [], subject: row.subject, reason: EMAIL_NO_ADDRESS_MESSAGE, requestedBy: row.sentByLabel },
          });
        }
      });
    } catch (error) {
      console.error(`[payment-email] the ${refund ? "refund notice" : "receipt"} for payment ${payment.id} was not queued: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async getPaymentEmailMessagesByLocation(locationId: string): Promise<EmailMessageInfo[]> {
    const rows = await db
      .select({ message: emailMessages })
      .from(emailMessages)
      .innerJoin(payments, eq(payments.id, emailMessages.paymentId))
      .where(and(eq(emailMessages.orgId, this.orgId), eq(payments.locationId, locationId)))
      .orderBy(desc(emailMessages.createdAt));
    return this.describeDocumentEmailMessages(rows.map((row) => row.message));
  }

  private async getCompletedRefund(refundId: string): Promise<{ refund: PaymentRefund; payment: Payment } | undefined> {
    const [row] = await db
      .select({ refund: paymentRefunds, payment: payments })
      .from(paymentRefunds)
      .innerJoin(payments, eq(payments.id, paymentRefunds.paymentId))
      .where(and(eq(paymentRefunds.orgId, this.orgId), eq(paymentRefunds.id, refundId), eq(paymentRefunds.status, "COMPLETED")));
    return row;
  }

  async getPaymentReceiptEmailOptions(paymentId: string): Promise<DocumentEmailOptions | undefined> {
    const payment = await this.getPayment(paymentId);
    if (!payment) return undefined;
    const rows = await db
      .select()
      .from(emailMessages)
      .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.kind, "PAYMENT_RECEIPT"), eq(emailMessages.paymentId, payment.id)))
      .orderBy(desc(emailMessages.createdAt));
    const base = await this.documentEmailOptionsBase();
    return {
      kind: "PAYMENT_RECEIPT",
      documentLabel: `Receipt for ${formatCents(payment.amountCents)}`,
      ...base,
      blockedReason: describeReceiptBlock(payment) ?? base.blockedReason,
      defaultTo: await this.resolveInvoiceEmailRecipientTx(db, payment),
      payer: null,
      attachmentName: null,
      messages: await this.describeDocumentEmailMessages(rows),
    };
  }

  async sendPaymentReceiptEmail(paymentId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo> {
    const payment = await this.getPayment(paymentId);
    if (!payment) {
      throw new EmailProviderError(404, EMAIL_ERROR_CODES.PAYMENT_NOT_FOUND, "Payment not found");
    }
    const block = describeReceiptBlock(payment);
    if (block) {
      throw new EmailProviderError(409, EMAIL_ERROR_CODES.PAYMENT_HAS_NO_RECEIPT, block);
    }
    return this.enqueueDocumentEmail(
      {
        kind: "PAYMENT_RECEIPT",
        paymentId: payment.id,
        customerId: payment.customerId,
        locationId: payment.locationId,
        subject: paymentReceiptEmailSubject(await this.orgNameTx(db), payment.amountCents),
      },
      input,
      actor,
    );
  }

  async getRefundNoticeEmailOptions(refundId: string): Promise<DocumentEmailOptions | undefined> {
    const found = await this.getCompletedRefund(refundId);
    if (!found) return undefined;
    const rows = await db
      .select()
      .from(emailMessages)
      .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.kind, "REFUND_NOTICE"), eq(emailMessages.paymentRefundId, found.refund.id)))
      .orderBy(desc(emailMessages.createdAt));
    return {
      kind: "REFUND_NOTICE",
      documentLabel: `Refund notice for ${formatCents(found.refund.amountCents)}`,
      ...(await this.documentEmailOptionsBase()),
      defaultTo: await this.resolveInvoiceEmailRecipientTx(db, found.payment),
      payer: null,
      attachmentName: null,
      messages: await this.describeDocumentEmailMessages(rows),
    };
  }

  async sendRefundNoticeEmail(refundId: string, input: SendDocumentEmailInput, actor?: AuditActor | null): Promise<EmailMessageInfo> {
    const found = await this.getCompletedRefund(refundId);
    if (!found) {
      throw new EmailProviderError(404, EMAIL_ERROR_CODES.REFUND_NOT_FOUND, "Refund not found");
    }
    return this.enqueueDocumentEmail(
      {
        kind: "REFUND_NOTICE",
        paymentId: found.payment.id,
        paymentRefundId: found.refund.id,
        customerId: found.payment.customerId,
        locationId: found.payment.locationId,
        subject: refundNoticeEmailSubject(await this.orgNameTx(db), found.refund.amountCents),
      },
      input,
      actor,
    );
  }

  // The words of a receipt or a refund notice, from the ledger as it stands
  // when the message leaves. A payment voided or wholly refunded while its
  // receipt was queued fails with that reason (decision 10c).
  private async preparePaymentEmail(message: EmailMessageRow, branding: { orgName: string; remitToPhone: string | null }): Promise<{ failure: string } | { built: BuiltEmail }> {
    const common = { orgName: branding.orgName, remitToPhone: branding.remitToPhone, note: message.note };
    if (message.kind === "REFUND_NOTICE") {
      const found = message.paymentRefundId ? await this.getCompletedRefund(message.paymentRefundId) : undefined;
      if (!found) {
        return { failure: "The refund is no longer on record, so its notice was not emailed." };
      }
      return {
        built: buildRefundNoticeEmail({
          ...common,
          refundCents: found.refund.amountCents,
          refundedAt: found.refund.completedAt ?? found.refund.createdAt,
          paymentCents: found.payment.amountCents,
          receivedAt: found.payment.receivedAt,
          method: found.payment.method,
          instrument: describePaymentInstrument(found.payment),
        }),
      };
    }
    const payment = message.paymentId ? await this.getPayment(message.paymentId) : undefined;
    const block = payment ? describeReceiptBlock(payment) : "The payment is no longer on record, so it has no receipt.";
    if (!payment || block) {
      return { failure: block ?? "The payment has no receipt." };
    }
    const live = await this.liveApplicationsOfPaymentTx(db, payment.id);
    const appliedByInvoice = new Map<string, number>();
    for (const { application } of live) {
      appliedByInvoice.set(application.invoiceId, (appliedByInvoice.get(application.invoiceId) ?? 0) + application.amountCents);
    }
    const invoiceIds = Array.from(appliedByInvoice.keys());
    const invoiceRows = invoiceIds.length
      ? await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), inArray(invoices.id, invoiceIds))).orderBy(asc(invoices.invoiceNumber))
      : [];
    const appliedCents = Array.from(appliedByInvoice.values()).reduce((sum, cents) => sum + cents, 0);
    return {
      built: buildPaymentReceiptEmail({
        ...common,
        amountCents: payment.amountCents,
        receivedAt: payment.receivedAt,
        instrument: describePaymentInstrument(payment),
        applied: invoiceRows.map((invoice) => ({
          invoiceNumber: invoice.invoiceNumber,
          amountCents: appliedByInvoice.get(invoice.id) ?? 0,
          remainingCents: Math.max(invoice.balanceDueCents - invoice.pendingAppliedCents, 0),
        })),
        counted: paymentCountsAsPaid(payment.status),
        onAccountCents: Math.max(paymentNetCents(payment) - appliedCents, 0),
        refundedCents: payment.refundedCents,
      }),
    };
  }

  // Where a message's History rows are written and under which names. An
  // invoice's are on the invoice. A statement has no audit entity of its own
  // (decision 6b): a location statement's and a letter's rows are on the
  // LOCATION, an account statement's on the CUSTOMER (the account-level
  // History). A service report's are on the ticket (6c). `about` is what
  // each row's snapshot says the message carried - never a vendor id.
  private async emailAuditTargetTx(reader: DbReader, row: EmailMessageRow): Promise<{
    entityType: AuditEntityType;
    entityId: string;
    actions: Record<"emailed" | "failed" | "bounced" | "complained", AuditAction>;
    about: Record<string, unknown>;
  } | null> {
    if (row.invoiceId) {
      return {
        entityType: "invoice",
        entityId: row.invoiceId,
        actions: { emailed: "invoice_emailed", failed: "invoice_email_failed", bounced: "invoice_email_bounced", complained: "invoice_email_complained" },
        about: {},
      };
    }
    if (row.kind === "STATEMENT") {
      const entity = row.locationId ? { entityType: "location" as const, entityId: row.locationId } : row.customerId ? { entityType: "customer" as const, entityId: row.customerId } : null;
      if (!entity) return null;
      const [document] = row.documentId
        ? await reader.select(this.statementInfoColumns).from(documents).where(and(eq(documents.orgId, this.orgId), eq(documents.id, row.documentId)))
        : [];
      return {
        ...entity,
        actions: { emailed: "statement_emailed", failed: "statement_email_failed", bounced: "statement_email_bounced", complained: "statement_email_complained" },
        about: { statement: document ? this.statementLabelOf(this.statementInfoOf(document)) : "Statement", statementId: row.documentId },
      };
    }
    // Pass 48: a receipt's and a refund notice's are on the payment (decision 7b).
    if (row.kind === "PAYMENT_RECEIPT" && row.paymentId) {
      return {
        entityType: "payment",
        entityId: row.paymentId,
        actions: { emailed: "receipt_emailed", failed: "receipt_email_failed", bounced: "receipt_email_bounced", complained: "receipt_email_complained" },
        about: {},
      };
    }
    if (row.kind === "REFUND_NOTICE" && row.paymentId) {
      return {
        entityType: "payment",
        entityId: row.paymentId,
        actions: { emailed: "refund_notice_emailed", failed: "refund_notice_email_failed", bounced: "refund_notice_email_bounced", complained: "refund_notice_email_complained" },
        about: {},
      };
    }
    if (row.kind === "SERVICE_REPORT" && row.serviceRecordId) {
      const [record] = await reader.select({ serviceDate: serviceRecords.serviceDate }).from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, row.serviceRecordId)));
      return {
        entityType: "service_record",
        entityId: row.serviceRecordId,
        actions: { emailed: "service_report_emailed", failed: "service_report_email_failed", bounced: "service_report_email_bounced", complained: "service_report_email_complained" },
        about: { serviceReport: record ? `Service report ${serviceReportDay(record.serviceDate)}` : "Service report" },
      };
    }
    return null;
  }

  // What the worker sends for a statement or a service report: the words and
  // the stored PDF. A statement's bytes are the stored row's, exactly as
  // generated. A report is the ticket AS IT NOW STANDS (decision 5c): the
  // stored document when the ticket has not been written since, a fresh
  // render otherwise - the same bytes Open shows at that moment.
  private async prepareDocumentEmail(message: EmailMessageRow): Promise<{ failure: string } | { built: BuiltEmail; attachment: { filename: string; contentBase64: string; contentType: string } | null; remitToEmail: string | null }> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, this.orgId));
    const branding = this.documentBrandingOf(org);
    if (message.kind === "PAYMENT_RECEIPT" || message.kind === "REFUND_NOTICE") {
      const prepared = await this.preparePaymentEmail(message, branding);
      return "failure" in prepared ? prepared : { built: prepared.built, attachment: null, remitToEmail: branding.remitToEmail };
    }
    if (message.kind === "STATEMENT") {
      const document = message.documentId ? await this.getStatementDocument(message.documentId) : undefined;
      if (!document) {
        return { failure: "The statement no longer exists, so it was not emailed." };
      }
      const info = this.statementInfoOf(document);
      const [location] = document.locationId
        ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, document.locationId)))
        : [];
      const locationCount = info.variant === "ACCOUNT" && document.customerId
        ? (await db.select({ id: locations.id }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.customerId, document.customerId)))).length
        : null;
      return {
        built: buildStatementEmail({
          orgName: branding.orgName,
          variant: info.variant,
          periodFrom: info.periodFrom,
          periodTo: info.periodTo,
          balanceCents: document.statementBalanceCents ?? null,
          locationCount,
          locationAddress: location ? formatLocationAddress(location) ?? (location.name.trim() || null) : null,
          remitToPhone: branding.remitToPhone,
          note: message.note,
        }),
        attachment: { filename: statementFileName(info), contentBase64: document.contentBase64, contentType: document.mimeType },
        remitToEmail: branding.remitToEmail,
      };
    }
    const [record] = message.serviceRecordId
      ? await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, message.serviceRecordId)))
      : [];
    const report = record ? await this.getOrCreateServiceReportDocument(record.id) : undefined;
    if (!record || !report) {
      return { failure: "The service ticket no longer exists, so its report was not emailed." };
    }
    const [location] = record.locationId
      ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, record.locationId)))
      : [];
    return {
      built: buildServiceReportEmail({
        orgName: branding.orgName,
        serviceDay: serviceReportDay(record.serviceDate),
        locationAddress: location ? formatLocationAddress(location) ?? (location.name.trim() || null) : null,
        remitToPhone: branding.remitToPhone,
        note: message.note,
      }),
      attachment: { filename: report.fileName, contentBase64: report.document.contentBase64, contentType: report.document.mimeType },
      remitToEmail: branding.remitToEmail,
    };
  }

  /** A QUEUED message that will never be sent: FAILED with the reason, the transient pay link cleared, a History row where the message's document belongs (emailAuditTargetTx). A message already past QUEUED is left alone. */
  private async failEmailMessage(message: EmailMessageRow, reason: string): Promise<SendEmailJobResult> {
    const failureMessage = reason.slice(0, 500);
    await db.transaction(async (tx) => {
      const [failed] = await tx
        .update(emailMessages)
        .set({ status: "FAILED", failureMessage, statusAt: new Date(), payLinkEncrypted: null })
        .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.id, message.id), eq(emailMessages.status, "QUEUED")))
        .returning();
      const target = failed ? await this.emailAuditTargetTx(tx, failed) : null;
      if (failed && target) {
        await this.recordAuditLogTx(tx, {
          entityType: target.entityType,
          entityId: target.entityId,
          action: target.actions.failed,
          actor: SYSTEM_AUDIT_ACTOR,
          after: { ...target.about, to: failed.toAddresses, cc: failed.ccAddresses, subject: failed.subject, reason: failureMessage, requestedBy: failed.sentByLabel },
        });
      }
    });
    return { state: "failed", message: failureMessage };
  }

  // The outbox worker's handler for one message. Answers what happened;
  // THROWS for something worth retrying (the network, the vendor's own
  // fault, the database) - except on the job's last attempt, when the
  // message is given its FAILED answer instead. A vendor refusal is final.
  // The pay link is minted ONCE per message: it is kept encrypted on the row
  // while the message is still QUEUED so a retry sends the same body under
  // the same request key (`email-<message id>`), and is cleared the moment
  // the message is sent or fails. The invoice is stamped Sent here, when the
  // vendor accepts (decision 5b), and never re-stamped.
  async runSendEmailJob(payload: SendEmailJobPayload, lastAttempt: boolean): Promise<SendEmailJobResult> {
    const [message] = await db.select().from(emailMessages).where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.id, payload.messageId)));
    if (!message) {
      return { state: "skipped", message: "Message not found" };
    }
    if (message.status !== "QUEUED") {
      return { state: message.status === "FAILED" ? "failed" : "sent", message: message.failureMessage };
    }
    const account = await this.readActiveEmailProviderAccountTx(db);
    if (!account) {
      return this.failEmailMessage(message, "No email provider is connected - connect one under Settings -> Email and send again.");
    }
    // Pass 47 / 48: a statement, a service report, a receipt or a refund notice has no invoice behind it.
    const isInvoiceMessage = message.kind === "INVOICE";
    const [invoice] = isInvoiceMessage && message.invoiceId
      ? await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, message.invoiceId)))
      : [];
    if (isInvoiceMessage && (!invoice || !isInvoiceIssued(invoice.status))) {
      return this.failEmailMessage(message, "The invoice is no longer an issued invoice (it was voided or removed), so it was not emailed.");
    }
    const sender: AuditActor = { userId: message.sentByUserId, actorLabel: message.sentByLabel };

    let result: EmailSendResult;
    let payLink: { url: string; expiresAt: string } | null = null;
    // An invoice message records the PDF it carried; a statement message was
    // written pointing at its document; a report message points at none.
    let documentId: string | null = message.documentId;
    const redirectedTo = account.redirectTo ?? null;
    try {
      let built: BuiltEmail;
      let attachment: { filename: string; contentBase64: string; contentType: string } | null;
      let remitToEmail: string | null;
      if (!invoice) {
        const prepared = await this.prepareDocumentEmail(message);
        if ("failure" in prepared) {
          return this.failEmailMessage(message, prepared.failure);
        }
        ({ built, attachment, remitToEmail } = prepared);
      } else {
      const document = await this.getOrCreateInvoiceDocument(invoice.id);
      const context = await this.getInvoiceDocumentContext(invoice.id);
      if (!document || !context) {
        return this.failEmailMessage(message, "The invoice's PDF could not be produced.");
      }
      documentId = document.id;
      if (message.includePayLink) {
        if (message.payLinkEncrypted) {
          payLink = JSON.parse(decryptCredential(message.payLinkEncrypted));
        } else {
          try {
            const created = await this.createInvoicePayLink(invoice.id, sender);
            payLink = { url: created.payLinkUrl, expiresAt: new Date(created.expiresAt).toISOString() };
          } catch (error) {
            // Paid, no payment provider, no APP_BASE_URL: the message goes without a link.
            if (!(error instanceof PaymentChargeError) && !(error instanceof PaymentProviderError)) throw error;
          }
          if (payLink) {
            await db
              .update(emailMessages)
              .set({ payLinkEncrypted: encryptCredential(JSON.stringify(payLink)) })
              .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.id, message.id)));
          }
        }
      }
      built = buildInvoiceEmail({
        orgName: context.branding.orgName,
        billToName: context.billToName,
        invoiceNumber: invoice.invoiceNumber,
        totalCents: invoice.totalAmountCents,
        balanceDueCents: invoice.balanceDueCents,
        dueDate: context.dueDate,
        payLinkUrl: payLink?.url ?? null,
        payLinkExpiresAt: payLink?.expiresAt ?? null,
        remitToPhone: context.branding.remitToPhone,
        note: message.note,
      });
      attachment = { filename: `invoice-${invoice.invoiceNumber}.pdf`, contentBase64: document.contentBase64, contentType: document.mimeType };
      remitToEmail = context.branding.remitToEmail;
      }
      const addressedTo = `To ${message.toAddresses.join(", ")}${message.ccAddresses.length ? `; CC ${message.ccAddresses.join(", ")}` : ""}`;
      const redirectNote = `Test redirect: this message was addressed - ${addressedTo} - and sent to ${redirectedTo} instead.`;
      result = await this.buildEmailProvider(account).send({
        from: formatEmailSender(account.fromName, account.fromAddress!),
        replyTo: account.replyTo ?? normalizeEmailAddress(remitToEmail),
        to: redirectedTo ? [redirectedTo] : message.toAddresses,
        cc: redirectedTo ? [] : message.ccAddresses,
        subject: redirectedTo ? `[Test redirect] ${built.subject}` : built.subject,
        text: redirectedTo ? `${redirectNote}\n\n${built.text}` : built.text,
        html: redirectedTo ? `<p style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#92400e;">${redirectNote.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>${built.html}` : built.html,
        attachments: attachment ? [attachment] : [],
        idempotencyKey: `email-${message.id}`,
      });
    } catch (error) {
      if (lastAttempt) {
        return this.failEmailMessage(message, `It could not be sent after several attempts: ${error instanceof Error ? error.message : String(error)}`);
      }
      throw error;
    }

    if (result.outcome === "refused") {
      return this.failEmailMessage(message, result.reason);
    }
    const externalMessageId = result.externalMessageId;
    await db.transaction(async (tx) => {
      const now = new Date();
      const [sent] = await tx
        .update(emailMessages)
        .set({ status: "SENT", sentAt: now, statusAt: now, payLinkIncluded: !!payLink, payLinkEncrypted: null, redirectedTo, documentId, failureMessage: null })
        .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.id, message.id), eq(emailMessages.status, "QUEUED")))
        .returning();
      if (!sent) return;
      await tx.insert(emailProviderMessages).values({ orgId: this.orgId, messageId: sent.id, provider: account.provider, providerMessageId: externalMessageId }).onConflictDoNothing();
      if (!invoice) {
        // Decision 5a: nothing is stamped - the message is the record. History
        // says so where the document belongs (decisions 6b, 6c).
        const target = await this.emailAuditTargetTx(tx, sent);
        if (target) {
          await this.recordAuditLogTx(tx, {
            entityType: target.entityType,
            entityId: target.entityId,
            action: target.actions.emailed,
            actor: sender,
            after: { ...target.about, to: sent.toAddresses, cc: sent.ccAddresses, subject: sent.subject, ...(redirectedTo ? { redirectedTo } : {}) },
          });
        }
        return;
      }
      const locked = await this.lockInvoiceTx(tx, invoice.id);
      const stamped = !!locked && !locked.sentAt;
      if (stamped) {
        await tx.update(invoices).set({ sentAt: now }).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoice.id)));
      }
      await this.recordAuditLogTx(tx, {
        entityType: "invoice",
        entityId: invoice.id,
        action: "invoice_emailed",
        actor: sender,
        after: {
          invoiceNumber: invoice.invoiceNumber,
          to: sent.toAddresses,
          cc: sent.ccAddresses,
          subject: sent.subject,
          payLinkIncluded: sent.payLinkIncluded,
          ...(redirectedTo ? { redirectedTo } : {}),
          ...(stamped ? { sentAt: now } : {}),
        },
      });
    });
    return { state: "sent", message: null };
  }

  // The vendor's webhook (decision 1c): a verified delivery moves the
  // message it names forward - SENT to DELIVERED; SENT or DELIVERED to
  // BOUNCED / COMPLAINED; SENT to FAILED - and writes a History row on the
  // invoice for the three that are bad news, signed "System". Each move is
  // one conditional UPDATE, so a redelivery (or two deliveries at once)
  // changes nothing the second time. Delivered writes no History row. The
  // invoice's Sent stamp is never removed.
  async handleEmailProviderWebhook(providerAccountId: string, rawBody: Buffer, headers: EmailWebhookHeaders): Promise<{ outcome: string }> {
    const [account] = await db
      .select()
      .from(emailProviderAccounts)
      .where(and(eq(emailProviderAccounts.orgId, this.orgId), eq(emailProviderAccounts.id, providerAccountId)));
    if (!account || account.status !== "active" || !account.apiKeyEncrypted) {
      throw new EmailProviderError(409, EMAIL_ERROR_CODES.NOT_CONFIGURED, "This email provider account is not connected");
    }
    const event = await this.buildEmailProvider(account).handleWebhook(rawBody, headers);
    if (event.kind === "other" || !event.externalMessageId) {
      return { outcome: "ignored" };
    }
    const [link] = await db
      .select()
      .from(emailProviderMessages)
      .where(and(eq(emailProviderMessages.orgId, this.orgId), eq(emailProviderMessages.provider, account.provider), eq(emailProviderMessages.providerMessageId, event.externalMessageId)));
    if (!link) {
      return { outcome: "unmatched" };
    }
    const move: { to: EmailMessageStatus; from: EmailMessageStatus[]; action: "bounced" | "complained" | "failed" | null } =
      event.kind === "delivered"
        ? { to: "DELIVERED", from: ["SENT"], action: null }
        : event.kind === "bounced"
          ? { to: "BOUNCED", from: ["SENT", "DELIVERED"], action: "bounced" }
          : event.kind === "complained"
            ? { to: "COMPLAINED", from: ["SENT", "DELIVERED"], action: "complained" }
            : { to: "FAILED", from: ["SENT"], action: "failed" };
    const reason = event.reason?.slice(0, 500) ?? null;
    return db.transaction(async (tx) => {
      const [moved] = await tx
        .update(emailMessages)
        .set({ status: move.to, statusAt: new Date(), ...(move.to === "DELIVERED" ? {} : { failureMessage: reason }) })
        .where(and(eq(emailMessages.orgId, this.orgId), eq(emailMessages.id, link.messageId), inArray(emailMessages.status, move.from)))
        .returning();
      if (!moved) {
        return { outcome: "duplicate" };
      }
      // Pass 47: the row goes where the message's document belongs - the
      // invoice, the statement's location or customer, the report's ticket,
      // a receipt's or refund notice's payment (Pass 48).
      const target = move.action ? await this.emailAuditTargetTx(tx, moved) : null;
      if (move.action && target) {
        await this.recordAuditLogTx(tx, {
          entityType: target.entityType,
          entityId: target.entityId,
          action: target.actions[move.action],
          actor: SYSTEM_AUDIT_ACTOR,
          after: { ...target.about, to: moved.toAddresses, cc: moved.ccAddresses, subject: moved.subject, ...(reason ? { reason } : {}), ...(moved.redirectedTo ? { redirectedTo: moved.redirectedTo } : {}) },
        });
      }
      return { outcome: event.kind };
    });
  }

  async issueCreditMemo(input: IssueCreditMemoInput): Promise<IssueCreditMemoResult> {
    if (!isCreditMemoReasonCode(input.reasonCode)) {
      throw new Error("Unknown credit memo reason");
    }
    const reason = input.reason?.trim();
    if (!reason) {
      throw new Error("A reason is required to issue a credit memo");
    }
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      throw new Error("Credit memo amount must be greater than zero");
    }

    return db.transaction(async (tx) => {
      const [location] = await tx.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)));
      if (!location) {
        throw new Error("Location not found");
      }
      if (input.invoiceId) {
        const [corrected] = await tx.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, input.invoiceId)));
        if (!corrected) {
          throw new Error("Invoice not found");
        }
        if (corrected.customerId !== location.customerId) {
          throw new Error("The invoice being corrected belongs to a different customer");
        }
      }

      const [memo] = await tx
        .insert(creditMemos)
        .values({
          orgId: this.orgId,
          customerId: location.customerId,
          locationId: location.id,
          invoiceId: input.invoiceId ?? null,
          reasonCode: input.reasonCode,
          reason,
          amountCents: input.amountCents,
          status: "ISSUED",
          issuedByUserId: input.actor?.userId ?? null,
          issuedByLabel: input.actor?.actorLabel ?? null,
        })
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "credit_memo",
        entityId: memo.id,
        action: "credit_memo_issued",
        actor: input.actor,
        after: memo,
      });

      if (!input.applyToInvoiceId) {
        return { creditMemo: memo, application: null, invoice: null };
      }
      const invoice = await this.lockInvoiceTx(tx, input.applyToInvoiceId);
      if (!invoice) {
        throw new Error("Invoice not found");
      }
      const applied = await this.applyCreditMemoTx(tx, memo, invoice, null, input.actor ?? null);
      return { creditMemo: memo, application: applied.application, invoice: applied.invoice };
    });
  }

  async voidCreditMemo(id: string, reason: string, actor?: AuditActor | null): Promise<CreditMemo | undefined> {
    const trimmed = reason?.trim();
    if (!trimmed) {
      throw new Error("A reason is required to void a credit memo");
    }
    return db.transaction(async (tx) => {
      const memo = await this.lockCreditMemoTx(tx, id);
      if (!memo) {
        return undefined;
      }
      if (memo.status === "VOIDED") {
        return memo;
      }
      const appliedCents = (await this.appliedCentsByCreditMemoTx(tx, [memo.id])).get(memo.id) ?? 0;
      if (appliedCents > 0) {
        throw new Error(`Release the ${formatCents(appliedCents)} applied from this credit memo before voiding it`);
      }

      const [voided] = await tx
        .update(creditMemos)
        .set({
          status: "VOIDED",
          voidedByUserId: actor?.userId ?? null,
          voidedByLabel: actor?.actorLabel ?? null,
          voidedAt: new Date(),
          voidReason: trimmed,
        })
        .where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.id, memo.id)))
        .returning();
      await this.recordAuditLogTx(tx, {
        entityType: "credit_memo",
        entityId: memo.id,
        action: "credit_memo_voided",
        actor,
        before: memo,
        after: voided,
      });
      return voided;
    });
  }

  // Everything ever applied to the invoice, released rows included (they are
  // history, rendered muted), each with the source it came from.
  async getInvoiceLedger(invoiceId: string): Promise<InvoiceLedger | undefined> {
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!invoice) {
      return undefined;
    }
    const paymentRows = await db
      .select({ application: paymentApplications, payment: payments })
      .from(paymentApplications)
      .innerJoin(payments, eq(paymentApplications.paymentId, payments.id))
      .where(and(eq(paymentApplications.orgId, this.orgId), eq(paymentApplications.invoiceId, invoiceId)))
      .orderBy(asc(paymentApplications.appliedAt));
    const creditRows = await db
      .select({ application: creditApplications, creditMemo: creditMemos })
      .from(creditApplications)
      .innerJoin(creditMemos, eq(creditApplications.creditMemoId, creditMemos.id))
      .where(and(eq(creditApplications.orgId, this.orgId), eq(creditApplications.invoiceId, invoiceId)))
      .orderBy(asc(creditApplications.appliedAt));
    return { invoice, paymentApplications: paymentRows, creditApplications: creditRows };
  }

  async getLocationLedgerSummary(locationId: string): Promise<LocationLedgerSummary> {
    const locationInvoices = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.locationId, locationId)));
    const sources = await this.unappliedSourcesForLocationTx(db, locationId);
    let unappliedConfirmedCents = 0;
    let unappliedPendingCents = 0;
    for (const source of sources) {
      if (source.status === "PENDING") {
        unappliedPendingCents += source.unappliedCents;
      } else {
        unappliedConfirmedCents += source.unappliedCents;
      }
    }
    return {
      locationId,
      openBalanceCents: locationInvoices.filter((invoice) => isInvoiceIssued(invoice.status)).reduce((sum, invoice) => sum + invoice.balanceDueCents, 0),
      unappliedConfirmedCents,
      unappliedPendingCents,
      sources: sources.map(({ locationId: _locationId, ...source }) => source),
    };
  }

  // The agreements an invoice is FOR, so money designated to one of them is
  // offered first and money designated to a different agreement is not
  // offered at all: through billing_events for schedule-driven and
  // initial-charge invoices, and through the line items' services for visit
  // invoices.
  private async invoiceAgreementIdsTx(reader: Pick<typeof db, "select">, invoiceId: string): Promise<Set<string>> {
    const ids = new Set<string>();
    const events = await reader
      .select({ agreementId: billingEvents.agreementId })
      .from(billingEvents)
      .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.invoiceId, invoiceId)));
    for (const event of events) ids.add(event.agreementId);
    const lines = await reader
      .select({ agreementId: services.agreementId })
      .from(invoiceLineItems)
      .innerJoin(services, eq(invoiceLineItems.serviceId, services.id))
      .where(and(eq(invoiceLineItems.orgId, this.orgId), eq(invoiceLineItems.invoiceId, invoiceId)));
    for (const line of lines) {
      if (line.agreementId) ids.add(line.agreementId);
    }
    return ids;
  }

  // Order the pool the way one "Apply" should draw on it: money collected at
  // this invoice's visit first, then money designated to this invoice's
  // agreement, then undesignated; confirmed before pending; oldest first.
  // Money designated to a different agreement is set aside, not drawn on.
  private async orderSourcesForInvoiceTx(
    reader: Pick<typeof db, "select">,
    invoice: Invoice,
  ): Promise<{ eligible: Array<UnappliedSource & { locationId: string }>; designatedElsewhereCents: number }> {
    if (!invoice.locationId) {
      return { eligible: [], designatedElsewhereCents: 0 };
    }
    const agreementIds = await this.invoiceAgreementIdsTx(reader, invoice.id);
    return this.orderSourcesForAgreementsTx(reader, invoice.locationId, agreementIds, invoice.appointmentId ?? null);
  }

  // The same ordering keyed on the agreements (and the visit) a
  // not-yet-invoiced visit is for, so the field's "COA available"
  // (getVisitBillingSummary, D6) draws the pool in exactly the order the D4
  // prompt will when the visit is invoiced - one rule, not a field
  // approximation of it.
  //
  // Money collected at a DIFFERENT visit at this location is not set aside
  // the way money designated to a different agreement is: the visit link is
  // a preference, not a fence, or a payment collected at a visit that was
  // already settled could never reach the customer's next invoice.
  private async orderSourcesForAgreementsTx(
    reader: Pick<typeof db, "select">,
    locationId: string,
    agreementIds: Set<string>,
    appointmentId: string | null = null,
  ): Promise<{ eligible: Array<UnappliedSource & { locationId: string }>; designatedElsewhereCents: number }> {
    const sources = await this.unappliedSourcesForLocationTx(reader, locationId);
    let designatedElsewhereCents = 0;
    const eligible = sources.filter((source) => {
      if (!source.designatedAgreementId || agreementIds.has(source.designatedAgreementId)) {
        return true;
      }
      designatedElsewhereCents += source.unappliedCents;
      return false;
    });
    const tier = (source: UnappliedSource) => {
      if (appointmentId && source.appointmentId === appointmentId) return 0;
      if (source.designatedAgreementId) return 2;
      return 4;
    };
    const rank = (source: UnappliedSource) => tier(source) + (source.status === "PENDING" ? 1 : 0);
    eligible.sort((a, b) => rank(a) - rank(b) || a.recordedAt.localeCompare(b.recordedAt));
    return { eligible, designatedElsewhereCents };
  }

  async getInvoiceLocationBalance(invoiceId: string): Promise<InvoiceLocationBalance | undefined> {
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!invoice) {
      return undefined;
    }
    const sums = await this.sumInvoiceApplicationsTx(db as unknown as DbTransaction, invoice.id);
    const applicableCents = isInvoiceIssued(invoice.status) ? Math.max(invoice.totalAmountCents - sums.allCents, 0) : 0;
    const { eligible, designatedElsewhereCents } = await this.orderSourcesForInvoiceTx(db, invoice);
    let unappliedConfirmedCents = 0;
    let unappliedPendingCents = 0;
    for (const source of eligible) {
      if (source.status === "PENDING") {
        unappliedPendingCents += source.unappliedCents;
      } else {
        unappliedConfirmedCents += source.unappliedCents;
      }
    }
    return {
      invoiceId: invoice.id,
      locationId: invoice.locationId ?? null,
      balanceDueCents: invoice.balanceDueCents,
      pendingAppliedCents: sums.pendingCents,
      applicableCents,
      unappliedConfirmedCents,
      unappliedPendingCents,
      suggestedCents: Math.min(applicableCents, unappliedConfirmedCents + unappliedPendingCents),
      designatedElsewhereCents,
      sources: eligible.map(({ locationId: _locationId, ...source }) => source),
    };
  }

  // D4's prompt, acted on: draw on the location's unapplied pool in the order
  // above until the invoice can take no more. One application row per source
  // touched, each audit-logged like a manual one.
  async applyLocationBalanceToInvoice(invoiceId: string, actor?: AuditActor | null): Promise<ApplyLocationBalanceResult | undefined> {
    return db.transaction(async (tx) => {
      let invoice = await this.lockInvoiceTx(tx, invoiceId);
      if (!invoice) {
        return undefined;
      }
      if (!isInvoiceIssued(invoice.status)) {
        throw new Error(invoice.status === "DRAFT" ? "A draft invoice is not a receivable; issue it first" : "A voided invoice cannot receive payments");
      }
      if (!invoice.locationId) {
        throw new Error(`Invoice ${invoice.invoiceNumber} has no location, so there is no location balance to apply`);
      }

      const { eligible } = await this.orderSourcesForInvoiceTx(tx, invoice);
      const applied: ApplyLocationBalanceResult["applied"] = [];
      let appliedCents = 0;
      for (const source of eligible) {
        const sums = await this.sumInvoiceApplicationsTx(tx, invoice.id);
        const capacityCents = Math.max(invoice.totalAmountCents - sums.allCents, 0);
        if (capacityCents <= 0) break;
        const amountCents = Math.min(source.unappliedCents, capacityCents);
        if (source.kind === "payment") {
          const payment = await this.lockPaymentTx(tx, source.id);
          if (!payment) continue;
          const result = await this.applyPaymentTx(tx, payment, invoice, amountCents, actor ?? null);
          invoice = result.invoice;
        } else {
          const memo = await this.lockCreditMemoTx(tx, source.id);
          if (!memo) continue;
          const result = await this.applyCreditMemoTx(tx, memo, invoice, amountCents, actor ?? null);
          invoice = result.invoice;
        }
        applied.push({ kind: source.kind, sourceId: source.id, amountCents });
        appliedCents += amountCents;
      }

      return { invoice, applied, appliedCents };
    });
  }

  // The explicit up-front path (D4 as corrected by the owner on 2026-09-21,
  // Pass 11d): a standalone invoice for the agreement's initial charge, on
  // request from the agreement card - a customer who wants a deposit invoice
  // to pay before the visit, or a charge type that never rides a visit.
  // Nothing calls this at agreement creation any more; a down payment
  // otherwise rides the first visit's invoice (buildVisitInvoiceLinesTx).
  // Amount = resolveInitialChargeCents(agreement, price); a percent of a
  // price that is not set resolves to nothing and is REFUSED, never issued
  // at $0. The INITIAL_CHARGE billing event (fixed periodKey) is what makes
  // the charge bill once per agreement, here or on a visit. Voiding the
  // invoice that carries it makes the event non-live, so the charge is owed
  // again - on the next visit, or here - and the event is re-pointed, never
  // duplicated.
  private async issueInitialChargeInvoiceTx(tx: DbTransaction, agreement: Agreement, actor: AuditActor | null | undefined): Promise<InitialChargeReceivableOutcome> {
    if (!agreement.initialChargeType) {
      return { action: "NO_CHARGE", invoice: null, message: "This agreement has no initial charge" };
    }

    // Under the agreement's row lock, like the visit path, so this button and
    // a visit being invoiced at the same moment cannot both bill the deposit.
    await tx.select({ id: agreements.id }).from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id))).for("update");
    const existing = await this.getInitialChargeEventTx(tx, agreement.id);
    if (existing?.live) {
      const existingInvoice = existing.invoice;
      return {
        action: "ALREADY_ISSUED",
        invoice: existingInvoice,
        message: existingInvoice
          ? `The initial charge was already ${existingInvoice.appointmentId ? "billed on visit invoice" : "issued as"} ${existingInvoice.invoiceNumber}`
          : "The initial charge was settled outside the ledger",
      };
    }

    const amountCents = resolveInitialChargeCents(agreement, agreement.priceCents);
    if (amountCents == null || amountCents <= 0) {
      return {
        action: "REFUSED",
        invoice: null,
        message: agreement.initialChargeAmountMode === "PERCENT_OF_PRICE" && agreement.priceCents == null
          ? "The initial charge is a percent of the contract price and no contract price is set; set the price to issue it"
          : "The initial charge has no amount to invoice",
      };
    }

    const terms = await this.resolveInvoiceTermsForLocationTx(tx, agreement.locationId);
    const taxDecision = await this.resolveTaxDecision(tx, {
      accountId: terms.accountId,
      locationId: agreement.locationId,
      serviceTypeId: agreement.serviceTypeId,
      amountCents,
    });
    const totalAmountCents = amountCents + taxDecision.taxCents;
    const invoiceNumber = await this.getNextInvoiceNumber(tx);
    const [invoice] = await tx
      .insert(invoices)
      .values({
        orgId: this.orgId,
        customerId: agreement.customerId,
        locationId: agreement.locationId,
        appointmentId: null,
        serviceRecordId: null,
        invoiceNumber,
        billingProfileSnapshot: terms.billingProfileSnapshot,
        taxSnapshot: taxDecision.snapshot,
        amountCents,
        taxCents: taxDecision.taxCents,
        totalAmountCents,
        status: deriveInvoiceStatus({ totalAmountCents }),
        balanceDueCents: totalAmountCents,
        issuedAt: new Date(),
        dueDate: terms.dueDate,
        notes: null,
      })
      .returning();

    await this.attachInitialChargeEventsTx(tx, invoice, [{ agreementId: agreement.id, amountCents }]);

    await tx.insert(invoiceLineItems).values({
      orgId: this.orgId,
      invoiceId: invoice.id,
      lineType: "INITIAL_CHARGE",
      description: `${formatInitialChargeType(agreement.initialChargeType)} - ${agreement.agreementName}`,
      quantity: 1,
      unitPriceCents: amountCents,
      amountCents,
      taxable: taxDecision.taxable,
      taxCents: taxDecision.taxCents,
      sortOrder: 0,
    });

    await this.recordAuditLogTx(tx, {
      entityType: "invoice",
      entityId: invoice.id,
      action: "invoice_issued",
      actor,
      after: invoice,
    });

    return { action: "ISSUED", invoice };
  }

  async issueInitialChargeInvoice(agreementId: string, actor?: AuditActor | null): Promise<Invoice | undefined> {
    return db.transaction(async (tx) => {
      const [agreement] = await tx.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
      if (!agreement) {
        return undefined;
      }
      const outcome = await this.issueInitialChargeInvoiceTx(tx, agreement, actor);
      // Pass 11d: a press once the charge is live anywhere - a visit invoice,
      // an earlier up-front invoice, settled outside the ledger - is refused
      // with where it is, never answered with that invoice as if issued now.
      if (outcome.action !== "ISSUED" || !outcome.invoice) {
        throw new Error(outcome.message ?? "The initial charge could not be issued");
      }
      return outcome.invoice;
    });
  }

  // The one INITIAL_CHARGE event an agreement can carry, and whether it is
  // LIVE (Pass 11d): an event with no invoice (the charge was settled outside
  // the ledger) or with an invoice that is not VOID. A voided invoice makes
  // the event non-live, so the down payment rides the corrected visit invoice
  // - or a fresh up-front one - and the event is re-pointed at it rather than
  // duplicated (the unique index on agreementId + periodKey holds).
  private async getInitialChargeEventTx(
    reader: DbReader,
    agreementId: string,
  ): Promise<{ event: typeof billingEvents.$inferSelect; invoice: Invoice | null; live: boolean } | null> {
    const [event] = await reader
      .select()
      .from(billingEvents)
      .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.agreementId, agreementId), eq(billingEvents.periodKey, INITIAL_CHARGE_PERIOD_KEY)));
    if (!event) {
      return null;
    }
    const [invoice] = event.invoiceId
      ? await reader.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, event.invoiceId)))
      : [undefined];
    return { event, invoice: invoice ?? null, live: !event.invoiceId || invoice?.status !== "VOID" };
  }

  // Each agreement's down payment that the next visit invoice will carry
  // (Pass 11d): a DOWN_PAYMENT on a live agreement, resolvable to an amount
  // (a percent of a price that is not set resolves to nothing and is skipped,
  // never $0), with no live INITIAL_CHARGE event. Taxed exactly as the
  // standalone path taxes it. `lock` (the issuing paths) takes a row lock on
  // each candidate agreement and re-reads it, so the liveness check and the
  // event the caller attaches happen under one lock; the field's read-only
  // summary does not lock. Sorted by name so two agreements' deposits on one
  // visit always land in the same order.
  private async resolvePendingInitialChargesTx(
    reader: DbReader,
    input: { agreements: Agreement[]; accountId: string | null; lock?: boolean },
  ): Promise<PendingInitialCharge[]> {
    const candidates = new Map<string, Agreement>();
    for (const agreement of input.agreements) {
      if (agreement.status !== "CANCELLED" && initialChargeRidesFirstVisit(agreement)) {
        candidates.set(agreement.id, agreement);
      }
    }
    const ordered = Array.from(candidates.values()).sort((a, b) => a.agreementName.localeCompare(b.agreementName) || a.id.localeCompare(b.id));
    const pending: PendingInitialCharge[] = [];
    for (let agreement of ordered) {
      if (input.lock) {
        const [locked] = await reader.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreement.id))).for("update");
        if (!locked || locked.status === "CANCELLED" || !initialChargeRidesFirstVisit(locked)) {
          continue;
        }
        agreement = locked;
      }
      const amountCents = resolveInitialChargeCents(agreement, agreement.priceCents);
      if (amountCents == null || amountCents <= 0) {
        continue;
      }
      const existing = await this.getInitialChargeEventTx(reader, agreement.id);
      if (existing?.live) {
        continue;
      }
      const taxDecision = await this.resolveTaxDecision(reader as any, {
        accountId: input.accountId,
        locationId: agreement.locationId,
        serviceTypeId: agreement.serviceTypeId,
        amountCents,
      });
      pending.push({
        agreement,
        description: `${formatInitialChargeType(agreement.initialChargeType)} - ${agreement.agreementName}`,
        amountCents,
        taxDecision,
      });
    }
    return pending;
  }

  // The INITIAL_CHARGE events for the down payments an invoice carries
  // (Pass 11d), attached by the issuing paths only - generation, issue and
  // the explicit up-front path, never a draft. One event per agreement: a
  // non-live event (its earlier invoice voided) is re-pointed at this
  // invoice; a live one means another issue won under the lock, and this
  // transaction must not bill the deposit twice.
  private async attachInitialChargeEventsTx(tx: DbTransaction, invoice: Invoice, initialCharges: PricedVisitInvoice["initialCharges"]): Promise<void> {
    for (const charge of initialCharges) {
      const existing = await this.getInitialChargeEventTx(tx, charge.agreementId);
      if (existing?.live) {
        throw new Error(
          `The agreement's initial charge was ${existing.invoice ? `billed as ${existing.invoice.invoiceNumber}` : "settled outside the ledger"} while ${invoice.invoiceNumber} was being issued; retry`,
        );
      }
      if (existing) {
        await tx
          .update(billingEvents)
          .set({ invoiceId: invoice.id, amountCents: charge.amountCents })
          .where(and(eq(billingEvents.orgId, this.orgId), eq(billingEvents.id, existing.event.id)));
        continue;
      }
      await tx.insert(billingEvents).values({
        orgId: this.orgId,
        agreementId: charge.agreementId,
        source: "INITIAL_CHARGE",
        periodKey: INITIAL_CHARGE_PERIOD_KEY,
        amountCents: charge.amountCents,
        invoiceId: invoice.id,
      });
    }
  }

  // The office's prompt at signing and at scheduling (Pass 11d; D4 step 1,
  // "payment recorded at scheduling"): a down payment the office may collect,
  // still owed - no live event - and not already covered by money designated
  // to the agreement in the location's unapplied pool. Null means do not ask.
  private async describeInitialChargeDueTx(reader: DbReader, agreement: Agreement): Promise<InitialChargeDue | null> {
    if (agreement.status === "CANCELLED" || !initialChargeRidesFirstVisit(agreement) || !officeMayCollectInitialCharge(agreement)) {
      return null;
    }
    const amountCents = resolveInitialChargeCents(agreement, agreement.priceCents);
    if (amountCents == null || amountCents <= 0) {
      return null;
    }
    const existing = await this.getInitialChargeEventTx(reader, agreement.id);
    if (existing?.live) {
      return null;
    }
    const sources = await this.unappliedSourcesForLocationTx(reader, agreement.locationId);
    const designatedCents = sources
      .filter((source) => source.designatedAgreementId === agreement.id)
      .reduce((sum, source) => sum + source.unappliedCents, 0);
    if (designatedCents >= amountCents) {
      return null;
    }
    return {
      agreementId: agreement.id,
      agreementName: agreement.agreementName,
      locationId: agreement.locationId,
      amountCents,
      collectedBy: agreement.initialChargeCollectedBy ?? null,
    };
  }

  async getInitialChargeDueForAgreement(agreementId: string): Promise<InitialChargeDue | null | undefined> {
    const [agreement] = await db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
    if (!agreement) {
      return undefined;
    }
    return this.describeInitialChargeDueTx(db, agreement);
  }

  // For a just-created appointment: the first still-owed down payment among
  // the agreements behind its services. One prompt - a visit carrying two
  // agreements' deposits is asked about the first by name; the other is
  // asked at its own next scheduling, and both are on the technician's figures.
  async getInitialChargeDueForAppointment(appointmentId: string): Promise<InitialChargeDue | null | undefined> {
    const group = await this.getAppointmentBillingGroupTx(db as any, appointmentId);
    if (!group) {
      return undefined;
    }
    const contexts = await this.resolveAgreementBillingContextTx(
      db as any,
      group.services.map((service) => service.agreementId).filter((id): id is string => !!id),
    );
    const candidates = Array.from(contexts.values(), (context) => context.agreement)
      .sort((a, b) => a.agreementName.localeCompare(b.agreementName) || a.id.localeCompare(b.id));
    for (const agreement of candidates) {
      const due = await this.describeInitialChargeDueTx(db, agreement);
      if (due) {
        return due;
      }
    }
    return null;
  }

  // Where an agreement's initial charge stands, for the agreement card
  // (Pass 11d): NONE, PENDING (a down payment rides the next visit invoice;
  // any other type waits for the explicit button), ISSUED as which invoice -
  // a visit's or the standalone - or SETTLED_OUTSIDE_LEDGER.
  async getAgreementInitialChargeStatus(agreementId: string): Promise<AgreementInitialChargeStatus | undefined> {
    const [agreement] = await db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.id, agreementId)));
    if (!agreement) {
      return undefined;
    }
    if (!agreement.initialChargeType) {
      return { kind: "NONE", ridesFirstVisit: false, amountCents: null, invoice: null, message: null };
    }
    const toRef = (invoice: Invoice | null): InitialChargeInvoiceRef | null =>
      invoice
        ? {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          totalAmountCents: invoice.totalAmountCents,
          balanceDueCents: invoice.balanceDueCents,
          appointmentId: invoice.appointmentId ?? null,
        }
        : null;
    const existing = await this.getInitialChargeEventTx(db, agreement.id);
    if (existing?.live) {
      return {
        kind: existing.event.invoiceId ? "ISSUED" : "SETTLED_OUTSIDE_LEDGER",
        ridesFirstVisit: false,
        amountCents: existing.event.amountCents,
        invoice: toRef(existing.invoice),
        message: null,
      };
    }
    const amountCents = resolveInitialChargeCents(agreement, agreement.priceCents);
    return {
      kind: "PENDING",
      ridesFirstVisit: agreement.status !== "CANCELLED" && initialChargeRidesFirstVisit(agreement),
      amountCents,
      invoice: toRef(existing?.invoice ?? null),
      message: amountCents == null || amountCents <= 0
        ? (agreement.initialChargeAmountMode === "PERCENT_OF_PRICE" && agreement.priceCents == null
          ? "The initial charge is a percent of the contract price and no contract price is set; set the price to bill it"
          : "The initial charge has no amount to bill")
        : null,
    };
  }

  // Everything here is drawn from the invoice's own frozen data
  // (billingProfileSnapshot, line items, totals) or org branding - never a
  // live join back to the customer/location's current state, so the
  // rendered document matches what the invoice said at issue even if the
  // customer moved or the org's branding changed since. issueDate comes
  // from invoice.createdAt, not the current time, which is what makes
  // renderInvoicePdf's output reproducible byte-for-byte on a later call.
  //
  // The parties (Bill To, Service Location) are the snapshot's `billTo` /
  // `serviceLocation` keys, frozen at issue by resolveInvoicePartiesTx
  // (Pass 11c). TRANSITIONAL: a row from before that pass has no such keys -
  // 45 with no snapshot at all and 19 with the profile-only shape on the dev
  // DB - and for those, and only those, the parties are resolved at render
  // time by the same rule: the snapshotted profile address if there is one,
  // else the customer's primary location for Bill To (never the service
  // location's address, which is what printed before), and the invoice's
  // location for Service Location. A document is stored on first render, so
  // a legacy row rendered before this pass keeps the document it has.
  async getInvoiceDocumentContext(invoiceId: string): Promise<InvoiceDocumentContext | undefined> {
    const [invoice] = await db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.id, invoiceId)));
    if (!invoice) {
      return undefined;
    }

    const [org] = await db.select().from(organizations).where(eq(organizations.id, this.orgId));
    const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, invoice.customerId)));
    const lineItems = await db
      .select()
      .from(invoiceLineItems)
      .where(and(eq(invoiceLineItems.orgId, this.orgId), eq(invoiceLineItems.invoiceId, invoiceId)))
      .orderBy(asc(invoiceLineItems.sortOrder));

    const snapshot = invoice.billingProfileSnapshot as {
      billingName?: string | null;
      billingAddress?: string | null;
      billTo?: InvoiceBillToSnapshot | null;
      serviceLocation?: InvoiceServiceLocationSnapshot | null;
    } | null;

    let billToName: string;
    let billToAddress: string | null;
    let serviceLocation: InvoiceServiceLocationSnapshot | null;
    if (snapshot?.billTo) {
      billToName = snapshot.billTo.name;
      billToAddress = snapshot.billTo.address ?? null;
      serviceLocation = snapshot.serviceLocation ?? null;
    } else {
      // TRANSITIONAL render-time fallback for pre-Pass-11c rows (see above).
      const customerName = customer ? `${customer.firstName} ${customer.lastName}`.trim() : "";
      billToName = snapshot?.billingName || customerName || customer?.companyName || "Customer";
      billToAddress = snapshot?.billingAddress || null;
      serviceLocation = null;
      const [location] = invoice.locationId
        ? await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, invoice.locationId)))
        : [];
      if (location) {
        serviceLocation = describeServiceLocation(location);
        if (!billToAddress) {
          billToAddress = formatLocationAddress(await this.getPrimaryLocationTx(db, location));
        }
      } else if (!billToAddress) {
        // The two pre-Pass-10 location-less rows: the customer's primary
        // location is still the party, found through their locations.
        const customerLocations = await db.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.customerId, invoice.customerId)));
        const primary = customerLocations.find((candidate) => candidate.isPrimary);
        billToAddress = primary ? formatLocationAddress(primary) : null;
      }
    }

    // Pass 22 (C3.5; B11): with "Attach service report to visit invoices"
    // on, a visit-anchored invoice's PDF ends with the report of every ticket
    // on it - the distinct service records of its lines, in line order,
    // rendered from the tickets as they stand now. An invoice with no visit
    // (schedule-driven, manual, the standalone initial charge) has nothing to
    // attach and appends nothing ("omit on null"). Read here, at render, and
    // frozen into the stored document with everything else: the toggle's
    // value at first render is what that PDF keeps, and a DRAFT preview
    // follows the same rule unstored.
    let attachedServiceReports: ServiceReportDocumentContext[] | undefined;
    if (invoice.appointmentId && (await this.readAttachServiceReportTx(db))) {
      attachedServiceReports = [];
      const seen = new Set<string>();
      for (const item of lineItems) {
        if (!item.serviceRecordId || seen.has(item.serviceRecordId)) continue;
        seen.add(item.serviceRecordId);
        const report = await this.getServiceReportDocumentContext(item.serviceRecordId);
        if (report) attachedServiceReports.push(report);
      }
    }

    return {
      invoiceNumber: invoice.invoiceNumber,
      publicId: invoice.publicId,
      // issuedAt is when it became a bill (D3); createdAt is the fallback
      // only for a DRAFT preview, which has no issue date yet.
      issueDate: (invoice.issuedAt ?? invoice.createdAt).toISOString().slice(0, 10),
      dueDate: invoice.dueDate ? new Date(invoice.dueDate).toISOString().slice(0, 10) : null,
      status: invoice.status,
      billToName,
      billToAddress,
      serviceLocation,
      lineItems: lineItems.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        amountCents: item.amountCents,
        taxable: item.taxable,
      })),
      subtotalCents: invoice.amountCents,
      taxCents: invoice.taxCents ?? 0,
      totalCents: invoice.totalAmountCents,
      amountPaidCents: invoice.amountPaidCents,
      balanceDueCents: invoice.balanceDueCents,
      noChargeCoveredByAgreement: isFullyAgreementCovered({ totalAmountCents: invoice.totalAmountCents, lines: lineItems }),
      notes: invoice.notes,
      attachedServiceReports,
      branding: {
        orgName: org?.name ?? "PestFlow",
        logoUrl: org?.logoUrl ?? null,
        primaryColorHex: org?.primaryColorHex ?? null,
        remitToName: org?.remitToName ?? null,
        remitToAddress: org?.remitToAddress ?? null,
        remitToEmail: org?.remitToEmail ?? null,
        remitToPhone: org?.remitToPhone ?? null,
      },
    };
  }

  // Idempotent: one INVOICE document per invoice (enforced by the partial
  // unique index in document-bootstrap.ts), since renderInvoicePdf is
  // deterministic and re-rendering would only ever produce a byte-identical
  // copy - there's nothing gained by storing it twice, and the original is
  // what "what you sent is what you can reproduce" refers to.
  async getOrCreateInvoiceDocument(invoiceId: string): Promise<Document | undefined> {
    const [existing] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.orgId, this.orgId), eq(documents.invoiceId, invoiceId), eq(documents.kind, "INVOICE")));
    if (existing) {
      return existing;
    }

    const context = await this.getInvoiceDocumentContext(invoiceId);
    if (!context) {
      return undefined;
    }

    const pdfBuffer = await renderInvoicePdf(context);
    const contentHash = createHash("sha256").update(pdfBuffer).digest("hex");
    const contentBase64 = pdfBuffer.toString("base64");

    // A DRAFT (D3) renders for preview - the document says "Status: DRAFT" -
    // but is never stored. The stored artifact is the byte-for-byte record of
    // what the customer was sent, and a draft's numbers are still subject to
    // change at issue; storing it would pin the wrong document to the invoice
    // forever, since the row above is looked up before rendering.
    if (context.status === "DRAFT") {
      return {
        id: `draft-preview-${invoiceId}`,
        orgId: this.orgId,
        kind: "INVOICE",
        invoiceId,
        serviceRecordId: null,
        statementVariant: null,
        customerId: null,
        locationId: null,
        periodFrom: null,
        periodTo: null,
        statementBalanceCents: null,
        generatedByUserId: null,
        generatedByLabel: null,
        contentHash,
        contentBase64,
        mimeType: "application/pdf",
        createdAt: new Date(),
      };
    }

    try {
      const [document] = await db
        .insert(documents)
        .values({
          orgId: this.orgId,
          kind: "INVOICE",
          invoiceId,
          contentHash,
          contentBase64,
          mimeType: "application/pdf",
        })
        .returning();
      return document;
    } catch (err: any) {
      if (err?.code === "23505") {
        const [raceWinner] = await db
          .select()
          .from(documents)
          .where(and(eq(documents.orgId, this.orgId), eq(documents.invoiceId, invoiceId), eq(documents.kind, "INVOICE")));
        if (raceWinner) {
          return raceWinner;
        }
      }
      throw err;
    }
  }

  async getDocument(id: string): Promise<Document | undefined> {
    const [doc] = await db.select().from(documents).where(and(eq(documents.orgId, this.orgId), eq(documents.id, id)));
    return doc;
  }

  // ---------------------------------------------------------------------------
  // Service report (PLAN_ROADMAP_V2.md C3.5, Pass 22; B11; canon §12). The
  // invoice document's pattern: storage assembles the context once from the
  // ticket as it stands - the compliance snapshot (technician name and
  // license copied at post), the stored target-pest union, the material rows
  // in the org's vocabulary, the customer and the service location, the
  // org's branding - and renderServiceReportPdf turns it into bytes stored
  // as one `documents` row of kind SERVICE_REPORT keyed by the ticket.
  // Rendered on the first request; every later request answers the stored
  // row. The one way a stored report goes stale is the ticket's content being
  // written again, so every such write (a re-post, an office edit that
  // changed something, a material row added by the legacy route) deletes the
  // row in its own transaction, and the next request renders the ticket as
  // it now stands. Finalize and reopen change no content and keep the report.
  // An invoice PDF that embedded a report keeps what it rendered: the invoice
  // document is never re-rendered (getOrCreateInvoiceDocument).
  // ---------------------------------------------------------------------------

  private async invalidateServiceReportTx(tx: DbTransaction, serviceRecordId: string): Promise<void> {
    await tx.delete(documents).where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "SERVICE_REPORT"), eq(documents.serviceRecordId, serviceRecordId)));
  }

  private serviceReportMaterialLine(row: Omit<InsertProductApplication, "serviceRecordId">): ServiceReportMaterialLine {
    return {
      productName: row.productName,
      epaRegNumber: row.epaRegNumber ?? null,
      amountApplied: row.amountApplied ?? null,
      unit: row.unit ?? null,
      dilutionLabel: row.dilutionLabel ?? null,
      dilutionRate: row.dilutionRate ?? null,
      applicationMethod: row.applicationMethod ?? null,
      device: row.device ?? null,
      applicationAreas: applicationAreasOf(row),
      targetPests: targetPestsOf(row),
    };
  }

  // The parts of the context every report shares, resolved once: the org's
  // branding, the customer's display name, the service location as documents
  // print it (and its name for the file name), the service type's name.
  private async serviceReportPartiesTx(reader: DbReader, input: { customerId: string; locationId: string | null; serviceTypeId: string | null }) {
    const [org] = await reader.select().from(organizations).where(eq(organizations.id, this.orgId));
    const [customer] = await reader.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, input.customerId)));
    const [location] = input.locationId
      ? await reader.select().from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, input.locationId)))
      : [undefined];
    const [serviceType] = input.serviceTypeId
      ? await reader.select().from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), eq(serviceTypes.id, input.serviceTypeId)))
      : [undefined];
    return {
      branding: this.documentBrandingOf(org),
      customerName: this.customerDisplayName(customer),
      serviceLocation: location ? describeServiceLocation(location) : null,
      locationName: location?.name.trim() || null,
      serviceTypeName: serviceType?.name ?? null,
    };
  }

  private async serviceReportFileNameTx(reader: DbReader, record: ServiceRecord): Promise<string> {
    const [location] = record.locationId
      ? await reader.select({ name: locations.name }).from(locations).where(and(eq(locations.orgId, this.orgId), eq(locations.id, record.locationId)))
      : [undefined];
    return serviceReportFileName({ serviceDate: record.serviceDate, locationName: location?.name.trim() || null });
  }

  private async serviceReportContextForRecordTx(reader: DbReader, record: ServiceRecord): Promise<{ context: ServiceReportDocumentContext; fileName: string }> {
    const parties = await this.serviceReportPartiesTx(reader, { customerId: record.customerId, locationId: record.locationId ?? null, serviceTypeId: record.serviceTypeId ?? null });
    const rows = await reader.select().from(productApplications).where(and(eq(productApplications.orgId, this.orgId), eq(productApplications.serviceRecordId, record.id)));
    // The compliance snapshot (canon §12): the name and license copied onto
    // the ticket at post. TRANSITIONAL: a row from before the snapshot
    // existed carries neither, and for it alone the live profile stands in,
    // as the review queue shows it.
    let technicianName = record.technicianName?.trim() || null;
    let technicianLicenseNumber = record.technicianLicenseNumber?.trim() || null;
    if (!technicianName && !technicianLicenseNumber && record.technicianId) {
      const technician = await this.technicianProfileTx(reader, record.technicianId);
      technicianName = technician?.displayName ?? null;
      technicianLicenseNumber = technician?.licenseId ?? null;
    }
    const context: ServiceReportDocumentContext = {
      serviceDate: serviceReportDay(record.serviceDate),
      preview: false,
      customerName: parties.customerName,
      serviceLocation: parties.serviceLocation,
      serviceTypeName: parties.serviceTypeName,
      technicianName,
      technicianLicenseNumber,
      targetPests: targetPestsOf(record),
      areasServiced: record.areasServiced?.trim() || null,
      materials: rows.map((row) => this.serviceReportMaterialLine(row)),
      notes: record.notes?.trim() || null,
      conditionsFound: record.conditionsFound?.trim() || null,
      recommendations: record.recommendations?.trim() || null,
      followUpRequired: !!record.followUpRequired,
      followUpNotes: record.followUpRequired ? record.followUpNotes?.trim() || null : null,
      customerSignature: !!record.customerSignature,
      // Pass 23 (C3.6): the field surcharge the ticket carries.
      surchargeCents: surchargeOf(record).surchargeCents,
      surchargeLabel: surchargeOf(record).surchargeLabel,
      branding: parties.branding,
    };
    return { context, fileName: serviceReportFileName({ serviceDate: record.serviceDate, locationName: parties.locationName }) };
  }

  async getServiceReportDocumentContext(serviceRecordId: string): Promise<ServiceReportDocumentContext | undefined> {
    const [record] = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, serviceRecordId)));
    if (!record) {
      return undefined;
    }
    return (await this.serviceReportContextForRecordTx(db, record)).context;
  }

  // Idempotent: one SERVICE_REPORT document per ticket (the partial unique
  // index in document-bootstrap.ts). The stored row answers until a write to
  // the ticket's content retires it (invalidateServiceReportTx); a request
  // then finds no row and renders the ticket as it now stands.
  async getOrCreateServiceReportDocument(serviceRecordId: string): Promise<ServiceReportDocumentResult | undefined> {
    const [record] = await db.select().from(serviceRecords).where(and(eq(serviceRecords.orgId, this.orgId), eq(serviceRecords.id, serviceRecordId)));
    if (!record) {
      return undefined;
    }
    const [existing] = await db
      .select()
      .from(documents)
      .where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "SERVICE_REPORT"), eq(documents.serviceRecordId, serviceRecordId)));
    if (existing) {
      return { document: existing, fileName: await this.serviceReportFileNameTx(db, record) };
    }

    const { context, fileName } = await this.serviceReportContextForRecordTx(db, record);
    const pdfBuffer = await renderServiceReportPdf(context);
    const contentHash = createHash("sha256").update(pdfBuffer).digest("hex");
    const contentBase64 = pdfBuffer.toString("base64");
    try {
      const [document] = await db
        .insert(documents)
        .values({
          orgId: this.orgId,
          kind: "SERVICE_REPORT",
          invoiceId: null,
          serviceRecordId: record.id,
          customerId: record.customerId,
          locationId: record.locationId ?? null,
          contentHash,
          contentBase64,
          mimeType: "application/pdf",
        })
        .returning();
      return { document, fileName };
    } catch (err: any) {
      if (err?.code === "23505") {
        const [raceWinner] = await db
          .select()
          .from(documents)
          .where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "SERVICE_REPORT"), eq(documents.serviceRecordId, serviceRecordId)));
        if (raceWinner) {
          return { document: raceWinner, fileName };
        }
      }
      throw err;
    }
  }

  // The collect step's "Preview report": the report of an UNPOSTED ticket,
  // rendered from the dialog's content exactly as a post would store it -
  // the materials in the org's vocabulary, the target pests as the picks plus
  // every row's, the technician resolved as the post resolves them (the
  // body's, else the service's, else the appointment's, name and license from
  // the profile) - and never stored. The body's service type is printed as
  // sent: the post applies it only under its override rule, but the preview
  // writes nothing, so nothing is at stake in showing what was picked.
  async renderServiceReportPreview(input: ServiceReportPreviewInput): Promise<ServiceReportPreviewResult | undefined> {
    const [service] = await db.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.id, input.serviceId)));
    if (!service) {
      return undefined;
    }
    const appointmentId = input.appointmentId || service.appointmentId || null;
    const [appointment] = appointmentId
      ? await db.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.id, appointmentId)))
      : [undefined];
    const vocabulary = await this.readMaterialVocabularyTx(db as any);
    const rows = normalizeProductApplicationInputs(input.productApplications, vocabulary);
    const technicianSnapshot = await this.resolveServiceRecordTechnicianSnapshot(db as any, {
      serviceId: service.id,
      appointmentId: appointment?.id ?? null,
      technicianId: input.technicianId || service.assignedTechnicianId || appointment?.assignedTechnicianId || null,
      technicianName: null,
      technicianLicenseNumber: null,
    });
    const parties = await this.serviceReportPartiesTx(db, {
      customerId: service.customerId,
      locationId: service.locationId,
      serviceTypeId: input.serviceTypeId ?? service.serviceTypeId ?? null,
    });
    const followUpRequired = input.followUpRequired ?? false;
    const context: ServiceReportDocumentContext = {
      serviceDate: serviceReportDay(input.serviceDate),
      preview: true,
      customerName: parties.customerName,
      serviceLocation: parties.serviceLocation,
      serviceTypeName: parties.serviceTypeName,
      technicianName: technicianSnapshot.technicianName,
      technicianLicenseNumber: technicianSnapshot.technicianLicenseNumber,
      targetPests: deriveStoredTargetPests(vocabulary.pests, input.targetPests, rows) ?? [],
      areasServiced: deriveAreasServiced(rows) ?? (input.areasServiced?.trim() || null),
      materials: rows.map((row) => this.serviceReportMaterialLine(row)),
      notes: input.notes?.trim() || null,
      conditionsFound: input.conditionsFound?.trim() || null,
      recommendations: input.recommendations?.trim() || null,
      followUpRequired,
      followUpNotes: followUpRequired ? input.followUpNotes?.trim() || null : null,
      customerSignature: input.customerSignature ?? false,
      // Pass 23 (C3.6): the surcharge as typed, as the post would store it.
      surchargeCents: normalizeSurcharge(input).surchargeCents,
      surchargeLabel: normalizeSurcharge(input).surchargeLabel,
      branding: parties.branding,
    };
    const pdf = await renderServiceReportPdf(context);
    return { pdf, fileName: serviceReportFileName({ serviceDate: input.serviceDate, locationName: parties.locationName }) };
  }

  // ---------------------------------------------------------------------------
  // Statements (PLAN_ROADMAP_V2.md C2.5, Pass 15; B5). The invoice document's
  // pattern: storage assembles the context once - the customer's ledger rows
  // handed to the pure summarizers in shared/statements.ts, the parties
  // resolved by the invoice's own Bill To rule (Pass 11c), the org's
  // branding - and renderStatementPdf turns it into bytes that are stored
  // as one `documents` row of kind STATEMENT with the statement's identity
  // (variant, customer, location, period, who asked). On request only:
  // nothing here runs on a schedule, and a stored statement is never
  // re-rendered - a second request is a second row, byte-identical when the
  // ledger has not moved, so what the office sent can always be reproduced.
  // ---------------------------------------------------------------------------

  private statementInfoOf(row: Omit<Document, "contentBase64">): StatementInfo {
    return {
      id: row.id,
      variant: (row.statementVariant ?? "LOCATION") as StatementVariant,
      customerId: row.customerId ?? "",
      locationId: row.locationId ?? null,
      periodFrom: row.periodFrom ?? null,
      periodTo: row.periodTo ?? row.createdAt.toISOString().slice(0, 10),
      generatedAt: row.createdAt.toISOString(),
      generatedByLabel: row.generatedByLabel ?? null,
      contentHash: row.contentHash,
      mimeType: row.mimeType,
    };
  }

  private readonly statementInfoColumns = {
    id: documents.id,
    orgId: documents.orgId,
    kind: documents.kind,
    invoiceId: documents.invoiceId,
    serviceRecordId: documents.serviceRecordId,
    statementVariant: documents.statementVariant,
    customerId: documents.customerId,
    locationId: documents.locationId,
    periodFrom: documents.periodFrom,
    periodTo: documents.periodTo,
    statementBalanceCents: documents.statementBalanceCents,
    generatedByUserId: documents.generatedByUserId,
    generatedByLabel: documents.generatedByLabel,
    contentHash: documents.contentHash,
    mimeType: documents.mimeType,
    createdAt: documents.createdAt,
  };

  private documentBrandingOf(org: Organization | undefined): InvoiceDocumentBranding {
    return {
      orgName: org?.name ?? "PestFlow",
      logoUrl: org?.logoUrl ?? null,
      primaryColorHex: org?.primaryColorHex ?? null,
      remitToName: org?.remitToName ?? null,
      remitToAddress: org?.remitToAddress ?? null,
      remitToEmail: org?.remitToEmail ?? null,
      remitToPhone: org?.remitToPhone ?? null,
    };
  }

  private customerDisplayName(customer: Customer | undefined): string {
    if (!customer) return "Customer";
    return customer.companyName?.trim() || `${customer.firstName} ${customer.lastName}`.trim() || "Customer";
  }

  // The customer's whole ledger as the summarizers want it: every invoice
  // (with its first line's description as the statement's summary of it),
  // every payment and credit memo, and every application to the customer's
  // invoices - an application is fenced to its invoice's location, so this
  // is also every application of the customer's payments and memos. The
  // summarizer scopes the rows to a location; it does not re-fetch.
  private async statementLedgerForCustomerTx(reader: DbReader, customerId: string): Promise<StatementLedgerInput> {
    const invoiceRows = await reader.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.customerId, customerId)));
    const invoiceIds = invoiceRows.map((invoice) => invoice.id);
    const lineRows = invoiceIds.length
      ? await reader
          .select({ invoiceId: invoiceLineItems.invoiceId, description: invoiceLineItems.description, sortOrder: invoiceLineItems.sortOrder })
          .from(invoiceLineItems)
          .where(and(eq(invoiceLineItems.orgId, this.orgId), inArray(invoiceLineItems.invoiceId, invoiceIds)))
          .orderBy(asc(invoiceLineItems.sortOrder))
      : [];
    const descriptionsByInvoice = new Map<string, string[]>();
    for (const line of lineRows) {
      const list = descriptionsByInvoice.get(line.invoiceId) ?? [];
      list.push(line.description);
      descriptionsByInvoice.set(line.invoiceId, list);
    }
    const paymentRows = await reader.select().from(payments).where(and(eq(payments.orgId, this.orgId), eq(payments.customerId, customerId)));
    const creditRows = await reader.select().from(creditMemos).where(and(eq(creditMemos.orgId, this.orgId), eq(creditMemos.customerId, customerId)));
    // Pass 45: each payment's completed refunds, so a statement can say what
    // a payment was worth at its period's end and print one line per refund.
    const paymentIds = paymentRows.map((payment) => payment.id);
    const refundRows = paymentIds.length
      ? await reader
          .select()
          .from(paymentRefunds)
          .where(and(eq(paymentRefunds.orgId, this.orgId), inArray(paymentRefunds.paymentId, paymentIds), eq(paymentRefunds.status, "COMPLETED")))
      : [];
    const refundsByPayment = new Map<string, Array<{ amountCents: number; refundedAt: Date }>>();
    for (const refund of refundRows) {
      const list = refundsByPayment.get(refund.paymentId) ?? [];
      list.push({ amountCents: refund.amountCents, refundedAt: refund.completedAt ?? refund.createdAt });
      refundsByPayment.set(refund.paymentId, list);
    }
    const paymentApplicationRows = invoiceIds.length
      ? await reader.select().from(paymentApplications).where(and(eq(paymentApplications.orgId, this.orgId), inArray(paymentApplications.invoiceId, invoiceIds)))
      : [];
    const creditApplicationRows = invoiceIds.length
      ? await reader.select().from(creditApplications).where(and(eq(creditApplications.orgId, this.orgId), inArray(creditApplications.invoiceId, invoiceIds)))
      : [];
    return {
      invoices: invoiceRows.map((invoice) => {
        const descriptions = descriptionsByInvoice.get(invoice.id) ?? [];
        return {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerId: invoice.customerId,
          locationId: invoice.locationId ?? null,
          status: invoice.status,
          issuedAt: invoice.issuedAt ?? null,
          totalAmountCents: invoice.totalAmountCents,
          summary: descriptions.length ? `${descriptions[0]}${descriptions.length > 1 ? ` (+${descriptions.length - 1} more)` : ""}` : null,
        };
      }),
      payments: paymentRows.map((payment) => ({
        id: payment.id,
        customerId: payment.customerId,
        locationId: payment.locationId,
        status: payment.status,
        method: payment.method,
        checkNumber: payment.checkNumber ?? null,
        referenceNumber: payment.referenceNumber ?? null,
        amountCents: payment.amountCents,
        receivedAt: payment.receivedAt,
        refundedAt: payment.refundedAt ?? null,
        refunds: refundsByPayment.get(payment.id) ?? [],
      })),
      creditMemos: creditRows.map((memo) => ({
        id: memo.id,
        customerId: memo.customerId,
        locationId: memo.locationId,
        status: memo.status,
        reasonCode: memo.reasonCode,
        amountCents: memo.amountCents,
        issuedAt: memo.issuedAt,
      })),
      applications: [
        ...paymentApplicationRows.map((row) => ({
          id: row.id,
          sourceKind: "payment" as const,
          sourceId: row.paymentId,
          invoiceId: row.invoiceId,
          amountCents: row.amountCents,
          appliedAt: row.appliedAt,
          released: row.released,
        })),
        ...creditApplicationRows.map((row) => ({
          id: row.id,
          sourceKind: "credit_memo" as const,
          sourceId: row.creditMemoId,
          invoiceId: row.invoiceId,
          amountCents: row.amountCents,
          appliedAt: row.appliedAt,
          released: row.released,
        })),
      ],
    };
  }

  // Who the statement is addressed to: the invoice's Bill To rule (Pass
  // 11c) - the billing profile's address, else a location override's own,
  // else the customer's primary location's - resolved now rather than
  // frozen earlier, since a statement is generated on request from the
  // ledger as it stands.
  private async statementBillToTx(reader: DbReader, location: Location): Promise<StatementDocumentParty> {
    const profile = (await this.resolveBillingProfileForLocationTx(reader, location)) ?? null;
    const parties = await this.resolveInvoicePartiesTx(reader, location, profile);
    return { name: parties.billTo.name, address: parties.billTo.address };
  }

  private async storeStatementDocument(input: {
    variant: StatementVariant;
    customerId: string;
    locationId: string | null;
    periodFrom: string | null;
    periodTo: string;
    /** Pass 47: the closing balance the statement prints - what its email states. Null for a letter. */
    balanceCents: number | null;
    context: StatementDocumentContext;
    actor?: AuditActor | null;
  }): Promise<StatementInfo> {
    const pdfBuffer = await renderStatementPdf(input.context);
    const [row] = await db
      .insert(documents)
      .values({
        orgId: this.orgId,
        kind: "STATEMENT",
        invoiceId: null,
        statementVariant: input.variant,
        customerId: input.customerId,
        locationId: input.locationId,
        periodFrom: input.periodFrom,
        periodTo: input.periodTo,
        statementBalanceCents: input.balanceCents,
        generatedByUserId: input.actor?.userId ?? null,
        generatedByLabel: input.actor?.actorLabel ?? null,
        contentHash: createHash("sha256").update(pdfBuffer).digest("hex"),
        contentBase64: pdfBuffer.toString("base64"),
        mimeType: "application/pdf",
      })
      .returning();
    return this.statementInfoOf(row);
  }

  async generateLocationStatement(locationId: string, period: StatementPeriod, actor?: AuditActor | null): Promise<StatementGenerateResult<LocationStatement> | undefined> {
    const location = await this.getLocation(locationId);
    if (!location) {
      return undefined;
    }
    const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, location.customerId)));
    const [org] = await db.select().from(organizations).where(eq(organizations.id, this.orgId));
    const ledger = await this.statementLedgerForCustomerTx(db, location.customerId);
    const data = summarizeLocationStatement(ledger, location.id, period);
    const context: StatementDocumentContext = {
      variant: "LOCATION",
      statementDate: agingAsOf(),
      customerName: this.customerDisplayName(customer),
      billTo: await this.statementBillToTx(db, location),
      location: describeServiceLocation(location),
      statement: data,
      branding: this.documentBrandingOf(org),
    };
    const statement = await this.storeStatementDocument({ variant: "LOCATION", customerId: location.customerId, locationId: location.id, periodFrom: period.from, periodTo: period.to, balanceCents: data.closingBalanceCents, context, actor });
    return { statement, data };
  }

  // Keyed on the CUSTOMER, as the aging rollup is: the canonical Account
  // (accounts, one per customer today) has no screen and no read of its own,
  // and locations.accountId and locations.customerId select the same rows.
  // The customer header is the surface, so the customer is the key.
  async generateAccountStatement(customerId: string, period: StatementPeriod, actor?: AuditActor | null): Promise<StatementGenerateResult<AccountStatement> | undefined> {
    const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, customerId)));
    if (!customer) {
      return undefined;
    }
    const [org] = await db.select().from(organizations).where(eq(organizations.id, this.orgId));
    const customerLocations = await this.getLocations(customerId);
    const ledger = await this.statementLedgerForCustomerTx(db, customerId);
    const data = summarizeAccountStatement(
      ledger,
      customerId,
      customerLocations.map((location) => ({ id: location.id, name: location.name.trim() || null, address: formatLocationAddress(location), isPrimary: !!location.isPrimary })),
      period,
    );
    const customerName = this.customerDisplayName(customer);
    const anchor = customerLocations.find((location) => location.isPrimary) ?? customerLocations[0];
    const primary = anchor ? await this.getPrimaryLocationTx(db, anchor) : undefined;
    const context: StatementDocumentContext = {
      variant: "ACCOUNT",
      statementDate: agingAsOf(),
      customerName,
      billTo: primary ? await this.statementBillToTx(db, primary) : { name: customerName, address: null },
      statement: data,
      branding: this.documentBrandingOf(org),
    };
    const statement = await this.storeStatementDocument({ variant: "ACCOUNT", customerId, locationId: null, periodFrom: period.from, periodTo: period.to, balanceCents: data.closingBalanceCents, context, actor });
    return { statement, data };
  }

  // Refused, not reworded, when the location still owes something (see
  // zeroBalanceLetterRefusal): the office generates a location statement
  // for a balance due. The agreements are listed with their status as they
  // stand - ACTIVE and CANCELLED in the data today; canon §9 also names
  // PAUSED and EXPIRED, which the label helper already knows.
  async generateZeroBalanceLetter(locationId: string, actor?: AuditActor | null): Promise<StatementGenerateResult<ZeroBalanceLetter> | undefined> {
    const location = await this.getLocation(locationId);
    if (!location) {
      return undefined;
    }
    const [customer] = await db.select().from(customers).where(and(eq(customers.orgId, this.orgId), eq(customers.id, location.customerId)));
    const [org] = await db.select().from(organizations).where(eq(organizations.id, this.orgId));
    const ledger = await this.statementLedgerForCustomerTx(db, location.customerId);
    const agreementRows = await this.getAgreementsByLocation(location.id);
    const serviceTypeIds = Array.from(new Set(agreementRows.map((agreement) => agreement.serviceTypeId).filter((id): id is string => !!id)));
    const serviceTypeRows = serviceTypeIds.length
      ? await db.select({ id: serviceTypes.id, name: serviceTypes.name }).from(serviceTypes).where(and(eq(serviceTypes.orgId, this.orgId), inArray(serviceTypes.id, serviceTypeIds)))
      : [];
    const serviceTypeNameById = new Map(serviceTypeRows.map((row) => [row.id, row.name]));
    const agreementsForLetter: ZeroBalanceLetterAgreement[] = agreementRows.map((agreement) => ({
      id: agreement.id,
      agreementName: agreement.agreementName,
      status: agreement.status,
      serviceTypeName: (agreement.serviceTypeId ? serviceTypeNameById.get(agreement.serviceTypeId) : undefined) ?? agreement.serviceTemplateName ?? null,
      startDate: String(agreement.startDate),
      renewalDate: agreement.renewalDate ? String(agreement.renewalDate) : null,
      nextServiceDate: agreement.nextServiceDate ? String(agreement.nextServiceDate) : null,
      cancelledAt: agreement.cancelledAt ? agreement.cancelledAt.toISOString() : null,
      cancellationEffectiveDate: agreement.cancellationEffectiveDate ? String(agreement.cancellationEffectiveDate) : null,
    }));
    const asOf = agingAsOf();
    const data = buildZeroBalanceLetter(ledger, location.id, asOf, agreementsForLetter);
    const refusal = zeroBalanceLetterRefusal(data);
    if (refusal) {
      throw new StatementRefusedError(LOCATION_HAS_BALANCE, refusal, data.openBalanceCents);
    }
    const context: StatementDocumentContext = {
      variant: "ZERO_BALANCE_LETTER",
      statementDate: asOf,
      customerName: this.customerDisplayName(customer),
      billTo: await this.statementBillToTx(db, location),
      location: describeServiceLocation(location),
      letter: data,
      branding: this.documentBrandingOf(org),
    };
    const statement = await this.storeStatementDocument({ variant: "ZERO_BALANCE_LETTER", customerId: location.customerId, locationId: location.id, periodFrom: null, periodTo: asOf, balanceCents: null, context, actor });
    return { statement, data };
  }

  async listStatementsByLocation(locationId: string): Promise<StatementInfo[]> {
    const rows = await db
      .select(this.statementInfoColumns)
      .from(documents)
      .where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "STATEMENT"), eq(documents.locationId, locationId)))
      .orderBy(desc(documents.createdAt));
    return rows.map((row) => this.statementInfoOf(row));
  }

  async listStatementsByCustomer(customerId: string): Promise<StatementInfo[]> {
    const rows = await db
      .select(this.statementInfoColumns)
      .from(documents)
      .where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "STATEMENT"), eq(documents.customerId, customerId)))
      .orderBy(desc(documents.createdAt));
    return rows.map((row) => this.statementInfoOf(row));
  }

  async getStatement(id: string): Promise<StatementInfo | undefined> {
    const [row] = await db
      .select(this.statementInfoColumns)
      .from(documents)
      .where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "STATEMENT"), eq(documents.id, id)));
    return row ? this.statementInfoOf(row) : undefined;
  }

  async getStatementDocument(id: string): Promise<Document | undefined> {
    const [row] = await db.select().from(documents).where(and(eq(documents.orgId, this.orgId), eq(documents.kind, "STATEMENT"), eq(documents.id, id)));
    return row;
  }

  async getCommunications(customerId: string): Promise<Communication[]> {
    return db.select().from(communications).where(and(eq(communications.orgId, this.orgId), eq(communications.customerId, customerId))).orderBy(desc(communications.sentAt));
  }

  async getCommunicationsByLocation(locationId: string): Promise<Communication[]> {
    return db.select().from(communications).where(and(eq(communications.orgId, this.orgId), eq(communications.locationId, locationId))).orderBy(desc(communications.sentAt));
  }

  async getAllCommunications(): Promise<Communication[]> {
    return db.select().from(communications).where(eq(communications.orgId, this.orgId)).orderBy(desc(communications.sentAt));
  }

  async createCommunication(data: InsertCommunication): Promise<Communication> {
    const [comm] = await db.insert(communications).values({ ...data, orgId: this.orgId }).returning();
    return comm;
  }

  async getLocationScopedCounts(locationId: string): Promise<{ contacts: number; appointments: number; agreements: number; services: number; invoices: number; communications: number; opportunities: number }> {
    const [cts, appts, agrs, svcs, invs, comms, opps] = await Promise.all([
      db.select().from(contacts).where(and(eq(contacts.orgId, this.orgId), eq(contacts.locationId, locationId))),
      db.select().from(appointments).where(and(eq(appointments.orgId, this.orgId), eq(appointments.locationId, locationId))),
      db.select().from(agreements).where(and(eq(agreements.orgId, this.orgId), eq(agreements.locationId, locationId))),
      db.select().from(services).where(and(eq(services.orgId, this.orgId), eq(services.locationId, locationId))),
      db.select().from(invoices).where(and(eq(invoices.orgId, this.orgId), eq(invoices.locationId, locationId))),
      db.select().from(communications).where(and(eq(communications.orgId, this.orgId), eq(communications.locationId, locationId))),
      db.select().from(opportunities).where(and(eq(opportunities.orgId, this.orgId), eq(opportunities.locationId, locationId), eq(opportunities.status, "OPEN"))),
    ]);
    return { contacts: cts.length, appointments: appts.length, agreements: agrs.length, services: svcs.length, invoices: invs.length, communications: comms.length, opportunities: opps.length };
  }
}

export function createOrgScopedStorage(orgId: string): IStorage {
  return new DatabaseStorage(orgId);
}

export const userStorage = {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  },

  async createUser(data: InsertUser, orgId: string): Promise<User> {
    const [user] = await db.insert(users).values({ ...data, orgId }).returning();
    return user;
  },
};
