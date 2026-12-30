import { z } from "zod";
import { checkLessonAnswer } from "@/features/learning/service";
import { route } from "@/lib/server/api";
export const POST = route(["STUDENT"], z.object({ contentId: z.string(), answer: z.string().max(3000) }), ({ user, params, body }) => checkLessonAnswer(user.id, params.id, body.contentId, body.answer));
