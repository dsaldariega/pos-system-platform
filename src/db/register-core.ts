import type {CheckoutDatabase} from "./universal-checkout";
import type {MigrationDatabase} from "./migrations";
import type {Row} from "./backup-format";
import {insertBoundRows} from "./bulk-insert";
import {readEngine} from "./engine-selection";
import {localDateKey,validDateKey} from "../features/pos/report-period";
const natural=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const positive=(v:unknown):v is number=>natural(v)&&v>0;
const SC=["business_id","id","day","opened_at","opening","start_sale","start_refund","start_issue","start_return","closed_at","actual","end_sale","end_refund","end_issue","end_return","expected","close_note"] as const;
const MC=["business_id","id","session_id","kind","amount","reason","created_at"] as const;
export type RegisterSession={business_id:string;id:number;day:string;opened_at:string;opening:number;start_sale:number;start_refund:number;start_issue:number;start_return:number;closed_at:string|null;actual:number|null;end_sale:number|null;end_refund:number|null;end_issue:number|null;end_return:number|null;expected:number|null;close_note:string|null};
export type CashMovement={business_id:string;id:number;session_id:number;kind:"in"|"out";amount:number;reason:string;created_at:string};
export type RegisterTables={sessions:RegisterSession[];movements:CashMovement[]};
type Bounds={sale:number;refund:number;issue:number;returned:number};
export async function createRegisterSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS cash_sessions(business_id TEXT NOT NULL REFERENCES business_profiles(id),id INTEGER NOT NULL,day TEXT NOT NULL,opened_at TEXT NOT NULL,opening INTEGER NOT NULL CHECK(opening>=0),start_sale INTEGER NOT NULL,start_refund INTEGER NOT NULL,start_issue INTEGER NOT NULL,start_return INTEGER NOT NULL,closed_at TEXT,actual INTEGER,end_sale INTEGER,end_refund INTEGER,end_issue INTEGER,end_return INTEGER,expected INTEGER,close_note TEXT,PRIMARY KEY(business_id,id)); CREATE UNIQUE INDEX IF NOT EXISTS idx_one_open_cash ON cash_sessions(business_id) WHERE closed_at IS NULL; CREATE TABLE IF NOT EXISTS cash_movements(business_id TEXT NOT NULL,id INTEGER NOT NULL,session_id INTEGER NOT NULL,kind TEXT NOT NULL CHECK(kind IN('in','out')),amount INTEGER NOT NULL CHECK(amount>0),reason TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(business_id,id),FOREIGN KEY(business_id,session_id) REFERENCES cash_sessions(business_id,id)); CREATE INDEX IF NOT EXISTS idx_cash_day ON cash_sessions(business_id,day,id);");
}
async function bounds(db:CheckoutDatabase,b:string):Promise<Bounds>{
 const max=async(t:string)=>(await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(id),0) n FROM "+t+" WHERE business_id=?",[b]))?.n??0;
 return {sale:await max("universal_sales"),refund:await max("sale_refunds"),issue:await max("container_deposits"),returned:await max("container_returns")};
}
const start=(s:RegisterSession):Bounds=>({sale:s.start_sale,refund:s.start_refund,issue:s.start_issue,returned:s.start_return});
const end=(s:RegisterSession):Bounds=>({sale:s.end_sale!,refund:s.end_refund!,issue:s.end_issue!,returned:s.end_return!});
async function ready(db:CheckoutDatabase,b:string){
 if(await readEngine(db,b)!=="universal")throw Error("Universal POS required.");
 if(await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[b]))throw Error("Resolve pending checkout first.");
}
async function transaction<T>(db:CheckoutDatabase,b:string,fn:()=>Promise<T>){await db.execAsync("BEGIN IMMEDIATE");try{await ready(db,b);const result=await fn();await db.execAsync("COMMIT");return result;}catch(e){try{await db.execAsync("ROLLBACK");}catch{}throw e;}}
export async function activeRegister(db:CheckoutDatabase,b:string){return db.getFirstAsync<RegisterSession>("SELECT "+SC.join(",")+" FROM cash_sessions WHERE business_id=? AND closed_at IS NULL",[b]);}
export async function openRegister(db:CheckoutDatabase,b:string,opening:number){
 if(!natural(opening))throw Error("Enter a valid opening cash amount.");
 return transaction(db,b,async()=>{if(await activeRegister(db,b))throw Error("Close the existing register first.");
 const x=await bounds(db,b),id=(await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(id),0)+1 n FROM cash_sessions WHERE business_id=?",[b]))?.n??0;
 if(!positive(id))throw Error("Register sequence exhausted.");
 const now=new Date();await db.runAsync("INSERT INTO cash_sessions(business_id,id,day,opened_at,opening,start_sale,start_refund,start_issue,start_return) VALUES(?,?,?,?,?,?,?,?,?)",[b,id,localDateKey(now),now.toISOString(),opening,x.sale,x.refund,x.issue,x.returned]);return id;});
}
export async function registerTotals(db:CheckoutDatabase,b:string,s:RegisterSession,limit?:Bounds){
 const a=start(s),z=limit??(s.closed_at?end(s):await bounds(db,b));
 const sum=async(sql:string,params:(string|number)[])=>{const n=(await db.getFirstAsync<{n:number}>(sql,params))?.n??0;if(!natural(n))throw Error("Cash total exceeds supported range.");return n;};
 const sales=await sum("SELECT COALESCE(SUM(total_centavos),0) n FROM universal_sales WHERE business_id=? AND id>? AND id<=?",[b,a.sale,z.sale]);
 const refunds=await sum("SELECT COALESCE(SUM(total_centavos),0) n FROM sale_refunds WHERE business_id=? AND id>? AND id<=?",[b,a.refund,z.refund]);
 const deposits=await sum("SELECT COALESCE(SUM(quantity*unit_centavos),0) n FROM container_deposits WHERE business_id=? AND id>? AND id<=?",[b,a.issue,z.issue]);
 const returns=await sum("SELECT COALESCE(SUM(r.quantity*d.unit_centavos),0) n FROM container_returns r JOIN container_deposits d ON d.business_id=r.business_id AND d.id=r.deposit_id WHERE r.business_id=? AND r.id>? AND r.id<=?",[b,a.returned,z.returned]);
 const added=await sum("SELECT COALESCE(SUM(amount),0) n FROM cash_movements WHERE business_id=? AND session_id=? AND kind='in'",[b,s.id]);
 const withdrawn=await sum("SELECT COALESCE(SUM(amount),0) n FROM cash_movements WHERE business_id=? AND session_id=? AND kind='out'",[b,s.id]);
 return finishTotals(s,{sales,refunds,deposits,returns,added,withdrawn});
}
type RegisterAmounts={sales:number;refunds:number;deposits:number;returns:number;added:number;withdrawn:number};
function finishTotals(s:RegisterSession,a:RegisterAmounts){
 const {sales,refunds,deposits,returns,added,withdrawn}=a;
 if(!Object.values(a).every(natural))throw Error("Cash total exceeds supported range.");
 const expected=Number(BigInt(s.opening)+BigInt(sales)-BigInt(refunds)+BigInt(deposits)-BigInt(returns)+BigInt(added)-BigInt(withdrawn));
 if(!Number.isSafeInteger(expected))throw Error("Cash balance exceeds supported range.");
 if(s.closed_at&&s.expected!==expected)throw Error("Closed register totals do not reconcile.");
 const difference=s.actual===null?null:s.actual-expected;if(difference!==null&&!Number.isSafeInteger(difference))throw Error("Cash difference exceeds supported range.");
 return {...s,sales,refunds,deposits,returns,added,withdrawn,expected,difference};
}
export async function moveCash(db:CheckoutDatabase,b:string,id:number,kind:"in"|"out",amount:number,reason:string){
 if(!positive(id)||!positive(amount)||!["in","out"].includes(kind)||!reason.trim()||reason.trim().length>500)throw Error("Enter a positive amount and reason.");
 return transaction(db,b,async()=>{const s=await activeRegister(db,b);if(!s||s.id!==id)throw Error("Register is no longer open.");
 const next=(await db.getFirstAsync<{n:number}>("SELECT COALESCE(MAX(id),0)+1 n FROM cash_movements WHERE business_id=?",[b]))?.n??0;
 if(!positive(next))throw Error("Cash movement sequence exhausted.");
 await db.runAsync("INSERT INTO cash_movements VALUES(?,?,?,?,?,?,?)",[b,next,id,kind,amount,reason.trim(),new Date().toISOString()]);
 await registerTotals(db,b,s);return next;});
}
export async function closeRegister(db:CheckoutDatabase,b:string,id:number,actual:number,note:string,expectedSeen:number){
 if(!positive(id)||!natural(actual)||!Number.isSafeInteger(expectedSeen)||note.trim().length>500)throw Error("Invalid cash count.");
 return transaction(db,b,async()=>{const s=await activeRegister(db,b);if(!s||s.id!==id)throw Error("Register is no longer open.");
 const x=await bounds(db,b),t=await registerTotals(db,b,s,x);
 if(t.expected!==expectedSeen)throw Error("Cash totals changed. Refresh and count again.");
 if(!Number.isSafeInteger(actual-t.expected))throw Error("Cash difference exceeds supported range.");
 if(actual!==t.expected&&!note.trim())throw Error("Enter a note for the cash difference.");
 await db.runAsync("UPDATE cash_sessions SET closed_at=?,actual=?,end_sale=?,end_refund=?,end_issue=?,end_return=?,expected=?,close_note=? WHERE business_id=? AND id=?",[new Date().toISOString(),actual,x.sale,x.refund,x.issue,x.returned,t.expected,note.trim(),b,id]);});
}
export async function registerReport(db:CheckoutDatabase,b:string,from:string,to:string){
 if(!validDateKey(from)||!validDateKey(to)||from>to)throw Error("Invalid register period.");
 const rows=await db.getAllAsync<RegisterSession>("SELECT "+SC.join(",")+" FROM cash_sessions WHERE business_id=? AND day BETWEEN ? AND ? ORDER BY id DESC LIMIT 1001",[b,from,to]);
 if(rows.length>1000)throw Error("Select a shorter period (maximum 1000 sessions).");
 if(!rows.length)return [];
 // One SQLite statement computes the six amounts for each session, avoiding six bridge calls per row.
 const z=await bounds(db,b);
 const amounts=await db.getAllAsync<RegisterAmounts&{id:number}>(`SELECT s.id,
  (SELECT COALESCE(SUM(x.total_centavos),0) FROM universal_sales x WHERE x.business_id=s.business_id AND x.id>s.start_sale AND x.id<=COALESCE(s.end_sale,?)) sales,
  (SELECT COALESCE(SUM(x.total_centavos),0) FROM sale_refunds x WHERE x.business_id=s.business_id AND x.id>s.start_refund AND x.id<=COALESCE(s.end_refund,?)) refunds,
  (SELECT COALESCE(SUM(x.quantity*x.unit_centavos),0) FROM container_deposits x WHERE x.business_id=s.business_id AND x.id>s.start_issue AND x.id<=COALESCE(s.end_issue,?)) deposits,
  (SELECT COALESCE(SUM(x.quantity*d.unit_centavos),0) FROM container_returns x JOIN container_deposits d ON d.business_id=x.business_id AND d.id=x.deposit_id WHERE x.business_id=s.business_id AND x.id>s.start_return AND x.id<=COALESCE(s.end_return,?)) returns,
  (SELECT COALESCE(SUM(x.amount),0) FROM cash_movements x WHERE x.business_id=s.business_id AND x.session_id=s.id AND x.kind='in') added,
  (SELECT COALESCE(SUM(x.amount),0) FROM cash_movements x WHERE x.business_id=s.business_id AND x.session_id=s.id AND x.kind='out') withdrawn
 FROM cash_sessions s WHERE s.business_id=? AND s.day BETWEEN ? AND ?`,[z.sale,z.refund,z.issue,z.returned,b,from,to]);
 const byId=new Map(amounts.map(({id,...a})=>[id,a]));
 return rows.map(s=>{const a=byId.get(s.id);if(!a)throw Error("Register report changed.");return finishTotals(s,a);});
}
export type RegisterTotals=Awaited<ReturnType<typeof registerTotals>>;
export function summarizeRegisters(rows:readonly RegisterTotals[]){
 const total=(values:readonly number[])=>{const n=Number(values.reduce((sum,v)=>{if(!Number.isSafeInteger(v))throw Error("Invalid cash report amount.");return sum+BigInt(v);},0n));if(!Number.isSafeInteger(n))throw Error("Cash report exceeds supported range.");return n;};
 return {sales:total(rows.map(r=>r.sales)),refunds:total(rows.map(r=>r.refunds)),deposits:total(rows.map(r=>r.deposits)),returns:total(rows.map(r=>r.returns)),added:total(rows.map(r=>r.added)),withdrawn:total(rows.map(r=>r.withdrawn)),closed:rows.filter(r=>r.closed_at!==null).length,open:rows.filter(r=>r.closed_at===null).length,difference:total(rows.filter(r=>r.closed_at!==null).map(r=>r.difference??0))};
}
export async function readRegisterTables(db:CheckoutDatabase,b:string):Promise<RegisterTables>{return {sessions:await db.getAllAsync<RegisterSession>("SELECT "+SC.join(",")+" FROM cash_sessions WHERE business_id=? ORDER BY id",[b]),movements:await db.getAllAsync<CashMovement>("SELECT "+MC.join(",")+" FROM cash_movements WHERE business_id=? ORDER BY id",[b])};}
export function validateRegisterTables(input:unknown,b:string,sales:readonly Row[],refunds:readonly Row[],issues:readonly Row[],returns:readonly Row[]):RegisterTables{
 const t=input as RegisterTables;if(!t||typeof t!=="object"||Object.keys(t).length!==2||!Array.isArray(t.sessions)||!Array.isArray(t.movements))throw Error("Invalid register backup.");
 const exact=(r:object,cols:readonly string[])=>!!r&&typeof r==="object"&&Object.keys(r).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(r,k));
 const timestamp=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v));
 const sessions=new Map<number,RegisterSession>(),ids=new Set<number>();let previous:Bounds={sale:0,refund:0,issue:0,returned:0},open=false;
 const max=(rows:readonly Row[])=>rows.reduce((n,r)=>Math.max(n,Number(r.id)),0);
 const limits={sale:max(sales),refund:max(refunds),issue:max(issues),returned:max(returns)};
 const within=(x:Bounds,lower:Bounds)=> (Object.keys(x) as (keyof Bounds)[]).every(k=>natural(x[k])&&x[k]>=lower[k]&&x[k]<=limits[k]);
 for(const s of [...t.sessions].sort((a,z)=>a.id-z.id)){
  if(!exact(s,SC)||s.business_id!==b||!positive(s.id)||sessions.has(s.id)||open||!validDateKey(s.day)||!timestamp(s.opened_at)||!natural(s.opening)||!within(start(s),previous))throw Error("Invalid cash session.");
  if(s.closed_at===null){if([s.actual,s.end_sale,s.end_refund,s.end_issue,s.end_return,s.expected,s.close_note].some(v=>v!==null))throw Error("Invalid open register.");open=true;}
  else{if(!timestamp(s.closed_at)||Date.parse(s.closed_at)<Date.parse(s.opened_at)||!natural(s.actual)||!within(end(s),start(s))||!Number.isSafeInteger(s.expected)||typeof s.close_note!=="string"||s.close_note.length>500||s.actual!==s.expected&&!s.close_note.trim())throw Error("Invalid closed register.");previous=end(s);}
  sessions.set(s.id,s);
 }
 for(const m of t.movements){const s=sessions.get(m.session_id);if(!exact(m,MC)||m.business_id!==b||!positive(m.id)||ids.has(m.id)||!s||!["in","out"].includes(m.kind)||!positive(m.amount)||typeof m.reason!=="string"||!m.reason.trim()||m.reason.length>500||!timestamp(m.created_at))throw Error("Invalid cash movement.");ids.add(m.id);}
 const issueMap=new Map(issues.map(i=>[i.id,i]));
 const sum=(rows:readonly Row[],a:number,z:number,amount:(r:Row)=>bigint)=>rows.reduce((n,r)=>Number(r.id)>a&&Number(r.id)<=z?n+amount(r):n,0n);
 for(const s of sessions.values()){if(!s.closed_at)continue;const a=start(s),z=end(s);let expected=BigInt(s.opening)+sum(sales,a.sale,z.sale,r=>BigInt(Number(r.total_centavos)))-sum(refunds,a.refund,z.refund,r=>BigInt(Number(r.total_centavos)))+sum(issues,a.issue,z.issue,r=>BigInt(Number(r.quantity))*BigInt(Number(r.unit_centavos)))-sum(returns,a.returned,z.returned,r=>BigInt(Number(r.quantity))*BigInt(Number(issueMap.get(r.deposit_id)?.unit_centavos)));
 for(const m of t.movements)if(m.session_id===s.id)expected+=BigInt(m.amount)*(m.kind==="in"?1n:-1n);
 if(expected!==BigInt(s.expected!))throw Error("Cash reconciliation backup mismatch.");}
 return t;
}
export async function insertRegisterTables(db:CheckoutDatabase,t:RegisterTables){await insertBoundRows(db,"INSERT INTO cash_sessions("+SC.join(",")+") VALUES ",SC.length,t.sessions.map(s=>SC.map(k=>s[k])));await insertBoundRows(db,"INSERT INTO cash_movements("+MC.join(",")+") VALUES ",MC.length,t.movements.map(m=>MC.map(k=>m[k])));}
export async function deleteRegisterTables(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM cash_movements WHERE business_id=?",[b]);await db.runAsync("DELETE FROM cash_sessions WHERE business_id=?",[b]);}
