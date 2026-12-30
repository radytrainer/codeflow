import { redirect } from "next/navigation";
import { LoginForm } from "@/components/layout/auth-forms";
import { firebaseWebConfig } from "@/lib/server/env";
import { getUser, homeFor } from "@/lib/server/session";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Log in");
export default async function Login() { const u = await getUser(); if (u) redirect(homeFor(u.role)); return <LoginForm firebase={firebaseWebConfig()} />; }
