import type {Product} from "../../types/product";
import type {OperationalProduct} from "../../db/operational-catalog";
export type CatalogPresentation={name:string;sku:string;category:string;imageUri:string|null;stockLabel:string;outOfStock:boolean;lowStock:boolean;priceLabel:string;priceUnit:string;secondaryPriceLabel:string;selectable:boolean};
const money=(value:number)=>"₱"+value.toFixed(2);
/** Legacy display adapter only: never rounds the underlying stock or modifies checkout values. */
export function presentLegacyProduct(p:Product):CatalogPresentation{
 return {name:p.name,sku:p.sku,category:p.category,imageUri:p.image_uri,stockLabel:p.stock_qty.toFixed(2)+" kg",outOfStock:p.stock_qty<=0,lowStock:p.stock_qty>0&&p.stock_qty<=p.low_stock_threshold,priceLabel:money(p.price_per_kg),priceUnit:"/kg",secondaryPriceLabel:money(p.sack_price)+" / "+p.sack_kg+" kg sack",selectable:p.stock_qty>0};
}
export function presentCanonicalProduct(p:OperationalProduct):CatalogPresentation{
 const option=p.options.find(o=>o.id==="piece"||o.id==="kilo")??p.options[0];
 const other=p.options.find(o=>o.id!==option?.id);
 const weight=p.stockUnit==="gram";
 return {name:p.name,sku:p.sku,category:p.category,imageUri:p.imageUri,stockLabel:(weight?(p.stockQuantity/1000).toFixed(3).replace(/\.?0+$/,""):String(p.stockQuantity))+(weight?" kg":" pcs"),outOfStock:p.stockQuantity===0,lowStock:p.stockQuantity>0&&p.stockQuantity<=p.lowStockQuantity,priceLabel:option?money(option.priceCentavos/100):"No price",priceUnit:option?"/"+option.label.toLowerCase():"",secondaryPriceLabel:other?money(other.priceCentavos/100)+" / "+other.label:"",selectable:p.stockQuantity>0&&!!option};
}
