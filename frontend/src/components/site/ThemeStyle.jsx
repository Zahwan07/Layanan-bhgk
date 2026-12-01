import { useSiteSettings } from "@/lib/siteSettings";

const esc = (hex) => hex.replace("#", "\\#");

function rules(from, to) {
  const f = esc(from);
  return `.bg-\\[${f}\\]{background-color:${to}!important}.text-\\[${f}\\]{color:${to}!important}.border-\\[${f}\\]{border-color:${to}!important}`;
}

export const ThemeStyle = () => {
  const { settings } = useSiteSettings();
  const css = [
    settings.primary_color && settings.primary_color.toLowerCase() !== "#213468" ? rules("#213468", settings.primary_color) : "",
    settings.accent_color && settings.accent_color.toLowerCase() !== "#fcb617" ? rules("#FCB617", settings.accent_color) : "",
  ].join("");
  return css ? <style data-testid="theme-style">{css}</style> : null;
};
