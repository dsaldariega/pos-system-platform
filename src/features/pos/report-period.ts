export function localDateKey(d:Date){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
export function reportDate(value:string){const normalized=value.includes("T")?value:value.replace(" ","T")+"Z";const d=new Date(normalized);return Number.isNaN(d.getTime())?"":localDateKey(d);}
export function validDateKey(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value;}
export function validPeriod(from:string,to:string){return (!from||validDateKey(from))&&(!to||validDateKey(to))&&(!from||!to||from<=to);}
export function inReportPeriod(timestamp:string,from:string,to:string){if(!from&&!to)return true;const day=reportDate(timestamp);return !!day&&(!from||day>=from)&&(!to||day<=to);}

export function reportTimestamp(value:string){const normalized=value.includes("T")?value:value.replace(" ","T")+"Z";const d=new Date(normalized);return Number.isNaN(d.getTime())?"":String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");}
