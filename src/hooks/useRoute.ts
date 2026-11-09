import { useEffect, useRef, useState } from "react";
import { isDateKey } from "../lib/dates";
import type { Path, PlannerView } from "../lib/ui";

const paths: string[] = [
  "/",
  "/planner",
  "/meals",
  "/breakfast",
  "/lunch",
  "/dinner",
  "/snacks",
  "/settings",
];
function readRoute(today: string) {
  const url = new URL(window.location.href);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const date = url.searchParams.get("date");
  const view = url.searchParams.get("view");
  return {
    path,
    date: isDateKey(date) ? date : today,
    view: (view === "week" || view === "month" ? view : "day") as PlannerView,
  };
}

export function useRoute(today: string) {
  const [route, setRoute] = useState(() => readRoute(today));
  const todayRef = useRef(today);
  const currentToday = useRef(today);
  currentToday.current = today;
  useEffect(() => {
    const pop = () => setRoute(readRoute(currentToday.current));
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    const previous = todayRef.current;
    todayRef.current = today;
    if (previous === today) return;
    setRoute((current) => {
      if (current.date !== previous) return current;
      const next = { ...current, date: today };
      if (current.path === "/planner" || current.path === "/") {
        const url = new URL(window.location.href);
        url.searchParams.set("date", today);
        window.history.replaceState(null, "", url.pathname + url.search);
      }
      return next;
    });
  }, [today]);

  function navigate(path: Path, date?: string, view?: PlannerView) {
    const next = { path, date: date ?? route.date, view: view ?? route.view };
    const query = new URLSearchParams();
    if (path === "/planner" || path === "/") {
      query.set("date", next.date);
      if (next.view !== "day") query.set("view", next.view);
    }
    const url = path + (query.size ? "?" + query.toString() : "");
    if (window.location.pathname + window.location.search !== url)
      window.history.pushState(null, "", url);
    setRoute(next);
  }
  return { ...route, known: paths.includes(route.path), navigate };
}
