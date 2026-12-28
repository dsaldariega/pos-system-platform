import {UI_TYPE} from "../theme/ui-metrics";
import React from "react";
import {Text,View} from "react-native";
import {Button,FilterDropdown} from "./ui";
import {useTheme} from "../context/theme";
import {tablePage,TABLE_PAGE_SIZES,type TablePageSize} from "./table-pagination";
export function HistoryPager({count,page,size,busy,onPage,onSize}:{count:number;page:number;size:TablePageSize;busy:boolean;onPage:(n:number)=>void;onSize:(n:TablePageSize)=>void}){
 const {colors:C}=useTheme(),p=tablePage(count,size,page);
 return <View style={{flexShrink:0,flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:6}}>
 <View style={{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8}}>
 <Text style={{color:C.muted,fontSize: UI_TYPE.caption,fontVariant:["tabular-nums"]}}>{busy?"Records unavailable":count?"Showing "+p.first+"–"+p.end+" of "+count.toLocaleString():"No records"}</Text>
 <FilterDropdown label="Rows" disabled={busy} value={String(size)} options={TABLE_PAGE_SIZES.map(n=>({label:String(n),value:String(n)}))} onSelect={v=>{const n=TABLE_PAGE_SIZES.find(n=>String(n)===v);if(n!==undefined)onSize(n);}}/>
 </View><View style={{flexDirection:"row",alignItems:"center",gap:5}}>
 <Button compact secondary label="First" disabled={busy||p.page===0} onPress={()=>onPage(0)}/>
 <Button compact secondary label="‹" accessibilityLabel="Previous page" disabled={busy||p.page===0} onPress={()=>onPage(p.page-1)}/>
 <Text accessibilityLiveRegion="polite" style={{color:C.text,fontSize: UI_TYPE.caption,fontWeight:"700",fontVariant:["tabular-nums"]}}>{busy||!count?"—":(p.page+1)+" / "+p.pageCount}</Text>
 <Button compact secondary label="›" accessibilityLabel="Next page" disabled={busy||p.page>=p.pageCount-1} onPress={()=>onPage(p.page+1)}/>
 <Button compact secondary label="Last" disabled={busy||p.page>=p.pageCount-1} onPress={()=>onPage(p.pageCount-1)}/>
 </View></View>;
}
