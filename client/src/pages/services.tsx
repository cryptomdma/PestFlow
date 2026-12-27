import { useAuth, useCan } from "@/hooks/use-auth";
import { canOpenPage } from "@/lib/page-access";
import { PERMISSIONS } from "@shared/permissions";
import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Plus,
  Search,
  ClipboardList,
  CheckCircle,
  Beaker,
  AlertTriangle,
  MapPin,
} from "lucide-react";
import { Link } from "wouter";
import { describeCustomerLabel, describeLocationLabel } from "@shared/customer-label";
import { customerPath, locationPath } from "@/lib/customer-links";
import { describeTicketLifecycle, isTicketFinalized } from "@shared/ticket-status";
import { formatApplicationAreas, formatTargetPests } from "@shared/material-lists";
import type { Appointment, Customer, Service, ServiceRecord, ProductApplication, ServiceType, Location, Technician } from "@shared/schema";

function toDateTimeLocalValue(value?: string | Date | null) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return `${value}T12:00`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function serviceSummary(service: Service, serviceTypes?: ServiceType[]) {
  const serviceType = serviceTypes?.find((item) => item.id === service.serviceTypeId);
  const dueDate = service.dueDate ? ` · due ${new Date(`${service.dueDate}T00:00:00`).toLocaleDateString()}` : "";
  return `${serviceType?.name || "Service"} · ${service.status}${dueDate}`;
}

