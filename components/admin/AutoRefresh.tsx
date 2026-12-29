"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Re-reads the page's data every so often while the tab is open and visible,
// so a payment that just came in shows up without pressing reload.
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
 const router = useRouter();

 useEffect(() => {
 const tick = () => {
 if (document.visibilityState === "visible") router.refresh();
 };
 const id = window.setInterval(tick, seconds * 1000);
 document.addEventListener("visibilitychange", tick);
 return () => {
 window.clearInterval(id);
 document.removeEventListener("visibilitychange", tick);
 };
 }, [router, seconds]);

 return null;
}
