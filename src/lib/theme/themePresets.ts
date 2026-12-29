export const THEME_STUDIO_STORAGE_KEY = "zivo-look-atelier";

export type ThemePresetId =
  | "zivo"
  | "mono"
  | "wine"
  | "navy"
  | "sand"
  | "forest"
  | "cyan";

export const COLOR_CONTROLS = [
  { key: "header", label: "Header" },
  { key: "page", label: "Page" },
  { key: "button", label: "Button" },
  { key: "text", label: "Text" },
  { key: "muted", label: "Muted" },
  { key: "price", label: "Price" },
  { key: "section", label: "Section" },
  { key: "card", label: "Card" },
  { key: "media", label: "Image" },
  { key: "border", label: "Border" },
] as const;

export type ColorKey = (typeof COLOR_CONTROLS)[number]["key"];
export type ThemeColors = Record<ColorKey, string>;

export const SCALE_CONTROLS = [
  {
    key: "carousel",
    label: "Carousel title",
    prop: "--zivo-glyph-reel-heading-scale",
    base: "clamp(1.75rem, 3.2vw, 2.5rem)",
    leadingProp: "--zivo-glyph-reel-heading-rhythm",
    leading: "1.3",
  },
  {
    key: "hero",
    label: "Page title",
    prop: "--zivo-glyph-screen-masthead-scale",
    base: "clamp(1.85rem, 3.2vw, 2.6rem)",
    leadingProp: "--zivo-glyph-screen-masthead-rhythm",
    leading: "1.15",
  },
  {
    key: "block",
    label: "Block title",
    prop: "--zivo-glyph-chunk-heading-scale",
    base: "clamp(1.5rem, 2.2vw, 2rem)",
    leadingProp: "--zivo-glyph-chunk-heading-rhythm",
    leading: "1.3",
  },
  {
    key: "section",
    label: "Section title",
    prop: "--zivo-glyph-lane-heading-scale",
    base: "1.25rem",
    leadingProp: "--zivo-glyph-lane-heading-rhythm",
    leading: "1.3",
  },
  {
    key: "product",
    label: "Product name",
    prop: "--zivo-glyph-shelf-heading-scale",
    base: "2rem",
    leadingProp: "--zivo-glyph-shelf-heading-rhythm",
    leading: "1.3",
  },
  {
    key: "card",
    label: "Card title",
    prop: "--zivo-glyph-tile-heading-scale",
    base: "0.95rem",
    leadingProp: "--zivo-glyph-tile-heading-rhythm",
    leading: "1.35",
  },
  {
    key: "menu",
    label: "Menu",
    prop: "--zivo-glyph-rail-scale",
    base: "0.85rem",
    leadingProp: "--zivo-glyph-rail-rhythm",
    leading: "1",
  },
  {
    key: "lead",
    label: "Lead",
    prop: "--zivo-glyph-deck-scale",
    base: "1.125rem",
    leadingProp: "--zivo-glyph-deck-rhythm",
    leading: "var(--zivo-stroke-tall-ground)",
  },
  {
    key: "price",
    label: "Price",
    prop: "--zivo-glyph-cost-scale",
    base: "0.95rem",
    leadingProp: "--zivo-glyph-cost-rhythm",
    leading: "1.2",
  },
  {
    key: "priceLg",
    label: "Large price",
    prop: "--zivo-glyph-cost-lrg-scale",
    base: "2rem",
    leadingProp: "--zivo-glyph-cost-lrg-rhythm",
    leading: "1.3",
  },
] as const;

export type ScaleKey = (typeof SCALE_CONTROLS)[number]["key"];
export type ThemeScales = Record<ScaleKey, number>;

