import { useQuery } from "@tanstack/react-query";
import { useCan } from "@/hooks/use-auth";
import { formatCents } from "@shared/money";
import { PERMISSIONS } from "@shared/permissions";
import type { ReturnedPaymentAlert } from "@shared/returned-payments";

// Pass 49 (PLAN_ROADMAP_V2.md C6.5): the returned payments whose follow-up is
// open - the sidebar's count, the Payments screen's list, the customer's
// header chip and the Opportunities tab's flag all read this. The key starts
// with /api/payments, so invalidateInvoiceViews refreshes it.
export function useReturnedPaymentAlerts(customerId?: string) {
  const canViewBilling = useCan(PERMISSIONS.VIEW_BILLING);
  return useQuery<ReturnedPaymentAlert[]>({
    queryKey: [`/api/payments/returned${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ""}`],
    // Somebody else in the office may have raised or settled one.
    refetchInterval: 5 * 60 * 1000,
    enabled: canViewBilling,
  });
}

/** Pass 51b (6d): declined automatic charges whose follow-up is open. The key starts with /api/payments too. */
export function useDeclinedChargeAlertCount(): number {
  const canViewBilling = useCan(PERMISSIONS.VIEW_BILLING);
  const { data } = useQuery<{ count: number }>({ queryKey: ["/api/payments/declined-alerts"], refetchInterval: 5 * 60 * 1000, enabled: canViewBilling });
  return data?.count ?? 0;
}

/** A UTC day key as a calendar date, without the viewer's zone shifting it. */
export function formatDayKey(key: string) {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "Returned check #1234 $150.00". */
export function describeReturnedAlert(alert: Pick<ReturnedPaymentAlert, "method" | "checkNumber" | "referenceNumber" | "amountCents">) {
  const number = alert.checkNumber ?? alert.referenceNumber;
  return `Returned ${alert.method === "CHECK" ? "check" : "payment"}${number ? ` #${number}` : ""} ${formatCents(alert.amountCents)}`;
}
