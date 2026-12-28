export function localDateKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
export function reportDate(value:string){const normalized=value.includes("T")?value:value.replace(" ","T")+"Z";const d=new Date(normalized);return Number.isNaN(d.getTime())?"":localDateKey(d);}
export function validDateKey(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value;}
export function validPeriod(from:string,to:string){return (!from||validDateKey(from))&&(!to||validDateKey(to))&&(!from||!to||from<=to);}
export function inReportPeriod(timestamp:string,from:string,to:string){if(!from&&!to)return true;const day=reportDate(timestamp);return !!day&&(!from||day>=from)&&(!to||day<=to);}

export function reportTimestamp(value:string){const normalized=value.includes("T")?value:value.replace(" ","T")+"Z";const d=new Date(normalized);return Number.isNaN(d.getTime())?"":String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");}

/** Display only: stored SQLite timestamps are UTC; explicit ISO offsets are honored. */
export function formatPhilippineDateTime(value:string|null|undefined):string{
 if(!value?.trim())return "—";
 const raw=value.trim();
 // Keep date-only business days as dates; never invent a transaction time.
 const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 if(validDateKey(raw)){const [year,month,day]=raw.split("-").map(Number);return months[month-1]+" "+day+", "+year;}
 const normalized=raw.replace(" ","T");
 const utc=/T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(normalized)?normalized+"Z":normalized;
 const date=new Date(utc);
 if(!Number.isFinite(date.getTime()))return "—";
 // The Philippine business timezone is UTC+08:00 year-round.
 const p=new Date(date.getTime()+8*60*60*1000),hour=p.getUTCHours();
 return months[p.getUTCMonth()]+" "+p.getUTCDate()+", "+p.getUTCFullYear()+" "+(hour%12||12)+":"+String(p.getUTCMinutes()).padStart(2,"0")+(hour<12?" AM":" PM");
}
