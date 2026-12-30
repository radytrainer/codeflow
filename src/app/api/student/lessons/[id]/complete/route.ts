import { z } from "zod";
import { completeLesson } from "@/features/learning/service";
import { route } from "@/lib/server/api";
export const POST = route(["STUDENT"], z.object({ answers: z.record(z.string(), z.string().max(3000)) }), ({ user, params, body }) => completeLesson(user.id, params.id, body.answers));