export const FONT_OPTIONS = [
  { id: "default", label: "Default", stack: "" },
  {
    id: "sans",
    label: "System sans",
    stack:
      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  {
    id: "serif",
    label: "System serif",
    stack: 'Georgia, "Times New Roman", Times, serif',
  },
  {
    id: "mono",
    label: "Monospace",
    stack:
      'ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
  },
] as const;

export type FontId = (typeof FONT_OPTIONS)[number]["id"];

export type ThemeChoice = {
  carouselLayout: "immersive" | "split";
  presetId: ThemePresetId;
  scales: ThemeScales;
  leading: number;
  space: number;
  radius: number;
  borderWidth: number;
  tracking: number;
  fontBody: FontId;
  fontTitle: FontId;
  colors: ThemeColors;
};

export type ThemePreset = {
  id: ThemePresetId;
  label: string;
  swatch: [string, string];
  vars: Record<string, string>;
};

export const TITLE_SCALE_MIN = 0.6;
export const TITLE_SCALE_MAX = 2;
export const RADIUS_MIN = 0;
export const RADIUS_MAX = 24;
export const RADIUS_DEFAULT = 4;
export const BORDER_WIDTH_MIN = 0;
export const BORDER_WIDTH_MAX = 4;
export const BORDER_WIDTH_DEFAULT = 1;
export const TRACKING_MIN = 0;
export const TRACKING_MAX = 0.2;

const TRACKING_PROPS = [
  "--zivo-glyph-reel-heading-kern",
  "--zivo-glyph-screen-masthead-kern",
  "--zivo-glyph-chunk-heading-kern",
  "--zivo-glyph-lane-heading-kern",
  "--zivo-glyph-shelf-heading-kern",
  "--zivo-glyph-tile-heading-kern",
  "--zivo-glyph-deck-kern",
  "--zivo-glyph-cost-kern",
  "--zivo-glyph-cost-lrg-kern",
] as const;

const COLOR_TARGETS: Record<ColorKey, string[]> = {
  header: ["--zivo-fill-night", "--zivo-fill-headrail"],
  page: ["--zivo-fill-canvas", "--zivo-fill-matter", "--zivo-skin-opaque-core"],
  button: [
    "--zivo-tone-main",
    "--zivo-look-ctl-mainish-fillbg",
    "--zivo-look-ctl-bag-fillbg",
  ],
  text: ["--zivo-ink", "--zivo-tone-highlight"],
  muted: ["--zivo-ink-quiet"],
  price: ["--zivo-ink-cost"],
  section: ["--zivo-fill-lane", "--zivo-skin-opaque-lane"],
  card: ["--zivo-shelf-core", "--zivo-skin-opaque-tile"],
  media: ["--zivo-shelf-photoarea"],
  border: ["--zivo-edge", "--zivo-edge-tile"],
};

const FONT_PROPS = [
  "--zivo-glyph-stack",
  "--zivo-glyph-show",
  "--zivo-glyph-masthead",
] as const;

const BORDER_PROPS = ["--zivo-rim", "--zivo-rim-tile"] as const;

const SPACE_STEPS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 48, 64];
const SPACE_PROPS = [
  ...SPACE_STEPS.map((step) => `--zivo-gap-${step}`),
  "--zivo-inset-tile",
  "--zivo-holder-inset",
];

const RADIUS_PROPS = [
  "--zivo-corner-sml",
  "--zivo-corner-mid",
  "--zivo-corner-lrg",
  "--zivo-corner-xlrg",
] as const;

type Palette = {
  primary: string;
  secondary: string;
  accent: string;
  bg: string;
  bgContent: string;
  bgSection: string;
  bgDark: string;
  bgTopbar: string;
  productMedia: string;
  productBody: string;
  text: string;
  textMuted: string;
  textLight: string;
  textPrice: string;
  border: string;
  borderCard: string;
  btn: string;
  btnText: string;
};

