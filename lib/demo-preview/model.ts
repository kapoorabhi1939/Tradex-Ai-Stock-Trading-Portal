import type { DemoLoginEvent } from "./login-events";
import type {
  SupportTicket,
  TicketMessage,
  TicketStatus,
  TicketPriority,
} from "./support";
import type { PromptHistory } from "./upgrade";
import type { DailyCall } from "../daily-calls";
export interface PreviewCall extends DailyCall {
  company: string;
}
export interface PreviewInsight {
  id: string;
  title: string;
  description: string;
  related: string;
  category: string;
  date: string;
  published: boolean;
}
export interface PreviewRecommendation {
  id: string;
  symbol: string;
  company: string;
  outlook: "bullish" | "neutral" | "bearish";
  risk: "Low" | "Moderate" | "High";
  explanation: string;
  published: boolean;
}
export interface PreviewMover {
  symbol: string;
  company: string;
  price: number;
  change: number;
  history: number[];
}
export interface PreviewState {
  version: 1;
  loginEvents: DemoLoginEvent[];
  demoPlan: "free" | "plus";
  promptHistory: PromptHistory;
  tickets: SupportTicket[];
  calls: PreviewCall[];
  insights: PreviewInsight[];
  recommendations: PreviewRecommendation[];
  movers: PreviewMover[];
}
export type PreviewAction =
  | { type: "simulate-login"; event: DemoLoginEvent }
  | { type: "demo-plan"; plan: "free" | "plus" }
  | { type: "prompt-history"; history: PromptHistory }
  | { type: "create-ticket"; ticket: SupportTicket }
  | { type: "reply-ticket"; id: string; message: TicketMessage }
  | {
      type: "update-ticket";
      id: string;
      status?: TicketStatus;
      priority?: TicketPriority;
    }
  | { type: "save-call"; call: PreviewCall }
  | { type: "delete-call"; id: string }
  | { type: "publish-call"; id: string; published: boolean }
  | { type: "status-call"; id: string; status: DailyCall["status"] }
  | { type: "save-insight"; insight: PreviewInsight }
  | { type: "publish-insight"; id: string; published: boolean }
  | { type: "publish-recommendation"; id: string; published: boolean }
  | { type: "move-recommendation"; id: string; offset: -1 | 1 };

export function reducePreview(
  state: PreviewState,
  action: PreviewAction,
): PreviewState {
  switch (action.type) {
    case "simulate-login":
      return {
        ...state,
        loginEvents: [
          action.event,
          ...state.loginEvents.filter((e) => e.id !== action.event.id),
        ].slice(0, 50),
      };
    case "demo-plan":
      return { ...state, demoPlan: action.plan };
    case "prompt-history":
      return { ...state, promptHistory: action.history };
    case "create-ticket":
      return { ...state, tickets: [action.ticket, ...state.tickets] };
    case "reply-ticket":
      return {
        ...state,
        tickets: state.tickets.map((t) =>
          t.id === action.id
            ? {
                ...t,
                status: action.message.author === "admin" ? "waiting" : "open",
                messages: [...t.messages, action.message],
              }
            : t,
        ),
      };
    case "update-ticket":
      return {
        ...state,
        tickets: state.tickets.map((t) =>
          t.id === action.id
            ? {
                ...t,
                status: action.status ?? t.status,
                priority: action.priority ?? t.priority,
              }
            : t,
        ),
      };
    case "save-call":
      return {
        ...state,
        calls: state.calls.some((c) => c.id === action.call.id)
          ? state.calls.map((c) => (c.id === action.call.id ? action.call : c))
          : [action.call, ...state.calls],
      };
    case "delete-call":
      return { ...state, calls: state.calls.filter((c) => c.id !== action.id) };
    case "publish-call":
      return {
        ...state,
        calls: state.calls.map((c) =>
          c.id === action.id ? { ...c, published: action.published } : c,
        ),
      };
    case "status-call":
      return {
        ...state,
        calls: state.calls.map((c) =>
          c.id === action.id ? { ...c, status: action.status } : c,
        ),
      };
    case "save-insight":
      return {
        ...state,
        insights: state.insights.some((i) => i.id === action.insight.id)
          ? state.insights.map((i) =>
              i.id === action.insight.id ? action.insight : i,
            )
          : [action.insight, ...state.insights],
      };
    case "publish-insight":
      return {
        ...state,
        insights: state.insights.map((i) =>
          i.id === action.id ? { ...i, published: action.published } : i,
        ),
      };
    case "publish-recommendation":
      return {
        ...state,
        recommendations: state.recommendations.map((r) =>
          r.id === action.id ? { ...r, published: action.published } : r,
        ),
      };
    case "move-recommendation": {
      const items = [...state.recommendations],
        index = items.findIndex((r) => r.id === action.id),
        target = index + action.offset;
      if (index < 0 || target < 0 || target >= items.length) return state;
      [items[index], items[target]] = [items[target], items[index]];
      return { ...state, recommendations: items };
    }
  }
}
export function memberContent(state: PreviewState) {
  return {
    calls: state.calls.filter((c) => c.published),
    insights: state.insights.filter((i) => i.published),
    recommendations: state.recommendations.filter((r) => r.published),
    movers: state.movers,
  };
}
export function previewAllowed(
  environment: string | undefined,
  host: string | null,
) {
  return (
    environment === "development" &&
    !!host &&
    /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)
  );
}
