import {BRAND,BRAND_PRESENTATION,BRAND_LAYOUT,brandSurfaceStyle} from "./brand";
import test from "node:test";
import assert from "node:assert/strict";
import { CUSTOM_DEFAULTS, contrast,validateCustomColors,validateAppearance } from "./custom";
test("default custom themes pass text contrast checks",()=>{
 for(const mode of ["light","dark"] as const) assert.doesNotThrow(()=>validateCustomColors(mode,CUSTOM_DEFAULTS[mode]));
 assert.equal(contrast("#000000","#FFFFFF"),21);
});
test("malformed and low-contrast colors are rejected",()=>{
 assert.throws(()=>validateCustomColors("light",{...CUSTOM_DEFAULTS.light,primary:"#FFFFFF"}),/contrast/);
 assert.throws(()=>validateCustomColors("dark",{...CUSTOM_DEFAULTS.dark,accent:"#xyz"}),/HEX/);
 assert.doesNotThrow(()=>validateAppearance({mode:"system",preset:"custom"}));
});

test("additional color presets are valid persisted appearances",()=>{for(const preset of ["teal","slate","rose","indigo"] as const)for(const mode of ["light","dark","system"] as const)assert.doesNotThrow(()=>validateAppearance({preset,mode}));});

test("fixed brand wordmarks and default Forest controls have accessible contrast",()=>{
 for(const p of Object.values(BRAND_PRESENTATION)){
  assert.ok(contrast(p.wordmark,p.background)>=4.5);
  assert.ok(contrast(p.accent,p.background)>=4.5);
 }
 assert.ok(contrast(BRAND.white,BRAND.emerald)>=4.5);
 assert.ok(contrast(BRAND.white,BRAND.middle)>=4.5);
 assert.ok(contrast(BRAND.mint,BRAND.darkSurface)>=4.5);
});

test("brand clear space is independent of mode, panel and contrast fallback",()=>{
 const light=brandSurfaceStyle("light",BRAND.offWhite);
 const dark=brandSurfaceStyle("dark",BRAND.darkSurface);
 const lightFallback=brandSurfaceStyle("light",BRAND.emerald);
 const darkFallback=brandSurfaceStyle("dark",BRAND.white);
 for(const s of [light,dark,lightFallback,darkFallback,brandSurfaceStyle("light","#FFFFFF"),brandSurfaceStyle("dark","#1B201D")]){
  assert.equal(s.padding,BRAND_LAYOUT.clearSpace);
  assert.deepEqual(Object.keys(s).sort(),["backgroundColor","padding"]);
 }
 assert.equal(light.backgroundColor,"transparent");
 assert.equal(dark.backgroundColor,"transparent");
 assert.equal(lightFallback.backgroundColor,BRAND.offWhite);
 assert.equal(darkFallback.backgroundColor,BRAND.forest);
});

test("soft dark mark layers retain contrast on the fixed brand canvas",()=>{
 for(const color of [BRAND.mint,BRAND.inverseMiddle,BRAND.inverseBottom]) assert.ok(contrast(color,BRAND.forest)>=3);
});
