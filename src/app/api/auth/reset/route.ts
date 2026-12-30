import { z } from "zod";
import { resetPassword } from "@/features/authentication/service";
import { passwordSchema } from "@/lib/validation/auth";
import { publicRoute } from "@/lib/server/api";
export const POST = publicRoute(z.object({ token: z.string().min(20).max(100), password: passwordSchema }), ({ body }) => resetPassword(body.token, body.password));
