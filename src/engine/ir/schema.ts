import { z } from "zod";
import type { Expr, Program, Stmt } from "./types";

/** Runtime schema used when an IR document crosses a trust boundary. */
const exprSchema: z.ZodType<Expr> = z.lazy(() =>
  z.discriminatedUnion("k", [
    z.object({ k: z.literal("num"), v: z.number(), float: z.boolean().optional() }),
    z.object({ k: z.literal("str"), v: z.string() }),
    z.object({ k: z.literal("bool"), v: z.boolean() }),
    z.object({ k: z.literal("null") }),
    z.object({ k: z.literal("var"), name: z.string() }),
    z.object({ k: z.literal("list"), items: z.array(exprSchema) }),
    z.object({ k: z.literal("index"), obj: exprSchema, index: exprSchema }),
    z.object({ k: z.literal("bin"), op: z.enum(["+", "-", "*", "/", "//", "%", "**"]), l: exprSchema, r: exprSchema }),
    z.object({ k: z.literal("cmp"), op: z.enum(["==", "!=", "<", "<=", ">", ">=", "in"]), l: exprSchema, r: exprSchema }),
    z.object({ k: z.literal("logic"), op: z.enum(["and", "or"]), l: exprSchema, r: exprSchema }),
    z.object({ k: z.literal("not"), e: exprSchema }),
    z.object({ k: z.literal("neg"), e: exprSchema }),
    z.object({ k: z.literal("call"), name: z.string(), args: z.array(exprSchema) }),
    z.object({ k: z.literal("tpl"), parts: z.array(z.union([z.string(), exprSchema])) }),
  ]),
) as z.ZodType<Expr>;

const base = { id: z.string().min(1), line: z.number().int().optional() };
const stmtSchema: z.ZodType<Stmt> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.object({ ...base, type: z.literal("assignment"), variable: z.string(), indices: z.array(exprSchema).optional(), value: exprSchema }),
    z.object({ ...base, type: z.literal("input"), variable: z.string(), inputType: z.enum(["text", "number", "integer"]), prompt: exprSchema.optional() }),
    z.object({ ...base, type: z.literal("output"), values: z.array(exprSchema) }),
    z.object({ ...base, type: z.literal("if"), condition: exprSchema, then: z.array(stmtSchema), else: z.array(stmtSchema) }),
    z.object({ ...base, type: z.literal("while"), condition: exprSchema, body: z.array(stmtSchema) }),
    z.object({ ...base, type: z.literal("for"), variable: z.string(), start: exprSchema, stop: exprSchema, step: exprSchema, inclusive: z.boolean(), body: z.array(stmtSchema) }),
    z.object({ ...base, type: z.literal("forEach"), variable: z.string(), iterable: exprSchema, body: z.array(stmtSchema) }),
    z.object({ ...base, type: z.literal("call"), name: z.string(), args: z.array(exprSchema), assignTo: z.string().optional() }),
    z.object({ ...base, type: z.literal("return"), value: exprSchema.optional() }),
    z.object({ ...base, type: z.literal("arrayOp"), op: z.enum(["append", "insert", "remove", "pop", "sort", "reverse"]), array: z.string(), index: exprSchema.optional(), value: exprSchema.optional(), assignTo: z.string().optional() }),
    z.object({ ...base, type: z.literal("break") }),
    z.object({ ...base, type: z.literal("continue") }),
  ]),
) as z.ZodType<Stmt>;

export const programSchema: z.ZodType<Program> = z.object({
  version: z.literal(1),
  startId: z.string(),
  endId: z.string(),
  functions: z.array(z.object({ ...base, name: z.string(), params: z.array(z.string()), body: z.array(stmtSchema) })),
  body: z.array(stmtSchema),
}) as z.ZodType<Program>;

export const serializeProgram = (p: Program) => JSON.stringify(p);
export const deserializeProgram = (json: string): Program => programSchema.parse(JSON.parse(json));
