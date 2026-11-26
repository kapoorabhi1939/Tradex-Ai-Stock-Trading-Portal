import type { LoginEvent, NotificationChannel, DeliveryOutcome } from "./types";
export interface ProviderSettings {
  resendKey: string;
  emailFrom: string;
  emailTo: string;
  whatsappToken: string;
  whatsappPhoneId: string;
  whatsappRecipient: string;
  whatsappVersion: string;
  whatsappTemplate: string;
  whatsappLanguage: string;
}
export function configuredChannels(c: ProviderSettings): NotificationChannel[] {
  const result: NotificationChannel[] = [];
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (c.resendKey && email.test(c.emailFrom) && email.test(c.emailTo))
    result.push("email");
  if (
    c.whatsappToken &&
    /^\d+$/.test(c.whatsappPhoneId) &&
    /^\d{8,15}$/.test(c.whatsappRecipient) &&
    /^v\d+\.\d+$/.test(c.whatsappVersion) &&
    /^[a-z0-9_]+$/.test(c.whatsappTemplate) &&
    /^[a-z]{2}(?:_[A-Z]{2})?$/.test(c.whatsappLanguage)
  )
    result.push("whatsapp");
  return result;
}
export async function deliverLogin(
  channel: NotificationChannel,
  event: LoginEvent,
  c: ProviderSettings,
  transport: typeof fetch,
): Promise<DeliveryOutcome> {
  if (!configuredChannels(c).includes(channel))
    return { state: "failed", reason: "provider_rejected", retryable: false };
  const reference = event.key.slice(0, 12);
  const url =
    channel === "email"
      ? "https://api.resend.com/emails"
      : "https://graph.facebook.com/" +
        c.whatsappVersion +
        "/" +
        c.whatsappPhoneId +
        "/messages";
  const body =
    channel === "email"
      ? {
          from: c.emailFrom,
          to: [c.emailTo],
          subject: "Tradex: verified user login",
          text:
            "A Tradex user successfully signed in at " +
            event.occurredAt +
            ". Event reference: " +
            reference +
            ". No action is required.",
        }
      : {
          messaging_product: "whatsapp",
          to: c.whatsappRecipient,
          type: "template",
          template: {
            name: c.whatsappTemplate,
            language: { code: c.whatsappLanguage },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: event.occurredAt },
                  { type: "text", text: reference },
                ],
              },
            ],
          },
        };
  try {
    const response = await transport(url, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        Authorization:
          "Bearer " + (channel === "email" ? c.resendKey : c.whatsappToken),
        ...(channel === "email"
          ? { "Idempotency-Key": "tradex-login-" + event.key }
          : {}),
      },
      body: JSON.stringify(body),
    });
    if (!response.ok)
      return {
        state: "failed",
        reason:
          response.status === 429
            ? "provider_unavailable"
            : "provider_rejected",
        retryable:
          response.status === 429 ||
          (channel === "email" && response.status >= 500),
      };
    const data = await response.json();
    const id = channel === "email" ? data.id : data.messages?.[0]?.id;
    return typeof id === "string" && id.length > 0 && id.length <= 200
      ? { state: "submitted", providerId: id, retryable: false }
      : {
          state: "failed",
          reason: "invalid_response",
          retryable: channel === "email",
        };
  } catch {
    // WhatsApp has no equivalent provider idempotency key: ambiguous sends require manual review.
    return {
      state: "failed",
      reason: "ambiguous_result",
      retryable: channel === "email",
    };
  }
}
