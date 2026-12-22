import React, { useState } from "react";
import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useTheme } from "@/context/theme";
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
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  minWidth: number;
  keyExtractor: (row: T) => string;
  /** Keep the header visible and scroll records inside bounded panels. */
  fillHeight?: boolean;
}) {
  const { colors: C } = useTheme();
  const [viewportWidth,setViewportWidth]=useState(0);
  const baseWidth=columns.reduce((total,column)=>total+column.width,0);
  const tableWidth=Math.max(minWidth,baseWidth+24,viewportWidth);
  // Only distribute surplus space; never shrink the minimum column widths.
  const columnWidth=(width:number)=>width+Math.max(0,tableWidth-24-baseWidth)*width/Math.max(1,baseWidth);
  const body=(<>
          {rows.map((row,index) => (
            <View
              key={keyExtractor(row)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 12,
                paddingVertical: 8,
                minHeight: 48,
                backgroundColor:index%2?C.surfaceAlt:C.white,
                borderBottomWidth: 1,
                borderColor: C.border,
              }}
            >
              {columns.map((c) => (
                <View
                  key={c.key}
                  style={{
                    width: columnWidth(c.width),
                  flexShrink: 0,
                    paddingRight: 8,
                    justifyContent: "center",
                  }}
                >
                  {c.render(row)}
                </View>
              ))}
            </View>
          ))}
          {!rows.length && (
            <Text style={{ padding: 14, fontSize: 11, color: C.muted }}>
              No records found.
            </Text>
          )}
  </>);
  return (
    <View
      onLayout={e=>setViewportWidth(Math.max(0,e.nativeEvent.layout.width-2))}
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
      <ScrollView
        horizontal
        style={{ width: "100%", ...(fillHeight?{flex:1,minHeight:0}:{flexGrow:0}) }}
        nestedScrollEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator
      >
        <View style={{ width: tableWidth, flexShrink:0, ...(fillHeight?{flex:1,minHeight:0}:{}), backgroundColor: C.white }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              paddingVertical: 10,
              backgroundColor: C.bg,
              borderBottomWidth: 1,
              borderColor: C.border,
            }}
          >
            {columns.map((c) => (
              <Text
                key={c.key}
                style={{
                  width: columnWidth(c.width),
                  flexShrink: 0,
                  fontSize: 11,
                  fontWeight: "900",
                  color: C.muted,
                }}
              >
                {c.label}
              </Text>
            ))}
          </View>
          {fillHeight?<ScrollView style={{flex:1,minHeight:0}} nestedScrollEnabled keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            {body}
          </ScrollView>:<View>{body}</View>}

        </View>
      </ScrollView>
    </View>
  );
}
