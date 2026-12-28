import React, { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AccessibilityInfo, Animated, Pressable, ScrollView, Text, View } from "react-native";
import { useTheme } from "@/context/theme";
import {EmptyState,LoadingNotice} from "./ui";
import {HistoryPager} from "./history-pager";
import {UI_TYPE,TOUCH_TARGET} from "../theme/ui-metrics";
import {DEFAULT_TABLE_PAGE_SIZE,tablePage,type TablePageSize} from "./table-pagination";
export type DataTableColumn<T> = {
  key: string;
  label: string;
  width: number;
  render: (row: T) => ReactNode;
};
export function DataTable<T>({
  rows,
  columns,
  minWidth,
  keyExtractor,
  fillHeight = false,
  paginate = true,
  resetKey = "",
  loading=false,
  emptyTitle="No records found",
  emptyDescription,
  onRowPress,
  rowAccessibilityLabel,
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  minWidth: number;
  keyExtractor: (row: T) => string;
  /** Keep the header visible and scroll records inside bounded panels. */
  fillHeight?: boolean;
  /** Disable only for deliberately bounded previews. */
  paginate?: boolean;
  /** Reset to page one when search, filters or sorting change. */
  resetKey?: string;
  loading?:boolean;
  emptyTitle?:string;
  emptyDescription?:string;
  /** Opt in for read-only detail rows; do not nest interactive cell controls. */
  onRowPress?:(row:T)=>void;
  rowAccessibilityLabel?:(row:T)=>string;
}) {
  const { colors: C } = useTheme();
  const [size,setSize]=useState<TablePageSize>(DEFAULT_TABLE_PAGE_SIZE);
  const [selection,setSelection]=useState({key:resetKey,page:0});
  const page=tablePage(rows.length,size,selection.key===resetKey?selection.page:0);
  const visibleRows=loading?[]:paginate?rows.slice(page.offset,page.end):rows;
  function move(next:number){setSelection({key:resetKey,page:tablePage(rows.length,size,next).page});}
  useEffect(()=>{if(selection.key!==resetKey||selection.page!==page.page)setSelection({key:resetKey,page:page.page});},[resetKey,selection.key,selection.page,page.page]);
  const [viewportWidth,setViewportWidth]=useState(0);
  const [readyWidth,setReadyWidth]=useState(0);
  const ready=viewportWidth>0&&readyWidth===viewportWidth;
  const opacity=useRef(new Animated.Value(0)).current;
  const [reducedMotion,setReducedMotion]=useState(true);
  useEffect(()=>{
    let active=true,changed=false;
    const subscription=AccessibilityInfo.addEventListener("reduceMotionChanged",value=>{changed=true;setReducedMotion(value);});
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(active&&!changed)setReducedMotion(value);}).catch(()=>{});
    return ()=>{active=false;subscription.remove();};
  },[]);
  useEffect(()=>{
    opacity.stopAnimation();
    if(!ready){opacity.setValue(0);return;}
    if(reducedMotion){opacity.setValue(1);return;}
    opacity.setValue(0);
    const animation=Animated.timing(opacity,{toValue:1,duration:180,useNativeDriver:true});
    animation.start();return ()=>animation.stop();
  },[ready,reducedMotion,opacity]);
  // Wait for the measured width to settle before showing the table. Cancel on resize/unmount.
  useEffect(()=>{
    if(viewportWidth<=0)return;
    let second=0;
    const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>setReadyWidth(viewportWidth));});
    return ()=>{cancelAnimationFrame(first);if(second)cancelAnimationFrame(second);};
  },[viewportWidth]);
  const detailWidth=onRowPress?32:0;
  const baseWidth=columns.reduce((total,column)=>total+column.width,0);
  const tableWidth=Math.max(minWidth,baseWidth+24+detailWidth,viewportWidth);
  // Only distribute surplus space; never shrink the minimum column widths.
  const columnWidth=(width:number)=>width+Math.max(0,tableWidth-24-detailWidth-baseWidth)*width/Math.max(1,baseWidth);
  const body=ready?(<>
          {visibleRows.map((row,index) => {
            const rowStyle={flexDirection:"row" as const,alignItems:"center" as const,paddingHorizontal:12,paddingVertical:8,minHeight:TOUCH_TARGET+6,backgroundColor:index%2?C.surfaceAlt:C.white,borderBottomWidth:1,borderColor:C.border};
            const cells=<>{onRowPress?<View importantForAccessibility="no" style={{width:detailWidth,flexShrink:0,justifyContent:"center"}}><Text accessibilityElementsHidden importantForAccessibility="no" style={{fontSize:22,fontWeight:"800",color:C.muted}}>›</Text></View>:null}{columns.map(c=><View key={c.key} style={{width:columnWidth(c.width),flexShrink:0,paddingRight:8,justifyContent:"center"}}>{c.render(row)}</View>)}</>;
            return onRowPress?<Pressable key={keyExtractor(row)} accessibilityRole="button" accessibilityLabel={rowAccessibilityLabel?.(row)} accessibilityHint="Opens record details" onPress={()=>onRowPress(row)} style={({pressed})=>[rowStyle,pressed?{backgroundColor:C.pale}:null]}>{cells}</Pressable>:<View key={keyExtractor(row)} style={rowStyle}>{cells}</View>;
          })}
          {loading?<LoadingNotice label="Loading records…"/>:!visibleRows.length?<EmptyState title={emptyTitle} description={emptyDescription}/>:null}
  </>):null;
  return (
    <View style={{width:"100%",minWidth:0,gap:6,...(fillHeight?{flex:1,minHeight:0}:{})}}>
    <View
      onLayout={e=>{const next=Math.max(0,Math.round(e.nativeEvent.layout.width-2));setViewportWidth(next);}}
      style={{
        width: "100%",
        minWidth: 0,
        ...(fillHeight?{flex:1,minHeight:0}:{}),
        alignSelf: "stretch",
        borderWidth: 1,
        borderColor: C.border,
        borderRadius: C.radiusCard,
        overflow: "hidden",
        backgroundColor: C.white,
        elevation: 1,
      }}
    >
      {!ready?<View accessibilityRole="progressbar" accessibilityLabel="Preparing table" accessibilityState={{busy:true}} style={{...(fillHeight?{flex:1,minHeight:0}:{}),overflow:"hidden"}}>
        <View importantForAccessibility="no-hide-descendants" style={{width:tableWidth,flexShrink:0}}>
          <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,paddingVertical:10,backgroundColor:C.bg,borderBottomWidth:1,borderColor:C.border}}>
            {onRowPress?<View style={{width:detailWidth}}/>:null}{columns.map(c=><View key={c.key} style={{width:columnWidth(c.width),flexShrink:0,paddingRight:8}}><View style={{height:13,width:"58%",borderRadius:4,backgroundColor:C.border}}/></View>)}
          </View>
          {Array.from({length:fillHeight?5:Math.min(5,Math.max(1,visibleRows.length))},(_,index)=><View key={index} style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,minHeight:TOUCH_TARGET+6,backgroundColor:index%2?C.surfaceAlt:C.white,borderBottomWidth:1,borderColor:C.border}}>
            {onRowPress?<View style={{width:detailWidth}}/>:null}{columns.map((c,i)=><View key={c.key} style={{width:columnWidth(c.width),flexShrink:0,paddingRight:8}}><View style={{height:10,width:(index+i)%3===0?"70%":"48%",borderRadius:4,backgroundColor:C.border}}/></View>)}
          </View>)}
        </View>
      </View>:<Animated.View style={{opacity:reducedMotion?1:opacity,...(fillHeight?{flex:1,minHeight:0}:{})}}><ScrollView
        horizontal
        style={{ width: "100%", ...(fillHeight?{flex:1,minHeight:0}:{flexGrow:0}) }}
        nestedScrollEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator
      >
        <View style={{ width: tableWidth, flexShrink:0, ...(fillHeight?{height:"100%",minHeight:0}:{}), backgroundColor: C.white }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingVertical: 11,
              backgroundColor: C.surfaceAlt,
              borderBottomWidth: 1,
              borderColor: C.border,
            }}
          >
            {onRowPress?<View style={{width:detailWidth}}/>:null}{columns.map((c) => (
              <Text
                key={c.key}
                style={{
                  width: columnWidth(c.width),
                  flexShrink: 0,
                  fontSize: UI_TYPE.body,
                  fontWeight: "900",
                  color: C.muted,
                }}
              >
                {c.label}
              </Text>
            ))}
          </View>
          {fillHeight?<ScrollView key={paginate?resetKey+":"+size+":"+page.page:resetKey||"preview"} style={{flex:1,minHeight:0}} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            {body}
          </ScrollView>:<View>{body}</View>}

        </View>
      </ScrollView></Animated.View>}
    </View>
    {paginate?<HistoryPager count={rows.length} page={page.page} size={size} busy={loading||!ready} onPage={move} onSize={next=>{setSize(next);setSelection({key:resetKey,page:0});}}/>:null}
    </View>
  );
}
