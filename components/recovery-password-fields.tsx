"use client";

import { useState } from "react";

export function RecoveryPasswordFields() {
  const [show, setShow] = useState(false);
  return (
    <>
      <label>
        New password
        <input name="password" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} aria-describedby="new-password-help" required />
      </label>
      <p id="new-password-help" className="muted">Use at least 8 characters and no more than 72 bytes.</p>
      <label>
        Confirm new password
        <input name="confirm_password" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={72} required />
      </label>
      <label className="checkbox-label">
        <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} /> Show passwords
      </label>
    </>
  );
}
