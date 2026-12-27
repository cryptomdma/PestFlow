// Pass 39 (PLAN_ROADMAP_V2.md C5.8; canon §17): the `app_settings` keys the
// Settings page writes, labelled for the "Recent settings changes" list.
// Every settings write records an `app_setting` audit row whose entityId is
// the KEY (shared/audit.ts), so the list needs a name for each; the keys
// themselves stay where their owning modules declare them
// (shared/dispatch-board.ts, shared/material-lists.ts, shared/ticket-reopen.ts,
// shared/invoice-on-finalize.ts, shared/service-report.ts,
// shared/billing-profile-defaults.ts, and the two literals storage.ts has
// carried since Phase 1). An unknown key (a row written before a rename, a
// key added later) is humanized rather than hidden.

export const APP_SETTING_AUDIT_ENTITY_TYPE = "app_setting";

export const APP_SETTING_KEY_LABELS: Record<string, string> = {
  org_time_zone: "Time zone",
  service_time_tracking_mode: "Service time tracking",
  appointment_cancel_reschedule_reasons: "Appointment cancel / reschedule reasons",
  ticket_reopen_reasons: "Ticket reopen reasons",
  material_units: "Material units",
  application_areas: "Application areas",
  invoice_on_finalize: "Invoicing on finalization",
  attach_service_report_to_invoices: "Attach service report to invoices",
  dispatch_view_interval_minutes: "Dispatch board: view interval",
  dispatch_snap_minutes: "Dispatch board: snap interval",
  dispatch_default_start_hour: "Dispatch board: default start hour",
  dispatch_default_end_hour: "Dispatch board: default end hour",
  default_billing_profile_template_id: "Billing defaults: default template",
  returned_check_fee_cents: "Billing defaults: returned-check fee (cents)",
  returned_payment_allow_pending: "Billing defaults: unconfirmed payments can be marked returned",
  email_payment_receipts: "Email: automatic payment receipts",
  email_refund_notices: "Email: automatic refund notices",
  email_receipt_card_on_file: "Email: automatic receipt - a card on file charged by the office",
  email_receipt_auto_charge: "Email: automatic receipt - the nightly auto-charge",
  email_receipt_pay_link: "Email: automatic receipt - a pay link payment",
  email_receipt_process_card: "Email: automatic receipt - Process card",
  email_receipt_office_invoice: "Email: automatic receipt - cash, check or other recorded against an invoice",
  email_receipt_visit: "Email: automatic receipt - cash, check or other collected at a visit",
  email_receipt_on_account: "Email: automatic receipt - cash, check or other put straight on the account",
  email_refund_notice_recipient: "Email: who an automatic refund notice goes to (bill_to, typed, both)",
  email_invoice_wording_subject: "Email: the invoice email's subject",
  email_invoice_wording_greeting: "Email: the invoice email's greeting",
  email_invoice_wording_opening: "Email: the invoice email's opening paragraph",
  email_invoice_wording_closing: "Email: the invoice email's closing paragraph",
  email_office_copy_addresses: "Email: the office's copy - addresses",
  email_office_copy_invoice: "Email: copy the office on an invoice sent by itself",
  email_office_copy_invoice_bulk: "Email: copy the office on invoices sent together",
  email_office_copy_statement: "Email: copy the office on a statement",
  email_office_copy_service_report: "Email: copy the office on a service report",
  email_office_copy_receipt: "Email: copy the office on a payment receipt",
  email_office_copy_refund_notice: "Email: copy the office on a refund notice",
  email_office_copy_return_notice: "Email: copy the office on a returned-payment notice",
  email_office_copy_decline_notice: "Email: copy the office on a decline notice",
  email_charge_decline_notices: "Email: decline notices for automatic charges",
  email_nightly_invoices: "Email: the nightly billing run's invoices",
  email_nightly_invoices_start_date: "Email: the nightly send starts with invoices issued on",
  auto_charge_nightly: "Payments: charge cards on file automatically each night",
  auto_charge_start_date: "Payments: automatic charges start with invoices issued on",
  auto_charge_max_cents: "Payments: largest automatic charge (cents)",
  auto_charge_process_card_authorizes: "Payments: a card saved through Process card is authorized for automatic charges",
};

/** "Invoicing on finalization" for a known key; "Some new key" for one this list does not know. */
export function describeAppSettingKey(key: string): string {
  const known = APP_SETTING_KEY_LABELS[key];
  if (known) return known;
  const spaced = key.replace(/_/g, " ").trim();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key;
}
