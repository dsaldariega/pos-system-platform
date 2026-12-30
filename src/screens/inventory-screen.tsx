import React from "react";
import { Image, Text, View } from "react-native";
import type { Product, SortOption } from "@/types";

import { Button, Input, FilterDropdown, TablePanel, ScreenHeader } from "@/components/ui";
import { DataTable } from "@/components/data-table";
import type { ScreenViewModel } from "@/screens/screen-props";
type ScreenProps = { screenProps: ScreenViewModel };

export function InventoryScreen({ screenProps: p }: ScreenProps) {
  const {
    items,
    C,
    category,
    subcategory,
    sort,
    setSort,
    name,
    price,
    stock,
    image,
    invSearch,
    setInvSearch,
    invStatus,
    setInvStatus,
    width,
    height,
    openManage,
    openCreate,
    bulkCreate,
    downloadCatalogTemplate,
    importCsv,
    exportCsv,
    money,
    sorts,
    sortProducts,
  } = p;
  return (
    <View style={{ flex: 1, padding: 12, gap: 8 }}>
      <ScreenHeader
        title="Inventory"
        description="Manage product details, pricing, and available stock."
      />
      <TablePanel
        style={{ flex: 1, minHeight: 0 }}
        title="Inventory Records"
        description="Search, filter, sort, and manage your product catalog."
        search={
          <Input
            inputKind="search"
            value={invSearch}
            onChangeText={setInvSearch}
            placeholder="Search products…"
          />
        }
        filters={
          <>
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
          </>
        }
        actions={
          <>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Button label="+ Add product" compact onPress={openCreate} />
              <FilterDropdown label="Import / Export" value="Choose action" options={[
                {label:"Download product template",value:"template"},
                {label:"Bulk add new products",value:"create"},
                {label:"Update existing products",value:"update"},
                {label:"Export inventory",value:"export"},
              ]} onSelect={v=>{if(v==="template")void downloadCatalogTemplate();else if(v==="create")void bulkCreate();else if(v==="update")void importCsv();else if(v==="export")void exportCsv("inventory");}}/>
            </View>
          </>
        }
      >
        {!items.length?<View style={{padding:12,gap:6}}><Text style={{color:C.muted}}>Start by adding a product or downloading the CSV template from Import / Export.</Text></View>:null}
          <DataTable
            fillHeight
            resetKey={JSON.stringify([invSearch,invStatus,sort])}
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
            minWidth={1144}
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
                        borderRadius: C.radiusImage,
                        backgroundColor: C.bg,
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: C.radiusImage,
                        backgroundColor: C.bg,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontSize: 12, color: C.muted }}>N/A</Text>
                    </View>
                  ),
              },
              {
                key: "sku",
                label: "SKU",
                width: 132,
                render: (item) => (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 14,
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
                      fontSize: 14,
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
                width: 152,
                render: (item) => (
                  <View>
                    <Text style={{ fontSize: 14, color: C.text }}>
                      {item.category}
                    </Text>
                    <Text style={{ fontSize: 12, color: C.muted }}>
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
                        fontSize: 16,
                        fontWeight: "900",
                        color:
                          item.stock_qty <= 0
                            ? C.red
                            : item.stock_qty <= item.low_stock_threshold
                              ? C.warning
                              : C.success,
                      }}
                    >
                      {item.stock_qty.toFixed(2)} kg
                    </Text>
                    <Text style={{ fontSize: 12, color: C.muted }}>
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
                        fontSize: 14,
                        fontWeight: "800",
                        color: C.text,
                      }}
                    >
                      {money(item.price_per_kg)}/kg
                    </Text>
                    <Text style={{ fontSize: 14, color: C.muted }}>
                      {money(item.sack_price)}/sack
                    </Text>
                  </View>
                ),
              },
              {
                key: "batch",
                label: "BATCH / EXPIRY",
                width: 175,
                render: (item) => (
                  <View>
                    <Text style={{ fontSize: 14, color: C.text }}>
                      Batch: {item.batch_number || "—"}
                    </Text>
                    <Text style={{ fontSize: 14, color: C.muted }}>
                      Expiry: {item.expiry_date || "—"}
                    </Text>
                  </View>
                ),
              },
              {
                key: "action",
                label: "ACTION",
                width: 120,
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
      </TablePanel>
    </View>
  );
}
