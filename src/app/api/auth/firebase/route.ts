import { z } from "zod";
import { loginFirebase } from "@/features/authentication/service";
import { publicRoute } from "@/lib/server/api";
import { createSession, homeFor } from "@/lib/server/session";
export const POST = publicRoute(z.object({ idToken: z.string().min(20).max(5000), name: z.string().trim().max(80).optional() }), async ({ body }) => {
  const u = await loginFirebase(body.idToken, body.name);
  await createSession(u);
  return { home: homeFor(u.role) };
});
