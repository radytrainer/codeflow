import "server-only";
import { AppError } from "./errors";
/** The address added by our own proxy. */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
/** Generous, because a whole class can share one address. */
export const limitVisitor = (req: Request) => rateLimit(`visitor:${clientIp(req)}`, 400, 60_000);
const hits = new Map<string, number[]>();
/** Per-process limiter. Put a shared limiter in the proxy when running several instances. */
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now(), recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new AppError(429, "Too many attempts. Wait a few minutes and try again.");
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.at(-1)! > windowMs) hits.delete(k);
}
