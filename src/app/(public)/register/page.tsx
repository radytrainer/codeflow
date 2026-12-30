import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/layout/auth-forms";
import { firebaseWebConfig } from "@/lib/server/env";
import { getUser, homeFor } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Create account");
export default async function Register() { const u = await getUser(); if (u) redirect(homeFor(u.role)); return <RegisterForm firebase={firebaseWebConfig()} open={(await getSettings()).registrationOpen} />; }
