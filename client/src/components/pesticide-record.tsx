import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TICKET_PERSON_ROLES, TICKET_PERSON_ROLE_LABELS, missingFromPesticideRecord, type TicketPerson, type TicketPersonInput, type TicketPersonRole } from "@shared/pesticide-record";
import type { Organization, Technician } from "@shared/schema";

export function useBusinessLicenseNumber(): string | null | undefined {
  const { data } = useQuery<Organization>({ queryKey: ["/api/organization"] });
  return data ? data.businessLicenseNumber : undefined;
}

/** What the ticket does not have for the state record (Pass 62, C3.9). It informs; nothing is blocked, and an empty list is not a verdict. */
export function PesticideRecordGaps({ input }: { input: Parameters<typeof missingFromPesticideRecord>[0] }) {
  const missing = missingFromPesticideRecord(input);
  if (!missing.length) return null;
  return (
    <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200" data-testid="text-pesticide-record-gaps">
      Not on this record yet: {missing.join("; ")}.
    </p>
  );
}

/** Everybody on the job beside the ticket's technician: filled from the visit's support crew, changed here. */
export function TicketPeopleEditor({ people, onChange, technicians, technicianId, recorded }: {
  people: TicketPersonInput[];
  onChange: (people: TicketPersonInput[]) => void;
  technicians: Technician[];
  technicianId: string;
  /** Those the ticket already names, whose name and license stay as copied. */
  recorded: TicketPerson[];
}) {
  const describe = (id: string) => {
    const kept = recorded.find((person) => person.technicianId === id);
    const profile = technicians.find((technician) => technician.id === id);
    return { name: kept?.name ?? profile?.displayName ?? "Unknown technician", license: kept?.licenseNumber ?? profile?.licenseId ?? null };
  };
  const available = technicians.filter((technician) => technician.id !== technicianId && !people.some((person) => person.technicianId === technician.id));
  return (
    <div className="space-y-2 rounded-md border p-3" data-testid="block-ticket-people">
      <Label className="text-xs font-normal uppercase tracking-wide text-muted-foreground">Also on this job</Label>
      {people.map((person) => {
        const who = describe(person.technicianId);
        return (
          <div key={person.technicianId} className="flex flex-wrap items-center gap-2" data-testid={`row-ticket-person-${person.technicianId}`}>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{who.name}</p>
              <p className="text-xs text-muted-foreground">{who.license ? `License #${who.license}` : "No license on file"}</p>
            </div>
            <Select value={person.role} onValueChange={(role) => onChange(people.map((other) => (other === person ? { ...other, role: role as TicketPersonRole } : other)))}>
              <SelectTrigger className="w-36" aria-label={`What ${who.name} did`}><SelectValue /></SelectTrigger>
              <SelectContent>{TICKET_PERSON_ROLES.map((role) => <SelectItem key={role} value={role}>{TICKET_PERSON_ROLE_LABELS[role]}</SelectItem>)}</SelectContent>
            </Select>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${who.name}`} onClick={() => onChange(people.filter((other) => other !== person))}><X className="h-4 w-4" /></Button>
          </div>
        );
      })}
      {available.length ? (
        <Select value="" onValueChange={(id) => id && onChange([...people, { technicianId: id, role: "APPLIED" }])}>
          <SelectTrigger data-testid="select-add-ticket-person"><SelectValue placeholder="Add someone who applied, supervised or trained" /></SelectTrigger>
          <SelectContent>{available.map((technician) => <SelectItem key={technician.id} value={technician.id}>{technician.displayName}</SelectItem>)}</SelectContent>
        </Select>
      ) : people.length ? null : <p className="text-sm text-muted-foreground">Nobody else to add.</p>}
    </div>
  );
}
