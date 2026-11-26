// Local process transport policy. This is never imported by application code.
import http from "node:http";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";

const devHost = "xukxyovhsfwpqpzlhsml.supabase.co";
const loopback = new Set(["127.0.0.1", "localhost", "[::1]"]);
const providers = new Set([
  "api.openai.com",
  "api.anthropic.com",
  "api.twelvedata.com",
  "data.sec.gov",
  "www.sec.gov",
]);

export function validDevOrigin(value) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      u.hostname === devHost &&
      !u.username &&
      !u.password &&
      !u.port &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash
    );
  } catch {
    return false;
  }
}

export function allowedLocalTarget(value, verify = true) {
  try {
    const u = new URL(value);
    if (u.username || u.password || !["http:", "https:"].includes(u.protocol))
      return false;
    if (loopback.has(u.hostname)) return true;
    if (u.hostname === devHost) return u.protocol === "https:" && !u.port;
    return (
      !verify && u.protocol === "https:" && !u.port && providers.has(u.hostname)
    );
  } catch {
    return false;
  }
}

function rejected() {
  return Error("Local transport policy rejected this destination.");
}

function requestTarget(input, extra, protocol) {
  const supplied = typeof input === "string" || input instanceof URL;
  const base = supplied ? new URL(input) : new URL(protocol + "//localhost");
  const options = supplied
    ? extra && typeof extra === "object"
      ? extra
      : {}
    : input && typeof input === "object"
      ? input
      : {};
  if (options.socketPath) throw rejected();
  const targetProtocol = options.protocol ?? base.protocol;
  let host = options.hostname ?? options.host;
  if (host !== undefined) {
    host = String(host);
    if (host === "::1") host = "[::1]";
    const authority = new URL(targetProtocol + "//" + host);
    base.protocol = authority.protocol;
    base.hostname = authority.hostname;
    if (authority.port) base.port = authority.port;
  } else base.protocol = targetProtocol;
  if (options.port !== undefined) base.port = String(options.port);
  if (options.auth) throw rejected();
  return base;
}

export function installLocalNetworkPolicy(verify) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, options) => {
    const url =
      typeof input === "string" || input instanceof URL ? input : input.url;
    if (!allowedLocalTarget(url, verify)) throw rejected();
    // A permitted endpoint cannot redirect a request to an unapproved origin.
    return realFetch(input, { ...options, redirect: "error" });
  };
  for (const [module, protocol] of [
    [http, "http:"],
    [https, "https:"],
  ]) {
    for (const name of ["request", "get"]) {
      const original = module[name];
      module[name] = function (input, options, ...rest) {
        let url;
        try {
          url = requestTarget(input, options, protocol);
        } catch {
          throw rejected();
        }
        if (!allowedLocalTarget(url, verify)) throw rejected();
        return original.call(this, input, options, ...rest);
      };
    }
  }
  syncBuiltinESMExports();
  const NativeWebSocket = globalThis.WebSocket;
  if (NativeWebSocket) {
    globalThis.WebSocket = class LocalWebSocket extends NativeWebSocket {
      constructor(value, protocols) {
        let u;
        try {
          u = new URL(value);
          if (!["ws:", "wss:"].includes(u.protocol)) throw rejected();
          u.protocol = u.protocol === "wss:" ? "https:" : "http:";
        } catch {
          throw rejected();
        }
        if (!allowedLocalTarget(u, verify)) throw rejected();
        super(value, protocols);
      }
    };
  }
}

if (process.env.TRADEX_LOCAL_RUNTIME === "1") {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.VERCEL ||
    process.env.NETLIFY ||
    !validDevOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL)
  )
    throw Error("Local runtime requires the verified TradeX Dev target.");
  installLocalNetworkPolicy(process.env.TRADEX_LOCAL_VERIFY === "true");
}
