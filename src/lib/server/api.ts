import "server-only";
import { Prisma, type Role } from "@prisma/client";
import { type NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { ContentError } from "@/features/missions/compile";
import { appUrl } from "./env";
import { AppError } from "./errors";
import { getUser, type SessionUser } from "./session";

type Ctx = { params: Promise<Record<string, string>> };
type Args<B, U> = { user: U; body: B; params: Record<string, string>; req: NextRequest };
const MAX_BODY = 1_000_000;

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try { return new URL(origin).host === req.headers.get("host") || origin === appUrl(); } catch { return false; }
}
async function run(req: NextRequest, ctx: Ctx, roles: Role[] | null, schema: z.ZodType | null, fn: (a: Args<never, never>) => Promise<unknown>) {
  try {
    if (req.method !== "GET" && !sameOrigin(req)) throw new AppError(403, "This request came from another site.");
    const user = roles ? await getUser() : null;
    if (roles && !user) throw new AppError(401, "Please sign in again.");
    if (roles && !roles.includes(user!.role)) throw new AppError(403, "You do not have access to this.");
    let body: unknown;
    if (schema) {
      const text = await req.text();
      if (text.length > MAX_BODY) throw new AppError(413, "This request is too large.");
      let raw: unknown;
      try { raw = text ? JSON.parse(text) : {}; } catch { throw new AppError(400, "The request is not valid JSON."); }
      const r = schema.safeParse(raw);
      if (!r.success) { const i = r.error.issues[0]; throw new AppError(400, `${i.path.length ? `${i.path.join(".")}: ` : ""}${i.message}`); }
      body = r.data;
    }
    const out = await fn({ user, body, params: await ctx.params, req } as unknown as Args<never, never>);
    return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ContentError) return NextResponse.json({ error: e.message }, { status: 422 });
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2025") return NextResponse.json({ error: "This item no longer exists." }, { status: 404 });
      if (e.code === "P2002") return NextResponse.json({ error: "This already exists." }, { status: 409 });
      if (e.code === "P2003") return NextResponse.json({ error: "This item is still used elsewhere or refers to something that does not exist." }, { status: 409 });
    }
    console.error(req.method, req.nextUrl.pathname, e);
    return NextResponse.json({ error: "Something went wrong on the server. Please try again." }, { status: 500 });
  }
}
export const STAFF: Role[] = ["TEACHER", "ADMIN"];
/** Every authenticated endpoint is created here: origin, role and input checks cannot be skipped. */
export function route<S extends z.ZodType>(roles: Role[], schema: S, fn: (a: Args<z.output<S>, SessionUser>) => Promise<unknown>): (req: NextRequest, ctx: Ctx) => Promise<Response>;
export function route(roles: Role[], schema: null, fn: (a: Args<undefined, SessionUser>) => Promise<unknown>): (req: NextRequest, ctx: Ctx) => Promise<Response>;
export function route(roles: Role[], schema: z.ZodType | null, fn: (a: never) => Promise<unknown>) {
  return (req: NextRequest, ctx: Ctx) => run(req, ctx, roles, schema, fn as never);
}
export function publicRoute<S extends z.ZodType>(schema: S, fn: (a: Args<z.output<S>, null>) => Promise<unknown>) {
  return (req: NextRequest, ctx: Ctx) => run(req, ctx, null, schema, fn as never);
}
