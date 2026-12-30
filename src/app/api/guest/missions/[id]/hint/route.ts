import { z } from "zod";
import { guestHints } from "@/features/guest/service";
import { publicRoute } from "@/lib/server/api";
import { limitVisitor } from "@/lib/server/rate-limit";
export const POST = publicRoute(z.object({ count: z.number().int().min(1).max(20) }), ({ req, params, body }) => { limitVisitor(req); return guestHints(params.id, body.count); });
