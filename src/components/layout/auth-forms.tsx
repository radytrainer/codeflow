"use client";
import Link from "@/components/ui/link";
import { Loader2, Star } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { WorldScene } from "@/components/dashboard/world-scene";
import { useGuest } from "@/components/guest/store";
import { Field, Input, Notice } from "@/components/ui";
import { Password } from "@/components/ui/password";
import { useSubmit } from "@/components/ui/action";
import { api } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { LoginPicture, RegisterPicture } from "./auth-picture";
import { useTr } from "#tr";

export type FirebaseConfig = { apiKey: string; authDomain: string; projectId: string; appId: string } | null;
const read = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; };
const FIREBASE_ERRORS: Record<string, string> = {
  "auth/email-already-in-use": "An account with this email already exists. Log in instead.", "auth/invalid-credential": "The email or password is not correct.", "auth/wrong-password": "The email or password is not correct.",
  "auth/user-not-found": "The email or password is not correct.", "auth/weak-password": "Use a longer password.", "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.", "auth/network-request-failed": "No connection to the sign-in service. Try again.",
};
async function withFirebase<T>(config: NonNullable<FirebaseConfig>, fn: (m: typeof import("firebase/auth"), a: import("firebase/auth").Auth) => Promise<T>) {
  const [{ initializeApp, getApps }, m] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
  try { return await fn(m, m.getAuth(getApps()[0] ?? initializeApp(config))); }
  catch (e) { const code = (e as { code?: string }).code; if (code?.startsWith("auth/")) throw new Error(FIREBASE_ERRORS[code] ?? "Sign-in failed. Please try again."); throw e; }
}
/** The form stands in one of the worlds of the game, with a picture beside it on large screens. */
const Frame = ({ title, lead, children, foot, world = 7, picture }: { title: string; lead?: ReactNode; children: ReactNode; foot?: ReactNode; world?: number; picture?: ReactNode }) => (
  <WorldScene position={world} props={[[5, 30], [48, 74], [94, 22]]} propsClass="hidden lg:block" className="grid min-h-[calc(100dvh-4rem)] items-center px-3 py-8 sm:px-5 sm:py-12">
    <div className={cn("relative mx-auto grid w-full items-center gap-12", picture ? "max-w-md lg:max-w-5xl lg:grid-cols-[28rem_1fr] xl:gap-20" : "max-w-md")}>
      <div className="page-in rounded-2xl bg-card p-6 shadow-[0_10px_30px_rgb(0_0_0/0.12)] sm:p-9"><h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>{lead && <p className="mt-2 text-muted-foreground">{lead}</p>}<div className="mt-6">{children}</div>{foot && <p className="mt-6 border-t pt-5 text-sm text-muted-foreground">{foot}</p>}</div>
      {picture && <div className="hidden lg:block">{picture}</div>}
    </div>
  </WorldScene>
);
const big = "h-12 text-base";
const Go = ({ busy, children }: { busy: boolean; children: ReactNode }) => <button type="submit" disabled={busy} className="play w-full justify-center text-lg disabled:opacity-70">{busy && <Loader2 aria-hidden className="size-5 animate-spin" />}{children}</button>;
/** Tells a visitor who already played that nothing is lost. */
function Waiting() {
  const tr = useTr();
  const g = useGuest(), done = Object.keys(g.lessons).length + Object.values(g.missions).filter((m) => m.passed).length;
  return done ? <p className="mb-5 flex items-center gap-3 rounded-xl bg-accent p-3 text-sm font-medium text-accent-foreground"><Star aria-hidden className="size-5 shrink-0 fill-(--star) text-(--star)" />{tr(done === 1 ? "You finished {n} activity on this computer. You can add it to your account." : "You finished {n} activities on this computer. You can add them to your account.", { n: done })}</p> : null;
}
const A = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline">{children}</Link>;