function ProductApplicationForm({
  products,
  setProducts,
}: {
  products: Array<{
    productName: string;
    epaRegNumber: string;
    dilutionRate: string;
    amountApplied: string;
    applicationMethod: string;
    device: string;
    applicationArea: string;
  }>;
  setProducts: (p: typeof products) => void;
}) {
  const addProduct = () => {
    setProducts([
      ...products,
      { productName: "", epaRegNumber: "", dilutionRate: "", amountApplied: "", applicationMethod: "", device: "", applicationArea: "" },
    ]);
  };

  const updateProduct = (idx: number, field: string, value: string) => {
    const updated = [...products];
    (updated[idx] as any)[field] = value;
    setProducts(updated);
  };

  const removeProduct = (idx: number) => {
    setProducts(products.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-semibold">Products Applied</Label>
        <Button type="button" variant="outline" size="sm" onClick={addProduct} data-testid="button-add-product">
          <Plus className="h-3 w-3 mr-1" /> Add Product
        </Button>
      </div>
      {products.map((p, idx) => (
        <Card key={idx} className="relative">
          <CardContent className="p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Product {idx + 1}</span>
              <Button type="button" variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => removeProduct(idx)}>Remove</Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label className="text-xs">Product Name *</Label><Input data-testid={`input-product-name-${idx}`} value={p.productName} onChange={(e) => updateProduct(idx, "productName", e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">EPA Reg #</Label><Input data-testid={`input-epa-${idx}`} value={p.epaRegNumber} onChange={(e) => updateProduct(idx, "epaRegNumber", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1"><Label className="text-xs">Dilution Rate</Label><Input value={p.dilutionRate} onChange={(e) => updateProduct(idx, "dilutionRate", e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Amount Applied</Label><Input value={p.amountApplied} onChange={(e) => updateProduct(idx, "amountApplied", e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Method</Label><Input value={p.applicationMethod} onChange={(e) => updateProduct(idx, "applicationMethod", e.target.value)} /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1"><Label className="text-xs">Device</Label><Input value={p.device} onChange={(e) => updateProduct(idx, "device", e.target.value)} /></div>
              <div className="space-y-1"><Label className="text-xs">Application Area</Label><Input value={p.applicationArea} onChange={(e) => updateProduct(idx, "applicationArea", e.target.value)} /></div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function ServiceRecordForm({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const { data: customers } = useQuery<Customer[]>({ queryKey: ["/api/customers"] });
  const { data: serviceTypes } = useQuery<ServiceType[]>({ queryKey: ["/api/service-types"] });
  const { data: allLocations } = useQuery<Location[]>({ queryKey: ["/api/all-locations"] });
  const { data: technicians } = useQuery<Technician[]>({ queryKey: ["/api/technicians?includeInactive=true"] });

  const [form, setForm] = useState({
    customerId: "",
    locationId: "",
    serviceId: "",
    appointmentId: "",
    serviceTypeId: "",
    serviceDate: toDateTimeLocalValue(new Date()),
    technicianId: "",
    technicianName: "",
    technicianLicenseNumber: "",
    notes: "",
    targetPests: "",
    areasServiced: "",
    conditionsFound: "",
    recommendations: "",
    customerSignature: false,
    confirmed: false,
  });

  const [products, setProducts] = useState<Array<{
    productName: string; epaRegNumber: string; dilutionRate: string;
    amountApplied: string; applicationMethod: string; device: string; applicationArea: string;
  }>>([]);
  const { data: locationServices } = useQuery<Service[]>({
    queryKey: ["/api/services/by-location", form.locationId],
    enabled: !!form.locationId,
  });
  const { data: locationAppointments } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments/by-location", form.locationId],
    enabled: !!form.locationId,
  });

  const customerLocations = allLocations?.filter((l) => l.customerId === form.customerId) || [];
  const selectedTechnician = technicians?.find((technician) => technician.id === form.technicianId) ?? null;
  const appointmentById = new Map((locationAppointments ?? []).map((appointment) => [appointment.id, appointment]));

  const mutation = useMutation({
    mutationFn: async (data: typeof form) => {
      const res = await apiRequest("POST", "/api/service-records", {
        ...data,
        serviceDate: new Date(data.serviceDate).toISOString(),
        targetPests: data.targetPests ? data.targetPests.split(",").map((s) => s.trim()) : [],
        locationId: data.locationId || null,
        serviceId: data.serviceId || null,
        serviceTypeId: data.serviceTypeId || null,
        technicianId: data.technicianId || null,
        technicianName: data.technicianName || null,
        technicianLicenseNumber: data.technicianLicenseNumber || null,
        notes: data.notes || null,
        appointmentId: data.appointmentId || null,
      });
      const record = await res.json();

      for (const product of products) {
        if (product.productName) {
          // Pass 21 (C3.4b): the row's area travels as applicationAreas - the
          // single applicationLocation column is gone. Still free text here
          // (the one surface left with a freeform area field).
          const { applicationArea, ...rest } = product;
          await apiRequest("POST", "/api/product-applications", {
            serviceRecordId: record.id,
            ...rest,
            applicationAreas: applicationArea.trim() ? [applicationArea.trim()] : null,
          });
        }
      }

      return record;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/service-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/service-records/by-location", form.locationId] });
      queryClient.invalidateQueries({ queryKey: ["/api/services/by-location", form.locationId] });
      toast({ title: "Service record created" });
      onClose();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(form); }} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
      <div className="space-y-1.5">
        <Label>Customer *</Label>
        <Select value={form.customerId} onValueChange={(v) => setForm((p) => ({ ...p, customerId: v, locationId: "", serviceId: "", appointmentId: "" }))}>
          <SelectTrigger data-testid="select-sr-customer"><SelectValue placeholder="Select customer" /></SelectTrigger>
          <SelectContent>{customers?.map((c) => <SelectItem key={c.id} value={c.id}>{c.firstName} {c.lastName}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {customerLocations.length > 0 && (
        <div className="space-y-1.5">
          <Label>Location</Label>
          <Select value={form.locationId} onValueChange={(v) => setForm((p) => ({ ...p, locationId: v, serviceId: "", appointmentId: "" }))}>
            <SelectTrigger><SelectValue placeholder="Select location" /></SelectTrigger>
            <SelectContent>{customerLocations.map((l) => <SelectItem key={l.id} value={l.id}>{l.name} - {l.address}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      {form.locationId && (
        <div className="space-y-1.5">
          <Label>Service *</Label>
          <Select
            value={form.serviceId}
            onValueChange={(value) => {
              const service = locationServices?.find((item) => item.id === value);
              const appointment = service?.appointmentId ? appointmentById.get(service.appointmentId) : null;
              const technician = technicians?.find((item) => item.id === (appointment?.assignedTechnicianId || service?.assignedTechnicianId || ""));
              setForm((p) => ({
                ...p,
                serviceId: value,
                appointmentId: service?.appointmentId || "",
                serviceTypeId: service?.serviceTypeId || p.serviceTypeId,
                serviceDate: toDateTimeLocalValue(appointment?.scheduledDate || service?.dueDate || p.serviceDate),
                technicianId: appointment?.assignedTechnicianId || service?.assignedTechnicianId || p.technicianId,
                technicianName: technician?.displayName || p.technicianName,
                technicianLicenseNumber: technician?.licenseId || p.technicianLicenseNumber,
              }));
            }}
          >
            <SelectTrigger data-testid="select-sr-service"><SelectValue placeholder="Select the completed service" /></SelectTrigger>
            <SelectContent>
              {(locationServices ?? []).map((service) => (
                <SelectItem key={service.id} value={service.id}>{serviceSummary(service, serviceTypes)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Service records are compliance records for a specific service. Pick the service being completed.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Service Type</Label>
          <Select value={form.serviceTypeId} onValueChange={(v) => setForm((p) => ({ ...p, serviceTypeId: v }))}>
            <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
            <SelectContent>{serviceTypes?.map((st) => <SelectItem key={st.id} value={st.id}>{st.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Service Date *</Label>
          <Input type="datetime-local" data-testid="input-service-date" value={form.serviceDate} onChange={(e) => setForm((p) => ({ ...p, serviceDate: e.target.value }))} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Technician</Label>
          <Select
            value={form.technicianId}
            onValueChange={(value) => {
              const technician = technicians?.find((item) => item.id === value);
              setForm((p) => ({
                ...p,
                technicianId: value,
                technicianName: technician?.displayName || "",
                technicianLicenseNumber: technician?.licenseId || "",
              }));
            }}
          >
            <SelectTrigger><SelectValue placeholder="Select technician" /></SelectTrigger>
            <SelectContent>{technicians?.map((technician) => <SelectItem key={technician.id} value={technician.id}>{technician.displayName}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label>Technician License #</Label><Input value={form.technicianLicenseNumber} onChange={(e) => setForm((p) => ({ ...p, technicianLicenseNumber: e.target.value }))} placeholder={selectedTechnician?.licenseId || ""} /></div>
      </div>
      <div className="space-y-1.5"><Label>Technician Name Snapshot</Label><Input data-testid="input-technician" value={form.technicianName} onChange={(e) => setForm((p) => ({ ...p, technicianName: e.target.value }))} /></div>
      <div className="space-y-1.5"><Label>Completion Notes</Label><Textarea value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} className="resize-none" /></div>
      <div className="space-y-1.5"><Label>Target Pests (comma-separated)</Label><Input value={form.targetPests} onChange={(e) => setForm((p) => ({ ...p, targetPests: e.target.value }))} placeholder="e.g., Ants, Roaches, Spiders" /></div>
      <div className="space-y-1.5"><Label>Areas Serviced</Label><Input value={form.areasServiced} onChange={(e) => setForm((p) => ({ ...p, areasServiced: e.target.value }))} /></div>
      <div className="space-y-1.5"><Label>Conditions Found</Label><Textarea value={form.conditionsFound} onChange={(e) => setForm((p) => ({ ...p, conditionsFound: e.target.value }))} className="resize-none" /></div>
      <div className="space-y-1.5"><Label>Recommendations</Label><Textarea value={form.recommendations} onChange={(e) => setForm((p) => ({ ...p, recommendations: e.target.value }))} className="resize-none" /></div>

      <ProductApplicationForm products={products} setProducts={setProducts} />

      <div className="flex items-center gap-4 pt-2">
        <div className="flex items-center gap-2">
          <Checkbox id="signature" checked={form.customerSignature} onCheckedChange={(c) => setForm((p) => ({ ...p, customerSignature: !!c }))} />
          <Label htmlFor="signature" className="text-sm">Customer Signature</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="confirmed" checked={form.confirmed} onCheckedChange={(c) => setForm((p) => ({ ...p, confirmed: !!c }))} />
          <Label htmlFor="confirmed" className="text-sm">Confirmed</Label>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={mutation.isPending || !form.customerId || !form.locationId || !form.serviceId} data-testid="button-save-service-record">
          {mutation.isPending ? "Saving..." : "Save Record"}
        </Button>
      </div>
    </form>
  );
}

export default function Services() {
  const canPostTicket = useCan(PERMISSIONS.POST_SERVICE_TICKET);
  const { user } = useAuth();
  const canReviewTickets = canOpenPage(user?.role, "/service-ticket-review");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: services, isLoading } = useQuery<ServiceRecord[]>({ queryKey: ["/api/service-records"] });
  const { data: customers } = useQuery<Customer[]>({ queryKey: ["/api/customers"] });
  // Pass 36 (C5.4; B23): the page showed no location at all - each card now names its location
  // and links to it (the same read ServiceRecordForm already uses), and the search covers it.
  const { data: locations } = useQuery<Location[]>({ queryKey: ["/api/all-locations"] });
  const { data: productApps } = useQuery<ProductApplication[]>({ queryKey: ["/api/product-applications"] });
  const locationById = useMemo(() => new Map((locations ?? []).map((location) => [location.id, location])), [locations]);

  // D9 (Pass 16): the "Confirm" that lived here (PATCH { confirmed: true })
  // was the pre-Phase-1 completion - it marked a Service COMPLETED with no
  // finalization, no invoicing moment and no audit row. Finalization is the
  // one completion event, so each card now reads the ticket's real lifecycle
  // and opens it on Service Ticket Review, where Finalize / Reopen live.

  const filtered = services?.filter((s) => {
    const cust = customers?.find((c) => c.id === s.customerId);
    const location = s.locationId ? locationById.get(s.locationId) : undefined;
    const text = `${cust?.firstName || ""} ${cust?.lastName || ""} ${cust?.companyName || ""} ${location?.name || ""} ${location?.address || ""} ${s.technicianName || ""} ${s.areasServiced || ""}`.toLowerCase();
    return text.includes(search.toLowerCase());
  }) || [];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-page-title">Service History</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Complete service records with compliance documentation</p>
        </div>
        {canPostTicket ? (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-new-service-record">
              <Plus className="h-4 w-4 mr-2" />
              New Service Record
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>New Service Record</DialogTitle></DialogHeader>
            <ServiceRecordForm onClose={() => setDialogOpen(false)} />
          </DialogContent>
        </Dialog>
        ) : null}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Search service records..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" data-testid="input-search-services" />
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <ClipboardList className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold mb-1">No service records</h3>
            <p className="text-sm text-muted-foreground mb-4">Document your first service</p>
            {canPostTicket ? <Button onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4 mr-2" /> New Service Record</Button> : null}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered
            .sort((a, b) => new Date(b.serviceDate).getTime() - new Date(a.serviceDate).getTime())
            .map((svc) => {
              const cust = customers?.find((c) => c.id === svc.customerId);
              const location = svc.locationId ? locationById.get(svc.locationId) : undefined;
              const apps = productApps?.filter((p) => p.serviceRecordId === svc.id) || [];
              return (
                <Card key={svc.id} data-testid={`card-service-${svc.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Pass 36 (C5.4; B23): the customer (the company name counts now - the old span
                              printed the person's name only) and, below, the location are links. */}
                          <Link href={customerPath(svc.customerId)} className="font-semibold text-sm hover:underline" data-testid={`link-service-customer-${svc.id}`}>{describeCustomerLabel(cust, location, "Unknown")}</Link>
                          <Badge variant="secondary" className="text-xs">
                            {new Date(svc.serviceDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </Badge>
                          {isTicketFinalized(svc) ? (
                            <Badge variant="secondary" className="text-xs bg-primary/10 text-primary">
                              <CheckCircle className="h-3 w-3 mr-1" /> {describeTicketLifecycle(svc)}
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs bg-chart-3/10 text-chart-3">
                              <AlertTriangle className="h-3 w-3 mr-1" /> {describeTicketLifecycle(svc)}
                            </Badge>
                          )}
                        </div>
                        {location ? (
                          <Link href={locationPath(svc.customerId, location.id)} className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline" data-testid={`link-service-location-${svc.id}`}>
                            <MapPin className="h-3 w-3" />
                            {describeLocationLabel(location)}{location.city ? `, ${location.city}` : ""}
                          </Link>
                        ) : (
                          <p className="mt-1 text-xs text-muted-foreground" data-testid={`text-service-no-location-${svc.id}`}>{svc.locationId ? "Location unavailable" : "No location on this record"}</p>
                        )}
                        <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
                          {svc.technicianName && <p>Technician: {svc.technicianName}</p>}
                          {svc.areasServiced && <p>Areas: {svc.areasServiced}</p>}
                          {svc.targetPests && svc.targetPests.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap mt-1">
                              <span>Pests:</span>
                              {svc.targetPests.map((pest, i) => (
                                <Badge key={i} variant="outline" className="text-xs">{pest}</Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        {apps.length > 0 && (
                          <div className="mt-3 space-y-1.5">
                            <p className="text-xs font-semibold flex items-center gap-1"><Beaker className="h-3 w-3" /> Products Applied:</p>
                            {apps.map((app) => (
                              <div key={app.id} className="text-xs text-muted-foreground bg-muted/50 rounded-md p-2">
                                <span className="font-medium text-foreground">{app.productName}</span>
                                {app.epaRegNumber && <span> | EPA: {app.epaRegNumber}</span>}
                                {app.dilutionRate && <span> | Rate: {app.dilutionRate}</span>}
                                {app.amountApplied && <span> | Amt: {app.amountApplied}</span>}
                                {app.device && <span> | Device: {app.device}</span>}
                                {formatApplicationAreas(app) && <span> | Areas: {formatApplicationAreas(app)}</span>}
                                {formatTargetPests(app) && <span> | Pests: {formatTargetPests(app)}</span>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {canReviewTickets ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/service-ticket-review?recordId=${encodeURIComponent(svc.id)}`} data-testid={`link-review-ticket-${svc.id}`}>
                          <ClipboardList className="h-3 w-3 mr-1" /> {isTicketFinalized(svc) ? "Open ticket" : "Review ticket"}
                        </Link>
                      </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}
    </div>
  );
}
