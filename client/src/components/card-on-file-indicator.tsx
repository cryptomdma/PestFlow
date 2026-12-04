import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/hooks/use-auth";
import { getApiErrorMessage } from "@/lib/queryClient";
import { can, PERMISSIONS } from "@shared/permissions";
import { describeCardBrand, describeStoredPaymentMethodShort, formatCardExpiry, isPaymentMethodExpired } from "@shared/payment-methods";
import type { LocationCardOnFile, LocationCardOnFileDetails } from "@shared/payment-charges";
import { CreditCard } from "lucide-react";

// Pass 41 (PLAN_ROADMAP_V2.md C6.2a; B18): the "card on file" icon on the
// service ticket's header, the dispatch sheet and the technician's
// Appointment Details. Everyone sees whether the location has a card to
// charge and its brand ("Visa on file" / "No card on file") - one open read
// that answers nothing else. The card itself - last four, expiry, nickname,
// cardholder - sits behind a click, fetched only when opened, and only for a
// role holding View card on file (every built-in profile by default; the
// office removes it from a profile in Settings -> Roles). Without it the icon
// is plain text, not a button.
//
// The card is the one the location's invoices would charge: its billing
// profile's card, else the account's default.

export function CardOnFileIndicator({ locationId, idPrefix }: { locationId: string | null | undefined; idPrefix: string }) {
  const { user } = useAuth();
  const canViewCard = can(user?.role ?? "", PERMISSIONS.VIEW_CARD_ON_FILE);
  const [open, setOpen] = useState(false);

  const { data: summary } = useQuery<LocationCardOnFile>({
    queryKey: ["/api/locations", locationId ?? "", "card-on-file"],
    enabled: !!locationId,
  });
  const { data: details, isLoading: detailsLoading, isError: detailsError, error: detailsFailure } = useQuery<LocationCardOnFileDetails>({
    queryKey: ["/api/locations", locationId ?? "", "card-on-file", "details"],
    enabled: !!locationId && open && canViewCard && !!summary?.hasCard,
  });

  if (!locationId || !summary) {
    return null;
  }

  const label = summary.hasCard ? `${summary.brand ? describeCardBrand(summary.brand) : summary.type === "ach" ? "Bank account" : "Card"} on file` : "No card on file";
  const content = (
    <>
      <CreditCard className="h-3.5 w-3.5" />
      <span>{label}</span>
    </>
  );

  if (!summary.hasCard || !canViewCard) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs ${summary.hasCard ? "text-foreground" : "text-muted-foreground"}`}
        title={summary.hasCard ? "Your role cannot open the card's details" : undefined}
        data-testid={`${idPrefix}-card-on-file`}
      >
        {content}
      </span>
    );
  }

  const card = details?.card ?? null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded text-xs underline decoration-dotted underline-offset-2 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title="Show the card on file"
          data-testid={`${idPrefix}-card-on-file`}
        >
          {content}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 space-y-1 p-3 text-sm" data-testid={`${idPrefix}-card-on-file-details`}>
        {detailsLoading ? (
          <p className="text-muted-foreground">Loading...</p>
        ) : detailsError ? (
          <p className="text-destructive">{getApiErrorMessage(detailsFailure as Error)}</p>
        ) : !card ? (
          <p className="text-muted-foreground">No card on file.</p>
        ) : (
          <>
            <p className="font-medium">{describeStoredPaymentMethodShort(card)}</p>
            {card.nickname ? <p className="text-muted-foreground">{card.nickname}</p> : null}
            {card.cardholderName ? <p className="text-muted-foreground">{card.cardholderName}</p> : null}
            {formatCardExpiry(card.expMonth, card.expYear) ? <p className="text-muted-foreground">Expires {formatCardExpiry(card.expMonth, card.expYear)}</p> : null}
            <div className="flex flex-wrap gap-1 pt-1">
              {isPaymentMethodExpired(card) ? <Badge variant="destructive" className="text-xs">Expired</Badge> : null}
              {!card.livemode ? <Badge variant="outline" className="text-xs">Test mode</Badge> : null}
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
