import { registerLocal } from "@/features/authentication/service";
import { registerSchema } from "@/lib/validation/auth";
import { publicRoute } from "@/lib/server/api";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { createSession, homeFor } from "@/lib/server/session";
export const POST = publicRoute(registerSchema, async ({ body, req }) => {
  rateLimit(`register:${clientIp(req)}`, 60, 3600_000);
  const u = await registerLocal(body);
  await createSession(u);
  return { home: homeFor(u.role) };
});
