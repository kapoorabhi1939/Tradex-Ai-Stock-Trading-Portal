// Test-process network firewall. This file is never imported by the application.
if (
  process.env.TRADEX_QA_RUNTIME !== "loopback" ||
  process.env.NODE_ENV === "production"
)
  throw Error("Local QA preload requires development opt-in");
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url,
  );
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
    throw Error("External network blocked by local QA firewall");
  return realFetch(input, options);
};
