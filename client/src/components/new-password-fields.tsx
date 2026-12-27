import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PASSWORD_MIN_LENGTH, describePasswordProblem } from "@shared/user-login";

// Pass 56 (C5.9): the two "new password" boxes, shared by the set-password
// page and the Change password dialog. The rules are shared/user-login.ts's;
// the server checks them again.

export function useNewPassword(email: string | null | undefined) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const problem = describePasswordProblem(password, email);
  const mismatch = confirm.length > 0 && confirm !== password;
  return {
    password,
    confirm,
    setPassword,
    setConfirm,
    problem,
    mismatch,
    ready: !problem && confirm === password,
    reset: () => {
      setPassword("");
      setConfirm("");
    },
  };
}

export function NewPasswordFields({ state, idPrefix }: { state: ReturnType<typeof useNewPassword>; idPrefix: string }) {
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-new`}>New password</Label>
        <Input id={`${idPrefix}-new`} type="password" autoComplete="new-password" value={state.password} onChange={(e) => state.setPassword(e.target.value)} data-testid={`input-${idPrefix}-new`} />
        <p className={`text-xs ${state.password && state.problem ? "text-destructive" : "text-muted-foreground"}`} data-testid={`text-${idPrefix}-rule`}>
          {state.password && state.problem ? state.problem : `At least ${PASSWORD_MIN_LENGTH} characters. A few words you will remember work well.`}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-confirm`}>Type it again</Label>
        <Input id={`${idPrefix}-confirm`} type="password" autoComplete="new-password" value={state.confirm} onChange={(e) => state.setConfirm(e.target.value)} data-testid={`input-${idPrefix}-confirm`} />
        {state.mismatch ? <p className="text-xs text-destructive" data-testid={`text-${idPrefix}-mismatch`}>The two do not match yet.</p> : null}
      </div>
    </>
  );
}
