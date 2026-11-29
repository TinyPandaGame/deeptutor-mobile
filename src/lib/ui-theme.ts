const classic = {
  bg: "#F6F8F7",
  white: "#FFFFFF",
  ink: "#183B39",
  muted: "#586E69",
  teal: "#08776F",
  pale: "#E5F3EE",
  line: "#E2EAE6",
  peach: "#FFF0E3",
  orange: "#B56529",
  danger: "#B14B45",
  dangerPale: "#FFF0EE",
  secondaryBorder: "#CDE4DB",
  focus: "#FAFFFC",
  placeholder: "#98A6A3",
  notice: "#FFF4ED",
  dangerBorder: "#EFCAC4",
  peachBorder: "#F0DFC9",
  heroKicker: "#BDE2D6",
  heroDetail: "#DBEEE7",
  impact: "#FFF0E3",
};

export type UiPalette = typeof classic;

const comic: UiPalette = {
  bg: "#F7EEDB",
  white: "#FFFCF4",
  ink: "#262039",
  muted: "#61536B",
  teal: "#633A8E",
  pale: "#E9DCF9",
  line: "#3C3051",
  peach: "#F7D4CC",
  orange: "#82352B",
  danger: "#922A3B",
  dangerPale: "#FCE3E5",
  secondaryBorder: "#3C3051",
  focus: "#FFF8E7",
  placeholder: "#716079",
  notice: "#F8E7CE",
  dangerBorder: "#922A3B",
  peachBorder: "#3C3051",
  heroKicker: "#FFDC8F",
  heroDetail: "#EFE2FC",
  impact: "#F0AF45",
};

export const UI_THEMES = { classic, comic };
export type UiThemeName = keyof typeof UI_THEMES;
export const DEFAULT_UI_THEME: UiThemeName = "comic";

export function normalizeUiTheme(value: string | null): UiThemeName {
  return value === "classic" || value === "comic" ? value : DEFAULT_UI_THEME;
}
