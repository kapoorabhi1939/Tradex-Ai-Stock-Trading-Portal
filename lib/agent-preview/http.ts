export const labHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
export const labError = (message: string, status: number) =>
  Response.json({ message }, { status, headers: labHeaders });

export async function readLabBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw Error("Analysis settings required.");
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(2_000)]);
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", abort, { once: true });
  let size = 0,
    text = "";
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      signal.throwIfAborted();
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 2_048) throw Error("Analysis settings are too large.");
      text += decoder.decode(chunk.value, { stream: true });
    }
    signal.throwIfAborted();
    return JSON.parse(text + decoder.decode());
  } finally {
    signal.removeEventListener("abort", abort);
    void reader.cancel().catch(() => {});
  }
}
