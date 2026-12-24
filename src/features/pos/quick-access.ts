import type {QuickAccessData} from "../../db/quick-access-core";
export type QuickAccessMode="all"|"recent"|"favorites";
export function filterQuickAccess<T extends {id:number}>(products:readonly T[],mode:QuickAccessMode,data:QuickAccessData):T[]{
 if(mode==="all")return [...products];
 const ids=mode==="favorites"?data.favorites:data.recent;
 const rank=new Map(ids.map((id,i)=>[id,i]));
 const filtered=products.filter(p=>rank.has(p.id));
 return mode==="recent"?filtered.sort((a,b)=>rank.get(a.id)!-rank.get(b.id)!):filtered;
}
