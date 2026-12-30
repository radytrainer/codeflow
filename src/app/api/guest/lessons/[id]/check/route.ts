import { z } from "zod";
import { checkGuestAnswer } from "@/features/guest/service";
import { publicRoute } from "@/lib/server/api";
import { limitVisitor } from "@/lib/server/rate-limit";
export const POST = publicRoute(z.object({ contentId: z.string(), answer: z.string().max(3000) }), ({ req, params, body }) => { limitVisitor(req); return checkGuestAnswer(params.id, body.contentId, body.answer); });
