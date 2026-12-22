export type AppearanceMode = "light" | "dark" | "system";
export type HexColor = `#${string}`;
export type ThemePresetId = "forest" | "ocean" | "terracotta" | "plum" | "custom";
export interface CustomColors {
  primary: HexColor;
  accent: HexColor;
  background?: HexColor;
  surface?: HexColor;
  border?: HexColor;
  text?: HexColor;
  mutedText?: HexColor;
}
export interface AppearanceConfiguration {
  mode: AppearanceMode;
  preset: ThemePresetId;
  customColors?: Partial<Record<"light" | "dark", CustomColors>>;
}
export function isHexColor(value: string): value is HexColor {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}
