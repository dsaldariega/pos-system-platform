import React from "react";
import type { Product } from "@/types";
import { FlatList, Image, Pressable, ScrollView, Text, View } from "react-native";
import { Button, Input, Panel, FilterDropdown } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { SalesHistoryTable } from "@/components/sales-history-table";
import { DataTable } from "@/components/data-table";

type ScreenProps = { screenProps: any };

export function InventoryScreen({ screenProps: p }: ScreenProps) {
  const { items: rawItems, C, category, subcategory, sort, setSort, name, price, stock, image, invSearch, setInvSearch, invStatus, setInvStatus, width, height, openManage, importCsv, exportCsv, money, sorts, sortProducts } = p;
  const items = rawItems as Product[];
  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
                  <View style={{ gap: 3 }}>
                    <Text
                      style={{ fontSize: 22, fontWeight: "900", color: C.text }}
                    >
                      Inventory
                    </Text>
                    <Text style={{ fontSize: 12, color: C.muted }}>
                      Manage product details, pricing, and available stock.
                    </Text>
                  </View>
                  <Input
                    value={invSearch}
                    onChangeText={setInvSearch}
                    placeholder="Search products…"
                  />
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                      zIndex: 8,
                    }}
                  >
                    <FilterDropdown
                      label="Filters"
                      value={
                        invStatus === "ALL"
                          ? "All stock"
                          : invStatus === "OUT"
                            ? "Out of stock"
                            : invStatus === "LOW"
                              ? "Low stock"
                              : "Healthy"
                      }
                      options={[
                        { label: "All stock", value: "ALL" },
                        { label: "Out of stock", value: "OUT" },
                        { label: "Low stock", value: "LOW" },
                        { label: "Healthy", value: "HEALTHY" },
                      ]}
                      onSelect={(v) =>
                        setInvStatus(v as "ALL" | "OUT" | "LOW" | "HEALTHY")
                      }
                    />
                    <FilterDropdown
                      label="Sort"
                      value={sorts.find((s) => s.value === sort)?.label || "A–Z"}
                      options={sorts.map((s) => ({
                        label: s.label,
                        value: s.value,
                      }))}
                      onSelect={(v) => setSort(v as SortOption)}
                    />
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        marginLeft: "auto",
                      }}
                    >
                      <Button
                        label="↓ Import CSV"
                        compact
                        tone="import"
                        onPress={importCsv}
                      />
                      <Button
                        label="↑ Export"
                        compact
                        tone="export"
                        onPress={() => exportCsv("inventory")}
                      />
                    </View>
                  </View>
                  <ScrollView style={{ flex: 1 }} nestedScrollEnabled>
                    <DataTable
                      rows={sortProducts(
                        items.filter(
                          (p) =>
                            (
                              p.name +
                              " " +
                              p.sku +
                              " " +
                              p.category +
                              " " +
                              p.subcategory +
                              " " +
                              (p.batch_number || "")
                            )
                              .toLowerCase()
                              .includes(invSearch.toLowerCase()) &&
                            (invStatus === "ALL" ||
                              (invStatus === "OUT"
                                ? p.stock_qty <= 0
                                : invStatus === "LOW"
                                  ? p.stock_qty > 0 &&
                                    p.stock_qty <= p.low_stock_threshold
                                  : p.stock_qty > p.low_stock_threshold)),
                        ),
                        sort,
                      )}
                      minWidth={1020}
                      keyExtractor={(item) => String(item.id)}
                      columns={[
                        {
                          key: "image",
                          label: "IMAGE",
                          width: 70,
                          render: (item) =>
                            item.image_uri ? (
                              <Image
                                source={{ uri: item.image_uri }}
                                resizeMode="cover"
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 7,
                                  backgroundColor: C.bg,
                                }}
                              />
                            ) : (
                              <View
                                style={{
                                  width: 48,
                                  height: 48,
                                  borderRadius: 7,
                                  backgroundColor: C.bg,
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <Text style={{ fontSize: 9, color: C.muted }}>
                                  N/A
                                </Text>
                              </View>
                            ),
                        },
                        {
                          key: "sku",
                          label: "SKU",
                          width: 110,
                          render: (item) => (
                            <Text
                              numberOfLines={1}
                              style={{
                                fontSize: 10,
                                fontWeight: "700",
                                color: C.text,
                              }}
                            >
                              {item.sku}
                            </Text>
                          ),
                        },
                        {
                          key: "name",
                          label: "ITEM NAME",
                          width: 220,
                          render: (item) => (
                            <Text
                              numberOfLines={2}
                              style={{
                                fontSize: 11,
                                fontWeight: "800",
                                color: C.text,
                              }}
                            >
                              {item.name}
                            </Text>
                          ),
                        },
                        {
                          key: "category",
                          label: "CATEGORY",
                          width: 130,
                          render: (item) => (
                            <View>
                              <Text style={{ fontSize: 10, color: C.text }}>
                                {item.category}
                              </Text>
                              <Text style={{ fontSize: 9, color: C.muted }}>
                                {item.subcategory}
                              </Text>
                            </View>
                          ),
                        },
                        {
                          key: "stock",
                          label: "STOCK",
                          width: 110,
                          render: (item) => (
                            <View>
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: "900",
                                  color:
                                    item.stock_qty <= 0
                                      ? C.red
                                      : item.stock_qty <= item.low_stock_threshold
                                        ? "#B45309"
                                        : "#15803D",
                                }}
                              >
                                {item.stock_qty.toFixed(2)} kg
                              </Text>
                              <Text style={{ fontSize: 9, color: C.muted }}>
                                {item.stock_qty <= 0
                                  ? "OUT OF STOCK"
                                  : item.stock_qty <= item.low_stock_threshold
                                    ? "LOW STOCK"
                                    : "HEALTHY"}
                              </Text>
                            </View>
                          ),
                        },
                        {
                          key: "price",
                          label: "PRICE",
                          width: 130,
                          render: (item) => (
                            <View>
                              <Text
                                style={{
                                  fontSize: 11,
                                  fontWeight: "800",
                                  color: C.text,
                                }}
                              >
                                {money(item.price_per_kg)}/kg
                              </Text>
                              <Text style={{ fontSize: 10, color: C.muted }}>
                                {money(item.sack_price)}/sack
                              </Text>
                            </View>
                          ),
                        },
                        {
                          key: "batch",
                          label: "BATCH / EXPIRY",
                          width: 150,
                          render: (item) => (
                            <View>
                              <Text style={{ fontSize: 10, color: C.text }}>
                                Batch: {item.batch_number || "—"}
                              </Text>
                              <Text style={{ fontSize: 10, color: C.muted }}>
                                Expiry: {item.expiry_date || "—"}
                              </Text>
                            </View>
                          ),
                        },
                        {
                          key: "action",
                          label: "ACTION",
                          width: 100,
                          render: (item) => (
                            <Button
                              label="Manage"
                              compact
                              onPress={() => openManage(item)}
                            />
                          ),
                        },
                      ]}
                    />
                  </ScrollView>
                </View>
  );
}
