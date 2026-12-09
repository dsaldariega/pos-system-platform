import React from "react";
import { FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Button, Input, Panel, FilterDropdown } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { SalesHistoryTable } from "@/components/sales-history-table";
import { DataTable } from "@/components/data-table";

type ScreenProps = { screenProps: any };

export function AuditScreen({ screenProps: p }: ScreenProps) {
  const { C, sales, audit, auditSearch, setAuditSearch, auditType, setAuditType, width, exportCsv } = p;
  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <View style={{ gap: 3 }}>
                      <Text
                        style={{ fontSize: 22, fontWeight: "900", color: C.text }}
                      >
                        Audit
                      </Text>
                      <Text style={{ fontSize: 12, color: C.muted }}>
                        A traceable history of inventory and sales activity.
                      </Text>
                    </View>
                    <Button
                      label="Export CSV"
                      compact
                      secondary
                      onPress={() => exportCsv("audit")}
                    />
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      zIndex: 8,
                    }}
                  >
                    <FilterDropdown
                      label="Filters"
                      value={
                        (
                          [
                            ["ALL", "All activity"],
                            ["SALE", "Sales"],
                            ["STOCK_UPDATE", "Stock"],
                            ["PRICE_UPDATE", "Price"],
                            ["PRODUCT_EDIT", "Edits"],
                            ["CSV_IMPORT", "Imports"],
                          ] as string[][]
                        ).find((x) => x[0] === auditType)?.[1] || "All activity"
                      }
                      options={[
                        { label: "All activity", value: "ALL" },
                        { label: "Sales", value: "SALE" },
                        { label: "Stock", value: "STOCK_UPDATE" },
                        { label: "Price", value: "PRICE_UPDATE" },
                        { label: "Edits", value: "PRODUCT_EDIT" },
                        { label: "Imports", value: "CSV_IMPORT" },
                      ]}
                      onSelect={setAuditType}
                    />
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 2 }}>
                    {[
                      ["Total Audit Records", audit.length],
                      ["Stocks Updates", audit.filter((a) => a.action_type === "STOCK_UPDATE").length],
                      ["Sales Transactions", audit.filter((a) => a.action_type === "SALE").length],
                      ["Price/Item Updates", audit.filter((a) => ["PRICE_UPDATE", "PRODUCT_EDIT"].includes(a.action_type)).length],
                    ].map(([label, value]) => (
                      <View key={String(label)} style={{ width: 156, minHeight: 68, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9, justifyContent: "center", gap: 3 }}>
                        <Text numberOfLines={1} style={{ fontSize: 9, color: C.muted }}>{label}</Text>
                        <Text style={{ fontWeight: "900", fontSize: 18, color: C.text }}>{value}</Text>
                      </View>
                    ))}
                  </ScrollView>
                  <Input
                    value={auditSearch}
                    onChangeText={setAuditSearch}
                    placeholder="Search activity…"
                  />
                  <DataTable
                    rows={audit.filter(
                      (a) =>
                        (auditType === "ALL" || a.action_type === auditType) &&
                        (
                          a.action_type +
                          " " +
                          a.product_name +
                          " " +
                          (a.reference_no || "") +
                          " " +
                          (a.old_value || "") +
                          " " +
                          (a.new_value || "") +
                          " " +
                          a.details
                        )
                          .toLowerCase()
                          .includes(auditSearch.toLowerCase()),
                    )}
                    minWidth={930}
                    keyExtractor={(a) => String(a.id)}
                    columns={[
                      {
                        key: "time",
                        label: "DATE / TIME",
                        width: 150,
                        render: (a) => (
                          <Text style={{ fontSize: 10, color: C.muted }}>
                            {a.timestamp}
                          </Text>
                        ),
                      },
                      {
                        key: "type",
                        label: "ACTIVITY",
                        width: 130,
                        render: (a) => (
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "900",
                              color: C.text,
                            }}
                          >
                            {a.action_type.replace("_", " ")}
                          </Text>
                        ),
                      },
                      {
                        key: "product",
                        label: "ITEM",
                        width: 160,
                        render: (a) => (
                          <Text
                            numberOfLines={2}
                            style={{
                              fontSize: 10,
                              fontWeight: "800",
                              color: C.text,
                            }}
                          >
                            {a.product_name}
                          </Text>
                        ),
                      },
                      {
                        key: "reference",
                        label: "REFERENCE",
                        width: 130,
                        render: (a) => (
                          <Text style={{ fontSize: 10, color: C.text }}>
                            {a.reference_no || "—"}
                          </Text>
                        ),
                      },
                      {
                        key: "change",
                        label: "CHANGE",
                        width: 170,
                        render: (a) => (
                          <Text style={{ fontSize: 10, color: C.text }}>
                            {a.old_value
                              ? a.old_value +
                                " → " +
                                (a.new_value || "") +
                                " " +
                                (a.delta_display || "")
                              : "—"}
                          </Text>
                        ),
                      },
                      {
                        key: "details",
                        label: "DETAILS",
                        width: 250,
                        render: (a) => (
                          <Text style={{ fontSize: 10, color: C.muted }}>
                            {a.details}
                          </Text>
                        ),
                      },
                    ]}
                  />
                </View>
  );
}
