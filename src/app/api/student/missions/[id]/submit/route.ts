import { submitWork, workSchema } from "@/features/submissions/service";
import { route } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";
export const POST = route(["STUDENT"], workSchema, ({ user, params, body }) => {
  rateLimit(`submit:${user.id}`, 40, 60_000);
  return submitWork(user.id, params.id, body);
});
