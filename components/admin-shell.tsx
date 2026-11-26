"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CreditCard,
  FileText,
  Gauge,
  Bot,
  Settings,
  Users,
  ArrowLeft,
  ClipboardList,
  TrendingUp,
  LifeBuoy,
  Bell,
} from "lucide-react";
import { Brand } from "./ui";

const items = [
  ["/admin", "Dashboard", Gauge],
  ["/admin/daily-calls", "Daily Calls", ClipboardList],
  ["/admin/recommended-stocks", "Recommended Stocks", TrendingUp],
  ["/admin/gainers-losers", "Top Gainers / Losers", BarChart3],
  ["/admin/payments", "Payments", CreditCard],
  ["/admin/users", "Users", Users],
  ["/admin/subscriptions", "Subscriptions", CreditCard],
  ["/admin/insights", "Insights", FileText],
  ["/admin/support", "Support Tickets", LifeBuoy],
  ["/admin/notifications", "Login Notifications", Bell],
  ["/admin/analytics", "Analytics", BarChart3],
  ["/admin/ai", "AI providers", Bot],
  ["/admin/settings", "Settings", Settings],
] as const;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Brand />
        <p className="eyebrow">ADMIN CONSOLE</p>
        <nav aria-label="Admin navigation">
          {items.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={pathname === href ? "active" : ""}
              aria-current={pathname === href ? "page" : undefined}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
        <Link href="/dashboard" className="text-link">
          <ArrowLeft size={14} /> Back to workspace
        </Link>
      </aside>
      <main id="main-content" className="admin-content">
        {children}
      </main>
    </div>
  );
}
