import Link from "next/link";
import {
  LogOut,
  ShieldCheck,
  Database,
  Info,
  SlidersHorizontal,
  Sparkles,
  ReceiptText,
} from "lucide-react";
import { getAccount } from "@/lib/workspace";
import { saveProfile } from "@/app/actions/workspace";
import { signOut } from "@/app/actions/auth";
import { ActionForm } from "@/components/action-form";
import { PageHeading, Panel, SectionTitle, DemoBadge } from "@/components/ui";
import { PlanBadge, UpgradePrompt } from "@/components/product-surfaces";
import { maskedEmail } from "@/lib/format";
import { getMembershipContext } from "@/lib/membership/server";
import { planName } from "@/lib/membership/entitlements";

export const metadata = { title: "Account" };
export default async function Settings() {
  const [data, membershipData] = await Promise.all([
    getAccount(),
    getMembershipContext(),
  ]);
  const accountEmail = maskedEmail(data.email);
  const currentPlan = planName(membershipData.membership.plan);
  return (
    <>
      <PageHeading
        eyebrow="ACCOUNT / YOUR WORKSPACE"
        title="A workspace that’s yours."
        description="Manage your profile, plan, preferences and account security."
      />
      <div className="settings-grid">
        <div className="stack">
          <Panel>
            <SectionTitle title="Profile" sub="How you appear in Tradex" />
            <div className="account-email">
              <span className="avatar">{data.email[0]?.toUpperCase()}</span>
              <div>
                <strong>{data.displayName || accountEmail}</strong>
                <small>{accountEmail}</small>
              </div>
            </div>
            <ActionForm
              action={saveProfile}
              label="Save profile"
              className="profile-form"
            >
              <label>
                Display name
                <input
                  name="display_name"
                  maxLength={60}
                  required
                  defaultValue={data.displayName ?? ""}
                  placeholder="How should we greet you?"
                  autoComplete="nickname"
                />
              </label>
            </ActionForm>
          </Panel>
          <Panel>
            <SectionTitle title="Plan & usage" sub="Your current access" />
            <div className="current-plan">
              <div>
                <PlanBadge plan={currentPlan} />
                <strong>Tradex {currentPlan}</strong>
                <p>
                  {membershipData.usage.used} of{" "}
                  {membershipData.usage.allowance} AI comparison forecasts used
                  in {membershipData.usage.period}.
                </p>
              </div>
              <Link className="button secondary small-button" href="/pricing">
                Compare plans
              </Link>
            </div>
            {currentPlan !== "Elite" && <UpgradePrompt compact />}
          </Panel>
          <Panel>
            <span id="billing" />
            <SectionTitle
              title="Billing history"
              sub="Membership transactions"
            />
            {membershipData.transactions.length === 0 ? (
              <div className="settings-info empty-state">
                <ReceiptText size={21} />
                <p>No billing transactions yet.</p>
              </div>
            ) : (
              <div className="billing-history">
                {membershipData.transactions.map((transaction) => (
                  <div className="settings-option" key={transaction.id}>
                    <div>
                      <strong>{planName(transaction.plan)} membership</strong>
                      <p>
                        {new Intl.DateTimeFormat("en-US", {
                          dateStyle: "medium",
                        }).format(new Date(transaction.createdAt))}
                      </p>
                    </div>
                    <span>
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: "USD",
                      }).format(transaction.amountCents / 100)}{" "}
                      · {transaction.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
          <Panel>
            <SectionTitle
              title="Session & security"
              sub="This browser session"
            />
            <div className="settings-info">
              <ShieldCheck size={21} />
              <p>Your session is protected by secure account authentication.</p>
            </div>
            <ActionForm
              action={signOut}
              label={
                <>
                  <LogOut size={16} /> Sign out
                </>
              }
              pendingLabel="Signing out…"
              buttonClass="secondary"
            />
          </Panel>
        </div>
        <div className="stack">
          <Panel>
            <SectionTitle title="Preferences" sub="Workspace defaults" />
            <div className="settings-info">
              <SlidersHorizontal size={21} />
              <div>
                <strong>Market preferences</strong>
                <p>
                  United States market focus, USD portfolio valuation and daily
                  research charts.
                </p>
              </div>
            </div>
            <div className="settings-option">
              <div>
                <strong>Alert evaluation</strong>
                <p>Manual, deliberate evaluation from your Alerts workspace.</p>
              </div>
              <span>On request</span>
            </div>
          </Panel>
          <Panel>
            <SectionTitle title="Market information" />
            <div className="settings-info">
              <Database size={21} />
              <div>
                <DemoBadge />
                <p>
                  Quotes and daily price histories come from our connected
                  market-data service. Availability and timing vary by
                  instrument.
                </p>
              </div>
            </div>
            <div className="settings-info">
              <Sparkles size={21} />
              <p>
                Tradex Forecast uses price momentum, moving-average trends,
                support, resistance and historical volatility. External
                comparisons appear only when their official providers are
                configured.
              </p>
            </div>
          </Panel>
          <Panel>
            <SectionTitle
              title="About Tradex AI"
              sub="Research and portfolio workspace"
            />
            <div className="settings-info">
              <Info size={21} />
              <p>
                Tradex AI is a market research and decision-support portal. It
                does not execute trades or provide personalized investment
                advice.
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
