import { randomInt } from "node:crypto";
import { classSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const POST = route(STAFF, classSchema, ({ user, body }) =>
  db.class.create({ data: { ...body, teacherId: user.id, joinCode: Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("") }, select: { id: true } }));
