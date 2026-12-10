import React, { useState } from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import type { SortOption } from "@/types";
import { Button, Input, Panel, FilterDropdown } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import type { ScreenViewModel } from "@/screens/screen-props";

type ScreenProps = { screenProps: ScreenViewModel };

export function PosScreen({ screenProps: p }: ScreenProps) {
  const {
    C,
    category,
    setCategory,
    subcategory,
    setSubcategory,
    search,
    setSearch,
    sort,
    setSort,
    cart,
    setCart,
    adjustCartLine,
    setSelected,
    setCheckoutOpen,
    setQty,
    setSaleMode,
    setTender,
    width,
    height,
    isWide,
    isCompact,
    cols,
    subcategories,
    filtered,
    total,
    money,
    sorts,
  } = p;

  const categories = [
    { label: "All products", value: "All" },
    { label: "Cat Food", value: "Cat Food" },
    { label: "Dog Food", value: "Dog Food" },
    { label: "Chicken Feeds", value: "Chicken Feeds" },
  ] as const;

  const [cartExpanded, setCartExpanded] = useState(false);

  const lineQuantity = (line: (typeof cart)[number]) => {
    if (line.saleMode === "SACK") {
      return (line.quantityKg / line.product.sack_kg).toFixed(2) + " sacks";
    }
    if (line.saleMode === "PESO") return money(line.lineTotal) + " value";
    return line.quantityKg.toFixed(2) + " kg";
  };

  return (
    <View
      style={{
        flex: 1,
        padding: 14,
        gap: 12,
        flexDirection: isWide ? "row" : "column",
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
        <Input
          value={search}
          onChangeText={setSearch}
          placeholder="Search products by name, category or SKU · Scan barcode"
        />
        <ScrollView
          horizontal
          style={{ flexGrow: 0, flexShrink: 0, maxHeight: 48 }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            gap: 8,
            alignItems: "center",
            paddingVertical: 2,
          }}
        >
          {categories.map((item) => {
            const active = category === item.value;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setCategory(item.value);
                  setSubcategory("All");
                }}
                style={({ pressed }) => ({
                  minHeight: 42,
                  paddingHorizontal: 16,
                  borderRadius: C.radiusControl,
                  borderWidth: 1,
                  borderColor: active ? C.greenMid : C.border,
                  backgroundColor: active ? C.pale : C.white,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.78 : 1,
                })}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "800",
                    color: active ? C.greenMid : C.text,
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            zIndex: 8,
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            {category === "All" ? (
              <View style={{ minHeight: 38, justifyContent: "center" }}>
                <Text style={{ fontSize: 12, color: C.muted }}>
                  Choose a category to filter by subcategory.
                </Text>
              </View>
            ) : (
              <ScrollView
                horizontal
                style={{ flexGrow: 0, flexShrink: 0, maxHeight: 42 }}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  gap: 7,
                  alignItems: "center",
                  paddingVertical: 2,
                }}
              >
                {["All", ...subcategories].map((value) => {
                  const active = subcategory === value;
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setSubcategory(value)}
                      style={({ pressed }) => ({
                        minHeight: 36,
                        paddingHorizontal: 12,
                        borderRadius: C.radiusCompact,
                        borderWidth: 1,
                        borderColor: active ? C.greenMid : C.border,
                        backgroundColor: active ? C.pale : C.white,
                        justifyContent: "center",
                        opacity: pressed ? 0.78 : 1,
                      })}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: active ? C.greenMid : C.text,
                        }}
                      >
                        {value}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
          <FilterDropdown
            label="Sort"
            value={sorts.find((item) => item.value === sort)?.label || "A–Z"}
            options={sorts.map((item) => ({
              label: item.label,
              value: item.value,
            }))}
            onSelect={(value) => setSort(value as SortOption)}
          />
        </View>
        <FlatList
          style={{ flex: 1 }}
          key={cols}
          data={filtered}
          numColumns={cols}
          keyExtractor={(item) => String(item.id)}
          columnWrapperStyle={
            cols > 1 ? { gap: 10, alignItems: "stretch" } : undefined
          }
          contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          ListEmptyComponent={
            <View style={{ padding: 28, alignItems: "center", gap: 6 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: C.text }}>
                No products found
              </Text>
              <Text style={{ fontSize: 12, color: C.muted }}>
                Try another search term or category.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={{ flex: 1, minWidth: 0 }}>
              <ProductCard
                p={item}
                onPress={() => {
                  setSelected(item);
                  setQty("0");
                  setSaleMode("KILO");
                }}
              />
            </View>
          )}
        />
      </View>

      <Panel
        style={{
          width: isWide ? Math.max(300, Math.min(360, width * 0.27)) : "100%",
          flex: isWide ? 0 : 0,
          flexShrink: 0,
          height: isCompact
            ? cartExpanded
              ? Math.max(180, Math.round(height * 0.42))
              : 116
            : isWide
              ? undefined
              : Math.max(240, Math.round(height * 0.4)),
          maxHeight: isCompact
            ? cartExpanded
              ? Math.max(190, Math.round(height * 0.44))
              : 124
            : isWide
              ? undefined
              : Math.max(300, Math.round(height * 0.42)),
          padding: isCompact ? 10 : 16,
          gap: isCompact ? 8 : 12,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <View style={{ gap: 2 }}>
            <Text style={{ fontSize: 18, fontWeight: "900", color: C.text }}>
              Current order
            </Text>
            <Text style={{ fontSize: 12, color: C.muted }}>
              {cart.length} {cart.length === 1 ? "line item" : "line items"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {(!isCompact || cartExpanded) && (
              <Button
                label="Clear"
                compact
                secondary
                disabled={!cart.length}
                onPress={() => setCart([])}
              />
            )}
            {isCompact && (
              <Button
                label={cartExpanded ? "Hide" : "View"}
                compact
                secondary
                onPress={() => setCartExpanded((current) => !current)}
              />
            )}
          </View>
        </View>
        {(!isCompact || cartExpanded) && (
          <View style={{ height: 1, backgroundColor: C.border }} />
        )}
        {(!isCompact || cartExpanded) && (
        <ScrollView
          style={{ flex: 1, minHeight: 60 }}
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 4 }}
          keyboardShouldPersistTaps="handled"
        >
          {cart.length === 0 ? (
            <View
              style={{
                flex: 1,
                minHeight: 110,
                justifyContent: "center",
                alignItems: "center",
                paddingHorizontal: 12,
                gap: 7,
              }}
            >
              <Text style={{ fontSize: 15, fontWeight: "800", color: C.text }}>
                Your order is empty
              </Text>
              <Text
                style={{ fontSize: 12, color: C.muted, textAlign: "center" }}
              >
                Select an available product to add it to this sale.
              </Text>
            </View>
          ) : (
            cart.map((line) => (
              <View
                key={line.product.id + "-" + line.saleMode}
                style={{
                  paddingVertical: 11,
                  gap: 8,
                  borderBottomWidth: 1,
                  borderBottomColor: C.border,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: 8,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text
                      numberOfLines={2}
                      style={{
                        fontSize: 13,
                        lineHeight: 18,
                        fontWeight: "800",
                        color: C.text,
                      }}
                    >
                      {line.product.name}
                    </Text>
                    <Text style={{ fontSize: 11, color: C.muted }}>
                      {line.saleMode} · {lineQuantity(line)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 14,
                      fontWeight: "900",
                      color: C.green,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {money(line.lineTotal)}
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 7,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        "Decrease " + line.product.name + " quantity"
                      }
                      onPress={() => adjustCartLine(line, "decrease")}
                      style={({ pressed }) => ({
                        width: 42,
                        height: 42,
                        borderRadius: C.radiusControl,
                        borderWidth: 1,
                        borderColor: C.border,
                        backgroundColor: C.surfaceAlt,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Text
                        style={{
                          fontSize: 22,
                          fontWeight: "700",
                          color: C.text,
                        }}
                      >
                        −
                      </Text>
                    </Pressable>
                    <Text
                      style={{
                        minWidth: 72,
                        textAlign: "center",
                        fontSize: 12,
                        fontWeight: "800",
                        color: C.text,
                      }}
                    >
                      {lineQuantity(line)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        "Increase " + line.product.name + " quantity"
                      }
                      onPress={() => adjustCartLine(line, "increase")}
                      style={({ pressed }) => ({
                        width: 42,
                        height: 42,
                        borderRadius: C.radiusControl,
                        borderWidth: 1,
                        borderColor: C.greenMid,
                        backgroundColor: C.pale,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.75 : 1,
                      })}
                    >
                      <Text
                        style={{
                          fontSize: 22,
                          fontWeight: "700",
                          color: C.greenMid,
                        }}
                      >
                        +
                      </Text>
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      "Remove " + line.product.name + " from order"
                    }
                    onPress={() =>
                      setCart((current) =>
                        current.filter(
                          (item) =>
                            !(
                              item.product.id === line.product.id &&
                              item.saleMode === line.saleMode
                            ),
                        ),
                      )
                    }
                    style={({ pressed }) => ({
                      minWidth: 42,
                      minHeight: 42,
                      paddingHorizontal: 10,
                      borderRadius: C.radiusControl,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: C.redBg,
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <Text
                      style={{ fontSize: 11, fontWeight: "800", color: C.red }}
                    >
                      Remove
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </ScrollView>
        )}
        {(!isCompact || cartExpanded) && (
          <View style={{ height: 1, backgroundColor: C.border }} />
        )}
        <View
          style={{
            flexDirection: isCompact ? "row" : "column",
            alignItems: isCompact ? "center" : "stretch",
            justifyContent: "space-between",
            gap: isCompact ? 8 : 12,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 12, fontWeight: "800", color: C.muted }}>
                AMOUNT DUE
              </Text>
              <Text
                style={{
                  fontSize: isCompact ? 17 : 26,
                  fontWeight: "900",
                  color: C.green,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(total)}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: C.muted }}>
              {cart.reduce((sum, line) => sum + line.quantityKg, 0).toFixed(2)} kg
            </Text>
          </View>
          <Button
            label={(isCompact ? "Checkout · " : "Proceed to checkout · ") + money(total)}
            compact={isCompact}
            disabled={!cart.length}
            onPress={() => {
              setTender(total.toFixed(2));
              setCheckoutOpen(true);
            }}
          />
        </View>
      </Panel>
    </View>
  );
}
