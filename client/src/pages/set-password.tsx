import { useEffect, useState } from "react";
import { AlertCircle, Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NewPasswordFields, useNewPassword } from "@/components/new-password-fields";
import { LOGIN_LINK_GENERIC_MESSAGE, LOGIN_LINK_PUBLIC_PREFIX, type PublicLoginLinkView } from "@shared/user-login";

// Pass 56 (PLAN_ROADMAP_V2.md C5.9): where an invite or a password reset
// lands - outside the login gate, like the pay page, and rendered by App
// before it. Its only requests are the two public routes for its own token.
// Setting the password signs the person in, so Continue goes to the app with
// a full load (the app's queries start fresh as them).

type LoadState = { kind: "loading" } | { kind: "dead"; message: string } | { kind: "ready"; view: PublicLoginLinkView };

async function request(token: string, body?: { password: string }): Promise<{ ok: boolean; status: number; payload: any }> {
  const response = await fetch(`${LOGIN_LINK_PUBLIC_PREFIX}${token}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  });
  return { ok: response.ok, status: response.status, payload: await response.json().catch(() => null) };
}

const FALLBACK_ERROR = "Something went wrong. Please try again.";

export default function SetPasswordPage({ token }: { token: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const view = state.kind === "ready" ? state.view : null;
  const fields = useNewPassword(view?.email);

  useEffect(() => {
    let stale = false;
    setState({ kind: "loading" });
    request(token)
      .then((result) => {
        if (stale) return;
        setState(result.ok ? { kind: "ready", view: result.payload } : { kind: "dead", message: result.payload?.message ?? LOGIN_LINK_GENERIC_MESSAGE });
      })
      .catch(() => !stale && setState({ kind: "dead", message: "The page could not reach the server. Check your connection and open the link again." }));
    return () => {
      stale = true;
    };
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fields.ready || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result = await request(token, { password: fields.password });
      if (result.ok) {
        window.location.replace("/");
        return;
      }
      if (result.status === 404) setState({ kind: "dead", message: result.payload?.message ?? LOGIN_LINK_GENERIC_MESSAGE });
      else setError(result.payload?.message ?? FALLBACK_ERROR);
    } catch {
      setError(FALLBACK_ERROR);
    }
    setSaving(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4" data-testid="page-set-password">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary">
            <Bug className="h-5 w-5 text-primary-foreground" />
          </div>
          <CardTitle className="mt-2">
            {view ? (view.purpose === "INVITE" ? `Welcome${view.firstName ? `, ${view.firstName}` : ""}` : "Set a new password") : "PestFlow"}
          </CardTitle>
          <CardDescription data-testid="text-set-password-intro">
            {state.kind === "loading"
              ? "Checking your link..."
              : view
                ? view.purpose === "INVITE"
                  ? `Pick a password for your ${view.orgName} login. You will sign in as ${view.email}.`
                  : `For ${view.email} at ${view.orgName}.`
                : "This link cannot be used"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {state.kind === "dead" ? (
            <div className="space-y-4">
              <p className="text-sm" data-testid="text-set-password-dead">{state.message}</p>
              <Button asChild variant="outline" className="w-full"><a href="/" data-testid="link-set-password-sign-in">Go to sign in</a></Button>
            </div>
          ) : null}
          {view ? (
            <form onSubmit={submit} className="space-y-4">
              <input type="email" name="username" autoComplete="username" value={view.email} readOnly hidden />
              <NewPasswordFields state={fields} idPrefix="set-password" />
              {error ? (
                <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-2.5 text-sm text-destructive" data-testid="text-set-password-error">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : null}
              <Button type="submit" className="w-full" disabled={!fields.ready || saving} data-testid="button-set-password-submit">
                {saving ? "Saving..." : "Save and sign in"}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
