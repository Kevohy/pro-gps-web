"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

const eventName = "themechange";
const mediaQuery = "(prefers-color-scheme: dark)";
const isDark = () => document.documentElement.classList.contains("dark");
const serverSnapshot = () => false;

function applyTheme(dark: boolean) {
  if (isDark() === dark) return;
  const root = document.documentElement;
  // Update text and surfaces together, even on elements with hover transitions.
  root.classList.add("switching-theme");
  root.classList.toggle("dark", dark);
  window.dispatchEvent(new Event(eventName));
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.remove("switching-theme"));
  });
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(mediaQuery);
  function readPreference() {
    try {
      const saved = localStorage.getItem("theme");
      applyTheme(saved === "dark" || (saved !== "light" && media.matches));
    } catch {
      // Retain this tab's selection when storage is unavailable.
    }
  }
  function onStorage(event: StorageEvent) {
    if (event.key === "theme" || event.key === null) readPreference();
  }
  window.addEventListener(eventName, onChange);
  window.addEventListener("storage", onStorage);
  media.addEventListener("change", readPreference);
  return () => {
    window.removeEventListener(eventName, onChange);
    window.removeEventListener("storage", onStorage);
    media.removeEventListener("change", readPreference);
  };
}

const modes = [
  { name: "Light", Icon: Sun },
  { name: "Dark", Icon: Moon },
] as const;

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, serverSnapshot);
  function select(next: boolean) {
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // The control also works with storage disabled.
    }
    applyTheme(next);
  }

  return (
    <div className="theme-choice" role="group" aria-label="Appearance">
      {modes.map(({ name, Icon }) => (
        <button
          key={name}
          type="button"
          title={name + " mode"}
          aria-label={name + " mode"}
          aria-pressed={name === "Dark" ? dark : !dark}
          onClick={() => select(name === "Dark")}
        >
          <Icon size={19} strokeWidth={2.1} aria-hidden />
        </button>
      ))}
    </div>
  );
}
