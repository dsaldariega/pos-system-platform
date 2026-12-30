import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
import {join,dirname,resolve,relative,sep} from "node:path";

const root=process.cwd();
const sourceRoot=join(root,"src");
const retired=[
 "src/screens/main.tsx",
 "src/screens/pos-screen.tsx",
 "src/screens/dashboard-screen.tsx",
 "src/screens/inventory-screen.tsx",
 "src/screens/reports-screen.tsx",
 "src/screens/audit-screen.tsx",
 "src/screens/screen-props.ts",
 "src/features/inventory/product-create-modal.tsx",
 "src/features/pos/use-pos-controller.ts",
 "src/db/repository.ts",
 "src/db/catalog-repository.ts",
 "src/db/demo-history-repository.ts",
 "src/db/demo-retail-history.ts",
 "src/features/pos/cart.ts",
 "src/features/pos/checkout.ts",
 "src/features/pos/retail-cart.ts"
] as const;
function sources(dir:string):string[]{
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?sources(join(dir,entry.name)):entry.name.endsWith(".ts")||entry.name.endsWith(".tsx")?[join(dir,entry.name)]:[]);
}
const rel=(path:string)=>relative(root,path).split(sep).join("/");
test("original operational modules cannot re-enter the single-engine app",()=>{
 for(const path of retired)assert.equal(existsSync(join(root,path)),false,path);
 const entry=readFileSync(join(root,"src/app/index.tsx"),"utf8");
 assert.match(entry,/<AppProvider\s*\/>/);
 const provider=readFileSync(join(root,"src/context/provider.tsx"),"utf8");
 assert.match(provider,/resolveBusinessStartup/);
 assert.match(provider,/<MigrationRecoveryScreen\b/);
 assert.match(provider,/<CanonicalHost\b/);
 assert.doesNotMatch(provider,/<Ctx\.Provider|MainScreen|useApp\b/);
});
test("local source imports resolve and retired input/request APIs are absent",()=>{
 for(const file of sources(sourceRoot)){
  const text=readFileSync(file,"utf8");
  for(const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)["']([^"']+)["']/g)){
   const specifier=match[1];if(!specifier.startsWith(".")&&!specifier.startsWith("@/"))continue;
   const path=specifier.startsWith("@/")?join(sourceRoot,specifier.slice(2)):resolve(dirname(file),specifier);
   const candidates=[path,path+".ts",path+".tsx",path+".js",path+".json",join(path,"index.ts"),join(path,"index.tsx")];
   assert.ok(candidates.some(existsSync),rel(file)+" imports missing "+specifier);
  }
  if(!file.endsWith(".test.ts"))assert.doesNotMatch(text,/\b(?:prepareLegacyPending|parseLegacyDecimal|presentLegacyProduct|ENABLE_AGRIVET_UPGRADE)\b|["']legacy-number["']/,rel(file));
 }
});