function paletteVars(input: Palette): Record<string, string> {
  return {
    "--zivo-tone-main": input.primary,
    "--zivo-tone-alt": input.secondary,
    "--zivo-tone-highlight": input.accent,
    "--zivo-fill-canvas": input.bg,
    "--zivo-fill-matter": input.bgContent,
    "--zivo-fill-lane": input.bgSection,
    "--zivo-fill-night": input.bgDark,
    "--zivo-fill-headrail": input.bgTopbar,
    "--zivo-shelf-photoarea": input.productMedia,
    "--zivo-shelf-core": input.productBody,
    "--zivo-ink": input.text,
    "--zivo-ink-quiet": input.textMuted,
    "--zivo-ink-pale": input.textLight,
    "--zivo-ink-cost": input.textPrice,
    "--zivo-edge": input.border,
    "--zivo-edge-tile": input.borderCard,
    "--zivo-look-ctl-mainish-fillbg": input.btn,
    "--zivo-look-ctl-mainish-wording": input.btnText,
    "--zivo-look-ctl-bag-fillbg": input.btn,
    "--zivo-skin-opaque-lane": input.bgSection,
    "--zivo-skin-opaque-tile": input.productBody,
    "--zivo-skin-opaque-core": input.bgContent,
  };
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "zivo",
    label: "Zivo",
    swatch: ["#2f3c45", "#4b5a65"],
    vars: paletteVars({
      primary: "#4b5a65",
      secondary: "#8a8580",
      accent: "#384650",
      bg: "#ffffff",
      bgContent: "#ffffff",
      bgSection: "#f1eee8",
      bgDark: "#2f3c45",
      bgTopbar: "#2f3c45",
      productMedia: "#ebe6df",
      productBody: "#faf9f7",
      text: "#2f3a42",
      textMuted: "#767676",
      textLight: "#c9c4bc",
      textPrice: "#33424c",
      border: "#ddd7ce",
      borderCard: "#e6e1d8",
      btn: "#4b5a65",
      btnText: "#ffffff",
    }),
  },
  {
    id: "mono",
    label: "Mono",
    swatch: ["#111111", "#ffffff"],
    vars: paletteVars({
      primary: "#111111",
      secondary: "#4d4d4d",
      accent: "#111111",
      bg: "#ffffff",
      bgContent: "#ffffff",
      bgSection: "#f3f3f3",
      bgDark: "#111111",
      bgTopbar: "#111111",
      productMedia: "#ececec",
      productBody: "#f7f7f7",
      text: "#111111",
      textMuted: "#5c5c5c",
      textLight: "#f2f2f2",
      textPrice: "#111111",
      border: "#d0d0d0",
      borderCard: "#e4e4e4",
      btn: "#111111",
      btnText: "#ffffff",
    }),
  },
  {
    id: "wine",
    label: "Wine",
    swatch: ["#3c1218", "#8d6436"],
    vars: paletteVars({
      primary: "#6e1d28",
      secondary: "#c6a15a",
      accent: "#3b1218",
      bg: "#fbf7f4",
      bgContent: "#fffaf7",
      bgSection: "#f3e8e4",
      bgDark: "#3c1218",
      bgTopbar: "#2a0c10",
      productMedia: "#f0e2dc",
      productBody: "#faf3ef",
      text: "#2c1618",
      textMuted: "#7a5c5e",
      textLight: "#f6e4e2",
      textPrice: "#6e1d28",
      border: "#eadcd8",
      borderCard: "#f0e4e0",
      btn: "#6e1d28",
      btnText: "#fffaf7",
    }),
  },
  {
    id: "navy",
    label: "Navy",
    swatch: ["#0e1c33", "#c6a15a"],
    vars: paletteVars({
      primary: "#16365f",
      secondary: "#c6a15a",
      accent: "#10243f",
      bg: "#f5f7fa",
      bgContent: "#ffffff",
      bgSection: "#e6eef6",
      bgDark: "#0e1c33",
      bgTopbar: "#091422",
      productMedia: "#dce6f0",
      productBody: "#f4f7fb",
      text: "#142033",
      textMuted: "#5c6b7c",
      textLight: "#d5e2f0",
      textPrice: "#10243f",
      border: "#d5dee8",
      borderCard: "#e3eaf1",
      btn: "#16365f",
      btnText: "#f4f7fb",
    }),
  },
  {
    id: "sand",
    label: "Sand",
    swatch: ["#4a3728", "#c4a574"],
    vars: paletteVars({
      primary: "#6b4e32",
      secondary: "#c4a574",
      accent: "#3d2e22",
      bg: "#f8f3ea",
      bgContent: "#fbf6ee",
      bgSection: "#efe4d4",
      bgDark: "#4a3728",
      bgTopbar: "#3a2b1e",
      productMedia: "#eadcc8",
      productBody: "#fbf6ee",
      text: "#3d2e22",
      textMuted: "#7a6856",
      textLight: "#f3e6d4",
      textPrice: "#6b4e32",
      border: "#e4d5c2",
      borderCard: "#efe4d4",
      btn: "#6b4e32",
      btnText: "#fbf6ee",
    }),
  },
  {
    id: "forest",
    label: "Forest",
    swatch: ["#062818", "#1b8a4a"],
    vars: paletteVars({
      primary: "#0b3d24",
      secondary: "#1b8a4a",
      accent: "#0e2a18",
      bg: "#f2fbf4",
      bgContent: "#f7fdf8",
      bgSection: "#dff3e6",
      bgDark: "#0b3d24",
      bgTopbar: "#062818",
      productMedia: "#d5eadc",
      productBody: "#f3fbf5",
      text: "#0e2a18",
      textMuted: "#4d735c",
      textLight: "#d7f5e3",
      textPrice: "#0b3d24",
      border: "#cfe6d8",
      borderCard: "#e0f0e6",
      btn: "#0b3d24",
      btnText: "#f3fbf5",
    }),
  },
  {
    id: "cyan",
    label: "Cyan",
    swatch: ["#046975", "#00d6e6"],
    vars: paletteVars({
      primary: "#046975",
      secondary: "#00b8c9",
      accent: "#04343a",
      bg: "#f3fffe",
      bgContent: "#ffffff",
      bgSection: "#d8fffb",
      bgDark: "#046975",
      bgTopbar: "#034e58",
      productMedia: "#c8f4f0",
      productBody: "#f2fffe",
      text: "#04343a",
      textMuted: "#3d7178",
      textLight: "#d7fffc",
      textPrice: "#046975",
      border: "#b7e6e4",
      borderCard: "#d4f3f1",
      btn: "#046975",
      btnText: "#f2fffe",
    }),
  },
];

