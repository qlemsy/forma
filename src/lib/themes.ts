export interface Theme {
  id: string;
  name: string;
  light: boolean;
  accent: string;
  v: { bg: string; panel: string; card: string; line: string; ink: string; mute: string; hover: string; cell: string; scroll: string };
}

export const THEMES: Theme[] = [
  { id: "dark", name: "Dark", light: false, accent: "#6aa84f", v: { bg: "#0f0f10", panel: "#141415", card: "#19191b", line: "#27272a", ink: "#ececec", mute: "#8b8b92", hover: "#33333a", cell: "#1e1e21", scroll: "#2e2e33" } },
  { id: "black", name: "Black", light: false, accent: "#e4e4e7", v: { bg: "#000000", panel: "#070707", card: "#0f0f0f", line: "#1f1f1f", ink: "#f2f2f2", mute: "#8a8a8a", hover: "#262626", cell: "#141414", scroll: "#2a2a2a" } },
  { id: "green", name: "Green", light: false, accent: "#4ade80", v: { bg: "#07130c", panel: "#0a1a10", card: "#0e2315", line: "#1b3a25", ink: "#e6f6ea", mute: "#7fa68b", hover: "#1f4a2e", cell: "#10281a", scroll: "#1f4a2e" } },
  { id: "blue", name: "Blue", light: false, accent: "#60a5fa", v: { bg: "#0a0f1e", panel: "#0d1426", card: "#121b33", line: "#1e2a4a", ink: "#e6ecff", mute: "#8091b8", hover: "#273864", cell: "#141f3b", scroll: "#25365f" } },
  { id: "purple", name: "Purple", light: false, accent: "#a78bfa", v: { bg: "#100b1c", panel: "#150f24", card: "#1b1430", line: "#2b2148", ink: "#efe9ff", mute: "#9a8cc0", hover: "#38295f", cell: "#1e1636", scroll: "#352a58" } },
  { id: "rose", name: "Pink", light: false, accent: "#f472b6", v: { bg: "#170b11", panel: "#1d0f17", card: "#25131e", line: "#3a1d2d", ink: "#ffe9f1", mute: "#c08ca3", hover: "#4c2640", cell: "#2a1522", scroll: "#472238" } },
  { id: "white", name: "White", light: true, accent: "#3f8f2a", v: { bg: "#fafafa", panel: "#f1f1f3", card: "#ffffff", line: "#e2e2e6", ink: "#18181b", mute: "#6b6b75", hover: "#e6e6ea", cell: "#ececf0", scroll: "#cfcfd6" } },
  { id: "sand", name: "Sand", light: true, accent: "#b45309", v: { bg: "#f6f1e7", panel: "#efe8da", card: "#fbf8f1", line: "#ddd3bf", ink: "#2a2418", mute: "#7a6e58", hover: "#e4dac6", cell: "#e8dfcc", scroll: "#cfc4ac" } },
];

export const themeOf = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

export function applyTheme(id: string) {
  const th = themeOf(id);
  const el = document.documentElement;
  for (const [k, val] of Object.entries(th.v)) el.style.setProperty(`--${k}`, val);
  el.dataset.theme = th.id;
  el.dataset.mode = th.light ? "light" : "dark";
  el.style.removeProperty("background");
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", th.light ? "light" : "dark");
}
