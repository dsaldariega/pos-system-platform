import {agrivetCsvDraft} from "./canonical-agrivet-csv";
import type {NewProduct} from "./agrivet-product";
import {validateRetailProduct,type RetailProductInput} from "./retail-product";
import {buildRetailOptions} from "./retail-options";
import type {CatalogDraft} from "../db/canonical-inventory";

/** Template input adapters; all setup writes use the same canonical draft contract. */
export function agrivetSetupDraft(p:NewProduct):CatalogDraft{
 return {...agrivetCsvDraft(p),imageUri:p.image_uri};
}
export function pieceSetupDraft(p:RetailProductInput):CatalogDraft{
 validateRetailProduct(p);
 return {sku:p.sku,name:p.name,category:p.category,subcategory:p.subcategory,imageUri:p.imageUri,batchNumber:p.batchNumber,expiryDate:p.expiryDate,stockUnit:"piece",openingStock:p.stockPieces,lowStock:p.lowStockPieces,allowValueSale:false,options:buildRetailOptions(p.unitPriceCentavos,[])};
}
