import { z } from "zod";
import { completeGuestLesson } from "@/features/guest/service";
import { publicRoute } from "@/lib/server/api";
import { limitVisitor } from "@/lib/server/rate-limit";
export const POST = publicRoute(z.object({ answers: z.record(z.string(), z.string().max(3000)) }), ({ req, params, body }) => { limitVisitor(req); return completeGuestLesson(params.id, body.answers); });
