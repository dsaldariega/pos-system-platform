import {contrast} from "./custom";
/** Fixed UniPOS platform identity, independent of persisted business themes. */
export const BRAND={
 name:"UniPOS",
 fullName:"UniPOS System Platform",
 tagline:"Your business. Your POS.",
 emerald:"#064E3B",
 forest:"#0A3D2F",
 mint:"#22C58B",
 middle:"#087F5B",
 inverseMiddle:"#54C8A2",
 inverseBottom:"#C5E8DA",
 white:"#FFFFFF",
 offWhite:"#F4F8F6",
 lightTint:"#DDF4EB",
 lightBorder:"#D9E3DE",
 darkSurface:"#121513",
} as const;
/** Light-background wordmarks use a deeper accent for legibility. */
export const BRAND_PRESENTATION={
 light:{background:BRAND.offWhite,wordmark:BRAND.emerald,accent:BRAND.middle},
 dark:{background:BRAND.forest,wordmark:BRAND.white,accent:BRAND.mint},
} as const;

/** Layout-specific lockups share the same artwork and proportional type rhythm. */
export const BRAND_LAYOUT={
 compact:{mark:44,wordmark:22,wordmarkLine:26,subtitle:11,subtitleLine:14,tracking:0.8,gap:8},
 regular:{mark:56,wordmark:28,wordmarkLine:32,subtitle:12,subtitleLine:16,tracking:1.2,gap:12},
 centered:{mark:76,wordmark:32,wordmarkLine:38,subtitle:12,subtitleLine:16,tracking:1.4,gap:8},
 sidebar:{mark:40,cell:48},
 tagline:{font:14,line:20,gap:8},
 clearSpace:8,
} as const;

/** Contrast may change the paint, never the dimensions of a brand lockup. */
export function brandSurfaceStyle(mode:"light"|"dark",background:string){
 const p=BRAND_PRESENTATION[mode];
 const markColors=mode==="dark"?[BRAND.inverseMiddle,BRAND.inverseBottom]:[BRAND.middle,BRAND.emerald];
 const needsCanvas=contrast(p.wordmark,background)<4.5||contrast(p.accent,background)<4.5||markColors.some(color=>contrast(color,background)<3);
 return {padding:BRAND_LAYOUT.clearSpace,backgroundColor:needsCanvas?p.background:"transparent"};
}
