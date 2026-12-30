import { askTutor, tutorInput } from "@/features/ai/tutor";
import { route } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";
export const POST = route(["STUDENT"], tutorInput, ({ user, body }) => {
  rateLimit(`tutor:${user.id}`, 15, 60_000);
  return askTutor(user.id, body);
});
