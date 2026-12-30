import type { Role } from "@prisma/client";
import Link from "@/components/ui/link";
import { date } from "@/components/mission/labels";
import { RoleSelect } from "@/components/teacher/role-select";
import { Badge, Button, Input, PageHeader, Select } from "@/components/ui";
import { ActionButton } from "@/components/ui/action";
import { DataTable } from "@/components/ui/table";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
export const metadata = { title: "Users and roles" };
const SIZE = 50;
export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; page?: string }> }) {
  const me = await requirePage("ADMIN"), s = await searchParams, q = s.q?.trim() ?? "", role = ["STUDENT", "TEACHER", "ADMIN"].includes(s.role ?? "") ? (s.role as Role) : undefined, page = Math.max(1, Math.min(10_000, Number.parseInt(s.page ?? "1") || 1)), match = { contains: q, mode: "insensitive" as const };
  const where = { role, ...(q ? { OR: [{ name: match }, { email: match }] } : {}) }, [rows, total] = await Promise.all([db.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * SIZE, take: SIZE, select: { id: true, name: true, email: true, role: true, disabled: true, createdAt: true } }), db.user.count({ where })]);
  const link = (n: number) => `?${new URLSearchParams({ q, role: role ?? "", page: String(n) })}`;
  return <><PageHeader title="Users and roles" description={`${total} ${total === 1 ? "account" : "accounts"}. People create their own student account. Change the role here to make someone a teacher.`} /><form className="mb-5 flex flex-wrap gap-2"><Input name="q" defaultValue={q} aria-label="Search by name or email" placeholder="Name or email" className="w-64" /><Select name="role" aria-label="Role" className="w-36" defaultValue={role ?? ""}><option value="">All roles</option><option value="STUDENT">Student</option><option value="TEACHER">Teacher</option><option value="ADMIN">Admin</option></Select><Button type="submit" variant="outline">Search</Button></form>
    <DataTable empty="No account matches" head={["Name", "Email", "Role", "Joined", "Access", ""]} rows={rows.map((u) => ({ key: u.id, cells: [<span key="n" className="font-medium">{u.name}</span>, u.email, u.id === me.id ? "Admin (you)" : <RoleSelect key={u.role} id={u.id} role={u.role} name={u.name} />, <span key="d" className="whitespace-nowrap">{date(u.createdAt)}</span>, <Badge key="s" tone={u.disabled ? "danger" : "good"}>{u.disabled ? "Disabled" : "Active"}</Badge>, u.id === me.id ? null : <ActionButton key="b" size="sm" variant={u.disabled ? "outline" : "danger"} path={`/api/admin/users/${u.id}`} method="PATCH" body={{ disabled: !u.disabled }} done={u.disabled ? "Access restored." : "Access disabled."} confirm={u.disabled ? undefined : { title: `Disable ${u.name}?`, description: "The person is signed out everywhere and cannot log in. Their work is kept.", action: "Disable access" }}>{u.disabled ? "Enable" : "Disable"}</ActionButton>] }))} />
    {total > SIZE && <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">{page > 1 && <Button asChild size="sm" variant="outline"><Link href={link(page - 1)}>Previous</Link></Button>}<span>Page {page} of {Math.ceil(total / SIZE)}</span>{page * SIZE < total && <Button asChild size="sm" variant="outline"><Link href={link(page + 1)}>Next</Link></Button>}</nav>}</>;
}
