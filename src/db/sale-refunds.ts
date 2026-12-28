import {returnedStockCost,recordCostAddition} from "./profit-core";
import {readPeriodGrossSales} from "./history-query";
import {serialConfig} from "./serial-inventory";
import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
import type {Row} from "./backup-format";
import {sumCentavos,type StockUnit} from "../domain/selling";
import {applyStockMovement} from "../domain/stock-movement";
import {isBatchTracked} from "./batch-inventory";
import {isService} from "./service-products";
import {isMadeToOrder} from "./made-to-order";
import {isIngredientOnly} from "./ingredient-inventory";
import {readEngine} from "./engine-selection";
import {validPeriod} from "../features/pos/report-period";
export const REFUND_COLUMNS=["business_id","id","sale_id","request_id","reason","total_centavos","created_at","request_payload"] as const;
export const REFUND_LINE_COLUMNS=["business_id","refund_id","sale_id","line_no","amount_centavos","restock_units","returned_units"] as const;
export type RefundTables={refunds:Row[];lines:Row[]};
export type RefundRequest={saleId:number;requestId:string;reason:string;lines:readonly {lineNo:number;restock:boolean;quantity?:number}[]};
export type RefundReceipt={id:number;reference:string;totalCentavos:number;replayed:boolean};
export type RefundLine={lineNo:number;name:string;optionLabel:string;stockUnits:number;stockUnit:StockUnit;amountCentavos:number;refunded:boolean;canRestock:boolean;remainingUnits:number;refundedUnits:number;originalAmountCentavos:number;refundedCentavos:number};
const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
const natural=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const reference=(id:number,line:number)=>"REFUND-"+id+"-"+line;
export async function createRefundSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS sale_refunds(business_id TEXT NOT NULL,id INTEGER NOT NULL,sale_id INTEGER NOT NULL,request_id TEXT NOT NULL,reason TEXT NOT NULL,total_centavos INTEGER NOT NULL CHECK(total_centavos>0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,request_payload TEXT NOT NULL,PRIMARY KEY(business_id,id),UNIQUE(business_id,request_id),UNIQUE(business_id,id,sale_id),FOREIGN KEY(business_id,sale_id) REFERENCES universal_sales(business_id,id));
 CREATE TABLE IF NOT EXISTS sale_refund_lines(business_id TEXT NOT NULL,refund_id INTEGER NOT NULL,sale_id INTEGER NOT NULL,line_no INTEGER NOT NULL,amount_centavos INTEGER NOT NULL CHECK(amount_centavos>0),restock_units INTEGER NOT NULL CHECK(restock_units>=0),returned_units INTEGER CHECK(returned_units IS NULL OR (typeof(returned_units)='integer' AND returned_units>0)),PRIMARY KEY(business_id,refund_id,line_no),FOREIGN KEY(business_id,refund_id,sale_id) REFERENCES sale_refunds(business_id,id,sale_id),FOREIGN KEY(business_id,sale_id,line_no) REFERENCES universal_sale_items(business_id,sale_id,line_no));
 CREATE INDEX IF NOT EXISTS idx_sale_refunds_date ON sale_refunds(business_id,created_at);`);
 const cols=await db.getAllAsync<{name:string}>("PRAGMA table_info(sale_refund_lines)");
 if(!cols.some(c=>c.name==="returned_units")){
  await db.execAsync(`CREATE TABLE sale_refund_lines_upgrade(business_id TEXT NOT NULL,refund_id INTEGER NOT NULL,sale_id INTEGER NOT NULL,line_no INTEGER NOT NULL,amount_centavos INTEGER NOT NULL CHECK(amount_centavos>0),restock_units INTEGER NOT NULL CHECK(restock_units>=0),returned_units INTEGER CHECK(returned_units IS NULL OR (typeof(returned_units)=\'integer\' AND returned_units>0)),PRIMARY KEY(business_id,refund_id,line_no),FOREIGN KEY(business_id,refund_id,sale_id) REFERENCES sale_refunds(business_id,id,sale_id),FOREIGN KEY(business_id,sale_id,line_no) REFERENCES universal_sale_items(business_id,sale_id,line_no)); INSERT INTO sale_refund_lines_upgrade(business_id,refund_id,sale_id,line_no,amount_centavos,restock_units) SELECT business_id,refund_id,sale_id,line_no,amount_centavos,restock_units FROM sale_refund_lines; DROP TABLE sale_refund_lines; ALTER TABLE sale_refund_lines_upgrade RENAME TO sale_refund_lines;`);
 }
 await db.execAsync("CREATE INDEX IF NOT EXISTS idx_refund_line_sale ON sale_refund_lines(business_id,sale_id,line_no)");
}
type Sold={line_no:number;product_id:number;product_name:string;option_label:string;stock_unit:StockUnit;stock_units:number;line_total_centavos:number};
async function eligible(db:CheckoutDatabase,b:string,saleId:number,l:Sold){
 const p=await db.getFirstAsync<{archived:number;stock_unit:StockUnit;batch_number:string|null;expiry_date:string|null}>("SELECT archived,stock_unit,batch_number,expiry_date FROM universal_products WHERE business_id=? AND id=?",[b,l.product_id]);
 if(await serialConfig(db,b,l.product_id))return false;
 if(!p||p.archived||p.stock_unit!==l.stock_unit||p.batch_number||p.expiry_date||await isService(db,b,l.product_id)||await isMadeToOrder(db,b,l.product_id)||await isIngredientOnly(db,b,l.product_id)||await isBatchTracked(db,b,l.product_id))return false;
 if(await db.getFirstAsync("SELECT product_id FROM product_preparation WHERE business_id=? AND product_id=?",[b,l.product_id]))return false;
 if(await db.getFirstAsync("SELECT sale_id FROM modifier_consumptions WHERE business_id=? AND sale_id=? AND line_no=?",[b,saleId,l.line_no]))return false;
 // Require evidence of an ordinary stock deduction on this historical receipt.
 const sale=await db.getFirstAsync<{invoice_no:string}>("SELECT invoice_no FROM universal_sales WHERE business_id=? AND id=?",[b,saleId]);
 if(!sale)return false;
 const sold=await db.getFirstAsync<{n:number}>("SELECT COALESCE(SUM(stock_units),0) n FROM universal_sale_items WHERE business_id=? AND sale_id=? AND product_id=?",[b,saleId,l.product_id]);
 const moved=await db.getFirstAsync<{n:number}>("SELECT COALESCE(SUM(-delta),0) n FROM stock_movements WHERE business_id=? AND product_id=? AND kind='sale' AND reference=?",[b,l.product_id,sale.invoice_no]);
 return !!sold&&sold.n>0&&sold.n===moved?.n;
}
/** Cumulative floor allocation conserves the original receipt amount, including its final centavo. */
export function refundAmount(total:number,sold:number,previous:number,quantity:number){
 if(!positive(total)||!positive(sold)||!natural(previous)||!positive(quantity)||quantity>sold-previous)throw Error("Return quantity exceeds remaining quantity.");
 return Number(BigInt(total)*BigInt(previous+quantity)/BigInt(sold)-BigInt(total)*BigInt(previous)/BigInt(sold));
}
async function priorReturn(db:CheckoutDatabase,b:string,saleId:number,line:Sold){
 const row=await db.getFirstAsync<{units:number;amount:number}>("SELECT COALESCE(SUM(COALESCE(returned_units,?)),0) units,COALESCE(SUM(amount_centavos),0) amount FROM sale_refund_lines WHERE business_id=? AND sale_id=? AND line_no=?",[line.stock_units,b,saleId,line.line_no]);
 const units=row?.units??0,amount=row?.amount??0;
 if(!natural(units)||units>line.stock_units||!natural(amount)||amount!==Number(BigInt(line.line_total_centavos)*BigInt(units)/BigInt(line.stock_units)))throw Error("Refund balance does not reconcile.");return {units,amount};
}
export async function readRefundLines(db:CheckoutDatabase,b:string,saleId:number):Promise<RefundLine[]>{
 if(await readEngine(db,b)!=="universal"||!positive(saleId))throw Error("Universal receipt required.");
 const lines=await db.getAllAsync<Sold>("SELECT line_no,product_id,product_name,option_label,stock_unit,stock_units,line_total_centavos FROM universal_sale_items WHERE business_id=? AND sale_id=? ORDER BY line_no",[b,saleId]);
 const result:RefundLine[]=[];
 for(const l of lines){const prior=await priorReturn(db,b,saleId,l),remaining=l.stock_units-prior.units;result.push({lineNo:l.line_no,name:l.product_name,optionLabel:l.option_label,stockUnits:l.stock_units,stockUnit:l.stock_unit,amountCentavos:l.line_total_centavos-prior.amount,originalAmountCentavos:l.line_total_centavos,refundedCentavos:prior.amount,remainingUnits:remaining,refundedUnits:prior.units,refunded:remaining===0,canRestock:remaining>0&&await eligible(db,b,saleId,l)});}
 return result;
}
/** Caller serializes with checkout and inventory on the shared connection. */
export async function recordRefund(db:CheckoutDatabase,b:string,request:RefundRequest,inCheckout=false):Promise<RefundReceipt>{
 const lines=request.lines.map(l=>({...l})).sort((a,b)=>a.lineNo-b.lineNo),reason=request.reason.trim();
 if(!positive(request.saleId)||!request.requestId.trim()||!reason||reason.length>500||!lines.length||lines.length>1000||lines.some(l=>!positive(l.lineNo)||typeof l.restock!=="boolean"||l.quantity!==undefined&&!positive(l.quantity))||new Set(lines.map(l=>l.lineNo)).size!==lines.length)throw Error("Invalid refund request.");
 const payload=JSON.stringify([request.saleId,reason,lines.map(l=>l.quantity===undefined?[l.lineNo,l.restock]:[l.lineNo,l.restock,l.quantity])]);
 if(!inCheckout)await db.execAsync("BEGIN IMMEDIATE");
 try{
  if(await readEngine(db,b)!=="universal")throw Error("Universal POS required.");
  const prior=await db.getFirstAsync<{id:number;total_centavos:number;request_payload:string}>("SELECT id,total_centavos,request_payload FROM sale_refunds WHERE business_id=? AND request_id=?",[b,request.requestId]);
  if(prior){if(inCheckout)throw Error("Exchange refund already exists without its checkout.");if(prior.request_payload!==payload)throw Error("Refund request ID already used.");await db.execAsync("COMMIT");return {id:prior.id,reference:"RF-"+prior.id,totalCentavos:prior.total_centavos,replayed:true};}
  if(!inCheckout&&await db.getFirstAsync("SELECT business_id FROM pending_checkouts WHERE business_id=?",[b]))throw Error("Resolve the pending checkout first.");
  const sold=await db.getAllAsync<Sold>("SELECT line_no,product_id,product_name,option_label,stock_unit,stock_units,line_total_centavos FROM universal_sale_items WHERE business_id=? AND sale_id=?",[b,request.saleId]);
  const selected: {line:Sold;restock:boolean;quantity:number;amount:number;explicit:boolean}[]=[];
  for(const l of lines){const line=sold.find(s=>s.line_no===l.lineNo);if(!line)throw Error("Sale line unavailable.");if(await db.getFirstAsync("SELECT w.id FROM warranty_claims w JOIN serial_units u ON u.business_id=w.business_id AND u.product_id=w.product_id AND u.serial=w.original_serial WHERE w.business_id=? AND u.sale_id=? AND u.line_no=?",[b,request.saleId,l.lineNo]))throw Error("Warranty replacement already issued. Manual review required.");const prior=await priorReturn(db,b,request.saleId,line);if(prior.units===line.stock_units)throw Error("Sale line already refunded.");
   // Old callers without a quantity request a complete original line, not an ambiguous remaining balance.
   const quantity=l.quantity??line.stock_units,amount=refundAmount(line.line_total_centavos,line.stock_units,prior.units,quantity);
   if(!positive(amount))throw Error("Return quantity is too small to refund one centavo.");
   if(l.restock&&!await eligible(db,b,request.saleId,line))throw Error("This line cannot be returned to sellable stock.");selected.push({line,restock:l.restock,quantity,amount,explicit:l.quantity!==undefined});}
  const id=(await db.getFirstAsync<{id:number}>("SELECT COALESCE(MAX(id),0)+1 id FROM sale_refunds WHERE business_id=?",[b]))?.id??1;
  if(!positive(id))throw Error("Refund sequence exhausted.");
  const total=sumCentavos(selected.map(l=>l.amount));
  await db.runAsync("INSERT INTO sale_refunds(business_id,id,sale_id,request_id,reason,total_centavos,request_payload) VALUES(?,?,?,?,?,?,?)",[b,id,request.saleId,request.requestId,reason,total,payload]);
  for(const {line:l,restock,quantity,amount,explicit} of selected){
   const returnedCost=restock?await returnedStockCost(db,b,request.saleId,l.line_no,l.stock_units,quantity):null;
   await db.runAsync("INSERT INTO sale_refund_lines(business_id,refund_id,sale_id,line_no,amount_centavos,restock_units,returned_units) VALUES(?,?,?,?,?,?,?)",[b,id,request.saleId,l.line_no,amount,restock?quantity:0,explicit?quantity:null]);
   if(restock){const ref=reference(id,l.line_no);
    if(await db.getFirstAsync("SELECT id FROM stock_movements WHERE business_id=? AND reference=?",[b,ref]))throw Error("Refund movement already exists.");
    const p=await db.getFirstAsync<{stock_units:number}>("SELECT stock_units FROM universal_products WHERE business_id=? AND id=?",[b,l.product_id]);if(!p)throw Error("Product unavailable.");
    const next=applyStockMovement(p.stock_units,{businessId:b,productId:l.product_id,unit:l.stock_unit,kind:"return",delta:quantity,reference:ref});
    await db.runAsync("UPDATE universal_products SET stock_units=? WHERE business_id=? AND id=?",[next,b,l.product_id]);
    await db.runAsync("INSERT INTO stock_movements(business_id,product_id,stock_unit,kind,delta,balance_after,reference) VALUES(?,?,?,?,?,?,?)",[b,l.product_id,l.stock_unit,"return",quantity,next,ref]);
    await recordCostAddition(db,b,l.product_id,returnedCost);
   }
  }
  if(!inCheckout)await db.execAsync("COMMIT");return {id,reference:"RF-"+id,totalCentavos:total,replayed:false};
 }catch(e){if(!inCheckout)try{await db.execAsync("ROLLBACK");}catch{}throw e;}
}
export async function readRefundTables(db:CheckoutDatabase,b:string):Promise<RefundTables>{return {refunds:await db.getAllAsync<Row>("SELECT "+REFUND_COLUMNS.join(",")+" FROM sale_refunds WHERE business_id=? ORDER BY id",[b]),lines:await db.getAllAsync<Row>("SELECT "+REFUND_LINE_COLUMNS.join(",")+" FROM sale_refund_lines WHERE business_id=? ORDER BY refund_id,line_no",[b])};}
export async function insertRefundTables(db:CheckoutDatabase,t:RefundTables){for(const [table,cols,rows] of [["sale_refunds",REFUND_COLUMNS,t.refunds],["sale_refund_lines",REFUND_LINE_COLUMNS,t.lines]] as const)for(const row of rows)await db.runAsync("INSERT INTO "+table+"("+cols.join(",")+") VALUES("+cols.map(()=>"?").join(",")+")",cols.map(k=>row[k]??null));}
export async function deleteRefundTables(db:CheckoutDatabase,b:string){await db.runAsync("DELETE FROM sale_refund_lines WHERE business_id=?",[b]);await db.runAsync("DELETE FROM sale_refunds WHERE business_id=?",[b]);}
export function validateRefundTables(input:unknown,b:string,sales:readonly Row[],saleLines:readonly Row[],movements:readonly Row[]):RefundTables{
 if(!input||typeof input!=="object")throw Error("Missing refund data.");const t=input as RefundTables;
 if(!Array.isArray(t.refunds)||!Array.isArray(t.lines))throw Error("Invalid refund data.");
 const key=(a:unknown,b:unknown)=>JSON.stringify([a,b]),saleMap=new Map(sales.map(s=>[s.id,s])),lineMap=new Map(saleLines.map(l=>[key(l.sale_id,l.line_no),l])),headers=new Map<number,Row>(),seen=new Set<string>(),returned=new Map<string,number>(),requests=new Set<string>(),byRefund=new Map<number,Row[]>();
 const exact=(row:Row,cols:readonly string[])=>!!row&&typeof row==="object"&&row.business_id===b&&Object.keys(row).length===cols.length&&cols.every(k=>Object.prototype.hasOwnProperty.call(row,k));
 for(const h of t.refunds){if(!exact(h,REFUND_COLUMNS)||!positive(h.id)||headers.has(h.id)||!saleMap.has(h.sale_id)||typeof h.request_id!=="string"||!h.request_id.trim()||requests.has(h.request_id)||typeof h.reason!=="string"||!h.reason.trim()||!positive(h.total_centavos)||typeof h.created_at!=="string"||!h.created_at.trim()||typeof h.request_payload!=="string")throw Error("Invalid refund header.");headers.set(h.id,h);requests.add(h.request_id);}
 for(const l of [...t.lines].sort((a,b)=>Number(a.refund_id)-Number(b.refund_id)||Number(a.line_no)-Number(b.line_no))){const k=key(l.sale_id,l.line_no),identity=key(l.refund_id,l.line_no),sold=lineMap.get(k),h=headers.get(Number(l.refund_id));
  const legacy=!Object.prototype.hasOwnProperty.call(l,"returned_units"),quantity=l.returned_units??sold?.stock_units,previous=returned.get(k)??0;
  if(!(exact(l,REFUND_LINE_COLUMNS)||legacy&&exact(l,REFUND_LINE_COLUMNS.filter(c=>c!=="returned_units")))||!h||h.sale_id!==l.sale_id||!sold||seen.has(identity)||!positive(quantity)||!positive(l.amount_centavos)||l.amount_centavos!==refundAmount(Number(sold.line_total_centavos),Number(sold.stock_units),previous,quantity)||!natural(l.restock_units)||(l.restock_units!==0&&l.restock_units!==quantity))throw Error("Invalid refund line.");
  returned.set(k,previous+quantity);
  const entries=movements.filter(m=>m.reference===reference(Number(l.refund_id),Number(l.line_no)));
  if(l.restock_units?entries.length!==1||entries[0].kind!=="return"||entries[0].product_id!==sold.product_id||entries[0].delta!==l.restock_units||entries[0].stock_unit!==sold.stock_unit:entries.length!==0)throw Error("Refund movement mismatch.");
  seen.add(identity);const rows=byRefund.get(Number(l.refund_id))??[];rows.push(l);byRefund.set(Number(l.refund_id),rows);
 }
 for(const [id,h] of headers){const rows=(byRefund.get(id)??[]).sort((a,b)=>Number(a.line_no)-Number(b.line_no));if(!rows.length||sumCentavos(rows.map(l=>Number(l.amount_centavos)))!==h.total_centavos||JSON.stringify([h.sale_id,h.reason,rows.map(l=>l.returned_units==null?[l.line_no,Number(l.restock_units)>0]:[l.line_no,Number(l.restock_units)>0,l.returned_units])])!==h.request_payload)throw Error("Refund total or request mismatch.");}
 return t;
}
export async function readRefundSummary(db:CheckoutDatabase,b:string,from:string,to:string){
 if(!validPeriod(from,to))throw Error("Invalid refund date range.");
 const clauses=["r.business_id=?"],params:(string|number|null)[]=[b];
 if(from){clauses.push("date(r.created_at,'localtime')>=?");params.push(from);}
 if(to){clauses.push("date(r.created_at,'localtime')<=?");params.push(to);}
 const rows=await db.getAllAsync<{id:number;invoice_no:string;created_at:string;reason:string;total_centavos:number}>("SELECT r.id,s.invoice_no,r.created_at,r.reason,r.total_centavos FROM sale_refunds r JOIN universal_sales s ON s.business_id=r.business_id AND s.id=r.sale_id WHERE "+clauses.join(" AND ")+" ORDER BY r.created_at DESC,r.id DESC",params);
 const totalCentavos=sumCentavos(rows.map(r=>r.total_centavos)),grossCentavos=await readPeriodGrossSales(db,b,from,to);
 return {rows,totalCentavos,grossCentavos,netCentavos:grossCentavos-totalCentavos};
}
