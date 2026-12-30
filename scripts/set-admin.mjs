// Gives an existing account the Admin role: npm run user:admin -- person@example.com
import { PrismaClient } from "@prisma/client";
const email = process.argv[2]?.trim().toLowerCase();
if (!email) { console.error("Usage: npm run user:admin -- person@example.com"); process.exit(1); }
const db = new PrismaClient();
const { count } = await db.user.updateMany({ where: { email }, data: { role: "ADMIN" } });
console.log(count ? "The account is now an administrator." : "No account uses this email. Register first, then run this again.");
await db.$disconnect();
process.exit(count ? 0 : 1);
