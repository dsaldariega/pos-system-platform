import React, { useMemo, useState } from "react";
import { Text } from "react-native";
import type { Sale } from "@/types";
import {localDateKey,reportDate,reportTimestamp} from "@/features/pos/report-period";
type HistoryRow=Pick<Sale,"id"|"invoice_no"|"created_at"|"total_amount"|"item_count"|"items_summary">&{key?:string};
import { useTheme } from "@/context/theme";
import { Button, Input, FilterDropdown, TablePanel } from "@/components/ui";
import { DataTable } from "@/components/data-table";
const money = (n: number) => "₱" + Number(n || 0).toFixed(2);
export function SalesHistoryTable({
  sales,
  onViewAudit,
  onViewReport,
  limit,
}: {
  sales: HistoryRow[];
  onViewAudit: () => void;
  onViewReport: () => void;
  limit?: number;
}) {
  const { colors: C } = useTheme();
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("ALL");
  const today = new Date();
  const todayKey = localDateKey(today);
  const monthKey = todayKey.slice(0, 7);
  const filtered = useMemo(
    () =>
      sales.filter((s) => {
        const date = reportDate(String(s.created_at || ""));
        const matchesPeriod =
          period === "ALL" ||
          (period === "TODAY" && date === todayKey) ||
          (period === "MONTH" && date.startsWith(monthKey));
        const matchesSearch = (
          String(s.invoice_no || "") +
          " " +
          String(s.items_summary || "") +
          " " +
          String(s.total_amount || "")
        )
          .toLowerCase()
          .includes(search.toLowerCase());
        return matchesPeriod && matchesSearch;
      }),
    [sales, period, todayKey, monthKey, search],
  );
  const rows = limit ? filtered.slice(0, limit) : filtered;
  return (
    <TablePanel
      title={limit?"Recent sales":"Sales History"}
      description={limit?"Latest transactions. Open Reports to search the complete history.":"Review recorded transactions and find sales by invoice, item, or amount."}
      search={limit?undefined:
        <Input
          value={search}
          onChangeText={setSearch}
          placeholder="Search sales…"
        />
      }
      filters={limit?undefined:
        <FilterDropdown
          label="Period"
          value={
            period === "ALL"
              ? "All sales"
              : period === "TODAY"
                ? "Today"
                : "This month"
          }
          options={[
            { label: "All sales", value: "ALL" },
            { label: "Today", value: "TODAY" },
            { label: "This month", value: "MONTH" },
          ]}
          onSelect={setPeriod}
        />
      }
      actions={
        <>
          <Button
            label="View activity"
            compact
            secondary
            onPress={onViewAudit}
          />
          <Button
            label="Sales Report"
            compact
            secondary
            onPress={onViewReport}
          />
        </>
      }
    >
      <DataTable
        rows={rows}
        paginate={limit===undefined}
        resetKey={JSON.stringify([search,period,todayKey])}
        minWidth={620}
        keyExtractor={(s) => s.key??String(s.id)}
        columns={[
          {
            key: "invoice",
            label: "INVOICE",
            width: 170,
            render: (s) => (
              <Text
                numberOfLines={1}
                style={{ fontSize: 14, fontWeight: "800", color: C.text }}
              >
                {s.invoice_no}
              </Text>
            ),
          },
          {
            key: "date",
            label: "DATE",
            width: 116,
            render: (s) => (
              <Text style={{ fontSize: 14, color: C.text }}>
                {reportDate(String(s.created_at || "")) || "—"}
              </Text>
            ),
          },
          {
            key: "time",
            label: "TIME",
            width: 88,
            render: (s) => (
              <Text style={{ fontSize: 14, color: C.muted }}>
                {reportTimestamp(String(s.created_at || "")) || "—"}
              </Text>
            ),
          },
          {
            key: "items",
            label: "ITEMS",
            width: 220,
            render: (s) => (
              <Text numberOfLines={2} style={{ fontSize: 14, color: C.text }}>
                {s.items_summary || (s.item_count || 0) + " items"}
              </Text>
            ),
          },
          {
            key: "total",
            label: "TOTAL",
            width: 125,
            render: (s) => (
              <Text style={{ fontSize: 14, fontWeight: "900", color: C.text }}>
                {money(s.total_amount)}
              </Text>
            ),
          },
        ]}
      />
    </TablePanel>
  );
}
