"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Confirm, Select } from "@/components/ui";
import { api, messageOf } from "@/lib/client";
const NAMES: Record<string, string> = { STUDENT: "Student", TEACHER: "Teacher", ADMIN: "Admin" };
export function RoleSelect({ id, role, name }: { id: string; role: string; name: string }) {
  const [next, setNext] = useState<string | null>(null), router = useRouter();
  const save = async () => { try { await api(`/api/admin/users/${id}`, "PATCH", { role: next }); toast.success(`${name} is now ${NAMES[next!].toLowerCase()}.`); router.refresh(); } catch (e) { toast.error(messageOf(e)); } setNext(null); };
  return <><Select aria-label={`Role of ${name}`} className="h-9 w-32" value={next ?? role} onChange={(e) => setNext(e.target.value)}>{Object.entries(NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Confirm open={!!next && next !== role} onOpenChange={(o) => !o && setNext(null)} title={`Make ${name} ${next === "ADMIN" ? "an administrator" : `a ${NAMES[next ?? role].toLowerCase()}`}?`} description={next === "ADMIN" ? "Administrators can see and change everything, including other accounts." : next === "TEACHER" ? "Teachers can create classes, edit learning content and see the work of students in their classes." : "The person loses access to teaching tools."} action="Change role" onConfirm={save} /></>;
}
