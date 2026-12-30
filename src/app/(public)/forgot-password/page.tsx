import { ForgotForm } from "@/components/layout/auth-forms";
import { firebaseWebConfig } from "@/lib/server/env";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Reset password");
export default function Forgot() { return <ForgotForm firebase={firebaseWebConfig()} />; }