const COLOR_PROPS = Object.keys(THEME_PRESETS[0].vars);
const SIZE_PROPS = SCALE_CONTROLS.map((control) => control.prop);
const LEADING_PROPS = SCALE_CONTROLS.map((control) => control.leadingProp);
const TWEAK_PROPS = [
  ...COLOR_PROPS,
  ...SIZE_PROPS,
  ...LEADING_PROPS,
  ...TRACKING_PROPS,
  ...RADIUS_PROPS,
  ...BORDER_PROPS,
  ...FONT_PROPS,
  ...SPACE_PROPS,
];

function defaultScales(): ThemeScales {
  return Object.fromEntries(
    SCALE_CONTROLS.map((control) => [control.key, 1]),
  ) as ThemeScales;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function isPresetId(value: unknown): value is ThemePresetId {
  return THEME_PRESETS.some((preset) => preset.id === value);
}

export function getThemePreset(id: ThemePresetId) {
  return THEME_PRESETS.find((preset) => preset.id === id) ?? THEME_PRESETS[0];
}

export function colorsFromPreset(id: ThemePresetId): ThemeColors {
  const vars = getThemePreset(id).vars;
  return {
    header: vars["--zivo-fill-night"],
    page: vars["--zivo-fill-canvas"],
    button: vars["--zivo-look-ctl-mainish-fillbg"],
    text: vars["--zivo-ink"],
    muted: vars["--zivo-ink-quiet"],
    price: vars["--zivo-ink-cost"],
    section: vars["--zivo-fill-lane"],
    card: vars["--zivo-shelf-core"],
    media: vars["--zivo-shelf-photoarea"],
    border: vars["--zivo-edge"],
  };
}

export const DEFAULT_THEME_CHOICE: ThemeChoice = {
  carouselLayout: "immersive",
  presetId: "zivo",
  scales: defaultScales(),
  leading: 1,
  space: 1,
  radius: RADIUS_DEFAULT,
  borderWidth: BORDER_WIDTH_DEFAULT,
  tracking: 0,
  fontBody: "default",
  fontTitle: "default",
  colors: colorsFromPreset("zivo"),
};

function normalizeHex(value: unknown) {
  if (typeof value !== "string") return null;
  const hex = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-f]{3}$/.test(hex)) {
    return `#${hex
      .slice(1)
      .split("")
      .map((char) => char + char)
      .join("")}`;
  }
  return null;
}

function readColors(value: unknown, presetId: ThemePresetId): ThemeColors {
  const fallback = colorsFromPreset(presetId);
  if (!value || typeof value !== "object") return fallback;
  const raw = value as Partial<ThemeColors>;
  return Object.fromEntries(
    COLOR_CONTROLS.map((control) => [
      control.key,
      normalizeHex(raw[control.key]) ?? fallback[control.key],
    ]),
  ) as ThemeColors;
}

