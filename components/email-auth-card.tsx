import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Brand } from "./ui";

export function EmailAuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main id="main-content" className="signup-page">
      <header><Brand /><Link href="/login" className="text-link">Back to sign in</Link></header>
      <section className="signup-card email-auth-card" aria-labelledby="email-auth-title">
        <span className="login-lock"><MailCheck size={24} aria-hidden="true" /></span>
        <p className="eyebrow">TRADEX INSIGHTS ACCOUNT</p>
        <h1 id="email-auth-title">{title}</h1>
        {children}
      </section>
    </main>
  );
}
