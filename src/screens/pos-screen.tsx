import React, { useState } from "react";
import { FlatList, Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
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
    clearCart,
    removeLine,
    adjustCartLine,
    selectProduct,
    openCheckout,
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

  const list=p.layout==="compact-list";
  const columns=list?1:cols;
  const layoutToggle=<View style={{flexDirection:"row",gap:4}}>{(["product-grid","compact-list"] as const).map(v=><Button key={v} label={v==="product-grid"?"Grid":"List"} compact secondary={p.layout!==v} disabled={p.layoutBusy} onPress={()=>void p.changeLayout(v)}/>)}</View>;
  const renderProduct=(item:(typeof filtered)[number])=>list?<Pressable accessibilityRole="button" accessibilityLabel={item.name+(item.stock_qty<=0?", out of stock":", "+item.stock_qty+" kilograms available")} accessibilityState={{disabled:item.stock_qty<=0}} disabled={item.stock_qty<=0} onPress={()=>selectProduct(item)} style={{flexDirection:"row",alignItems:"center",gap:10,padding:10,minHeight:60,borderRadius:C.radiusCard,borderWidth:1,borderColor:C.border,backgroundColor:C.white,opacity:item.stock_qty<=0?0.65:1}}>{item.image_uri?<Image source={{uri:item.image_uri}} style={{width:42,height:42,borderRadius:C.radiusImage}}/>:<View style={{width:42,height:42,backgroundColor:C.bg,borderRadius:C.radiusImage}}/>}<View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{color:C.text,fontWeight:"800"}}>{item.name}</Text><Text numberOfLines={1} style={{color:C.muted,fontSize:11}}>{item.sku} · {item.category}</Text><Text numberOfLines={1} style={{fontSize:11,fontWeight:"700",color:item.stock_qty<=0?C.red:item.stock_qty<=item.low_stock_threshold?C.warning:C.success}}>{item.stock_qty<=0?"Out of stock":item.stock_qty.toFixed(2)+" kg"+(item.stock_qty<=item.low_stock_threshold?" · Low stock":" available")}</Text></View><Text style={{color:C.green,fontWeight:"800"}}>{money(item.price_per_kg)}/kg</Text></Pressable>:<View style={{flex:1,minWidth:0}}><ProductCard p={item} compact={isCompact} onPress={()=>selectProduct(item)}/></View>;
  const emptyCatalog=<View style={{padding:20,alignItems:"center",gap:8}}><Text style={{color:C.text,fontWeight:"800",fontSize:15}}>{p.items.length?"No products found":"Your catalog is empty"}</Text><Text style={{color:C.muted,textAlign:"center"}}>{p.items.length?"Try a different search or category.":"Add your first product or import a CSV catalog in Inventory."}</Text>{!p.items.length?<Button label="Open inventory" compact onPress={()=>p.setTab("Inventory")}/>:null}</View>;
  const categories = [{ label: "All products", value: "All" }, ...p.categories.map(name => ({ label: name, value: name }))];

  const [cartExpanded, setCartExpanded] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);

  const lineQuantity = (line: (typeof cart)[number]) => {
    if (line.saleMode === "SACK") {
      return (line.quantityKg / line.product.sack_kg).toFixed(2) + " sacks";
    }
    if (line.saleMode === "PESO") return money(line.lineTotal) + " value";
    return line.quantityKg.toFixed(2) + " kg";
  };

  if (isCompact) {
    return (
      <View style={{ flex: 1, paddingHorizontal: 9, paddingTop: 8, paddingBottom: 8, gap: 8 }}>
        <View style={{flexDirection:"row",alignItems:"center",gap:6}}><View style={{flex:1}}><Input value={search} onChangeText={setSearch} placeholder="Search products"/></View>{layoutToggle}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0, height: 44, maxHeight: 44 }} contentContainerStyle={{ gap: 7, alignItems: "center" }}>
          {categories.map((item) => {
            const active = category === item.value;
            return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => { setCategory(item.value); setSubcategory("All"); }}
              style={({ pressed }) => ({ height: 44, minHeight: 44, paddingHorizontal: 14, borderRadius: C.radiusControl, borderWidth: 1, borderColor: active ? C.greenMid : C.border, backgroundColor: active ? C.pale : C.white, justifyContent: "center", opacity: pressed ? 0.78 : 1 })}>
              <Text style={{ fontSize: 12, fontWeight: "800", color: active ? C.greenMid : C.text }}>{item.label}</Text>
            </Pressable>;
          })}
        </ScrollView>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, zIndex: 8, height: 44, minHeight: 44 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {category === "All" ? <Text numberOfLines={1} style={{ height: 44, textAlignVertical: "center", fontSize: 11, color: C.muted }}>Browse all available products</Text> : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ height: 44, maxHeight: 44, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
                {["All", ...subcategories].map((value) => {
                  const active = subcategory === value;
                  return <Pressable key={value} onPress={() => setSubcategory(value)} accessibilityRole="button" accessibilityState={{ selected: active }}
                    style={{ height: 44, minHeight: 44, paddingHorizontal: 10, justifyContent: "center", borderRadius: C.radiusCompact, borderWidth: 1, borderColor: active ? C.greenMid : C.border, backgroundColor: active ? C.pale : C.white }}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: active ? C.greenMid : C.text }}>{value}</Text>
                  </Pressable>;
                })}
              </ScrollView>
            )}
          </View>
          <FilterDropdown label="Sort" value={sorts.find((item) => item.value === sort)?.label || "A–Z"} options={sorts.map((item) => ({ label: item.label, value: item.value }))} onSelect={(value) => setSort(value as SortOption)} />
        </View>
        <FlatList style={{ flex: 1 }} key={list?"phone-list":"phone-grid"} data={filtered} numColumns={list?1:2} keyExtractor={(item) => String(item.id)}
          columnWrapperStyle={list?undefined:{ gap: 8, alignItems: "stretch" }} contentContainerStyle={{ gap: 8, paddingBottom: 8 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator
          ListEmptyComponent={emptyCatalog}
          renderItem={({item})=>renderProduct(item)} />
        <Panel style={{ padding: 10, gap: 8, flexShrink: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 10, fontWeight: "800", color: C.muted }}>CURRENT ORDER · {cart.length} {cart.length === 1 ? "ITEM" : "ITEMS"}</Text>
              <Text style={{ fontSize: 21, fontWeight: "900", color: C.green, fontVariant: ["tabular-nums"] }}>{money(total)}</Text>
            </View>
            <Button label="View order" compact secondary onPress={() => setCartSheetOpen(true)} />
            <Button label="Checkout" compact disabled={!cart.length} onPress={openCheckout} />
          </View>
        </Panel>
        <Modal visible={cartSheetOpen} transparent animationType="slide" onRequestClose={() => setCartSheetOpen(false)} statusBarTranslucent>
          <View style={{ flex: 1, justifyContent: "flex-end" }}>
            <Pressable onPress={() => setCartSheetOpen(false)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.48)" }} />
            <View style={{ maxHeight: Math.round(height * 0.88), minHeight: Math.min(260, Math.round(height * 0.55)), backgroundColor: C.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 16, gap: 10, borderWidth: 1, borderColor: C.border }}>
              <View style={{ alignSelf: "center", width: 42, height: 4, borderRadius: 3, backgroundColor: C.border, marginBottom: 2 }} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ gap: 2 }}><Text style={{ fontSize: 18, fontWeight: "900", color: C.text }}>Current order</Text><Text style={{ fontSize: 12, color: C.muted }}>{cart.length} {cart.length === 1 ? "line item" : "line items"}</Text></View>
                <View style={{ flexDirection: "row", gap: 7, alignItems: "center" }}><Button label="Clear" compact secondary disabled={!cart.length} onPress={clearCart} /><Button label="Done" compact secondary onPress={() => setCartSheetOpen(false)} /></View>
              </View>
              <View style={{ height: 1, backgroundColor: C.border }} />
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
                {cart.length === 0 ? <View style={{ padding: 30, alignItems: "center", gap: 7 }}><Text style={{ fontSize: 15, fontWeight: "800", color: C.text }}>Your order is empty</Text><Text style={{ fontSize: 12, color: C.muted }}>Select a product to add it to this sale.</Text></View> : cart.map((line) => (
                  <View key={line.product.id + "-" + line.saleMode} style={{ paddingVertical: 10, gap: 8, borderBottomWidth: 1, borderBottomColor: C.border }}>
                    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                      <View style={{ flex: 1, minWidth: 0, gap: 3 }}><Text numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, fontWeight: "800", color: C.text }}>{line.product.name}</Text><Text style={{ fontSize: 11, color: C.muted }}>{line.saleMode} · {lineQuantity(line)}</Text></View>
                      <Text style={{ fontSize: 14, fontWeight: "900", color: C.green, fontVariant: ["tabular-nums"] }}>{money(line.lineTotal)}</Text>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                        <Pressable accessibilityRole="button" accessibilityLabel={"Decrease " + line.product.name + " quantity"} onPress={() => adjustCartLine(line, "decrease")} style={{ width: 44, height: 44, borderRadius: C.radiusControl, borderWidth: 1, borderColor: C.border, backgroundColor: C.surfaceAlt, alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 22, fontWeight: "700", color: C.text }}>−</Text></Pressable>
                        <Text style={{ minWidth: 72, textAlign: "center", fontSize: 12, fontWeight: "800", color: C.text }}>{lineQuantity(line)}</Text>
                        <Pressable accessibilityRole="button" accessibilityLabel={"Increase " + line.product.name + " quantity"} onPress={() => adjustCartLine(line, "increase")} style={{ width: 44, height: 44, borderRadius: C.radiusControl, borderWidth: 1, borderColor: C.greenMid, backgroundColor: C.pale, alignItems: "center", justifyContent: "center" }}><Text style={{ fontSize: 22, fontWeight: "700", color: C.greenMid }}>+</Text></Pressable>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel={"Remove " + line.product.name + " from order"} onPress={() => removeLine(line)} style={{ minWidth: 54, minHeight: 42, paddingHorizontal: 10, borderRadius: C.radiusControl, alignItems: "center", justifyContent: "center", backgroundColor: C.redBg }}><Text style={{ fontSize: 11, fontWeight: "800", color: C.red }}>Remove</Text></Pressable>
                    </View>
                  </View>
                ))}
              </ScrollView>
              <View style={{ height: 1, backgroundColor: C.border }} />
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <View style={{ gap: 2 }}><Text style={{ fontSize: 10, fontWeight: "800", color: C.muted }}>AMOUNT DUE</Text><Text style={{ fontSize: 22, fontWeight: "900", color: C.green }}>{money(total)}</Text></View>
                <Button label={"Proceed to checkout · " + money(total)} compact disabled={!cart.length} onPress={() => { setCartSheetOpen(false); openCheckout(); }} />
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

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
        <View style={{flexDirection:"row",alignItems:"center",gap:8}}><View style={{flex:1}}><Input value={search} onChangeText={setSearch} placeholder="Search products by name, category or SKU"/></View>{layoutToggle}</View>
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
          key={p.layout+"-"+columns}
          data={filtered}
          numColumns={columns}
          keyExtractor={(item) => String(item.id)}
          columnWrapperStyle={
            columns > 1 ? { gap: 10, alignItems: "stretch" } : undefined
          }
          contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          ListEmptyComponent={emptyCatalog}
          renderItem={({item})=>renderProduct(item)}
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
                onPress={clearCart}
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
                    onPress={() => removeLine(line)}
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
              openCheckout();
            }}
          />
        </View>
      </Panel>
    </View>
  );
}
