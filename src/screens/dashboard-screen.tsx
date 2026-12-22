import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Panel, ScreenHeader, SummaryCard } from "@/components/ui";
import { CategorySalesPanel } from "@/components/category-sales-panel";
import { SalesHistoryTable } from "@/components/sales-history-table";
import type { ScreenViewModel } from "@/screens/screen-props";
type ScreenProps = { screenProps: ScreenViewModel };

export function DashboardScreen({ screenProps: p }: ScreenProps) {
  const {
    items,
    C,
    setTab,
    category,
    name,
    stock,
    stats,
    sales,
    categorySales,
    width,
    height,
    total,
    stockAlerts,
    money,
  } = p;
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 10 }}>
      <ScreenHeader title="Dashboard" />
      <View style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "stretch",
          gap: 8,
        }}>
        {[
          {
            label: "Today’s sales",
            value: money(stats.today || 0),
            comparison:
              stats.yesterday > 0
                ? ((stats.today - stats.yesterday) / stats.yesterday) * 100
                : null,
            prior: "Yesterday " + money(stats.yesterday || 0),
            kind: "sales",
          },
          {
            label: "Monthly sales",
            value: money(stats.month || 0),
            comparison:
              stats.previousMonth > 0
                ? ((stats.month - stats.previousMonth) / stats.previousMonth) *
                  100
                : null,
            prior: "Previous month " + money(stats.previousMonth || 0),
            kind: "sales",
          },
          {
            label: "Transactions",
            value: String(stats.count || 0),
            comparison: null,
            prior: "Recorded sales today",
            kind: "neutral",
          },
          {
            label: "Out of stock",
            value: String(stats.sealed || 0),
            comparison: null,
            prior: "Products needing restock",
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
            <SummaryCard>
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
                      ? C.red
                      : card.kind === "stock"
                        ? (stats.sealed + stats.low) /
                            Math.max(1, items.length) >
                          0.5
                          ? C.red
                          : (stats.sealed + stats.low) /
                                Math.max(1, items.length) >
                              0.2
                            ? C.warning
                            : C.success
                        : C.text,
                }}
              >
                {card.value}
              </Text>
              {(card.kind === "neutral" || card.kind === "out") && (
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
                            ? C.success
                            : C.red,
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
                  {stats.sealed || 0} out · {stats.low || 0} below threshold ·{" "}
                  {items.length} total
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
      <CategorySalesPanel categorySales={categorySales} money={money} />
      <Panel>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <Text style={{ fontWeight: "900", fontSize: 13, color: C.text }}>
            Low Stock Warning · {stockAlerts.length}
          </Text>
          <Text
            style={{
              fontSize: 10,
              fontWeight: "900",
              color:
                (stats.sealed + stats.low) / Math.max(1, items.length) > 0.5
                  ? C.red
                  : (stats.sealed + stats.low) / Math.max(1, items.length) > 0.2
                    ? "#B45309"
                    : C.success,
            }}
          >
            {(stats.sealed + stats.low) / Math.max(1, items.length) > 0.5
              ? "CRITICAL"
              : (stats.sealed + stats.low) / Math.max(1, items.length) > 0.2
                ? "RESTOCK SOON"
                : "HEALTHY"}
          </Text>
        </View>
        <Text style={{ fontSize: 10, color: C.muted }}>
          {stats.sealed || 0} out of stock · {stats.low || 0} below configured
          threshold · {items.length} products monitored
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
                  {p.sku} · Threshold {p.low_stock_threshold.toFixed(2)} kg
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  color: p.stock_qty <= 0 ? C.red : "#B45309",
                }}
              >
                {p.stock_qty <= 0
                  ? "OUT OF STOCK"
                  : p.stock_qty.toFixed(2) + " kg"}
              </Text>
            </View>
          ))
        ) : (
          <Text style={{ fontSize: 11, color: C.success }}>
            All products are above their configured low-stock thresholds.
          </Text>
        )}
      </Panel>
      <SalesHistoryTable
        sales={sales}
        limit={8}
        onViewAudit={() => setTab("Activity")}
        onViewReport={() => setTab("Reports")}
      />
    </ScrollView>
  );
}
