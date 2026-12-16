import { authEmail, newPasswordError } from "./email-verification";

export type SignupInput = {
  name: string;
  email: string;
  password: string;
};

export function validateSignup(
  form: FormData,
): { data: SignupInput; error?: never } | { data?: never; error: string } {
  const rawName = form.get("name");
  const rawEmail = form.get("email");
  const password = form.get("password");
  const confirmation = form.get("confirm_password");
  const terms = form.get("terms");
  const name = typeof rawName === "string" ? rawName.trim() : "";
  const email = authEmail(rawEmail);

  if (!name || name.length > 60)
    return { error: "Enter a name of 60 characters or fewer." };
  if (!email)
    return { error: "Enter a valid email address." };
  const passwordError = newPasswordError(password, confirmation);
  if (passwordError || typeof password !== "string")
    return { error: passwordError ?? "Enter a valid password." };
  if (terms !== "on")
    return { error: "Accept the terms and privacy policy to continue." };

  return { data: { name, email, password } };
}
