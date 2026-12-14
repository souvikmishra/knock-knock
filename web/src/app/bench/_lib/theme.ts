import { KEY } from "./changes";

// The bench's page chrome: follow the system, or pick light or dark. The assets' own colours never change.
export type Theme = "system" | "light" | "dark";
export const THEME_KEY = KEY + "-theme";
export const isTheme = (t: unknown): t is Theme => t === "system" || t === "light" || t === "dark";

/** Dark or not, for a theme; System reads the OS setting. The film is always light, as approved. */
export function isDark(theme: Theme, film: boolean): boolean {
  if (film) return false;
  return theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
}

// Run in <head> before first paint, so a dark pick never flashes light. Keep it in step with isDark.
export const THEME_SCRIPT = `(function(){try{
if(new URLSearchParams(location.search).get("film")==="1")return;
var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});
if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark");
}catch(e){}})();`;
