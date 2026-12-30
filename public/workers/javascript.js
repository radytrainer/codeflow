// Runs student JavaScript. Its Content-Security-Policy blocks network access; these removals add a second layer.
const send = self.postMessage.bind(self);
for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "indexedDB", "caches", "Worker", "BroadcastChannel", "WebTransport", "navigator"])
  for (let o = self; o; o = Object.getPrototypeOf(o)) try { delete o[name]; } catch { /* not configurable */ }

const MAX_OUTPUT = 20000;
const show = (v, nested, depth = 0) => {
  if (Array.isArray(v)) return depth > 6 ? "[...]" : `[${v.slice(0, 1000).map((x) => show(x, true, depth + 1)).join(", ")}]`;
  if (typeof v === "string") return nested ? `'${v}'` : v;
  if (v && typeof v === "object") { try { return JSON.stringify(v); } catch { return "[object]"; } }
  return String(v);
};
self.onmessage = ({ data: { code, inputs } }) => {
  const output = [], NEED = {}, state = { size: 0, need: null };
  let used = 0;
  const log = (...args) => {
    const line = args.map((a) => show(a)).join(" ");
    if ((state.size += line.length + 1) > MAX_OUTPUT) throw new Error("The program produced too much output and was stopped.");
    output.push(line);
  };
  const prompt = (text = "") => {
    if (state.need !== null) throw NEED;
    if (used < inputs.length) return inputs[used++];
    state.need = String(text);
    throw NEED;
  };
  let seed = 42;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  try {
    new Function("console", "prompt", "self", "globalThis", "postMessage", `"use strict";\n${code}`)({ log, error: log, warn: log, info: log }, prompt, undefined, undefined, undefined);
    send(state.need !== null ? { type: "input", prompt: state.need, output } : { type: "done", output });
  } catch (e) {
    if (state.need !== null) return send({ type: "input", prompt: state.need, output });
    const at = /<anonymous>:(\d+):\d+/.exec(e?.stack ?? "");
    send({ type: "error", message: e instanceof Error ? `${e.name}: ${e.message}` : String(e), line: at ? Math.max(1, Number(at[1]) - 3) : undefined, output });
  }
};
send({ type: "ready" });
