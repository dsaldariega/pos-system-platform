import {parseCanonicalAgriVetCsv,agrivetInventoryRows} from "../../templates/canonical-agrivet-csv";
import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Picker from "expo-document-picker";
import {parseRetailCatalog,parseRetailUpdate} from "../../templates/retail-csv";
import {RETAIL_CSV_HEADERS,RETAIL_CSV_METADATA_HEADERS} from "../../templates/retail-product";
import type {OperationalProduct} from "../../db/operational-catalog";
export async function pickRetailInventory(mode:"add"|"update"){
 const result=await Picker.getDocumentAsync({type:["text/csv","text/comma-separated-values","application/vnd.ms-excel"],copyToCacheDirectory:true});
 if(result.canceled)return null;
 if((result.assets[0].size??0)>5_000_000)throw Error("CSV is too large.");
 const raw=await FS.readAsStringAsync(result.assets[0].uri);if(raw.length>5_000_000)throw Error("CSV is too large.");
 return {name:result.assets[0].name,mode,products:mode==="update"?parseRetailUpdate(raw):parseRetailCatalog(raw)};
}
export async function shareCsv(filename:string,rows:readonly (readonly (string|number)[])[]){
 if(!FS.cacheDirectory||!await Sharing.isAvailableAsync())throw Error("File sharing unavailable.");
 const escape=(v:string|number)=>{const s=String(v);return '"'+s.replace(/"/g,'""')+'"';};
 const uri=FS.cacheDirectory+filename;await FS.writeAsStringAsync(uri,rows.map(row=>row.map(escape).join(",")).join("\r\n")+"\r\n");await Sharing.shareAsync(uri,{mimeType:"text/csv"});
}
export async function exportRetailInventory(items:readonly OperationalProduct[],metadata=false){
 await shareCsv("unipos-retail-inventory.csv",[metadata?RETAIL_CSV_METADATA_HEADERS:RETAIL_CSV_HEADERS,...items.map(p=>{const o=p.options.find(o=>o.id==="piece");if(!o)throw Error("Missing piece price: "+p.sku);return [p.sku,p.name,p.category,p.subcategory,(o.priceCentavos/100).toFixed(2),p.stockQuantity,p.lowStockQuantity,...(metadata?[p.batchNumber??"",p.expiryDate??""]:[])];})]);
}

export async function pickAgriVetInventory(mode:"add"|"update"){
 const result=await Picker.getDocumentAsync({type:["text/csv","text/comma-separated-values","application/vnd.ms-excel"],copyToCacheDirectory:true});
 if(result.canceled)return null;
 if((result.assets[0].size??0)>5_000_000)throw Error("CSV is too large.");
 return {name:result.assets[0].name,mode,products:parseCanonicalAgriVetCsv(await FS.readAsStringAsync(result.assets[0].uri),mode)};
}
export async function exportAgriVetInventory(items:readonly OperationalProduct[]){await shareCsv("unipos-agrivet-inventory.csv",agrivetInventoryRows(items));}
