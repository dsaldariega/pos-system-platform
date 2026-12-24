import type {CheckoutDatabase} from "./universal-checkout";
import type {SellingOption,StockUnit} from "../domain/selling";
import {readEngine} from "./engine-selection";
export type OperationalProduct={id:number;sku:string;name:string;category:string;subcategory:string;imageUri:string|null;batchNumber?:string|null;expiryDate?:string|null;stockUnit:StockUnit;stockQuantity:number;lowStockQuantity:number;quantityScale:number;allowValueSale:boolean;options:readonly SellingOption[]};
type CanonicalRow={id:number;sku:string;name:string;category:string;subcategory:string;image_uri:string|null;batch_number:string|null;expiry_date:string|null;stock_unit:StockUnit;stock_units:number;low_stock_units:number;allow_value_sale:number};
type OptionRow={product_id:number;id:string;label:string;stock_unit:StockUnit;stock_per_option:number;price_centavos:number;quantity_scale:number};
/** Canonical catalog read adapter for future shared UI; never falls back to legacy stock. */
export async function readCanonicalCatalog(db:CheckoutDatabase,businessId:string):Promise<OperationalProduct[]>{
 if(await readEngine(db,businessId)!=="universal")throw Error("Canonical catalog is not active.");
 const products=await db.getAllAsync<CanonicalRow>("SELECT id,sku,name,category,subcategory,image_uri,batch_number,expiry_date,stock_unit,stock_units,low_stock_units,allow_value_sale FROM universal_products WHERE business_id=? AND archived=0 ORDER BY name COLLATE NOCASE",[businessId]);
 const options=await db.getAllAsync<OptionRow>("SELECT product_id,id,label,stock_unit,stock_per_option,price_centavos,quantity_scale FROM selling_options WHERE business_id=? ORDER BY product_id,id",[businessId]);
 const grouped=new Map<number,SellingOption[]>();
 for(const o of options){const list=grouped.get(o.product_id)??[];list.push({id:o.id,label:o.label,stockUnit:o.stock_unit,stockPerOption:o.stock_per_option,priceCentavos:o.price_centavos,quantityScale:o.quantity_scale});grouped.set(o.product_id,list);}
 return products.map(p=>({id:p.id,sku:p.sku,name:p.name,category:p.category,subcategory:p.subcategory,imageUri:p.image_uri,batchNumber:p.batch_number,expiryDate:p.expiry_date,stockUnit:p.stock_unit,stockQuantity:p.stock_units,lowStockQuantity:p.low_stock_units,quantityScale:p.stock_unit==="gram"?1000:1,allowValueSale:p.allow_value_sale===1,options:grouped.get(p.id)??[]}));
}
