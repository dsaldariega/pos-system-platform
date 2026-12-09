import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Panel, SummaryCard } from "@/components/ui";
import { SalesHistoryTable } from "@/components/sales-history-table";
import type { ScreenViewModel } from "@/screens/screen-props";
type ScreenProps = { screenProps: ScreenViewModel };

export function DashboardScreen({ screenProps: p }: ScreenProps) {
  const { items, C, setTab, category, name, stock, stats, sales, categorySales, width, height, total, stockAlerts, money } = p;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 10 }}>
                  <Text style={{ fontSize: 22, fontWeight: "900", color: C.text }}>
                    Dashboard
                  </Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {[
                      {
                        label: "Today sales",
                        value: money(stats.today || 0),
                        comparison:
                          stats.yesterday > 0
                            ? ((stats.today - stats.yesterday) / stats.yesterday) *
                              100
                            : null,
                        prior: "Yesterday " + money(stats.yesterday || 0),
                        kind: "sales",
                      },
                      {
                        label: "Monthly sales",
                        value: money(stats.month || 0),
                        comparison:
                          stats.previousMonth > 0
                            ? ((stats.month - stats.previousMonth) /
                                stats.previousMonth) *
                              100
                            : null,
                        prior: "Previous month " + money(stats.previousMonth || 0),
                        kind: "sales",
                      },
                      {
                        label: "Transactions",
                        value: String(stats.count || 0),
                        comparison: null,
                        prior: "Recorded in Audit & Sales",
                        kind: "neutral",
                      },
                      {
                        label: "Out of stock",
                        value: String(stats.sealed || 0),
                        comparison: null,
                        prior: "",
                        kind: "out",
                      },
                      {
                        label: "Low stock products",
                        value: String(stats.low || 0),
                        comparison: null,
                        prior: "",
                        kind: "stock",
                      },
                    ].map((card) => (
                      <View
                        key={card.label}
                        style={{
                          flexBasis: width > 760 ? "18%" : "47%",
                          flexGrow: 1,
                          minWidth: width > 760 ? 130 : 120,
                        }}
                      >
                        <SummaryCard
                        >
                          <Text
                            style={{
                              color: C.muted,
                              fontSize: 12,
                              fontWeight: "700",
                              lineHeight: 16,
                              minHeight: 32,
                            }}
                          >
                            {card.label}
                          </Text>
                          <Text
                            style={{
                              fontSize: 22,
                              fontWeight: "900",
                              color:
                                card.kind === "out"
                                  ? "#DC2626"
                                  : card.kind === "stock"
                                    ? (stats.sealed + stats.low) /
                                        Math.max(1, items.length) >
                                      0.5
                                      ? "#DC2626"
                                      : (stats.sealed + stats.low) /
                                            Math.max(1, items.length) >
                                          0.2
                                        ? "#B45309"
                                        : "#15803D"
                                    : C.text,
                            }}
                          >
                            {card.value}
                          </Text>
                          {card.kind === "neutral" && (
                            <Text style={{ fontSize: 9, color: C.muted }}>
                              {card.prior}
                            </Text>
                          )}
                          {card.kind === "sales" && (
                            <View style={{ gap: 2 }}>
                              <Text style={{ fontSize: 9, color: C.muted }}>
                                {card.prior}
                              </Text>
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: "900",
                                  color:
                                    card.comparison === null
                                      ? C.muted
                                      : card.comparison >= 0
                                        ? "#15803D"
                                        : "#DC2626",
                                }}
                              >
                                {card.comparison === null
                                  ? "No previous-period baseline"
                                  : (card.comparison >= 0 ? "↑ " : "↓ ") +
                                    Math.abs(card.comparison).toFixed(1) +
                                    "%"}
                              </Text>
                            </View>
                          )}
                          {card.kind === "stock" && (
                            <Text style={{ fontSize: 9, color: C.muted }}>
                              {stats.sealed || 0} out · {stats.low || 0} below
                              threshold · {items.length} total
                            </Text>
                          )}
                          {card.kind === "out" && (
                            <Text style={{ fontSize: 9, color: C.muted }}>
                              Products with zero stock
                            </Text>
                          )}
                        </SummaryCard>
                      </View>
                    ))}
                  </View>
                  <Panel>
                    <Text style={{ fontWeight: "800", color: C.text }}>
                      Category sales today
                    </Text>
                    {categorySales.length ? (
                      categorySales.map((c) => (
                        <View
                          key={c.category}
                          style={{ gap: 4, paddingVertical: 5 }}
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
                              height: 7,
                              backgroundColor: C.bg,
                              borderRadius: 5,
                              overflow: "hidden",
                            }}
                          >
                            <View
                              style={{
                                height: 7,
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
                      <Text style={{ color: C.muted }}>
                        No category sales recorded today.
                      </Text>
                    )}
                  </Panel>
                  <Panel>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <Text
                        style={{ fontWeight: "900", fontSize: 13, color: C.text }}
                      >
                        Low Stock Warning · {stockAlerts.length}
                      </Text>
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: "900",
                          color:
                            (stats.sealed + stats.low) / Math.max(1, items.length) >
                            0.5
                              ? "#DC2626"
                              : (stats.sealed + stats.low) /
                                    Math.max(1, items.length) >
                                  0.2
                                ? "#B45309"
                                : "#15803D",
                        }}
                      >
                        {(stats.sealed + stats.low) / Math.max(1, items.length) >
                        0.5
                          ? "CRITICAL"
                          : (stats.sealed + stats.low) / Math.max(1, items.length) >
                              0.2
                            ? "RESTOCK SOON"
                            : "HEALTHY"}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 10, color: C.muted }}>
                      {stats.sealed || 0} out of stock · {stats.low || 0} below
                      configured threshold · {items.length} products monitored
                    </Text>
                    {stockAlerts.length ? (
                      stockAlerts.slice(0, 5).map((p) => (
                        <View
                          key={p.id}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            paddingVertical: 7,
                            borderBottomWidth: 1,
                            borderBottomColor: C.border,
                          }}
                        >
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text
                              numberOfLines={1}
                              style={{
                                fontSize: 11,
                                fontWeight: "800",
                                color: C.text,
                              }}
                            >
                              {p.name}
                            </Text>
                            <Text style={{ fontSize: 9, color: C.muted }}>
                              {p.sku} · Threshold {p.low_stock_threshold.toFixed(2)}{" "}
                              kg
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "900",
                              color: p.stock_qty <= 0 ? "#DC2626" : "#B45309",
                            }}
                          >
                            {p.stock_qty <= 0
                              ? "OUT OF STOCK"
                              : p.stock_qty.toFixed(2) + " kg"}
                          </Text>
                        </View>
                      ))
                    ) : (
                      <Text style={{ fontSize: 11, color: "#15803D" }}>
                        All products are above their configured low-stock
                        thresholds.
                      </Text>
                    )}
                  </Panel>
                  <SalesHistoryTable
                    sales={sales}
                    limit={8}
                    onViewAudit={() => setTab("Audit")}
                    onViewReport={() => setTab("Reports")}
                  />
                </ScrollView>
  );
}
