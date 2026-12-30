"use client";
export type CodeLanguage = "python" | "javascript";
export type RunMessage = { type: "done" | "error" | "input"; output: string[]; message?: string; line?: number; prompt?: string };
const RUN_LIMIT = { python: 10_000, javascript: 5_000 }, BOOT_LIMIT = 90_000;

/**
 * Runs student code in a dedicated worker. When the program asks for input, it is started again with
 * the answers so far, which keeps input() and prompt() synchronous without shared memory.
 */
export class CodeRunner {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  constructor(readonly language: CodeLanguage) {}

  /** True when the engine is loaded or loading. */
  get started() { return !!this.ready; }
  /** Loads the engine before it is needed. A failure is reported by the next run. */
  warm() { this.boot().catch(() => {}); }
  private boot(): Promise<void> {
    if (this.ready) return this.ready;
    const w = (this.worker = new Worker(`/workers/${this.language}.js`));
    this.ready = new Promise<void>((ok, no) => {
      const timer = setTimeout(() => no(new Error("The language engine took too long to load.")), BOOT_LIMIT);
      const done = (f: () => void) => { clearTimeout(timer); w.removeEventListener("message", on); f(); };
      const on = (e: MessageEvent) => { if (e.data.type === "ready") done(ok); if (e.data.type === "failed") done(() => no(new Error(e.data.message))); };
      w.addEventListener("message", on);
      w.onerror = () => done(() => no(new Error("The language engine could not be loaded.")));
    }).catch((e) => { this.stop(); throw e; });
    return this.ready;
  }
  stop() { this.worker?.terminate(); this.worker = null; this.ready = null; this.cancel?.(); this.cancel = null; }
  private cancel: (() => void) | null = null;

  async run(code: string, inputs: string[]): Promise<RunMessage> {
    await this.boot();
    const w = this.worker!;
    return new Promise((ok) => {
      const finish = (m: RunMessage) => { clearTimeout(timer); w.removeEventListener("message", on); this.cancel = null; ok(m); };
      const on = (e: MessageEvent) => { if (["done", "error", "input"].includes(e.data.type)) finish(e.data); };
      const timer = setTimeout(() => {
        finish({ type: "error", output: [], message: `Stopped after ${RUN_LIMIT[this.language] / 1000} seconds. This looks like an infinite loop.` });
        this.stop();
      }, RUN_LIMIT[this.language]);
      this.cancel = () => finish({ type: "error", output: [], message: "Stopped." });
      w.addEventListener("message", on);
      w.postMessage({ kind: "run", code, inputs });
    });
  }
}
