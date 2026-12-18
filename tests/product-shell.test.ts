import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanBadge, LockedFeature } from "../components/product-surfaces";
import { plans } from "../lib/plans";
import { accountDestinations } from "../lib/navigation";
import { marketCategories } from "../lib/market-categories";
import { MarketingHeader } from "../components/marketing-shell";
import { SignupForm } from "../components/signup-form";
import { validateSignup } from "../lib/signup";
import { emailAllowed } from "../lib/admin-access";
import {
  minimumPlanForAssetClass, nextCapacity,
  canAccessAssetClass,
  canAccessAdvancedAnalytics,
  getAIForecastAllowance,
  getAlertLimit,
} from "../lib/membership/entitlements";
import Pricing from "../app/pricing/page";
import Landing from "../app/page";

test("pricing defines truthful Free, Plus, Pro and Elite states", () => {
  assert.deepEqual(
    plans.map((plan) => plan.name),
    ["Free", "Plus", "Pro", "Elite"],
  );
  assert.deepEqual(
    plans.map((plan) => plan.price),
    ["$0", "$9.99", "$19.99", "$39.99"],
  );
});

test("plan badges and locked features explain entitlements", () => {
  const badge = renderToStaticMarkup(
    createElement(PlanBadge, { plan: "Elite" }),
  );
  assert.match(badge, /plan-elite/);
  assert.match(badge, />Elite</);
  const locked = renderToStaticMarkup(
    createElement(
      LockedFeature,
      { title: "Advanced analytics", plan: "Pro" },
      "Deeper context",
    ),
  );
  assert.match(locked, /Advanced analytics/);
  assert.match(locked, /Upgrade to Pro/);
  assert.match(locked, /href="\/plans\?focus=pro#pro"/);
});

test("centralized membership entitlements enforce the four-plan model", () => {
  assert.equal(canAccessAssetClass("free", "equity"), true);
  assert.equal(canAccessAssetClass("free", "etf"), false);
  assert.equal(canAccessAssetClass("plus", "etf"), true);
  assert.equal(canAccessAssetClass("pro", "forex"), true);
  assert.equal(canAccessAssetClass("elite", "future"), false);
  assert.deepEqual(
    ["free", "plus", "pro", "elite"].map((plan) =>
      getAIForecastAllowance(plan as "free" | "plus" | "pro" | "elite"),
    ),
    [2, 10, 40, 100],
  );
  assert.deepEqual(
    ["free", "plus", "pro", "elite"].map((plan) =>
      getAlertLimit(plan as "free" | "plus" | "pro" | "elite"),
    ),
    [5, 20, 100, 250],
  );
  assert.equal(canAccessAdvancedAnalytics("free"), false);
  assert.equal(canAccessAdvancedAnalytics("pro"), true);
});

test("admin destination is absent for normal users", () => {
  assert.equal(
    accountDestinations(false).some((item) => item.href === "/admin"),
    false,
  );
  assert.equal(
    accountDestinations(true).some((item) => item.href === "/admin"),
    true,
  );
});

test("public navigation exposes markets, pricing, sign in and signup", () => {
  const header = renderToStaticMarkup(createElement(MarketingHeader));
  for (const href of ["/markets", "/pricing", "/login", "/signup"])
    assert.match(header, new RegExp(`href="${href}"`));
});

test("market categories keep supported discovery functional and Futures inert", () => {
  const functional = marketCategories.filter(
    (category) => !("comingSoon" in category),
  );
  assert.deepEqual(
    functional.map((category) => category.title),
    ["U.S. Stocks", "ETFs", "Forex", "Crypto", "Commodities"],
  );
  assert.ok(functional.every((category) => "href" in category));
  const futures = marketCategories.find(
    (category) => category.title === "Futures",
  );
  assert.ok(futures);
  assert.equal("comingSoon" in futures && futures.comingSoon, true);
  assert.equal("href" in futures, false);
  assert.match(futures.description, /coming soon/i);
});

test("signup fields are interactive and launch-ready", () => {
  const markup = renderToStaticMarkup(
    createElement(SignupForm, { action: async () => ({}) }),
  );
  for (const field of [
    'name="name"',
    'name="email"',
    'name="password"',
    'name="confirm_password"',
    'name="terms"',
  ])
    assert.match(markup, new RegExp(field));
  assert.doesNotMatch(markup, /\sdisabled(?:=|>|\s)/i);
  assert.doesNotMatch(markup, /early access|opening soon|available at launch/i);
  assert.match(markup, />Create account</);
});

