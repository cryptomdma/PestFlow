import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NewPasswordFields, useNewPassword } from "@/components/new-password-fields";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";

// Pass 56 (C5.9): the key beside a person's own name in the sidebar - change
// your own password. Every role has it.
export function ChangePasswordButton({ email }: { email: string }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const fields = useNewPassword(email);

  const change = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/auth/change-password", { currentPassword: current, newPassword: fields.password });
    },
    onSuccess: () => {
      setOpen(false);
      toast({ title: "Password changed", description: "Anywhere else you were signed in has been signed out." });
    },
  });

  const openDialog = () => {
    setCurrent("");
    fields.reset();
    change.reset();
    setOpen(true);
  };

  return (
    <>
      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={openDialog} title="Change password" aria-label="Change password" data-testid="button-change-password">
        <KeyRound className="h-3.5 w-3.5" />
      </Button>
      <Dialog open={open} onOpenChange={(next) => !change.isPending && setOpen(next)}>
        <DialogContent className="sm:max-w-sm" data-testid="dialog-change-password">
          <DialogHeader>
            <DialogTitle>Change your password</DialogTitle>
            <DialogDescription>You stay signed in here and are signed out everywhere else.</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (current && fields.ready) change.mutate();
            }}
          >
            <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
            <div className="space-y-1.5">
              <Label htmlFor="change-password-current">Current password</Label>
              <Input id="change-password-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} data-testid="input-change-password-current" />
            </div>
            <NewPasswordFields state={fields} idPrefix="change-password" />
            {change.error ? <p className="text-sm text-destructive" data-testid="text-change-password-error">{getApiErrorMessage(change.error)}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={change.isPending} onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!current || !fields.ready || change.isPending} data-testid="button-change-password-save">{change.isPending ? "Saving..." : "Change password"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
