/** Friendly labels only: persisted activity codes are kept intact for filters and audits. */
export function formatActivityKind(value:string):string{
 const label=value.trim().replace(/[_-]+/g," ").replace(/\s+/g," ").toLowerCase();
 return label?label.replace(/\b[a-z]/g,c=>c.toUpperCase()):"—";
}
