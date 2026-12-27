import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Copy, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getApiErrorMessage, queryClient } from "@/lib/queryClient";
import { invalidateAuditViews } from "@/lib/invalidate-audit-views";
import type { UserSummary } from "@shared/schema";
import { userDisplayName } from "@shared/users";
import { LOGIN_LINK_LABELS, describeLoginLinkTtl, type UserLoginLinkCreated, type UserLoginLinkOptions } from "@shared/user-login";

// Pass 56 (PLAN_ROADMAP_V2.md C5.9): the Users card's "Invite" / "Reset
// password" - one small box: who it goes to, Email it, or Copy link. The
// office never types a password. Each press makes a NEW link and the last one
// stops working, so nothing is made until a button is pressed.

export function invalidateUserLoginViews(): void {
  queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0] ?? "").startsWith("/api/users") });
  queryClient.invalidateQueries({ predicate: (query) => String(query.queryKey[0] ?? "").startsWith("/api/email-messages") });
  invalidateAuditViews();
}

export function UserLoginLinkDialog({ user, onClose }: { user: UserSummary | null; onClose: () => void }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState<UserLoginLinkCreated | null>(null);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const userId = user?.id ?? null;
  const { data: options, error: optionsError } = useQuery<UserLoginLinkOptions>({
    queryKey: [`/api/users/${userId}/login-link`],
    enabled: !!userId,
    staleTime: 0,
    gcTime: 0,
  });

  useEffect(() => {
    setCopied(null);
    setRequestKey(crypto.randomUUID());
  }, [userId]);

  const name = userDisplayName(user);
  const invite = options ? options.purpose === "INVITE" : !user?.passwordSetAt;
  const label = LOGIN_LINK_LABELS[invite ? "INVITE" : "PASSWORD_RESET"];

  const email = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/users/${userId}/login-link/email`, { idempotencyKey: requestKey });
    },
    onSuccess: () => {
      invalidateUserLoginViews();
      // The message leaves within seconds and only then is its link out: the badge follows.
      window.setTimeout(invalidateUserLoginViews, 4000);
      toast({ title: `${label} on its way to ${name}`, description: "Settings - Email, Recent messages, shows whether it arrived." });
      onClose();
    },
    onError: (err: unknown) => toast({ title: "Not sent", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const copy = useMutation({
    mutationFn: async () => (await (await apiRequest("POST", `/api/users/${userId}/login-link`, {})).json()) as UserLoginLinkCreated,
    onSuccess: async (created) => {
      setCopied(created);
      invalidateUserLoginViews();
      try {
        await navigator.clipboard.writeText(created.loginLinkUrl);
        toast({ title: "Link copied", description: `Send it to ${name} only - whoever opens it sets the password.` });
      } catch {
        toast({ title: "Copy the link from the box", description: "The browser did not allow copying by itself." });
      }
    },
    onError: (err: unknown) => toast({ title: "No link was made", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const revoke = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/users/${userId}/login-link`);
    },
    onSuccess: () => {
      setCopied(null);
      invalidateUserLoginViews();
      toast({ title: "Link withdrawn", description: `${name} cannot use it any more.` });
    },
    onError: (err: unknown) => toast({ title: "Not withdrawn", description: getApiErrorMessage(err), variant: "destructive" }),
  });

  const busy = email.isPending || copy.isPending || revoke.isPending;
  const blocked = !options || !!options.blockedReason;

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md" data-testid="dialog-user-login-link">
        <DialogHeader>
          <DialogTitle>{invite ? `Invite ${name} to sign in` : `New password for ${name}`}</DialogTitle>
          <DialogDescription>
            {invite
              ? `They get a link to pick their own password, and their login turns on when they do. It works once and is good for ${describeLoginLinkTtl("INVITE")}.`
              : `They get a link to pick a new one. Their current password works until then. It works once and is good for ${describeLoginLinkTtl("PASSWORD_RESET")}.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <p className="break-all" data-testid="text-user-login-link-to"><span className="text-muted-foreground">To </span>{options?.email ?? user?.email}</p>
          {optionsError ? <p className="text-destructive">{getApiErrorMessage(optionsError)}</p> : null}
          {options?.blockedReason ? <p className="text-destructive" data-testid="text-user-login-link-blocked">{options.blockedReason}</p> : null}
          {options && !options.blockedReason && options.emailBlockedReason ? <p className="text-xs text-muted-foreground" data-testid="text-user-login-link-no-email">{options.emailBlockedReason}</p> : null}
          {options?.redirectTo && !options.emailBlockedReason ? (
            <p className="text-xs text-amber-700 dark:text-amber-400" data-testid="text-user-login-link-redirect">The test redirect is on: an emailed link goes to {options.redirectTo} instead.</p>
          ) : null}
          {copied ? (
            <Input readOnly value={copied.loginLinkUrl} onFocus={(e) => e.currentTarget.select()} data-testid="input-user-login-link-url" />
          ) : options?.live ? (
            <p className="text-xs text-muted-foreground" data-testid="text-user-login-link-live">
              A link is out until {new Date(options.live.expiresAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. A new one replaces it.{" "}
              <button type="button" className="underline hover:text-foreground" disabled={busy} onClick={() => revoke.mutate()} data-testid="button-user-login-link-revoke">Withdraw it</button>
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose} data-testid="button-user-login-link-close">{copied ? "Done" : "Not now"}</Button>
          <Button type="button" variant="outline" disabled={busy || blocked} onClick={() => copy.mutate()} data-testid="button-user-login-link-copy">
            <Copy className="mr-1 h-4 w-4" /> {copy.isPending ? "Copying..." : "Copy link"}
          </Button>
          <Button type="button" disabled={busy || blocked || !!options?.emailBlockedReason} onClick={() => email.mutate()} data-testid="button-user-login-link-email">
            <Send className="mr-1 h-4 w-4" /> {email.isPending ? "Sending..." : "Email it"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
