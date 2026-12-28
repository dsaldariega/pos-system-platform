import {formatPhilippineDateTime} from "../pos/report-period";
import {summarizeRegisters} from "../../db/register-core";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as FS from "expo-file-system/legacy";
import type {CanonicalSession} from "../../db/canonical-session";
import {shareCsv} from "../inventory/retail-inventory-csv";
import {escapeReceiptText as e} from "../receipts/receipt-html";
type Rows=Awaited<ReturnType<CanonicalSession["registerReport"]>>;
const money=(n:number|null)=>n===null?"":(n/100).toFixed(2);
export function registerExportRows(rows:Rows,sample=false){
 return [["Session","Business day","Opened (PH time)","Closed (PH time)","Opening PHP","Sales PHP","Refunds PHP","Deposits PHP","Deposit returns PHP","Cash added PHP","Cash withdrawn PHP","Expected PHP","Actual PHP","Difference PHP","Status","Closing note","Sample business"],...rows.map(s=>[String(s.id),s.day,formatPhilippineDateTime(s.opened_at),s.closed_at?formatPhilippineDateTime(s.closed_at):"",money(s.opening),money(s.sales),money(s.refunds),money(s.deposits),money(s.returns),money(s.added),money(s.withdrawn),money(s.expected),money(s.actual),money(s.difference),s.closed_at?"Closed":"Open (provisional)",s.close_note&&/^[=+\-@\t\r\n]/.test(s.close_note.trimStart())?"'"+s.close_note:s.close_note??"",sample?"Yes":"No"])];
}
export async function exportRegister(rows:Rows,from:string,to:string,format:"csv"|"pdf",sample=false){
 const filename="unipos-register-"+from+"-"+to;
 const data=registerExportRows(rows,sample),totals=summarizeRegisters(rows);
 if(format==="csv"){await shareCsv(filename+".csv",data);return;}
 if(!await Sharing.isAvailableAsync())throw Error("PDF sharing unavailable.");
 const html='<!doctype html><html><head><meta charset="utf-8"><style>body{font:12px Arial;color:#17231d}h1{color:#087f5b}section{border:1px solid #aaa;padding:10px;margin:10px 0;page-break-inside:avoid}table{width:100%;border-collapse:collapse}td{padding:3px;border-bottom:1px solid #ddd}td:last-child{text-align:right}</style></head><body><h1>UniPOS cash register report</h1><p>'+e(from)+' to '+e(to)+' · PHP · grouped by opening day</p><p>Open sessions are provisional. Sales outside sessions are excluded. Opening and closing cash are not additive revenue.</p>'+ (sample?'<p><strong>SAMPLE BUSINESS — NOT REAL CASH RECORDS</strong></p>':'')+'<h2>Period totals</h2><table>'+([["Sales",totals.sales],["Refunds",totals.refunds],["Deposits received",totals.deposits],["Deposits returned",totals.returns],["Cash added",totals.added],["Cash withdrawn",totals.withdrawn],["Closed-session difference",totals.difference]] as const).map(([label,value])=>'<tr><td>'+e(label)+'</td><td>'+money(value)+'</td></tr>').join("")+'</table><p>Closed: '+totals.closed+' · Open: '+totals.open+'</p>'+data.slice(1).map(row=>'<section><h2>Session '+e(row[0])+' — '+e(row[1])+'</h2><table>'+row.slice(2).map((v,i)=>'<tr><td>'+e(data[0][i+2])+'</td><td>'+e(v)+'</td></tr>').join("")+'</table></section>').join("")+'</body></html>';
 const result=await Print.printToFileAsync({html});
 try{await Sharing.shareAsync(result.uri,{mimeType:"application/pdf",UTI:"com.adobe.pdf"});}finally{await FS.deleteAsync(result.uri,{idempotent:true}).catch(()=>{});}
}
