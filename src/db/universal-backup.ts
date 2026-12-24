import type {Row} from "./backup-format";
import {sumCentavos} from "../domain/selling";
export const UNIVERSAL_BACKUP_COLUMNS={
 universal_products:["business_id","id","sku","name","category","stock_unit","stock_units","low_stock_units","archived","subcategory","image_uri","batch_number","expiry_date","allow_value_sale"],
 selling_options:["business_id","product_id","id","label","stock_unit","stock_per_option","price_centavos","quantity_scale"],
 stock_movements:["id","business_id","product_id","stock_unit","kind","delta","balance_after","reference","created_at"],
 universal_sales:["business_id","id","request_id","invoice_no","total_centavos","tender_centavos","change_centavos","created_at","request_payload"],
 universal_sale_items:["business_id","sale_id","line_no","product_id","product_name","option_label","stock_unit","stock_units","price_centavos","line_total_centavos","category_snapshot"]
} as const;
export type UniversalTable=keyof typeof UNIVERSAL_BACKUP_COLUMNS;
export type UniversalBackupTables=Record<UniversalTable,Row[]>;
export const universalNames=Object.keys(UNIVERSAL_BACKUP_COLUMNS) as UniversalTable[];
export function emptyUniversalTables():UniversalBackupTables{return {universal_products:[],selling_options:[],stock_movements:[],universal_sales:[],universal_sale_items:[]};}
const integer=(v:unknown,min=0)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=min;
const text=(v:unknown)=>typeof v==="string"&&!!v.trim();
const unit=(v:unknown)=>v==="gram"||v==="piece";
export function validateUniversalTables(value:unknown,businessId:string):UniversalBackupTables{
 if(!value||typeof value!=="object")throw Error("Missing universal backup tables.");
 const tables=value as UniversalBackupTables;
 for(const table of universalNames){
  const columns=UNIVERSAL_BACKUP_COLUMNS[table];
  if(!Array.isArray(tables[table]))throw Error("Missing universal table: "+table);
  for(const row of tables[table]){
   if(!row||typeof row!=="object"||Object.keys(row).length!==columns.length||columns.some(k=>!Object.prototype.hasOwnProperty.call(row,k)))throw Error("Invalid universal row: "+table);
   if(row.business_id!==businessId)throw Error("Universal ownership mismatch.");
  }
 }
 const products=new Map<number,Row>(),sales=new Map<number,Row>();
 const sku=new Set<string>(),options=new Set<string>(),requests=new Set<string>(),invoices=new Set<string>(),lines=new Set<string>(),movementIds=new Set<number>(),totals=new Map<number,number[]>();
 for(const p of tables.universal_products){
  const key=String(p.sku).toLowerCase();
  if(!integer(p.id,1)||products.has(Number(p.id))||!text(p.sku)||sku.has(key)||!text(p.name)||!text(p.category)||!unit(p.stock_unit)||!integer(p.stock_units)||!integer(p.low_stock_units)||![0,1].includes(Number(p.archived))||typeof p.archived!=="number")throw Error("Invalid universal product.");
  if(typeof p.subcategory!=="string"||![p.image_uri,p.batch_number,p.expiry_date].every(v=>v===null||typeof v==="string")||![0,1].includes(Number(p.allow_value_sale))||typeof p.allow_value_sale!=="number")throw Error("Invalid universal product metadata.");
  products.set(Number(p.id),p);sku.add(key);
 }
 const productFor=(r:Row)=>{const p=products.get(Number(r.product_id));if(!integer(r.product_id,1)||!p||p.stock_unit!==r.stock_unit)throw Error("Universal product relationship mismatch.");return p;};
 for(const o of tables.selling_options){
  productFor(o);const key=JSON.stringify([o.product_id,o.id]);
  if(!text(o.id)||!text(o.label)||options.has(key)||!integer(o.stock_per_option,1)||!integer(o.price_centavos,1)||!integer(o.quantity_scale,1)||(o.stock_unit==="piece"&&o.quantity_scale!==1))throw Error("Invalid selling option.");
  options.add(key);
 }
 for(const s of tables.universal_sales){
  if(!integer(s.id,1)||sales.has(Number(s.id))||!text(s.request_id)||requests.has(String(s.request_id))||!text(s.invoice_no)||invoices.has(String(s.invoice_no))||!integer(s.total_centavos,1)||!integer(s.tender_centavos)||!integer(s.change_centavos)||Number(s.tender_centavos)-Number(s.total_centavos)!==s.change_centavos||!text(s.created_at))throw Error("Invalid universal sale.");
  if(s.request_payload!==null&&typeof s.request_payload!=="string")throw Error("Invalid checkout request payload.");
  sales.set(Number(s.id),s);requests.add(String(s.request_id));invoices.add(String(s.invoice_no));
 }
 for(const l of tables.universal_sale_items){
  productFor(l);if(l.category_snapshot!==null&&!text(l.category_snapshot))throw Error("Invalid category snapshot.");const key=JSON.stringify([l.sale_id,l.line_no]);
  if(!integer(l.sale_id,1)||!sales.has(Number(l.sale_id))||!integer(l.line_no,1)||lines.has(key)||!text(l.product_name)||!text(l.option_label)||!integer(l.stock_units,1)||!integer(l.price_centavos,1)||!integer(l.line_total_centavos,1))throw Error("Invalid universal sale item.");
  lines.add(key);const values=totals.get(Number(l.sale_id))??[];values.push(Number(l.line_total_centavos));totals.set(Number(l.sale_id),values);
 }
 for(const [id,s] of sales)if(sumCentavos(totals.get(id)??[])!==s.total_centavos)throw Error("Universal sale total mismatch.");
 const last=new Map<number,number>();
 for(const m of [...tables.stock_movements].sort((a,b)=>Number(a.id)-Number(b.id))){
  productFor(m);
  if(!integer(m.id,1)||movementIds.has(Number(m.id))||!Number.isSafeInteger(m.delta)||m.delta===0||!integer(m.balance_after)||!text(m.reference)||!text(m.created_at))throw Error("Invalid stock movement.");
  const kind=String(m.kind),delta=Number(m.delta);
  if(!["opening","restock","sale","adjustment","return","damage"].includes(kind)||(["sale","damage"].includes(kind)&&delta>0)||(["opening","restock","return"].includes(kind)&&delta<0))throw Error("Invalid movement direction.");
  const previous=last.get(Number(m.product_id))??0;
  if((kind==="opening"&&previous!==0)||previous+delta!==m.balance_after)throw Error("Stock movement balance mismatch.");
  movementIds.add(Number(m.id));last.set(Number(m.product_id),Number(m.balance_after));
 }
 for(const [id,p] of products)if((last.get(id)??0)!==p.stock_units)throw Error("Product stock does not reconcile with movements.");
 return tables;
}
