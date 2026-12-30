import { z } from "zod";
import { createResetLink } from "@/features/authentication/service";
import { publicRoute } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";
export const POST = publicRoute(z.object({ email: z.email().max(200) }), async ({ body }) => {
  rateLimit(`forgot:${body.email.toLowerCase()}`, 5, 3600_000);
  const link = await createResetLink(body.email);
  // Local accounts have no mail service. The administrator passes the link on from the server log.
  if (link) console.info(`[CodeFlow] Password reset link: ${link}`);
});
