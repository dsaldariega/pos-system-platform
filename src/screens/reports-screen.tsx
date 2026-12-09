import React from "react";
import { FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Button, Input, Panel, FilterDropdown } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { SalesHistoryTable } from "@/components/sales-history-table";
import { DataTable } from "@/components/data-table";

type ScreenProps = { screenProps: any };

export function ReportsScreen({ screenProps: p }: ScreenProps) {
  const { items, C, setTab, category, stats, sales, categorySales, width, height, total, exportCsv, money } = p;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 10 }}>
                  <Text style={{ fontSize: 22, fontWeight: "900", color: C.text }}>
                    Reports
                  </Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {[
                      {
                        label: "Average order today",
                        value: money(
                          stats.count ? (stats.today || 0) / stats.count : 0,
                        ),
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
                        <Panel
                          style={{
                            minHeight: 104,
                            justifyContent: "space-between",
                          }}
                        >
                          <Text style={{ fontSize: 10, color: C.muted }}>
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
                        </Panel>
                      </View>
                    ))}
                  </View>
                  <Panel>
                    <Text style={{ fontWeight: "800", color: C.text }}>
                      Sales by category · Today
                    </Text>
                    {categorySales.length ? (
                      categorySales.map((c) => (
                        <View
                          key={c.category}
                          style={{ gap: 5, paddingVertical: 7 }}
                        >
                          <View
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                            }}
                          >
                            <Text style={{ color: C.text, fontSize: 12 }}>
                              {c.category}
                            </Text>
                            <Text
                              style={{
                                color: C.text,
                                fontWeight: "800",
                                fontSize: 12,
                              }}
                            >
                              {money(c.total)}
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
                                width:
                                  (Math.max(0, c.total) /
                                    Math.max(
                                      1,
                                      ...categorySales.map((x) => x.total),
                                    )) *
                                    100 +
                                  "%",
                                backgroundColor: C.green,
                                borderRadius: 5,
                              }}
                            />
                          </View>
                        </View>
                      ))
                    ) : (
                      <Text style={{ color: C.muted }}>No sales today.</Text>
                    )}
                  </Panel>
                  <SalesHistoryTable
                    sales={sales}
                    onViewAudit={() => setTab("Audit")}
                    onViewReport={() => exportCsv("sales")}
                  />
                </ScrollView>
  );
}