export function LoginForm({ firebase }: { firebase: FirebaseConfig }) {
  const tr = useTr();
  const s = useSubmit(), [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const go = (e: FormEvent<HTMLFormElement>) => {
    const v = read(e);
    void s.submit(async () => {
      const { home } = firebase
        ? await withFirebase(firebase, async (m, a) => api<{ home: string }>("/api/auth/firebase", "POST", { idToken: await (await m.signInWithEmailAndPassword(a, v.email, v.password)).user.getIdToken() }))
        : await api<{ home: string }>("/api/auth/login", "POST", v);
      window.location.assign(home);
    });
  };
  return <Frame title={tr("Log in")} lead={tr("Good to see you again.")} world={2} foot={<>{tr("New here?")}{" "}<A href="/register">{tr("Create an account")}</A></>} picture={<LoginPicture email={email} password={password} busy={s.busy} failed={!!s.error} />}><Waiting />
    <form method="post" onSubmit={go} className="space-y-5">{s.error && <Notice tone="danger">{s.error}</Notice>}
      <Field label={tr("Email")}><Input name="email" type="email" autoComplete="email" required className={big} onChange={(e) => setEmail(e.target.value)} /></Field><Password label={tr("Password")} onChange={setPassword} />
      <Go busy={s.busy}>{tr("Log in")}</Go><p className="text-sm"><A href="/forgot-password">{tr("Forgot your password?")}</A></p></form></Frame>;
}
export function RegisterForm({ firebase, open }: { firebase: FirebaseConfig; open: boolean }) {
  const tr = useTr();
  const s = useSubmit(), [name, setName] = useState(""), [email, setEmail] = useState(""), [password, setPassword] = useState("");
  if (!open) return <Frame title={tr("Registration is closed")} foot={<A href="/login">{tr("Log in with an existing account")}</A>}><p className="text-muted-foreground">{tr("Ask your school administrator to open registration.")}</p></Frame>;
  const go = (e: FormEvent<HTMLFormElement>) => {
    const v = read(e);
    void s.submit(async () => {
      const { home } = firebase
        ? await withFirebase(firebase, async (m, a) => { const { user } = await m.createUserWithEmailAndPassword(a, v.email, v.password); await m.sendEmailVerification(user).catch(() => {}); return api<{ home: string }>("/api/auth/firebase", "POST", { idToken: await user.getIdToken(), name: v.name }); })
        : await api<{ home: string }>("/api/auth/register", "POST", v);
      window.location.assign(home);
    });
  };
  return <Frame title={tr("Create your account")} lead={tr("It is free, and it opens the road to all levels.")} world={1} foot={<>{tr("Already registered?")}{" "}<A href="/login">{tr("Log in")}</A></>} picture={<RegisterPicture name={name} email={email} password={password} busy={s.busy} />}><Waiting />
    <form method="post" onSubmit={go} className="space-y-5">{s.error && <Notice tone="danger">{s.error}</Notice>}
      <Field label={tr("Name")}><Input name="name" autoComplete="name" minLength={2} maxLength={80} required className={big} onChange={(e) => setName(e.target.value)} /></Field><Field label={tr("Email")}><Input name="email" type="email" autoComplete="email" required className={big} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Password label={tr("Password")} fresh onChange={setPassword} />
      <Go busy={s.busy}>{tr("Create account")}</Go><p className="text-xs text-muted-foreground">{tr("New accounts are student accounts. An administrator can change your role.")}</p></form></Frame>;
}
export function ForgotForm({ firebase }: { firebase: FirebaseConfig }) {
  const tr = useTr();
  const s = useSubmit(), [sent, setSent] = useState(false);
  const go = (e: FormEvent<HTMLFormElement>) => {
    const v = read(e);
    void s.submit(async () => {
      if (firebase) await withFirebase(firebase, (m, a) => m.sendPasswordResetEmail(a, v.email).catch((x) => { if (x.code !== "auth/user-not-found") throw x; }));
      else await api("/api/auth/forgot", "POST", v);
      setSent(true);
    });
  };
  return <Frame title={tr("Reset your password")} foot={<A href="/login">{tr("Back to log in")}</A>}>{sent ? <Notice tone="good">{firebase ? tr("If an account uses this email, a reset link is on its way.") : tr("Your request was recorded. This installation does not send email, so ask your administrator for the reset link. It is valid for one hour.")}</Notice>
    : <form method="post" onSubmit={go} className="space-y-4">{s.error && <Notice tone="danger">{s.error}</Notice>}<Field label={tr("Email")}><Input name="email" type="email" autoComplete="email" required className={big} /></Field><Go busy={s.busy}>{tr("Request reset link")}</Go></form>}</Frame>;
}
export function ResetForm({ token }: { token: string }) {
  const tr = useTr();
  const s = useSubmit(), [done, setDone] = useState(false);
  return <Frame title={tr("Choose a new password")} foot={<A href="/login">{done ? tr("Log in") : tr("Back to log in")}</A>}>{done ? <Notice tone="good">{tr("Your password was changed. You can log in now.")}</Notice> : !token ? <Notice tone="danger">{tr("This link is incomplete. Request a new one.")}</Notice>
    : <form method="post" onSubmit={(e) => { const v = read(e); void s.submit(async () => { await api("/api/auth/reset", "POST", { token, password: v.password }); setDone(true); }); }} className="space-y-4">{s.error && <Notice tone="danger">{s.error}</Notice>}<Password label={tr("New password")} fresh /><Go busy={s.busy}>{tr("Change password")}</Go></form>}</Frame>;
}