function channel(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

function luminance(hex: string) {
  const [r, g, b] = channel(hex).map((part) => {
    const value = part / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function onColor(hex: string) {
  return luminance(hex) > 0.42 ? "#1a1a1a" : "#ffffff";
}

function sameColors(left: ThemeColors, right: ThemeColors) {
  return COLOR_CONTROLS.every(
    (control) => left[control.key] === right[control.key],
  );
}

function themeNodes() {
  const layout = document.querySelector(".zivo-shell");
  return [document.documentElement, layout].filter(
    (node): node is HTMLElement => node instanceof HTMLElement,
  );
}

function fontStack(id: FontId) {
  return FONT_OPTIONS.find((font) => font.id === id)?.stack ?? "";
}

function isFontId(value: unknown): value is FontId {
  return FONT_OPTIONS.some((font) => font.id === value);
}

function fontIdFromLabel(label: string | undefined): FontId {
  return FONT_OPTIONS.find((font) => font.label === label)?.id ?? "default";
}

function scaled(base: string, scale: number) {
  if (scale === 1) return null;
  return `calc(${base} * ${scale})`;
}

/** CSS variables this choice overrides. The default preset emits nothing. */
export function themeChoiceDeclarations(
  choice: ThemeChoice,
): Record<string, string> {
  const decls: Record<string, string> = {};
  const preset = getThemePreset(choice.presetId);
  const presetColors = colorsFromPreset(choice.presetId);
  const colorsMatch = sameColors(choice.colors, presetColors);
  if (!(choice.presetId === "zivo" && colorsMatch)) {
    Object.assign(decls, preset.vars);
    for (const control of COLOR_CONTROLS) {
      if (choice.colors[control.key] === presetColors[control.key]) continue;
      for (const prop of COLOR_TARGETS[control.key]) {
        decls[prop] = choice.colors[control.key];
      }
    }
    if (choice.colors.button !== presetColors.button) {
      decls["--zivo-look-ctl-mainish-wording"] = onColor(choice.colors.button);
    }
  }
  for (const control of SCALE_CONTROLS) {
    const size = scaled(control.base, choice.scales[control.key]);
    if (size) decls[control.prop] = size;
    const leading = scaled(control.leading, choice.leading);
    if (leading) decls[control.leadingProp] = leading;
  }
  if (choice.tracking !== 0) {
    for (const prop of TRACKING_PROPS) decls[prop] = `${choice.tracking}em`;
  }
  if (choice.radius !== RADIUS_DEFAULT) {
    for (const prop of RADIUS_PROPS) decls[prop] = `${choice.radius}px`;
  }
  if (choice.borderWidth !== BORDER_WIDTH_DEFAULT) {
    decls["--zivo-rim"] = `${choice.borderWidth}px solid var(--zivo-edge)`;
    decls["--zivo-rim-tile"] =
      `${choice.borderWidth}px solid var(--zivo-edge-tile)`;
  }
  const body = fontStack(choice.fontBody);
  const title = fontStack(choice.fontTitle);
  if (body) decls["--zivo-glyph-stack"] = body;
  if (title) {
    decls["--zivo-glyph-show"] = title;
    decls["--zivo-glyph-masthead"] = title;
  }
  if (choice.space !== 1) {
    for (const step of SPACE_STEPS) {
      decls[`--zivo-gap-${step}`] = `${step * choice.space}px`;
    }
    decls["--zivo-inset-tile"] =
      `calc(0.9rem * ${choice.space}) calc(0.95rem * ${choice.space}) var(--zivo-gap-16)`;
    decls["--zivo-holder-inset"] = `${24 * choice.space}px`;
  }
  return decls;
}

const UNSAFE_CSS = /[{}<>]|\/\*|\*\/|url\s*\(|expression\s*\(|@import/i;

/** Published theme for `.zivo-shell`. Empty when the stylesheet default applies. */
export function themeChoiceToCss(choice: ThemeChoice | null): string {
  if (!choice) return "";
  const lines: string[] = [];
  for (const [prop, value] of Object.entries(themeChoiceDeclarations(choice))) {
    if (!prop.startsWith("--") || UNSAFE_CSS.test(value)) continue;
    lines.push(`${prop}:${value}`);
  }
  if (!lines.length) return "";
  // Match the stylesheet rule. A bare `.zivo-shell` loses to
  // `.zivo-shell[data-theme="zivo"]`, and dialogs portal to :root.
  return `:root,.zivo-shell[data-theme="zivo"]{${lines.join(";")}}`;
}

const PUBLISHED_THEME_STYLE = "style[data-zivo-look-live]";

/**
 * The palette's 100% is the stylesheet baseline. Leaving the published
 * sheet active makes 100% fall through to the saved value, while 105%
 * is still `baseline * 1.05`.
 */
export function suspendPublishedTheme(suspended: boolean) {
  if (typeof document === "undefined") return;
  const node = document.querySelector(PUBLISHED_THEME_STYLE);
  if (node instanceof HTMLStyleElement) node.disabled = suspended;
}

export function clearThemeChoice() {
  if (typeof document === "undefined") return;
  for (const node of themeNodes()) {
    for (const prop of TWEAK_PROPS) node.style.removeProperty(prop);
  }
}

export function applyThemeChoice(choice: ThemeChoice) {
  if (typeof document === "undefined") return;
  const decls = themeChoiceDeclarations(choice);
  for (const node of themeNodes()) {
    for (const prop of TWEAK_PROPS) {
      const value = decls[prop];
      if (value) node.style.setProperty(prop, value);
      else node.style.removeProperty(prop);
    }
  }
}

export function normalizeThemeChoice(value: unknown): ThemeChoice | null {
  if (!value || typeof value !== "object") return null;
  const parsed = value as Partial<ThemeChoice>;
  if (!isPresetId(parsed.presetId)) return null;
  const scales = Object.fromEntries(
    SCALE_CONTROLS.map((control) => [
      control.key,
      clamp(
        Number(parsed.scales?.[control.key]) || 1,
        TITLE_SCALE_MIN,
        TITLE_SCALE_MAX,
      ),
    ]),
  ) as ThemeScales;
  return {
    carouselLayout: parsed.carouselLayout === "split" ? "split" : "immersive",
    presetId: parsed.presetId,
    scales,
    leading: clamp(
      Number(parsed.leading) || 1,
      TITLE_SCALE_MIN,
      TITLE_SCALE_MAX,
    ),
    space: clamp(Number(parsed.space) || 1, TITLE_SCALE_MIN, TITLE_SCALE_MAX),
    radius: clamp(
      Number.isFinite(Number(parsed.radius))
        ? Number(parsed.radius)
        : RADIUS_DEFAULT,
      RADIUS_MIN,
      RADIUS_MAX,
    ),
    borderWidth: clamp(
      Number.isFinite(Number(parsed.borderWidth))
        ? Number(parsed.borderWidth)
        : BORDER_WIDTH_DEFAULT,
      BORDER_WIDTH_MIN,
      BORDER_WIDTH_MAX,
    ),
    tracking: clamp(
      Number.isFinite(Number(parsed.tracking)) ? Number(parsed.tracking) : 0,
      TRACKING_MIN,
      TRACKING_MAX,
    ),
    fontBody: isFontId(parsed.fontBody) ? parsed.fontBody : "default",
    fontTitle: isFontId(parsed.fontTitle) ? parsed.fontTitle : "default",
    colors: readColors(parsed.colors, parsed.presetId),
  };
}

export function readThemeChoice(): ThemeChoice {
  if (typeof window === "undefined") return DEFAULT_THEME_CHOICE;
  try {
    const raw = sessionStorage.getItem(THEME_STUDIO_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_CHOICE;
    return normalizeThemeChoice(JSON.parse(raw)) ?? DEFAULT_THEME_CHOICE;
  } catch {
    return DEFAULT_THEME_CHOICE;
  }
}

export function writeThemeChoice(choice: ThemeChoice) {
  sessionStorage.setItem(THEME_STUDIO_STORAGE_KEY, JSON.stringify(choice));
}

function readLines(text: string) {
  const lines = new Map<string, string[]>();
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([^:：]+)[:：]\s*(.+?)\s*$/);
    if (!match) continue;
    const key = match[1].trim();
    const value = match[2].trim();
    const list = lines.get(key);
    if (list) list.push(value);
    else lines.set(key, [value]);
  }
  return lines;
}

function firstLine(lines: Map<string, string[]>, key: string) {
  return lines.get(key)?.[0];
}

/** Color and type both use the label Price. Keep the hex and the percent apart. */
function hexLine(lines: Map<string, string[]>, key: string) {
  return lines.get(key)?.find((value) => normalizeHex(value));
}

function measureLine(lines: Map<string, string[]>, key: string) {
  return lines.get(key)?.find((value) => !normalizeHex(value));
}

function percentValue(raw: string | undefined, fallback: number) {
  if (!raw) return fallback;
  const value = Number(raw.replace("%", "").trim());
  if (!Number.isFinite(value)) return fallback;
  const scale =
    raw.includes("%") || value > TITLE_SCALE_MAX ? value / 100 : value;
  return clamp(scale, TITLE_SCALE_MIN, TITLE_SCALE_MAX);
}

function unitValue(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
) {
  if (!raw) return fallback;
  const value = Number(raw.replace(/px|em/gi, "").trim());
  if (!Number.isFinite(value)) return fallback;
  return clamp(value, min, max);
}

function percentText(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function formatThemeChoice(choice: ThemeChoice) {
  return [
    `Carousel layout: ${choice.carouselLayout === "split" ? "B" : "A"}`,
    `Palette: ${getThemePreset(choice.presetId).label}`,
    ...COLOR_CONTROLS.map(
      (control) => `${control.label}: ${choice.colors[control.key]}`,
    ),
    ...SCALE_CONTROLS.map(
      (control) =>
        `${control.label}: ${percentText(choice.scales[control.key])}`,
    ),
    `Line height: ${percentText(choice.leading)}`,
    `Spacing: ${percentText(choice.space)}`,
    `Radius: ${Math.round(choice.radius)}px`,
    `Border width: ${Math.round(choice.borderWidth)}px`,
    `Body font: ${FONT_OPTIONS.find((font) => font.id === choice.fontBody)?.label ?? "Default"}`,
    `Title font: ${FONT_OPTIONS.find((font) => font.id === choice.fontTitle)?.label ?? "Default"}`,
    `Tracking: ${choice.tracking.toFixed(2)}em`,
  ].join("\n");
}

const CONFIG_KEYS = [
  "Carousel layout",
  "Palette",
  ...COLOR_CONTROLS.map((control) => control.label),
  ...SCALE_CONTROLS.map((control) => control.label),
  "Line height",
  "Spacing",
  "Radius",
  "Border width",
  "Body font",
  "Title font",
  "Tracking",
];

export function parseThemeChoice(text: string): ThemeChoice | null {
  const lines = readLines(text);
  if (!CONFIG_KEYS.some((key) => lines.has(key))) return null;
  const preset = THEME_PRESETS.find(
    (item) => item.label === firstLine(lines, "Palette"),
  );
  const presetId = preset?.id ?? DEFAULT_THEME_CHOICE.presetId;
  const colors = colorsFromPreset(presetId);
  return {
    carouselLayout:
      firstLine(lines, "Carousel layout") === "B" ? "split" : "immersive",
    presetId,
    scales: Object.fromEntries(
      SCALE_CONTROLS.map((control) => [
        control.key,
        percentValue(measureLine(lines, control.label), 1),
      ]),
    ) as ThemeScales,
    leading: percentValue(measureLine(lines, "Line height"), 1),
    space: percentValue(measureLine(lines, "Spacing"), 1),
    radius: unitValue(
      measureLine(lines, "Radius"),
      RADIUS_DEFAULT,
      RADIUS_MIN,
      RADIUS_MAX,
    ),
    borderWidth: unitValue(
      measureLine(lines, "Border width"),
      BORDER_WIDTH_DEFAULT,
      BORDER_WIDTH_MIN,
      BORDER_WIDTH_MAX,
    ),
    tracking: unitValue(
      measureLine(lines, "Tracking"),
      0,
      TRACKING_MIN,
      TRACKING_MAX,
    ),
    fontBody: fontIdFromLabel(firstLine(lines, "Body font")),
    fontTitle: fontIdFromLabel(firstLine(lines, "Title font")),
    colors: Object.fromEntries(
      COLOR_CONTROLS.map((control) => [
        control.key,
        normalizeHex(hexLine(lines, control.label)) ?? colors[control.key],
      ]),
    ) as ThemeColors,
  };
}
