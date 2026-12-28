import {UI_TYPE} from "../theme/ui-metrics";
import React from "react";
import { Text, View } from "react-native";
import { Panel } from "@/components/ui";
import { useTheme } from "@/context/theme";

type CategorySale = {
  category: string;
  total: number;
};

export function CategorySalesPanel({
  categorySales,
  money,
}: {
  categorySales: CategorySale[];
  money: (value: number) => string;
}) {
  const { colors: C } = useTheme();
  const maxTotal = Math.max(1, ...categorySales.map((item) => item.total));

  return (
    <Panel>
      <Text style={{fontSize:UI_TYPE.body, fontWeight: "800", color: C.text }}>
        Gross sales by category · Today
      </Text>
      {categorySales.length ? (
        categorySales.map((item) => (
          <View key={item.category} style={{ gap: 5, paddingVertical: 6 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <Text style={{ color: C.text, fontSize: UI_TYPE.body, flex: 1 }}>
                {item.category}
              </Text>
              <Text
                style={{ color: C.text, fontWeight: "800", fontSize: UI_TYPE.body }}
              >
                {money(item.total)}
              </Text>
            </View>
            <View
              style={{
                height: 8,
                backgroundColor: C.bg,
                borderRadius: 5,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  height: 8,
                  width: (Math.max(0, item.total) / maxTotal) * 100 + "%",
                  backgroundColor: C.greenMid,
                  borderRadius: 5,
                }}
              />
            </View>
          </View>
        ))
      ) : (
        <Text style={{fontSize:UI_TYPE.body, color: C.muted }}>
          No category sales recorded today.
        </Text>
      )}
    </Panel>
  );
}
