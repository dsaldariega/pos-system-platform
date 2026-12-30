import {normalizeBarcodes} from "../../db/product-barcodes";
import {normalizeSerial} from "../../db/serial-inventory";

/** Use the same domain normalizers before a write; keep delimiters and leading zeros. */
export function parseBarcodeText(raw:string):string[]{
 return normalizeBarcodes(raw.split(/[,\n]+/).map(v=>v.trim()).filter(Boolean));
}
export function parseSerialText(raw:string,{required=false,expected,max=5000}:{required?:boolean;expected?:number;max?:number}={}):string[]{
 const values=raw.split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean).map(normalizeSerial);
 if(required&&!values.length)throw Error("Enter at least one serial number.");
 if(values.length>max)throw Error("Enter at most "+max+" serial numbers.");
 if(new Set(values).size!==values.length)throw Error("Enter distinct serial numbers.");
 if(expected!==undefined&&values.length!==expected)throw Error("Enter exactly "+expected+" serial numbers.");
 return values;
}
export function identifierError(parse:()=>unknown):string|undefined{
 try{parse();return undefined;}catch(e){return e instanceof Error?e.message:String(e);}
}
