"use client";
import NextLink from "next/link";
import { type ComponentProps, useState } from "react";
/**
 * Loads the target page in advance only when somebody points at, focuses or touches the link.
 * The default loads every visible link. A map or menu then sends dozens of requests per visit, which slows the server and holds up the student's own click.
 */
export default function Link({ onMouseEnter, onFocus, onTouchStart, ...p }: Omit<ComponentProps<typeof NextLink>, "prefetch">) {
  const [near, setNear] = useState(false);
  return <NextLink {...p} prefetch={near ? null : false} onMouseEnter={(e) => { setNear(true); onMouseEnter?.(e); }} onFocus={(e) => { setNear(true); onFocus?.(e); }} onTouchStart={(e) => { setNear(true); onTouchStart?.(e); }} />;
}
