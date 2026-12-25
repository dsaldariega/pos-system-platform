import {BRAND,BRAND_PRESENTATION} from "./brand";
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
