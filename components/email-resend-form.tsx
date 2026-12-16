"use client";

import { useActionState, useEffect, useState } from "react";
import type { FormState } from "@/app/actions/auth";

export function EmailResendForm({
  action,
  resendAt,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  resendAt: number;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);
  return (
    <form action={formAction}>
      <button className="button secondary" disabled={pending || seconds !== 0}>
        {pending ? "Requesting…" : seconds ? `Resend in ${seconds}s` : "Resend code"}
      </button>
      {state.error && <p className="form-message error" role="alert">{state.error}</p>}
    </form>
  );
}
