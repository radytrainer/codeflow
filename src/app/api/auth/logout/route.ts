import { z } from "zod";
import { publicRoute } from "@/lib/server/api";
import { destroySession } from "@/lib/server/session";
export const POST = publicRoute(z.object({}), async () => { await destroySession(); });
