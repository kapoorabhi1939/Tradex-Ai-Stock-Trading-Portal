// Server setting only. This module is imported only by server configuration/entry points.
export function isolatedDemoDeployment(
  env: Record<string, string | undefined> = process.env,
) {
  return env.TRADEX_DEMO_DEPLOYMENT === "isolated";
}