test("signup validation requires matching secure fields and terms", () => {
  const form = new FormData();
  form.set("name", "Investor");
  form.set("email", "investor@example.com");
  form.set("password", "market-pass-2026");
  form.set("confirm_password", "market-pass-2026");
  form.set("terms", "on");
  assert.deepEqual(validateSignup(form), {
    data: {
      name: "Investor",
      email: "investor@example.com",
      password: "market-pass-2026",
    },
  });
  form.set("confirm_password", "different-pass");
  assert.match(validateSignup(form).error ?? "", /do not match/i);
  form.set("confirm_password", "market-pass-2026");
  form.delete("terms");
  assert.match(validateSignup(form).error ?? "", /terms/i);
});

test("active public marketing surfaces omit pre-launch copy", () => {
  const markup = [
    renderToStaticMarkup(createElement(Landing)),
    renderToStaticMarkup(createElement(Pricing)),
  ].join("");
  assert.doesNotMatch(markup, /early access|opening soon|available at launch/i);
});

test("admin allowlist grants only configured identities", () => {
  const configured = "owner@example.com, second@example.com";
  assert.equal(emailAllowed("OWNER@example.com", configured), true);
  assert.equal(emailAllowed("normal@example.com", configured), false);
  assert.equal(emailAllowed("owner@example.com", ""), false);
});

test("internal product navigation remains application-local", () => {
  const destinations = [
    ...accountDestinations(false).map((item) => item.href),
    ...marketCategories.flatMap((category) =>
      "href" in category ? [category.href] : [],
    ),
  ];
  assert.ok(destinations.every((href) => href.startsWith("/")));
  assert.ok(destinations.every((href) => !href.startsWith("//")));
});

test("pricing and primary market identity are localized for the United States", () => {
  assert.ok(plans.every((plan) => !plan.price.includes("₹")));
  assert.equal(marketCategories[0].title, "U.S. Stocks");
  assert.match(marketCategories[0].description, /NASDAQ|NYSE/);
  assert.equal(marketCategories[1].title, "ETFs");
});

test("retired admin demo data is absent from active admin surfaces", () => {
  const shell = readFileSync(
    new URL("../components/admin-shell.tsx", import.meta.url),
    "utf8",
  );
  const pages = [
    "../app/admin/page.tsx",
    "../app/admin/users/page.tsx",
    "../app/admin/subscriptions/page.tsx",
    "../app/admin/analytics/page.tsx",
  ]
    .map((path) => readFileSync(new URL(path, import.meta.url), "utf8"))
    .join("\n");
  assert.doesNotMatch(shell, /Demo data/i);
  assert.doesNotMatch(pages, /admin-demo|representative customer/i);
  assert.match(pages, /getAdminOverview/);
  assert.match(pages, /getAdminUsers/);
  assert.match(pages, /getAdminMemberships/);
  assert.match(pages, /getAdminAnalytics/);
});

test("admin settings present U.S. market and USD defaults", () => {
  const source = readFileSync(
    new URL("../app/admin/settings/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /United States/);
  assert.match(source, /USD/);
});

test("account email presentation masks the local part", async () => {
  const { maskedEmail } = await import("../lib/format");
  assert.equal(maskedEmail("demo@tradexai.com"), "d•••@tradexai.com");
  assert.equal(maskedEmail("invalid"), "Signed-in account");
});

test("admin routes delegate to the central server/database role gate", () => {
  const layout = readFileSync(
    new URL("../app/admin/layout.tsx", import.meta.url),
    "utf8",
  );

  assert.match(layout, /requireLiveAdmin\(\)/);
  const gate = readFileSync(
    new URL("../lib/admin-live.ts", import.meta.url),
    "utf8",
  );
  const roles = readFileSync(
    new URL("../lib/admin.ts", import.meta.url),
    "utf8",
  );
  assert.match(gate, /hasAdminRole\(db\)/);
  assert.match(gate, /redirect\("\/dashboard\?notice=admin-required"\)/);
  assert.match(roles, /rpc\("tradex_is_admin"\)/);
  assert.doesNotMatch(roles, /process\.env|\.user_metadata/);
});
test("admin plan selector remounts from refreshed membership state", () => {
  const source = readFileSync(
    new URL("../app/admin/users/page.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /<select\s+key=\{user\.plan\}/);
  assert.match(source, /defaultValue=\{user\.plan\}/);
});

test("Unavailable features never upsell; capacity selects the first usable tier",()=>{
  const html=renderToStaticMarkup(createElement(LockedFeature,{title:"Index Forecasting"}));
  assert.doesNotMatch(html,/Upgrade to|Compare Plans|internal tester|server configuration/);
  assert.match(html,/Currently Unavailable/);
  for (const [metric,limits] of [["alertLimit",[5,20,100,250]],["externalForecastsPerMonth",[2,10,40,100]]] as const)
    assert.deepEqual(limits.map(n=>nextCapacity(metric,n)?.name),["Plus","Pro","Elite",undefined]);
  assert.equal(minimumPlanForAssetClass("future"),null);
  assert.equal(minimumPlanForAssetClass("option"),null);
});
