"use client";
import { useCallback, useEffect, useState } from "react";
/** Fills the window, and the whole monitor when the browser allows it. Escape leaves. */
export function useFullScreen() {
  const [full, setFull] = useState(false);
  const toggle = useCallback((on: boolean) => {
    setFull(on);
    if (on) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);
  useEffect(() => {
    if (!full) return;
    const change = () => { if (!document.fullscreenElement) setFull(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog]")) toggle(false); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("fullscreenchange", change); window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("fullscreenchange", change); window.removeEventListener("keydown", key); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
  }, [full, toggle]);
  return [full, toggle] as const;
}
