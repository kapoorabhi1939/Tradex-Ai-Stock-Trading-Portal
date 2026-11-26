export type NotificationChannel = "email" | "whatsapp";
export type DeliveryOutcome =
  | { state: "submitted"; providerId: string; retryable: false }
  | {
      state: "failed";
      reason:
        | "provider_rejected"
        | "provider_unavailable"
        | "ambiguous_result"
        | "invalid_response";
      retryable: boolean;
    };
export interface LoginEvent {
  key: string;
  actor: string;
  occurredAt: string;
}
export const simulatedDelivery = () => "Simulated" as const;
