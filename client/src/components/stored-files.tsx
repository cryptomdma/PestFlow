import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FileText, Upload } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useCan } from "@/hooks/use-auth";
import { ApiError, apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { PERMISSIONS, describePermissionHolders } from "@shared/permissions";
import { ORGANIZATION_FILE_KINDS, STORED_FILE_KIND_LABELS, describeFileSize, type StoredFileInfo, type StoredFileKind } from "@shared/stored-files";

// Files people add (Pass 65, C3.11a; shared/stored-files.ts): the location's graphs and photos, a product's label, the
// state's two documents.

const LONGEST_SIDE = 2400;

/** A phone's photo as a JPEG of a size worth printing, upright. Anything the browser can't draw goes as it is, and the server says what is wrong with it. */
async function readyToSend(file: File): Promise<{ body: Blob; name: string }> {
  if (!file.type.startsWith("image/")) return { body: file, name: file.name };
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return jpeg ? { body: jpeg, name: file.name.replace(/\.[^.]*$/, "") + ".jpg" } : { body: file, name: file.name };
  } catch {
    return { body: file, name: file.name };
  }
}

async function sendFile(url: string, file: File): Promise<StoredFileInfo> {
  const { body, name } = await readyToSend(file);
  const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}fileName=${encodeURIComponent(name)}`, {
    method: "POST",
    headers: { "Content-Type": body.type || "application/octet-stream" },
    body,
    credentials: "include",
  });
  if (!response.ok) {
    const text = (await response.text()) || response.statusText;
    let parsed: unknown = null;
    try { parsed = JSON.parse(text); } catch { /* the text stands */ }
    throw new ApiError(response.status, parsed, text);
  }
  return response.json();
}

export function AddFileButton({ url, label, invalidate, onAdded, disabled, title, variant = "outline", testId }: {
  url: string;
  label: string;
  invalidate: string;
  onAdded?: (file: StoredFileInfo) => void;
  disabled?: boolean;
  title?: string;
  variant?: "outline" | "default" | "ghost";
  testId: string;
}) {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const add = useMutation({
    mutationFn: (file: File) => sendFile(url, file),
    onSuccess: (file) => {
      queryClient.invalidateQueries({ queryKey: [invalidate] });
      toast({ title: `${STORED_FILE_KIND_LABELS[file.kind]} saved` });
      onAdded?.(file);
    },
    onError: (error) => toast({ title: "Not saved", description: getApiErrorMessage(error), variant: "destructive" }),
  });
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        data-testid={`${testId}-input`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) add.mutate(file);
        }}
      />
      <Button type="button" size="sm" variant={variant} disabled={disabled || add.isPending} title={title} onClick={() => input.current?.click()} data-testid={testId}>
        <Upload className="mr-1 h-3 w-3" /> {add.isPending ? "Saving..." : label}
      </Button>
    </>
  );
}

const fileUrl = (file: StoredFileInfo) => `/api/files/${file.id}`;

function FileLine({ file }: { file: StoredFileInfo }) {
  const parts = [file.pageCount ? `${file.pageCount} page${file.pageCount === 1 ? "" : "s"}` : null, describeFileSize(file.sizeBytes), new Date(file.createdAt).toLocaleDateString(), file.uploadedByLabel];
  return <p className="text-xs text-muted-foreground">{parts.filter(Boolean).join(" · ")}</p>;
}

/** The location's Documents tab: its graphs and photos. */
export function LocationFilesPanel({ locationId }: { locationId: string }) {
  const { toast } = useToast();
  const key = `/api/locations/${locationId}/files`;
  const canAdd = useCan(PERMISSIONS.PREPARE_DISCLOSURES);
  const { data: files, isLoading } = useQuery<StoredFileInfo[]>({ queryKey: [key], enabled: !!locationId });
  const [removing, setRemoving] = useState<StoredFileInfo | null>(null);
  const remove = useMutation({
    mutationFn: (file: StoredFileInfo) => apiRequest("POST", `/api/files/${file.id}/remove`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: [key] }); setRemoving(null); },
    onError: (error) => toast({ title: "Not removed", description: getApiErrorMessage(error), variant: "destructive" }),
  });
  const why = canAdd ? undefined : `Adding files needs ${describePermissionHolders(PERMISSIONS.PREPARE_DISCLOSURES)} (Graphs and termite disclosures)`;
  return (
    <Card data-testid="card-location-files">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base font-semibold">Graphs and photos</CardTitle>
        <div className="flex gap-2">
          <AddFileButton url={`${key}?kind=LOCATION_DIAGRAM`} label="Add graph" invalidate={key} disabled={!canAdd} title={why} testId="button-add-graph" />
          <AddFileButton url={`${key}?kind=LOCATION_PHOTO`} label="Add photo" invalidate={key} disabled={!canAdd} title={why} testId="button-add-photo" />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-24" /> : !files?.length ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No graph or photo for this location yet. Take a picture of a hand-drawn graph, or add a PDF.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {files.map((file) => (
              <div key={file.id} className="flex gap-3 rounded-md bg-muted/50 p-3" data-testid={`card-file-${file.id}`}>
                <a href={fileUrl(file)} target="_blank" rel="noreferrer" className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded border bg-background">
                  {file.mimeType === "application/pdf" ? <FileText className="h-8 w-8 text-muted-foreground" /> : <img src={fileUrl(file)} alt={file.fileName} className="h-full w-full object-cover" loading="lazy" />}
                </a>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{STORED_FILE_KIND_LABELS[file.kind]}</p>
                  <p className="truncate text-xs" title={file.fileName}>{file.fileName}</p>
                  <FileLine file={file} />
                  {canAdd ? <Button type="button" variant="ghost" size="sm" className="h-auto p-0 text-xs text-muted-foreground" onClick={() => setRemoving(file)} data-testid={`button-remove-file-${file.id}`}>Remove</Button> : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      <AlertDialog open={!!removing} onOpenChange={(open) => { if (!open) setRemoving(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.fileName}?</AlertDialogTitle>
            <AlertDialogDescription>It leaves this list. Anything already printed with it stays as it was.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); if (removing) remove.mutate(removing); }} data-testid="button-confirm-remove-file">Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

/** Beside Edit on a material product: its label, opened or replaced. */
export function ProductLabelControl({ productId, label, canManage }: { productId: string; label: StoredFileInfo | undefined; canManage: boolean }) {
  return (
    <div className="flex items-center gap-1">
      {label ? <a href={fileUrl(label)} target="_blank" rel="noreferrer" className="px-2 text-sm text-primary underline-offset-2 hover:underline" title={label.fileName} data-testid={`link-product-label-${productId}`}>Label</a> : null}
      {canManage ? <AddFileButton url={`/api/material-products/${productId}/label`} label={label ? "Replace" : "Add label"} invalidate="/api/product-labels" variant={label ? "ghost" : "outline"} testId={`button-product-label-${productId}`} /> : null}
    </div>
  );
}

const WHERE_FROM: Record<(typeof ORGANIZATION_FILE_KINDS)[number], string> = {
  CONSUMER_INFORMATION_SHEET: "The Department of Agriculture's own sheet. It goes with every termite disclosure.",
  BUILDERS_GUIDE: "The Department's guide to proper pre-construction treatments. It goes with a pretreatment's disclosure.",
};

/** Settings: the two documents of the Department that go out with a disclosure. PestFlow does not write them. */
export function StateDocumentsCard() {
  const canManage = useCan(PERMISSIONS.MANAGE_SETTINGS);
  const { data: files } = useQuery<StoredFileInfo[]>({ queryKey: ["/api/organization/files"] });
  return (
    <Card data-testid="card-state-documents">
      <CardHeader><CardTitle className="flex items-center gap-2 text-base font-semibold"><FileText className="h-4 w-4" /> State Documents</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">Download them from the Structural Pest Control Service's page of the Texas Department of Agriculture and add them here. Replace one when the Department changes it.</p>
        {ORGANIZATION_FILE_KINDS.map((kind: StoredFileKind) => {
          const file = files?.find((entry) => entry.kind === kind);
          return (
            <div key={kind} className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/50 p-3" data-testid={`row-state-document-${kind}`}>
              <div className="min-w-0">
                <p className="text-sm font-medium">{STORED_FILE_KIND_LABELS[kind]}</p>
                <p className="text-xs text-muted-foreground">{WHERE_FROM[kind as keyof typeof WHERE_FROM]}</p>
                {file ? <><a href={fileUrl(file)} target="_blank" rel="noreferrer" className="text-xs text-primary underline-offset-2 hover:underline">{file.fileName}</a><FileLine file={file} /></> : <p className="text-xs text-amber-700 dark:text-amber-300">Not added yet</p>}
              </div>
              {canManage ? <AddFileButton url={`/api/organization/files?kind=${kind}`} label={file ? "Replace" : "Add"} invalidate="/api/organization/files" testId={`button-state-document-${kind}`} /> : null}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
