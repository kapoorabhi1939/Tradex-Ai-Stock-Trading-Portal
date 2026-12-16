"use client";

import { useState } from "react";

export function EmailCodeField({ length }: { length: number }) {
  const [digits, setDigits] = useState("");
  return (
    <label>
      {length}-digit code
      <input
        name="token"
        className="email-code-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={`[0-9]{${length}}`}
        value={digits}
        onChange={(event) => setDigits(event.target.value.replace(/\D/g, "").slice(0, length))}
        required
      />
    </label>
  );
}
