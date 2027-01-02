import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/config/constants";

export type ThemeChoice = "system" | "light" | "dark";

function readTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(STORAGE_KEYS.theme);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

const prefersDark = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-color-scheme: dark)").matches;

/** System / light / dark. Sets data-theme on <html>; CSS tokens do the rest. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeChoice>(readTheme);
  const [systemDark, setSystemDark] = useState(prefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      /* storage unavailable */
    }
  }, [theme]);

  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // A plain light/dark flip. "system" only ever matters as the initial, unset state (before the
  // user has touched the toggle) — cycling away from it always jumps to whichever side isn't
  // already on screen, so every click visibly changes the theme, even if the OS preference
  // happens to match where you're flipping to/from.
  const cycle = useCallback(
    () =>
      setTheme((t) =>
        t === "system"
          ? systemDark
            ? "light"
            : "dark"
          : t === "dark"
            ? "light"
            : "dark",
      ),
    [systemDark],
  );
  /** What's actually on screen right now, resolving "system" against the OS preference. */
  const resolved: "light" | "dark" =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;
  return { theme, resolved, setTheme, cycle };
}
