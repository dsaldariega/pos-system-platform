import {formatStock} from "../../domain/selling";
import type {OperationalProduct} from "../../db/operational-catalog";
export type CatalogPresentation={name:string;sku:string;category:string;imageUri:string|null;stockLabel:string;outOfStock:boolean;lowStock:boolean;priceLabel:string;priceUnit:string;secondaryPriceLabel:string;selectable:boolean};
const money=(value:number)=>"₱"+value.toFixed(2);
export function presentCanonicalProduct(p:OperationalProduct):CatalogPresentation{
 const option=p.options.find(o=>o.id==="piece"||o.id==="kilo")??p.options[0];
 const other=p.options.find(o=>o.id!==option?.id);
 return {name:p.name,sku:p.sku,category:p.category,imageUri:p.imageUri,stockLabel:p.service?"No stock required":(p.madeToOrder?"Can prepare: ":"")+formatStock(p.stockQuantity,p.stockUnit),outOfStock:!p.service&&p.stockQuantity===0,lowStock:!p.service&&p.stockQuantity>0&&p.stockQuantity<=p.lowStockQuantity,priceLabel:option?money(option.priceCentavos/100):"No price",priceUnit:option?"/"+option.label.toLowerCase():"",secondaryPriceLabel:other?money(other.priceCentavos/100)+" / "+other.label:"",selectable:(p.service||p.stockQuantity>0)&&!!option};
}
