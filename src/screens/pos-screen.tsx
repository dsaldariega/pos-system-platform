import React from "react";
import { FlatList, Pressable, ScrollView, Text, View } from "react-native";
import type { SortOption } from "@/types";
import { Button, Input, Panel, FilterDropdown } from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import type { ScreenViewModel } from "@/screens/screen-props";
type ScreenProps = { screenProps: ScreenViewModel };

export function PosScreen({ screenProps: p }: ScreenProps) {
  const { items, C, category, setCategory, subcategory, setSubcategory, search, setSearch, sort, setSort, cart, setCart, setSelected, setCheckoutOpen, setQty, setSaleMode, setTender, name, width, height, isWide, cols, subcategories, filtered, total, money, sorts } = p;
  return (
    <View
                  style={{
                    flex: 1,
                    padding: 10,
                    gap: 8,
                    flexDirection: isWide ? "row" : "column",
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                    <Input
                      value={search}
                      onChangeText={setSearch}
                      placeholder="Search Cat Food, Chicken Feeds, Dog Food and SKUs"
                    />
                    <ScrollView
                      horizontal
                      style={{ height: 34, flexGrow: 0, flexShrink: 0 }}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 5, alignItems: "center", paddingVertical: 1 }}
                    >
                      {(
                        [
                          { label: "All", value: "All" },
                          { label: "Cat Food", value: "Cat Food" },
                          { label: "Dog Food", value: "Dog Food" },
                          { label: "Chicken Food", value: "Chicken Feeds" },
                        ] as const
                      ).map((c) => (
                        <Pressable
                          key={c.value}
                          onPress={() => {
                            setCategory(c.value);
                            setSubcategory("All");
                          }}
                          style={{
                            minHeight: 28,
                            paddingVertical: 3,
                            paddingHorizontal: 10,
                            borderRadius: C.radiusCompact,
                            borderWidth: 1,
                            borderColor: category === c.value ? C.greenMid : C.border,
                            backgroundColor:
                              category === c.value ? C.pale : C.white,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: "800",
                              color: category === c.value ? C.greenMid : C.text,
                            }}
                          >
                            {c.label}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        zIndex: 8,
                      }}
                    >
                      <View style={{ flex: 1, minWidth: 0 }}>
                        {category === "All" ? (
                          <View style={{ minHeight: 28, justifyContent: "center" }}>
                            <Text style={{ fontSize: 11, color: C.muted }}>
                              Filter Subcategories (A–Z): Select a category above.
                            </Text>
                          </View>
                        ) : (
                          <ScrollView
                            horizontal
                            style={{ height: 30, flexGrow: 0, flexShrink: 0 }}
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ gap: 6, alignItems: "center" }}
                          >
                            {["All", ...subcategories].map((value) => (
                              <Pressable
                                key={value}
                                onPress={() => setSubcategory(value)}
                                style={{
                                  minHeight: 28,
                                  paddingHorizontal: 10,
                                  paddingVertical: 5,
                                  borderRadius: C.radiusCompact,
                                  borderWidth: 1,
                                  borderColor: subcategory === value ? C.greenMid : C.border,
                                  backgroundColor: subcategory === value ? C.pale : C.white,
                                  justifyContent: "center",
                                }}
                              >
                                <Text
                                  style={{
                                    fontSize: 10,
                                    fontWeight: "700",
                                    color: subcategory === value ? C.greenMid : C.text,
                                  }}
                                >
                                  {value}
                                </Text>
                              </Pressable>
                            ))}
                          </ScrollView>
                        )}
                      </View>
                      <FilterDropdown
                        label="Sort"
                        value={sorts.find((s) => s.value === sort)?.label || "A–Z"}
                        options={sorts.map((s) => ({
                          label: s.label,
                          value: s.value,
                        }))}
                        onSelect={(v) => setSort(v as SortOption)}
                      />
                    </View>
                    <FlatList
                      style={{ flex: 1 }}
                      key={cols}
                      data={filtered}
                      numColumns={cols}
                      keyExtractor={(p) => String(p.id)}
                      columnWrapperStyle={{ alignItems: "stretch" }}
                      contentContainerStyle={{ gap: 8 }}
                      renderItem={({ item }) => (
                        <View style={{ width: `${100 / cols}%`, paddingRight: cols > 1 ? 8 : 0 }}>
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
                      width: isWide
                        ? Math.max(245, Math.min(305, width * 0.24))
                        : "100%",
                      flex: isWide ? 0 : 0,
                      flexShrink: 0,
                      height: isWide ? undefined : Math.round(height * 0.42),
                      maxHeight: isWide ? undefined : Math.round(height * 0.42),
                    }}
                  >
                    <Text
                      style={{ fontSize: 17, fontWeight: "900", color: C.text }}
                    >
                      Order summary · {cart.length}
                    </Text>
                    <ScrollView
                      style={{ flex: 1, minHeight: 60 }}
                      contentContainerStyle={{ flexGrow: 1 }}
                    >
                      {cart.length === 0 ? (
                        <Text
                          style={{
                            paddingVertical: 12,
                            color: C.muted,
                            textAlign: "center",
                            fontSize: 12,
                          }}
                        >
                          No items yet. Select an available product to start an
                          order.
                        </Text>
                      ) : (
                        cart.map((l) => (
                          <View
                            key={l.product.id + "-" + l.saleMode}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              paddingVertical: 8,
                              gap: 8,
                              borderBottomWidth: 1,
                              borderBottomColor: C.border,
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <Text
                                numberOfLines={1}
                                style={{ fontWeight: "800", color: C.text }}
                              >
                                {l.product.name}
                              </Text>
                              <Text
                                style={{
                                  fontSize: 11,
                                  color: C.muted,
                                  marginTop: 2,
                                }}
                              >
                                {l.quantityKg.toFixed(2)} kg · {l.saleMode}
                              </Text>
                            </View>
                            <Text style={{ fontWeight: "900", color: C.green }}>
                              {money(l.lineTotal)}
                            </Text>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={"Remove " + l.product.name}
                              onPress={() =>
                                setCart(
                                  cart.filter(
                                    (x) =>
                                      !(
                                        x.product.id === l.product.id &&
                                        x.saleMode === l.saleMode
                                      ),
                                  ),
                                )
                              }
                              hitSlop={8}
                              style={{ paddingHorizontal: 8, paddingVertical: 4 }}
                            >
                              <Text
                                style={{
                                  fontSize: 19,
                                  fontWeight: "800",
                                  color: C.red,
                                }}
                              >
                                ×
                              </Text>
                            </Pressable>
                          </View>
                        ))
                      )}
                    </ScrollView>
                    <View style={{ height: 1, backgroundColor: C.border }} />
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{ fontSize: 12, fontWeight: "800", color: C.muted }}
                      >
                        TOTAL
                      </Text>
                      <Text
                        style={{ fontSize: 23, fontWeight: "900", color: C.green }}
                      >
                        {money(total)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Button
                          label="Clear"
                          secondary
                          onPress={() => setCart([])}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button
                          label="Checkout"
                          disabled={!cart.length}
                          onPress={() => {
                            setTender(total.toFixed(2));
                            setCheckoutOpen(true);
                          }}
                        />
                      </View>
                    </View>
                  </Panel>
                </View>
  );
}
