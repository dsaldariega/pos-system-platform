import React,{useMemo} from "react";
import { Text, View } from "react-native";
import { ScreenHeader, SummaryCard } from "@/components/ui";
import { CategorySalesPanel } from "@/components/category-sales-panel";
import {CanonicalReportsScreen} from "./canonical-reports-screen";
import {createHistoryRepository} from "../db/history-repository";
import type { ScreenViewModel } from "@/screens/screen-props";
type ScreenProps = { screenProps: ScreenViewModel };

export function ReportsScreen({ screenProps: p }: ScreenProps) {
  const {
    items,
    C,
    setTab,
    category,
    stats,
    sales,
    categorySales,
    width,
    height,
    total,
    exportCsv,
    money,
  } = p;
  const session=useMemo(()=>createHistoryRepository(p.businessId),[p.businessId]);
  return <View style={{flex:1,minHeight:0,padding:12,gap:8}}><CanonicalReportsScreen session={session} header={<>
      <ScreenHeader title="Reports" />
      <View style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "stretch",
          gap: 8,
        }}>
        {[
          {
            label: "Average order today",
            value: money(stats.count ? (stats.today || 0) / stats.count : 0),
          },
          { label: "Catalog items", value: String(items.length) },
          { label: "Monthly revenue", value: money(stats.month || 0) },
        ].map((card) => (
          <View
            key={card.label}
            style={{
              flexBasis: width > 760 ? "31%" : "47%",
              flexGrow: 1,
              minWidth: 120,
            }}
          >
            <SummaryCard>
              <Text
                style={{
                  fontSize: 12,
                  lineHeight: 16,
                  minHeight: 32,
                  color: C.muted,
                }}
              >
                {card.label}
              </Text>
              <Text
                style={{
                  fontSize: 21,
                  fontWeight: "900",
                  color: C.text,
                }}
              >
                {card.value}
              </Text>
            </SummaryCard>
          </View>
        ))}
      </View>
      <CategorySalesPanel categorySales={categorySales} money={money} />
      </>}/></View>;
}
