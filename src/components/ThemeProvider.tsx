"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  ReactNode,
} from "react";

type Theme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("alphit-theme-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("alphit-theme-change", callback);
  };
}

function getThemeSnapshot(): Theme {
  const stored = window.localStorage.getItem("alphit-theme");
  return stored === "dark" ? "dark" : "light";
}

function getThemeServerSnapshot(): Theme {
  return "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const storedTheme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const [overrideTheme, setOverrideTheme] = useState<Theme | null>(null);
  const theme = overrideTheme ?? storedTheme;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  function applyTheme(next: Theme) {
    setOverrideTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    window.localStorage.setItem("alphit-theme", next);
    window.dispatchEvent(new Event("alphit-theme-change"));
  }

  function setTheme(next: Theme) {
    applyTheme(next);
  }

  function toggleTheme() {
    applyTheme(theme === "light" ? "dark" : "light");
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  // Em alguns cenários (ex.: hot-reload/boundaries), um consumer pode
  // renderizar antes do provider montar. Em vez de quebrar a tela inteira,
  // retornamos um fallback seguro.
  if (!ctx) {
    return {
      theme: "dark" as Theme,
      setTheme: () => {},
      toggleTheme: () => {},
      mounted: false,
    };
  }
  return ctx;
}
