"use client";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2, X } from "lucide-react";
import { Dialog as D, Slot, Tabs as T } from "radix-ui";
import { cloneElement, type ComponentProps, isValidElement, type ReactNode, useId } from "react";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90", outline: "border bg-card hover:bg-muted", ghost: "hover:bg-muted",
        soft: "bg-accent text-accent-foreground hover:bg-accent/75", danger: "border border-danger/40 bg-card text-danger hover:bg-danger-soft",
      },
      size: { sm: "h-9 px-3 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base", icon: "size-9" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
export function Button({ className, variant, size, asChild, loading, children, disabled, ...p }: ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean }) {
  const cls = cn(buttonVariants({ variant, size }), className);
  if (asChild) return <Slot.Root className={cls} {...p}>{children}</Slot.Root>;
  return <button type="button" className={cls} disabled={disabled || loading} {...p}>{loading && <Loader2 className="animate-spin" />}{children}</button>;
}
export const Card = ({ className, ...p }: ComponentProps<"section">) => <section className={cn("rounded-lg border bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)]", className)} {...p} />;
const badge = { neutral: "bg-muted text-muted-foreground", good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", danger: "bg-danger-soft text-danger" };
export const Badge = ({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: keyof typeof badge }) => <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium [&_svg]:size-3", badge[tone], className)} {...p} />;
const field = "w-full rounded-lg border bg-card px-3 text-sm placeholder:text-muted-foreground/70 disabled:opacity-60";
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(field, "h-10", className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn(field, "min-h-20 py-2", className)} {...p} />;
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(field, "h-10", className)} {...p} />;
/** Label, control and help text. The help is a description, so it is not part of the control's name. */
export function Field({ label, help, children, className }: { label: string; help?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId();
  return <div className={cn("space-y-1.5", className)}><label className="block space-y-1.5"><span className="block text-sm font-medium">{label}</span>{help && isValidElement<{ "aria-describedby"?: string }>(children) ? cloneElement(children, { "aria-describedby": id }) : children}</label>{help && <span id={id} className="block text-xs text-muted-foreground">{help}</span>}</div>;
}
export const Check = ({ label, className, ...p }: ComponentProps<"input"> & { label: ReactNode }) => (
  <label className={cn("flex items-start gap-2.5 text-sm", className)}><input type="checkbox" className="mt-0.5 size-4 accent-(--primary)" {...p} /><span>{label}</span></label>
);
export const Progress = ({ value, label, className }: { value: number; label: string; className?: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}><div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, value)}%` }} /></div>
);
export const PageHeader = ({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div className="max-w-2xl"><h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>{description && <p className="mt-1.5 text-muted-foreground">{description}</p>}</div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</header>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="rounded-lg border border-dashed p-8 text-center"><p className="font-medium">{title}</p>{children && <div className="mt-1.5 text-sm text-muted-foreground">{children}</div>}</div>;
export const Notice = ({ tone = "neutral", className, ...p }: ComponentProps<"div"> & { tone?: keyof typeof badge }) => <div role={tone === "danger" ? "alert" : "status"} className={cn("rounded-lg px-4 py-3 text-sm", badge[tone], tone === "neutral" && "text-foreground", className)} {...p} />;

export const Tabs = T.Root;
export const TabsContent = T.Content;
export const TabsList = ({ className, ...p }: ComponentProps<typeof T.List>) => <T.List className={cn("inline-flex gap-1 rounded-lg bg-muted p-1", className)} {...p} />;
export const TabsTrigger = ({ className, ...p }: ComponentProps<typeof T.Trigger>) => <T.Trigger className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm", className)} {...p} />;

export function Modal({ open, onOpenChange, title, description, children, wide }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}><D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/45" />
      <D.Content className={cn("fixed left-1/2 top-1/2 z-50 max-h-[88dvh] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-card p-6 shadow-xl", wide ? "max-w-2xl" : "max-w-md")} {...(description ? {} : { "aria-describedby": undefined })}>
        <D.Title className="pr-8 text-lg font-semibold">{title}</D.Title>
        {description && <D.Description className="mt-1 text-sm text-muted-foreground">{description}</D.Description>}
        <div className="mt-4">{children}</div>
        <D.Close className="absolute right-4 top-4 rounded-md p-1 hover:bg-muted" aria-label={useTr()("Close")}><X className="size-4" /></D.Close>
      </D.Content>
    </D.Portal></D.Root>
  );
}
export function Confirm({ open, onOpenChange, title, description, action, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; action: string; onConfirm: () => void }) {
  return <Modal open={open} onOpenChange={onOpenChange} title={title} description={description}><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => onOpenChange(false)}>{useTr()("Cancel")}</Button><Button variant="danger" onClick={() => { onOpenChange(false); onConfirm(); }}>{action}</Button></div></Modal>;
}
