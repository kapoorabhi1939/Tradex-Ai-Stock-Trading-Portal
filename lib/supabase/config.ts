import { isolatedDemoDeployment } from "../deployment-mode";
export function supabaseConfigured() {
  return (
    !isolatedDemoDeployment() &&
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    )
  );
}
