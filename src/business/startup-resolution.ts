import type {BusinessDefinition} from "./types";
export type StartupResolution={kind:"setup"}|{kind:"ready";business:BusinessDefinition}|{kind:"recovery";business:BusinessDefinition;reason:string};
/** A historical business must migrate successfully before the operational host can mount. */
export async function resolveBusinessStartup(load:()=>Promise<BusinessDefinition|null>,upgrade:(id:string)=>Promise<unknown>):Promise<StartupResolution>{
 const original=await load();
 if(!original)return {kind:"setup"};
 if(original.operationalEngine==="universal")return {kind:"ready",business:original};
 if(original.operationalEngine!=="legacy"||original.profile.templateId!=="agrivet")throw Error("Unsupported operational engine. Local data has not been reset.");
 try{
  await upgrade(original.profile.id);
  const next=await load();
  if(!next||next.profile.id!==original.profile.id||next.profile.templateId!==original.profile.templateId||next.operationalEngine!=="universal")throw Error("Migration did not confirm the Universal Engine.");
  return {kind:"ready",business:next};
 }catch(e){return {kind:"recovery",business:original,reason:e instanceof Error?e.message:String(e)};}
}
