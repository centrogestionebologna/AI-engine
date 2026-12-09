import { useState } from "react";
import { Moon, Sun } from "lucide-react";
import { currentTheme, toggleTheme } from "../lib/utils";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">(() => currentTheme());

  return (
    <button
      type="button"
      onClick={() => setTheme(toggleTheme())}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-fg"
      aria-label={theme === "dark" ? "Passa al tema chiaro" : "Passa al tema scuro"}
      title={theme === "dark" ? "Tema chiaro" : "Tema scuro"}
    >
      {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
