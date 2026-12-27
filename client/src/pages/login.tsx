import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Bug, AlertCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, getApiErrorMessage } from "@/lib/queryClient";

export default function Login() {
  const { login, isLoggingIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Pass 56 (C5.9): "Forgot password?" - the same small card, email only. The
  // answer is the same for every address.
  const [forgot, setForgot] = useState(false);
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);

  const switchTo = (next: boolean) => {
    setForgot(next);
    setError(null);
    setAnswer(null);
  };

  const askForLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAsking(true);
    try {
      const response = await apiRequest("POST", "/api/auth/forgot-password", { email });
      setAnswer((await response.json()).message);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
    setAsking(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login({ email, password });
    } catch (err) {
      setError(err instanceof Error ? getApiErrorMessage(err) : "Login failed");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary">
            <Bug className="h-5 w-5 text-primary-foreground" />
          </div>
          <CardTitle className="mt-2">PestFlow</CardTitle>
          <CardDescription>{forgot ? "Get a link to set a new password" : "Sign in to continue"}</CardDescription>
        </CardHeader>
        <CardContent>
          {answer ? (
            <p className="mb-4 text-sm" data-testid="text-forgot-password-answer">{answer}</p>
          ) : null}
          {!answer ? (
          <form onSubmit={forgot ? askForLink : handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="input-login-email"
              />
            </div>
            {!forgot ? (
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                data-testid="input-login-password"
              />
            </div>
            ) : null}
            {error && (
              <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-2.5 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {forgot ? (
              <Button type="submit" className="w-full" disabled={asking} data-testid="button-forgot-password-submit">
                {asking ? "Sending..." : "Email me a link"}
              </Button>
            ) : (
              <Button type="submit" className="w-full" disabled={isLoggingIn} data-testid="button-login-submit">
                {isLoggingIn ? "Signing in..." : "Sign In"}
              </Button>
            )}
          </form>
          ) : null}
          <button type="button" className="mt-3 w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline" onClick={() => switchTo(!forgot)} data-testid="button-forgot-password">
            {forgot ? "Back to sign in" : "Forgot password?"}
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
