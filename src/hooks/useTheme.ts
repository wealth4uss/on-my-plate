import { useEffect, useLayoutEffect, useState } from "react";

export type ThemePreference = "light" | "dark" | "system";
export const THEME_KEY = "on-my-plate:theme:v1";
const QUERY = "(prefers-color-scheme: dark)";
const SAVE_ERROR =
  "Your theme works for this visit, but this browser could not save your preference.";

function validPreference(value: string | null): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

function readPreference() {
  try {
    return {
      preference: validPreference(window.localStorage.getItem(THEME_KEY)),
      error: null as string | null,
    };
  } catch {
    return { preference: "system" as ThemePreference, error: SAVE_ERROR };
  }
}

function systemIsDark() {
  return (
    typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches
  );
}

/** Theme preferences are independent from the existing, versioned meal store. */
export function useTheme() {
  const [initial] = useState(readPreference);
  const [preference, updatePreference] = useState<ThemePreference>(
    initial.preference,
  );
  const [error, setError] = useState(initial.error);
  const [systemDark, setSystemDark] = useState(systemIsDark);
  const resolved: "light" | "dark" =
    preference === "system" ? (systemDark ? "dark" : "light") : preference;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    document
      .getElementById("app-manifest")
      ?.setAttribute(
        "href",
        resolved === "dark"
          ? "/manifest-dark.webmanifest"
          : "/manifest.webmanifest",
      );
    document
      .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      ?.setAttribute(
        "content",
        resolved === "dark" ? "black-translucent" : "default",
      );
    document
      .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute("content", resolved === "dark" ? "#000000" : "#F2F2F7");
  }, [resolved]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(QUERY);
    const change = () => setSystemDark(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== THEME_KEY && event.key !== null) return;
      const next = readPreference();
      updatePreference(next.preference);
      setError(next.error);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function setPreference(next: ThemePreference) {
    updatePreference(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
      setError(null);
    } catch {
      setError(SAVE_ERROR);
    }
  }

  return { preference, resolved, setPreference, error };
}
