import {UI_RADIUS} from "../theme/ui-metrics";
import {BRAND} from "../theme/brand";
import {createDefaultBusinessConfiguration} from "../business/configuration";
import React, { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useColorScheme } from "react-native";
import type { AppearanceConfiguration, ThemePresetId } from "../theme/types";
import { CUSTOM_DEFAULTS,validateCustomColors,contrast } from "../theme/custom";
export type ThemeMode = "light" | "dark";
export type ThemeAccent = Exclude<ThemePresetId,"custom">;
export type ThemeColors = {
  green: string;
  greenMid: string;
  primary: string;
  primaryButton: string;
  modeOverlay: string;
  sidebar: string;
  navActive: string;
  pale: string;
  bg: string;
  white: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  red: string;
  redBg: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  info: string;
  infoBg: string;
  radiusCard: number;
  radiusModal: number;
  radiusControl: number;
  radiusCompact: number;
  radiusBadge: number;
  radiusImage: number;
  radiusToast: number;
};
const accents: Record<
  ThemeAccent,
  {
    green: string;
    greenMid: string;
    pale: string;
    darkPrimary: string;
    darkNav: string;
    darkActive: string;
    darkText: string;
  }
> = {
  forest: {
    green: BRAND.emerald,
    greenMid: BRAND.middle,
    pale: BRAND.lightTint,
    darkPrimary: BRAND.emerald,
    darkNav: BRAND.forest,
    darkActive: BRAND.middle,
    darkText: BRAND.mint,
  },
  ocean: {
    green: "#0F3D5E",
    greenMid: "#1D6FA5",
    pale: "#DCEEFB",
    darkPrimary: "#12364E",
    darkNav: "#102A3B",
    darkActive: "#1D6FA5",
    darkText: "#7DD3FC",
  },
  terracotta: {
    green: "#7C2D12",
    greenMid: "#B45309",
    pale: "#FEF3C7",
    darkPrimary: "#542A19",
    darkNav: "#3B2017",
    darkActive: "#98501F",
    darkText: "#FCD34D",
  },
  plum: {
    green: "#4C1D95",
    greenMid: "#6D28D9",
    pale: "#EDE9FE",
    darkPrimary: "#38205F",
    darkNav: "#281944",
    darkActive: "#6240A0",
    darkText: "#C4B5FD",
  },
  teal: {green:"#115E59",greenMid:"#0F766E",pale:"#CCFBF1",darkPrimary:"#134E4A",darkNav:"#102F2D",darkActive:"#0F766E",darkText:"#5EEAD4"},
  slate: {green:"#334155",greenMid:"#475569",pale:"#E2E8F0",darkPrimary:"#263447",darkNav:"#17212E",darkActive:"#475569",darkText:"#CBD5E1"},
  rose: {green:"#9F1239",greenMid:"#BE123C",pale:"#FFE4E6",darkPrimary:"#64152E",darkNav:"#391521",darkActive:"#A61B48",darkText:"#FDA4AF"},
  indigo: {green:"#3730A3",greenMid:"#4338CA",pale:"#E0E7FF",darkPrimary:"#302B72",darkNav:"#201C40",darkActive:"#4842A7",darkText:"#A5B4FC"},
};
export function createTheme(mode: ThemeMode, accent: ThemeAccent): ThemeColors {
  const a = accents[accent];
  const accessibleButton=(hex:string)=>contrast("#FFFFFF",hex)>=4.5?hex:a.darkPrimary;
  if (mode === "dark")
    return {
      green: a.darkText,
      greenMid: a.darkText,
      primary: a.darkPrimary,
      primaryButton: accessibleButton(a.darkActive),
      modeOverlay: "rgba(8,12,10,0.58)",
      sidebar: a.darkNav,
      navActive: accessibleButton(a.darkActive),
      pale: a.darkActive+"47",
      bg: "#121513",
      white: "#1B201D",
      surfaceAlt: "#222824",
      border: "#46534B",
      text: "#F1F5F2",
      muted: "#A7B2AA",
      red: "#F87171",
      redBg: "rgba(220,38,38,0.20)",
      success: "#4ADE80",
      successBg: "rgba(21,128,61,0.22)",
      warning: "#FBBF24",
      warningBg: "rgba(217,119,6,0.20)",
      info: "#38BDF8",
      infoBg: "rgba(3,105,161,0.20)",
      radiusCard: UI_RADIUS.card,
      radiusModal: UI_RADIUS.modal,
      radiusControl: UI_RADIUS.control,
      radiusCompact: 10,
      radiusBadge: UI_RADIUS.badge,
      radiusImage: 10,
      radiusToast: 10,
    };
  return {
    green: a.green,
    greenMid: a.greenMid,
    primary: a.green,
    primaryButton: a.green,
    modeOverlay: "rgba(255,255,255,0.58)",
    sidebar: a.green,
    navActive: contrast("#FFFFFF",a.greenMid)>=4.5?a.greenMid:a.green,
    pale: a.pale,
    bg: accent==="forest"?BRAND.offWhite:"#F5F5F0",
    white: "#FFFFFF",
    surfaceAlt: "#FAFBF8",
    border: accent==="forest"?BRAND.lightBorder:"#CDD5CE",
    text: "#1E2420",
    muted: "#647068",
    red: "#B91C1C",
    redBg: "#FEE2E2",
    success: "#166534",
    successBg: "#DCFCE7",
    warning: "#92400E",
    warningBg: "#FEF3C7",
    info: "#075985",
    infoBg: "#E0F2FE",
    radiusCard: UI_RADIUS.card,
    radiusModal: UI_RADIUS.modal,
    radiusControl: UI_RADIUS.control,
    radiusCompact: 10,
    radiusBadge: UI_RADIUS.badge,
    radiusImage: 10,
    radiusToast: 10,
  };
}
export function themeForAppearance(mode:ThemeMode,a:AppearanceConfiguration):ThemeColors {
  if(a.preset!=="custom")return createTheme(mode,a.preset);
  const base=createTheme(mode,"forest");
  const c=validateCustomColors(mode,a.customColors?.[mode]??CUSTOM_DEFAULTS[mode]);
  return {...base,green:c.accent,greenMid:c.accent,primary:c.primary,primaryButton:c.primary,sidebar:c.primary,navActive:c.primary,pale:mode==="dark"?c.background!:c.surface!,bg:c.background!,white:c.surface!,surfaceAlt:c.surface!,border:c.border!,text:c.text!,muted:c.mutedText!};
}
type ThemeValue = {
  mode: ThemeMode;
  accent: AppearanceConfiguration['preset'];
  appearance: AppearanceConfiguration;
  setAppearance: (a:AppearanceConfiguration)=>void;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: ThemeAccent) => void;
};
const ThemeContext = createContext<ThemeValue | null>(null);
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance,setAppearance]=useState<AppearanceConfiguration>(()=>createDefaultBusinessConfiguration().appearance);
  const system=useColorScheme();
  const mode:ThemeMode=appearance.mode==="system"?(system==="dark"?"dark":"light"):appearance.mode;
  const accent=appearance.preset;
  const setMode=(mode:ThemeMode)=>setAppearance(a=>({...a,mode}));
  const setAccent=(preset:ThemeAccent)=>setAppearance(a=>({...a,preset}));
  const colors=useMemo(()=>themeForAppearance(mode,appearance),[mode,appearance]);
  return (
    <ThemeContext.Provider value={{ mode, accent, colors, setMode, setAccent, appearance, setAppearance }}>
      {children}
    </ThemeContext.Provider>
  );
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw Error("ThemeProvider missing");
  return value;
}
