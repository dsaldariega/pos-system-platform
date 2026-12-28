import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {insertBoundRows} from "./bulk-insert";
import {validDateKey,localDateKey} from "../features/pos/report-period";
import {readPeriodGrossSales} from "./history-query";
import {readEngine} from "./engine-selection";
const natural=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const positive=(n:unknown):n is number=>natural(n)&&n>0;
const safe=(n:bigint):number|null=>n>=0n&&n<=BigInt(Number.MAX_SAFE_INTEGER)?Number(n):null;
export type CostMovement={delta:number;balance_after:number;incoming:number|null};
export function allocateCost(value:number|null,quantity:number,taken:number):number|null{
 if(value===null||!natural(value)||!positive(quantity)||!natural(taken)||taken>quantity)return null;
 return Number(BigInt(value)*BigInt(taken)/BigInt(quantity));
}
export function combinedCost(values:readonly (number|null)[]):number|null{
 let total=0n;for(const v of values){if(!natural(v))return null;total+=BigInt(v);}return safe(total);
}
/** Pool value in integer centavos. Missing cost contaminates the pool until it is empty. */
export function replayCostPool(rows:readonly CostMovement[],expectedQuantity:number):number|null{
 if(!natural(expectedQuantity))return null;
 let quantity=rows.length?rows[0].balance_after-rows[0].delta:expectedQuantity;
 if(!natural(quantity))return null;
 let value:number|null=quantity===0?0:null;
 for(const m of rows){
  if(!Number.isSafeInteger(m.delta)||m.delta===0||!natural(m.balance_after)||m.balance_after!==quantity+m.delta)return null;
  if(m.delta>0)value=combinedCost([value,m.incoming]);
  else{const cost=allocateCost(value,quantity,-m.delta);value=value===null||cost===null?null:value-cost;}
  quantity=m.balance_after;if(quantity===0)value=0;
 }
 return quantity===expectedQuantity?value:null;
}
export async function createProfitSchema(db:MigrationDatabase){
 await db.execAsync("CREATE TABLE IF NOT EXISTS sale_costs(business_id TEXT NOT NULL,sale_id INTEGER NOT NULL,line_no INTEGER NOT NULL,cost_centavos INTEGER NOT NULL CHECK(typeof(cost_centavos)='integer' AND cost_centavos BETWEEN 0 AND 9007199254740991),PRIMARY KEY(business_id,sale_id,line_no),FOREIGN KEY(business_id,sale_id,line_no) REFERENCES universal_sale_items(business_id,sale_id,line_no)); CREATE TABLE IF NOT EXISTS cost_additions(business_id TEXT NOT NULL REFERENCES business_profiles(id),movement_id INTEGER NOT NULL REFERENCES stock_movements(id),cost_centavos INTEGER NOT NULL CHECK(typeof(cost_centavos)='integer' AND cost_centavos BETWEEN 0 AND 9007199254740991),PRIMARY KEY(business_id,movement_id)); CREATE TABLE IF NOT EXISTS operating_expenses(business_id TEXT NOT NULL REFERENCES business_profiles(id),id INTEGER NOT NULL,expense_day TEXT NOT NULL,category TEXT NOT NULL,description TEXT NOT NULL,amount_centavos INTEGER NOT NULL CHECK(typeof(amount_centavos)='integer' AND amount_centavos BETWEEN 1 AND 9007199254740991),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,voided_at TEXT,void_reason TEXT,PRIMARY KEY(business_id,id),CHECK((voided_at IS NULL)=(void_reason IS NULL))); CREATE INDEX IF NOT EXISTS idx_expense_day ON operating_expenses(business_id,expense_day,id);");
}
export async function stockCost(db:CheckoutDatabase,b:string,productId:number,taken:number){
 const p=await db.getFirstAsync<{stock_units:number}>("SELECT stock_units FROM universal_products WHERE business_id=? AND id=?",[b,productId]);
 if(!p)return null;
 // A fully depleted pool resets its value to zero; earlier history cannot affect later cost.
 const anchor=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0) id FROM stock_movements WHERE business_id=? AND product_id=? AND balance_after=0",[b,productId]))?.id??0;
 const rows=await db.getAllAsync<CostMovement>("SELECT m.delta,m.balance_after,COALESCE(a.cost_centavos,r.total_centavos) incoming FROM stock_movements m LEFT JOIN purchase_receipts r ON r.business_id=m.business_id AND r.movement_id=m.id LEFT JOIN cost_additions a ON a.business_id=m.business_id AND a.movement_id=m.id WHERE m.business_id=? AND m.product_id=? AND m.id>? ORDER BY m.id",[b,productId,anchor]);
 return allocateCost(replayCostPool(rows,p.stock_units),p.stock_units,taken);
}
export async function snapshotSaleCost(db:CheckoutDatabase,b:string,saleId:number,lineNo:number,cost:number|null){
 if(cost!==null)await db.runAsync("INSERT INTO sale_costs(business_id,sale_id,line_no,cost_centavos) VALUES(?,?,?,?)",[b,saleId,lineNo,cost]);
}
export async function recordCostAddition(db:CheckoutDatabase,b:string,productId:number,cost:number|null){
 if(cost===null)return;
 const m=await db.getFirstAsync<{id:number;business_id:string;product_id:number;delta:number;kind:string}>("SELECT id,business_id,product_id,delta,kind FROM stock_movements WHERE id=last_insert_rowid()");
 if(!m||m.business_id!==b||m.product_id!==productId||!positive(m.delta)||!["return","restock"].includes(m.kind))throw Error("Cost transfer movement mismatch.");
 await db.runAsync("INSERT INTO cost_additions(business_id,movement_id,cost_centavos) VALUES(?,?,?)",[b,m.id,cost]);
}
export async function returnedStockCost(db:CheckoutDatabase,b:string,saleId:number,lineNo:number,soldUnits:number,quantity:number){
 const row=await db.getFirstAsync<{cost_centavos:number}>("SELECT cost_centavos FROM sale_costs WHERE business_id=? AND sale_id=? AND line_no=?",[b,saleId,lineNo]);
 if(!row)return null;
 const previous=(await db.getFirstAsync<{n:number}>("SELECT COALESCE(SUM(restock_units),0) n FROM sale_refund_lines WHERE business_id=? AND sale_id=? AND line_no=?",[b,saleId,lineNo]))?.n??0;
 const a=allocateCost(row.cost_centavos,soldUnits,previous),z=allocateCost(row.cost_centavos,soldUnits,previous+quantity);
 return a===null||z===null?null:z-a;
}
export type ExpenseDraft={day:string;category:string;description:string;amountCentavos:number};
export type ExpenseRow={business_id:string;id:number;expense_day:string;category:string;description:string;amount_centavos:number;created_at:string;voided_at:string|null;void_reason:string|null};
const EC=["business_id","id","expense_day","category","description","amount_centavos","created_at","voided_at","void_reason"] as const;
const SC=["business_id","sale_id","line_no","cost_centavos"] as const;
const AC=["business_id","movement_id","cost_centavos"] as const;
export async function addExpense(db:CheckoutDatabase,b:string,d:ExpenseDraft){
 if(await readEngine(db,b)!=="universal")throw Error("Universal POS required.");
 if(await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[b]))throw Error("Resolve the pending checkout before recording expenses.");
 if(!validDateKey(d.day)||d.day>localDateKey(new Date())||!d.category.trim()||d.category.trim().length>100||d.description.trim().length>500||!positive(d.amountCentavos))throw Error("Enter a valid expense date, category and positive amount.");
 const id=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM operating_expenses WHERE business_id=?",[b]))?.id;
 if(!positive(id))throw Error("Expense sequence exhausted.");
 await db.runAsync("INSERT INTO operating_expenses(business_id,id,expense_day,category,description,amount_centavos) VALUES(?,?,?,?,?,?)",[b,id,d.day,d.category.trim(),d.description.trim(),d.amountCentavos]);return id;
}
export async function voidExpense(db:CheckoutDatabase,b:string,id:number,reason:string){
 if(await readEngine(db,b)!=="universal"||!positive(id)||!reason.trim()||reason.trim().length>500)throw Error("Enter a reason to void the expense.");
 if(await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[b]))throw Error("Resolve the pending checkout before voiding expenses.");
 if(!await db.getFirstAsync("SELECT id FROM operating_expenses WHERE business_id=? AND id=? AND voided_at IS NULL",[b,id]))throw Error("Active expense unavailable.");
 await db.runAsync("UPDATE operating_expenses SET voided_at=CURRENT_TIMESTAMP,void_reason=? WHERE business_id=? AND id=? AND voided_at IS NULL",[reason.trim(),b,id]);
}
export async function expensePage(db:CheckoutDatabase,b:string,from:string,to:string,page=0){
 if(!validDateKey(from)||!validDateKey(to)||from>to||!natural(page))throw Error("Invalid expense period.");
 const count=(await db.getFirstAsync<{n:number}>("SELECT COUNT(*) n FROM operating_expenses WHERE business_id=? AND expense_day BETWEEN ? AND ?",[b,from,to]))?.n??0;
 const current=Math.min(page,Math.max(0,Math.ceil(count/30)-1));
 return {count,page:current,rows:await db.getAllAsync<ExpenseRow>("SELECT "+EC.join(",")+" FROM operating_expenses WHERE business_id=? AND expense_day BETWEEN ? AND ? ORDER BY expense_day DESC,id DESC LIMIT 30 OFFSET ?",[b,from,to,current*30])};
}
export async function profitReport(db:CheckoutDatabase,b:string,from:string,to:string){
 if(!validDateKey(from)||!validDateKey(to)||from>to)throw Error("Invalid profit period.");
 const args=[b,from,to],grossSales=await readPeriodGrossSales(db,b,from,to);
 const get=async(sql:string)=>{const n=(await db.getFirstAsync<{n:number}>(sql,args))?.n??0;if(!natural(n))throw Error("Report amount exceeds supported range.");return n;};
 const refunds=await get("SELECT COALESCE(SUM(total_centavos),0) n FROM sale_refunds WHERE business_id=? AND date(created_at,'localtime') BETWEEN ? AND ?");
 const knownCost=await get("SELECT COALESCE(SUM(c.cost_centavos),0) n FROM sale_costs c JOIN universal_sales s ON s.business_id=c.business_id AND s.id=c.sale_id WHERE c.business_id=? AND date(s.created_at,'localtime') BETWEEN ? AND ?");
 const unknownLines=await get("SELECT COUNT(*) n FROM universal_sale_items i JOIN universal_sales s ON s.business_id=i.business_id AND s.id=i.sale_id LEFT JOIN sale_costs c ON c.business_id=i.business_id AND c.sale_id=i.sale_id AND c.line_no=i.line_no WHERE i.business_id=? AND date(s.created_at,'localtime') BETWEEN ? AND ? AND c.cost_centavos IS NULL");
 const legacySales=await get("SELECT COUNT(*) n FROM sales WHERE business_id=? AND date(created_at,'localtime') BETWEEN ? AND ?");
 const returnJoin=" FROM sale_refund_lines l JOIN sale_refunds r ON r.business_id=l.business_id AND r.id=l.refund_id LEFT JOIN stock_movements m ON m.business_id=l.business_id AND m.reference='REFUND-'||l.refund_id||'-'||l.line_no AND m.kind='return' LEFT JOIN cost_additions c ON c.business_id=m.business_id AND c.movement_id=m.id WHERE l.business_id=? AND date(r.created_at,'localtime') BETWEEN ? AND ? AND l.restock_units>0";
 const restoredCost=await get("SELECT COALESCE(SUM(c.cost_centavos),0) n"+returnJoin);
 const unknownReturns=await get("SELECT COUNT(*) n"+returnJoin+" AND c.cost_centavos IS NULL");
 const expenses=await get("SELECT COALESCE(SUM(amount_centavos),0) n FROM operating_expenses WHERE business_id=? AND expense_day BETWEEN ? AND ? AND voided_at IS NULL");
 const netSales=grossSales-refunds,complete=!unknownLines&&!legacySales&&!unknownReturns;
 const cogs=complete?knownCost-restoredCost:null,grossProfit=cogs===null?null:netSales-cogs,netEarnings=grossProfit===null?null:grossProfit-expenses;
 if([netSales,cogs,grossProfit,netEarnings].some(v=>v!==null&&!Number.isSafeInteger(v)))throw Error("Report amount exceeds supported range.");
 return {grossSales,refunds,netSales,knownCost,restoredCost,unknownLines,legacySales,unknownReturns,expenses,cogs,grossProfit,netEarnings};
}
export type ProfitTables={saleCosts:Row[];costAdditions:Row[];expenses:Row[]};
export async function readProfitTables(db:CheckoutDatabase,b:string):Promise<ProfitTables>{
 return {saleCosts:await db.getAllAsync<Row>("SELECT "+SC.join(",")+" FROM sale_costs WHERE business_id=? ORDER BY sale_id,line_no",[b]),costAdditions:await db.getAllAsync<Row>("SELECT "+AC.join(",")+" FROM cost_additions WHERE business_id=? ORDER BY movement_id",[b]),expenses:await db.getAllAsync<Row>("SELECT "+EC.join(",")+" FROM operating_expenses WHERE business_id=? ORDER BY id",[b])};
}
export function validateProfitTables(input:unknown,b:string,lines:readonly Row[],movements:readonly Row[],refundLines:readonly Row[]=[],production:readonly Row[]=[],purchases:readonly {movement_id:number}[]=[]):ProfitTables{
 if(!input||typeof input!=="object")throw Error("Invalid profit backup.");
 const t=input as ProfitTables;if(Object.keys(t).length!==3||!Array.isArray(t.saleCosts)||!Array.isArray(t.costAdditions)||!Array.isArray(t.expenses))throw Error("Invalid profit tables.");
 const key=(a:unknown,z:unknown)=>a+":"+z,sold=new Set(lines.map(l=>key(l.sale_id,l.line_no))),moves=new Map(movements.map(m=>[m.id,m])),seen=new Set<string>();
 const exact=(r:Row,cols:readonly string[])=>!!r&&typeof r==="object"&&Object.keys(r).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(r,k))&&r.business_id===b;
 for(const r of t.saleCosts){const k=key(r?.sale_id,r?.line_no);if(!exact(r,SC)||!positive(r.sale_id)||!positive(r.line_no)||!sold.has(k)||seen.has(k)||!natural(r.cost_centavos))throw Error("Invalid sale cost backup.");seen.add(k);}
 seen.clear();
 for(const r of t.costAdditions){const m=moves.get(r?.movement_id),k=String(r?.movement_id);if(!exact(r,AC)||!positive(r.movement_id)||seen.has(k)||!natural(r.cost_centavos)||!m||m.business_id!==b||!positive(m.delta)||!(m.kind==="return"&&String(m.reference).startsWith("REFUND-")||m.kind==="restock"&&String(m.reference).startsWith("PROD-")))throw Error("Invalid cost transfer backup.");seen.add(k);}
 // A transfer must be tied to a real production or refund record; no movement may have two cost sources.
 const purchaseIds=new Set(purchases.map(p=>p.movement_id)),additions=new Map(t.costAdditions.map(a=>[a.movement_id,a.cost_centavos])),costs=new Map(t.saleCosts.map(a=>[key(a.sale_id,a.line_no),a.cost_centavos])),soldRows=new Map(lines.map(l=>[key(l.sale_id,l.line_no),l]));
 const returns=new Map(refundLines.map(l=>["REFUND-"+l.refund_id+"-"+l.line_no,l])),runs=new Map(production.map(p=>[p.reference,p]));
 const refs=new Map(movements.map(m=>[m.reference+":"+m.product_id,m]));
 for(const a of t.costAdditions){
  const m=moves.get(a.movement_id)!;
  if(purchaseIds.has(Number(a.movement_id)))throw Error("Duplicate cost source.");
  if(m.kind==="restock"){const run=runs.get(m.reference);if(!run||run.product_id!==m.product_id||run.quantity!==m.delta)throw Error("Production cost transfer mismatch.");}
  else{const l=returns.get(String(m.reference)),soldLine=l?soldRows.get(key(l.sale_id,l.line_no)):undefined;if(!l||!soldLine||l.restock_units!==m.delta||soldLine.product_id!==m.product_id||!costs.has(key(l.sale_id,l.line_no)))throw Error("Refund cost transfer mismatch.");}
 }
 const prior=new Map<string,number>();
 for(const l of [...refundLines].sort((a,z)=>Number(a.refund_id)-Number(z.refund_id))){
  if(!positive(l.restock_units))continue;
  const k=key(l.sale_id,l.line_no),soldLine=soldRows.get(k),cost=costs.get(k),previous=prior.get(k)??0,next=previous+l.restock_units;
  prior.set(k,next);
  const m=refs.get("REFUND-"+l.refund_id+"-"+l.line_no+":"+soldLine?.product_id),saved=m?additions.get(m.id):undefined;
  if(saved!==undefined){const a=allocateCost(Number(cost),Number(soldLine?.stock_units),previous),z=allocateCost(Number(cost),Number(soldLine?.stock_units),next);if(cost===undefined||a===null||z===null||saved!==z-a)throw Error("Refund cost allocation mismatch.");}
 }
 seen.clear();
 const date=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v.includes("T")?v:v.replace(" ","T")+"Z"));
 for(const r of t.expenses){const k=String(r?.id);if(!exact(r,EC)||!positive(r.id)||seen.has(k)||typeof r.expense_day!=="string"||!validDateKey(r.expense_day)||typeof r.category!=="string"||!r.category.trim()||r.category.length>100||typeof r.description!=="string"||r.description.length>500||!positive(r.amount_centavos)||!date(r.created_at)||!(r.voided_at===null&&r.void_reason===null||date(r.voided_at)&&typeof r.void_reason==="string"&&!!r.void_reason.trim()&&r.void_reason.length<=500))throw Error("Invalid expense backup.");seen.add(k);}
 return t;
}
export async function insertProfitTables(db:CheckoutDatabase,t:ProfitTables){
 for(const [table,cols,rows] of [["sale_costs",SC,t.saleCosts],["cost_additions",AC,t.costAdditions],["operating_expenses",EC,t.expenses]] as const)await insertBoundRows(db,"INSERT INTO "+table+"("+cols.join(",")+") VALUES ",cols.length,rows.map(r=>cols.map(k=>r[k])));
}
export async function deleteProfitTables(db:CheckoutDatabase,b:string){for(const t of ["sale_costs","cost_additions","operating_expenses"])await db.runAsync("DELETE FROM "+t+" WHERE business_id=?",[b]);}
