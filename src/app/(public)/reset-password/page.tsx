import { ResetForm } from "@/components/layout/auth-forms";
export const metadata = { title: "New password", referrer: "no-referrer" as const };
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) { return <ResetForm token={(await searchParams).token ?? ""} />; }
