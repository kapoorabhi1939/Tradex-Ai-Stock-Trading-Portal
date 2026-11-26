import "server-only";
import { isolatedDemoDeployment } from "../deployment-mode";
import type { NotificationPolicy } from "./core";
export function notificationPolicy(
  env: NodeJS.ProcessEnv = process.env,
): NotificationPolicy {
  return {
    mode: isolatedDemoDeployment(env)
      ? "off"
      : env.LOGIN_NOTIFICATIONS_MODE === "live"
        ? "live"
        : env.LOGIN_NOTIFICATIONS_MODE === "simulated"
          ? "simulated"
          : "off",
    environment: env.NODE_ENV ?? "",
    authorized: env.LOGIN_NOTIFICATIONS_AUTHORIZED === "true",
    storageEnabled: env.LOGIN_NOTIFICATIONS_STORAGE_ENABLED === "true",
    hashSecret: env.LOGIN_NOTIFICATIONS_HASH_SECRET ?? "",
  };
}
export function notificationEnvironment() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    serviceKey: process.env.LOGIN_NOTIFICATIONS_SERVICE_ROLE_KEY ?? "",
    resendKey: process.env.LOGIN_NOTIFICATIONS_RESEND_API_KEY ?? "",
    emailFrom: process.env.LOGIN_NOTIFICATIONS_EMAIL_FROM ?? "",
    emailTo: process.env.LOGIN_NOTIFICATIONS_EMAIL_TO ?? "",
    whatsappToken: process.env.LOGIN_NOTIFICATIONS_WHATSAPP_TOKEN ?? "",
    whatsappPhoneId: process.env.LOGIN_NOTIFICATIONS_WHATSAPP_PHONE_ID ?? "",
    whatsappRecipient: process.env.LOGIN_NOTIFICATIONS_WHATSAPP_RECIPIENT ?? "",
    whatsappVersion: process.env.LOGIN_NOTIFICATIONS_WHATSAPP_API_VERSION ?? "",
    whatsappTemplate: process.env.LOGIN_NOTIFICATIONS_WHATSAPP_TEMPLATE ?? "",
    whatsappLanguage:
      process.env.LOGIN_NOTIFICATIONS_WHATSAPP_LANGUAGE ?? "en_US",
  };
}
