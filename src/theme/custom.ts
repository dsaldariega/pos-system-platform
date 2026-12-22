import type { CustomColors, AppearanceConfiguration } from "./types";
import { isHexColor, THEME_PRESETS } from "./types";
export function contrast(a:string,b:string){
  const luminance=(s:string)=>{const v=[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];};
  const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
export const CUSTOM_DEFAULTS:Record<"light"|"dark",CustomColors>={
 light:{primary:"#1B4332",accent:"#245C43",background:"#F5F5F0",surface:"#FFFFFF",border:"#D0D8D0",text:"#1E2420",mutedText:"#58645D"},
 dark:{primary:"#173A2C",accent:"#8BE8B8",background:"#121513",surface:"#1B201D",border:"#52665A",text:"#F1F5F2",mutedText:"#A7B2AA"},
};
export function validateCustomColors(mode:"light"|"dark",input:CustomColors){
 const c={...CUSTOM_DEFAULTS[mode],...input};
 for(const v of Object.values(c))if(typeof v!=="string"||!isHexColor(v))throw Error("Use six-digit HEX colors, e.g. #1B4332.");
 const bg=c.background!,surface=c.surface!,text=c.text!,muted=c.mutedText!;
 for(const [label,fg,base] of [["Text",text,bg],["Text",text,surface],["Muted text",muted,bg],["Muted text",muted,surface],["Accent",c.accent,bg],["Accent",c.accent,surface],["Primary button label","#FFFFFF",c.primary]])if(contrast(fg,base)<4.5)throw Error(label+" needs stronger contrast (at least 4.5:1).");
 return c;
}
export function validateAppearance(a:AppearanceConfiguration){
 if(!["light","dark","system"].includes(a.mode)||!([...THEME_PRESETS,"custom"] as string[]).includes(a.preset))throw Error("Invalid appearance.");
 if(a.preset==="custom")for(const mode of ["light","dark"] as const)validateCustomColors(mode,a.customColors?.[mode]??CUSTOM_DEFAULTS[mode]);
}
