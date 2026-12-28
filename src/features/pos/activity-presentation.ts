/** Friendly labels only: persisted activity codes are kept intact for filters and audits. */
export function formatActivityKind(value:string):string{
 const label=value.trim().replace(/[_-]+/g," ").replace(/\s+/g," ").toLowerCase();
 return label?label.replace(/\b[a-z]/g,c=>c.toUpperCase()):"—";
}

/** Group recorded values for display; never derive or invent historical balances. */
export function activityDetailFields(row:{old_value:string;balance:string;change:string;raw_details:string;details:string}){
 const details=row.raw_details?.trim()||row.details?.trim()||"";
 const values=[{label:"Previous Value",value:row.old_value},{label:"New Value / Balance",value:row.balance},{label:"Change",value:row.change}].filter(v=>v.value?.trim());
 // Catalog activity can expose the same description as both change and raw details.
 const unique=values.filter(v=>v.label!=="Change"||!details||v.value.trim()!==details);
 return {values:unique,details};
}
export function activityDetailColumns(width:number,fontScale:number,count:number){
 const available=width/Math.max(1,fontScale);
 return Math.max(1,Math.min(count,available>=660?3:available>=390?2:1));
}
