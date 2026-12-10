import React from "react";
import type { ReactNode } from "react";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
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
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  minWidth: number;
  keyExtractor: (row: T) => string;
}) {
  const { colors: C } = useTheme();
  const { width } = useWindowDimensions();
  const tableWidth = Math.max(
    minWidth,
    width - 24,
    columns.reduce((total, column) => total + column.width, 0) + 24,
  );
  return (
    <View
      style={{
        width: "100%",
        alignSelf: "stretch",
        borderWidth: 1,
        borderColor: C.border,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: C.white,
        elevation: 1,
      }}
    >
      <ScrollView
        horizontal
        style={{ width: "100%" }}
        showsHorizontalScrollIndicator
      >
        <View style={{ width: tableWidth, backgroundColor: C.white }}>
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
                  width: c.width,
                  fontSize: 9,
                  fontWeight: "900",
                  color: C.muted,
                }}
              >
                {c.label}
              </Text>
            ))}
          </View>
          {rows.map((row) => (
            <View
              key={keyExtractor(row)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 12,
                paddingVertical: 8,
                minHeight: 48,
                borderBottomWidth: 1,
                borderColor: C.border,
              }}
            >
              {columns.map((c) => (
                <View
                  key={c.key}
                  style={{
                    width: c.width,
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
        </View>
      </ScrollView>
    </View>
  );
}
