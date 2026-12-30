import { loginLocal } from "@/features/authentication/service";
import { loginSchema } from "@/lib/validation/auth";
import { publicRoute } from "@/lib/server/api";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { createSession, homeFor } from "@/lib/server/session";
export const POST = publicRoute(loginSchema, async ({ body, req }) => {
  rateLimit(`login:${body.email.toLowerCase()}`, 10, 10 * 60_000);
  rateLimit(`login-ip:${clientIp(req)}`, 200, 10 * 60_000);
  const u = await loginLocal(body.email, body.password);
  await createSession(u);
  return { home: homeFor(u.role) };
});
