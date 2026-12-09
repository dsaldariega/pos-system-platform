import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/provider";
import type { Product, CartLine, SortOption, Category } from "@/types";
import { useTheme } from "@/context/theme";
import type { ThemeAccent } from "@/context/theme";
import { sortProducts } from "@/utils/sort";
import { calculateSale, assertStockAvailable } from "@/utils/sales";
import {
  getAudits,
  getSales,
  getStats,
  getCategorySales,
  completeSale,
  saveProduct,
  importInventoryCsv,
  adjustStock,
} from "@/db/repository";
import {
  Button,
  Input,
  Panel,
  FilterDropdown,
  ToastNotification,
} from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { SalesHistoryTable } from "@/components/sales-history-table";
import { DataTable } from "@/components/data-table";
import { PosScreen } from "@/screens/pos-screen";
import { DashboardScreen } from "@/screens/dashboard-screen";
import { InventoryScreen } from "@/screens/inventory-screen";
import { ReportsScreen } from "@/screens/reports-screen";
import { AuditScreen } from "@/screens/audit-screen";
type Tab = "POS" | "Dashboard" | "Inventory" | "Reports" | "Audit";
const tabs: Tab[] = ["POS", "Dashboard", "Inventory", "Reports", "Audit"];
const sorts: { label: string; value: SortOption }[] = [
  { label: "A–Z", value: "name_asc" },
  { label: "Z–A", value: "name_desc" },
  { label: "Price ↑", value: "price_asc" },
  { label: "Price ↓", value: "price_desc" },
  { label: "Stock ↓", value: "stock_desc" },
  { label: "Stock ↑", value: "stock_asc" },
  { label: "Available first", value: "available_first" },
];
const money = (n: number) => "₱" + n.toFixed(2);
export function MainScreen() {
  const { items, loading, refresh } = useApp();
  const {
    mode: themeMode,
    accent,
    colors: C,
    setMode: setThemeMode,
    setAccent,
  } = useTheme();
  const [tab, setTab] = useState<Tab>("POS"),
    [category, setCategory] = useState<"All" | Category>("All"),
    [subcategory, setSubcategory] = useState("All"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState<SortOption>("name_asc"),
    [cart, setCart] = useState<CartLine[]>([]),
    [selected, setSelected] = useState<Product | null>(null),
    [manage, setManage] = useState<Product | null>(null),
    [adjustProduct, setAdjustProduct] = useState<Product | null>(null),
    [adjustMode, setAdjustMode] = useState<"SET" | "ADD" | "DEDUCT">("ADD"),
    [adjustAmount, setAdjustAmount] = useState(""),
    [adjustReason, setAdjustReason] = useState(""),
    [checkoutOpen, setCheckoutOpen] = useState(false),
    [qty, setQty] = useState("0"),
    [mode, setSaleMode] = useState<"KILO" | "SACK" | "PESO">("KILO"),
    [tender, setTender] = useState("0"),
    [name, setName] = useState(""),
    [price, setPrice] = useState(""),
    [sackPrice, setSackPrice] = useState(""),
    [stock, setStock] = useState(""),
    [image, setImage] = useState<string | null>(null),
    [stats, setStats] = useState<any>({}),
    [sales, setSales] = useState<any[]>([]),
    [categorySales, setCategorySales] = useState<any[]>([]),
    [audit, setAudit] = useState<any[]>([]),
    [auditSearch, setAuditSearch] = useState(""),
    [auditType, setAuditType] = useState("ALL"),
    [invSearch, setInvSearch] = useState(""),
    [invStatus, setInvStatus] = useState<"ALL" | "OUT" | "LOW" | "HEALTHY">(
      "ALL",
    ),
    [alertsOpen, setAlertsOpen] = useState(false),
    [toast, setToast] = useState<{
      message: string;
      type: "success" | "warning" | "error" | "info";
    } | null>(null);
  const notify = (
    message: string,
    type: "success" | "warning" | "error" | "info" = "info",
  ) => setToast({ message, type });
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const isWide = width > 760;
  const modalCentered = true;
  const cols = width > 1240 ? 5 : width > 960 ? 4 : width > 640 ? 3 : 2;
  const reload = async () => {
    await refresh();
    const [s, sl, a, cs] = await Promise.all([
      getStats(),
      getSales(),
      getAudits(),
      getCategorySales(),
    ]);
    setStats(s);
    setSales(sl);
    setAudit(a);
    setCategorySales(cs);
  };
  useEffect(() => {
    reload().catch((e) => notify(String(e), "error"));
  }, []);
  const subcategories = useMemo(
    () =>
      category === "All"
        ? []
        : Array.from(
            new Set(
              items
                .filter((p) => p.category === category)
                .map((p) => p.subcategory),
            ),
          ).sort(),
    [items, category],
  );
  const filtered = useMemo(
    () =>
      sortProducts(
        items.filter(
          (p) =>
            (category === "All" || p.category === category) &&
            (subcategory === "All" || p.subcategory === subcategory) &&
            (p.name + " " + p.sku + " " + p.category + " " + p.subcategory)
              .toLowerCase()
              .includes(search.toLowerCase()),
        ),
        sort,
      ),
    [items, category, subcategory, search, sort],
  );
  const total = cart.reduce((n, l) => n + l.lineTotal, 0);
  const calculatorPreview = useMemo(() => {
    if (!selected) return null;
    try {
      return calculateSale(Number(qty), mode, selected.price_per_kg, selected.sack_kg, selected.sack_price);
    } catch {
      return null;
    }
  }, [selected, qty, mode]);
  const calculatorPresets = mode === "KILO" ? ["0.25", "0.5", "0.75", "1", "2", "5"] : mode === "SACK" ? ["1", "2", "3", "5"] : ["20", "50", "100", "200"];

  const stockAlerts = items
    .filter((p) => p.stock_qty <= 0 || p.stock_qty <= p.low_stock_threshold)
    .sort((a, b) => a.stock_qty - b.stock_qty);
  const salesDelta =
    stats.yesterday > 0
      ? ((stats.today - stats.yesterday) / stats.yesterday) * 100
      : null;
  const remaining = (p: Product) =>
    p.stock_qty -
    cart
      .filter((l) => l.product.id === p.id)
      .reduce((n, l) => n + l.quantityKg, 0);
  const calculatorExceedsStock = !!selected && !!calculatorPreview && calculatorPreview.quantityKg > remaining(selected);
  function addLine() {
    if (!selected) return;
    let calc;
    try {
      if (mode === "PESO" && !selected.allow_peso_sale)
        throw Error("Peso sales are disabled for this product.");
      calc = calculateSale(
        Number(qty),
        mode,
        selected.price_per_kg,
        selected.sack_kg,
        selected.sack_price,
      );
      assertStockAvailable(calc.quantityKg, remaining(selected));
    } catch (e) {
      notify(String(e), "warning");
      return;
    }
    const old = cart.find(
      (l) => l.product.id === selected.id && l.saleMode === mode,
    );
    const line = {
      product: selected,
      quantityKg: (old?.quantityKg || 0) + calc.quantityKg,
      unitPrice: calc.unitPrice,
      lineTotal: (old?.lineTotal || 0) + calc.lineTotal,
      saleMode: mode,
    };
    setCart(
      old
        ? cart.map((l) =>
            l.product.id === selected.id && l.saleMode === mode ? line : l,
          )
        : [...cart, line],
    );
    setSelected(null);
  }
  function openManage(p: Product) {
    setManage(p);
    setName(p.name);
    setPrice(String(p.price_per_kg));
    setSackPrice(String(p.sack_price));
    setStock(String(p.stock_qty));
    setImage(p.image_uri);
  }
  function openStockAdjustment(p: Product) {
    setManage(null);
    setAdjustProduct(p);
    setAdjustMode("ADD");
    setAdjustAmount(String(p.sack_kg));
    setAdjustReason("");
  }
  async function saveStockAdjustment() {
    if (!adjustProduct) return;
    try {
      await adjustStock(
        adjustProduct.id,
        adjustMode,
        Number(adjustAmount),
        adjustReason,
      );
      setAdjustProduct(null);
      await reload();
      notify("Stock adjustment saved to the audit log.", "success");
    } catch (e) {
      notify(String(e), "error");
    }
  }
  async function save() {
    if (!manage) return;
    if (!name.trim() || !price.trim() || !sackPrice.trim() || !stock.trim()) {
      notify("Product name, price, and stock are required.", "warning");
      return;
    }
    try {
      await saveProduct({
        ...manage,
        name,
        price_per_kg: Number(price),
        sack_price: Number(sackPrice),
        stock_qty: Number(stock),
        image_uri: image,
      });
      setManage(null);
      await reload();
      notify("Product changes saved.", "success");
    } catch (e) {
      notify(String(e), "error");
    }
  }
  async function chooseImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify("Allow photo access to choose a product image.", "warning");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.75,
    });
    if (!r.canceled) {
      const source = r.assets[0].uri;
      const ext = source.split(".").pop()?.split("?")[0] || "jpg";
      const base = FileSystem.documentDirectory;
      if (!base) throw Error("App storage is unavailable.");
      const target = base + "product-" + Date.now() + "." + ext;
      await FileSystem.copyAsync({ from: source, to: target });
      setImage(target);
    }
  }
  async function importCsv() {
    try {
      const f = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values"],
        copyToCacheDirectory: true,
      });
      if (f.canceled) return;
      const text = await FileSystem.readAsStringAsync(f.assets[0].uri);
      const n = await importInventoryCsv(text);
      await reload();
      notify(
        n +
          " products updated. Existing sales and product records were preserved.",
        "success",
      );
    } catch (e) {
      notify(String(e), "error");
    }
  }
  async function exportCsv(kind: "inventory" | "audit" | "sales") {
    try {
      const cell = (v: any) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
      let lines: string[] = [];
      if (kind === "inventory")
        lines = [
          "sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,allow_peso_sale,low_stock_threshold,stock_qty,batch,expiry",
          ...items.map((p) =>
            [
              p.sku,
              p.name,
              p.category,
              p.subcategory,
              p.price_per_kg,
              p.sack_kg,
              p.sack_price,
              p.allow_peso_sale,
              p.low_stock_threshold,
              p.stock_qty,
              p.batch_number,
              p.expiry_date,
            ]
              .map(cell)
              .join(","),
          ),
        ];
      if (kind === "audit")
        lines = [
          "timestamp,action_type,product_name,reference_no,old_value,new_value,delta_display,details",
          ...audit.map((a) =>
            [
              a.timestamp,
              a.action_type,
              a.product_name,
              a.reference_no,
              a.old_value,
              a.new_value,
              a.delta_display,
              a.details,
            ]
              .map(cell)
              .join(","),
          ),
        ];
      if (kind === "sales")
        lines = [
          "invoice_no,created_at,items_summary,total_amount,amount_tendered,change_amount",
          ...sales.map((s) =>
            [
              s.invoice_no,
              s.created_at,
              s.items_summary,
              s.total_amount,
              s.amount_tendered,
              s.change_amount,
            ]
              .map(cell)
              .join(","),
          ),
        ];
      const cache = FileSystem.cacheDirectory;
      if (!cache) throw Error("App cache is unavailable.");
      const uri = cache + "agrivet-" + kind + ".csv";
      await FileSystem.writeAsStringAsync(uri, lines.join("\n"));
      if (await Sharing.isAvailableAsync())
        await Sharing.shareAsync(uri, { mimeType: "text/csv" });
    } catch (e) {
      notify(String(e), "error");
    }
  }

  const screenProps = {
    items,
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
    setSelected,
    setCheckoutOpen,
    setQty,
    setSaleMode,
    setTender,
    name,
    width,
    height,
    isWide,
    cols,
    subcategories,
    filtered,
    total,
    money,
    sorts,
    setTab,
    stock,
    stats,
    sales,
    categorySales,
    stockAlerts,
    price,
    image,
    invSearch,
    setInvSearch,
    invStatus,
    setInvStatus,
    openManage,
    importCsv,
    exportCsv,
    sortProducts,
    audit,
    auditSearch,
    setAuditSearch,
    auditType,
    setAuditType,
  };

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: C.bg,
        }}
      >
        <Text style={{ color: C.text }}>Preparing local database…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: safe.top }}>
      <View
        style={{
          backgroundColor: C.white,
          borderBottomWidth: 1,
          borderBottomColor: C.border,
          paddingHorizontal: 14,
          paddingVertical: 9,
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{
                fontSize: width > 700 ? 18 : 16,
                fontWeight: "900",
                color: C.text,
              }}
            >
              {({ POS: "POS — Touch Counter", Dashboard: "Owner Dashboard", Inventory: "Inventory & Stock Manager", Reports: "Sales Reports & History", Audit: "System Audit Log" } as Record<Tab, string>)[tab]}
            </Text>
                      </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 6,
                borderRadius: 18,
                backgroundColor:
                  salesDelta === null
                    ? C.bg
                    : salesDelta >= 0
                      ? "#DCFCE7"
                      : "#FEE2E2",
                borderWidth: 1,
                borderColor:
                  salesDelta === null
                    ? C.border
                    : salesDelta >= 0
                      ? "#86EFAC"
                      : "#FCA5A5",
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  color:
                    salesDelta === null
                      ? C.muted
                      : salesDelta >= 0
                        ? "#15803D"
                        : "#DC2626",
                }}
              >
                {money(stats.today || 0)}{" "}
                <Text style={{ fontWeight: "600" }}>
                  {salesDelta === null
                    ? "No yesterday baseline"
                    : (stats.today >= stats.yesterday ? "▲ +" : "▼ −") +
                      money(Math.abs((stats.today || 0) - (stats.yesterday || 0))) +
                      " vs yesterday"}
                </Text>
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stock alerts"
              accessibilityState={{ expanded: alertsOpen }}
              onPress={() => setAlertsOpen((v) => !v)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 18,
                backgroundColor: stockAlerts.length ? "#FEF3C7" : C.bg,
                borderWidth: 1,
                borderColor: stockAlerts.length ? "#FCD34D" : C.border,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  color: stockAlerts.length ? "#B45309" : C.muted,
                }}
              >
                ⚠ {stockAlerts.length} alerts
              </Text>
            </Pressable>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              {[
                { id: "forest", color: "#2D6A4F" },
                { id: "ocean", color: "#1D6FA5" },
                { id: "terracotta", color: "#B45309" },
                { id: "plum", color: "#6D28D9" },
              ].map((a) => (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={a.id + " accent"}
                  accessibilityState={{ selected: accent === a.id }}
                  onPress={() => setAccent(a.id as ThemeAccent)}
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 9,
                    backgroundColor: a.color,
                    borderWidth: accent === a.id ? 2 : 1,
                    borderColor: C.text,
                  }}
                />
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel={themeMode === "dark" ? "Dark Mode enabled. Switch to Light Mode" : "Light Mode enabled. Switch to Dark Mode"} onPress={() => setThemeMode(themeMode === "dark" ? "light" : "dark")} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: C.pale, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ fontSize: 11, color: C.green }}>{themeMode === "dark" ? "☀" : "☾"}</Text>
                <Text style={{ fontSize: 10, fontWeight: "900", color: C.green }}>{themeMode === "dark" ? "Dark Mode" : "Light Mode"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <Modal
        visible={alertsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertsOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 18,
            backgroundColor: "#0007",
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 480,
              maxHeight: "80%",
              backgroundColor: C.white,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: C.border,
              padding: 14,
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "900", color: C.text }}>
                Inventory alerts · {stockAlerts.length}
              </Text>
              <Pressable onPress={() => setAlertsOpen(false)} hitSlop={10}>
                <Text style={{ fontSize: 20, color: C.muted }}>×</Text>
              </Pressable>
            </View>
            <ScrollView>
              {stockAlerts.length ? (
                stockAlerts.slice(0, 20).map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      setTab("Inventory");
                      setInvSearch(p.name);
                      setInvStatus("ALL");
                      setAlertsOpen(false);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      paddingVertical: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: C.border,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{ flex: 1, fontSize: 12, color: C.text }}
                    >
                      {p.name}
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "900",
                        color: p.stock_qty <= 0 ? C.red : "#B45309",
                      }}
                    >
                      {p.stock_qty <= 0
                        ? "OUT OF STOCK"
                        : p.stock_qty.toFixed(2) + " kg · LOW"}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text
                  style={{ fontSize: 12, color: C.muted, paddingVertical: 12 }}
                >
                  No stock alerts. All products are above their low-stock
                  threshold.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <View style={{ flex: 1, flexDirection: isWide ? "row" : "column" }}>
        {isWide && (
          <View
            style={{
              width: 76,
              backgroundColor: C.green,
              borderRightWidth: 0,
              borderRightColor: C.green,
              paddingVertical: 10,
              paddingHorizontal: 5,
              gap: 6,
            }}
          >
            <View style={{ alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.18)", marginBottom: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: "900", letterSpacing: 0.4, color: "#FFFFFF" }}>Agrivet</Text>
            </View>
            {tabs.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected: tab === t }}
                onPress={() => setTab(t)}
                style={{
                  minHeight: 58,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 9,
                  backgroundColor: tab === t ? C.greenMid : "transparent",
                  paddingHorizontal: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "800",
                    import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/provider";
import type { Product, CartLine, SortOption, Category } from "@/types";
import { useTheme } from "@/context/theme";
import type { ThemeAccent } from "@/context/theme";
import { sortProducts } from "@/utils/sort";
import { calculateSale, assertStockAvailable } from "@/utils/sales";
import {
  getAudits,
  getSales,
  getStats,
  getCategorySales,
  completeSale,
  saveProduct,
  importInventoryCsv,
  adjustStock,
} from "@/db/repository";
import {
  Button,
  Input,
  Panel,
  FilterDropdown,
  ToastNotification,
} from "@/components/ui";
import { ProductCard } from "@/components/product-card";
import { SalesHistoryTable } from "@/components/sales-history-table";
import { DataTable } from "@/components/data-table";
type Tab = "POS" | "Dashboard" | "Inventory" | "Reports" | "Audit";
const tabs: Tab[] = ["POS", "Dashboard", "Inventory", "Reports", "Audit"];
const sorts: { label: string; value: SortOption }[] = [
  { label: "A–Z", value: "name_asc" },
  { label: "Z–A", value: "name_desc" },
  { label: "Price ↑", value: "price_asc" },
  { label: "Price ↓", value: "price_desc" },
  { label: "Stock ↓", value: "stock_desc" },
  { label: "Stock ↑", value: "stock_asc" },
  { label: "Available first", value: "available_first" },
];
const money = (n: number) => "₱" + n.toFixed(2);
export function MainScreen() {
  const { items, loading, refresh } = useApp();
  const {
    mode: themeMode,
    accent,
    colors: C,
    setMode: setThemeMode,
    setAccent,
  } = useTheme();
  const [tab, setTab] = useState<Tab>("POS"),
    [category, setCategory] = useState<"All" | Category>("All"),
    [subcategory, setSubcategory] = useState("All"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState<SortOption>("name_asc"),
    [cart, setCart] = useState<CartLine[]>([]),
    [selected, setSelected] = useState<Product | null>(null),
    [manage, setManage] = useState<Product | null>(null),
    [adjustProduct, setAdjustProduct] = useState<Product | null>(null),
    [adjustMode, setAdjustMode] = useState<"ADD" | "DEDUCT">("ADD"),
    [adjustAmount, setAdjustAmount] = useState(""),
    [adjustReason, setAdjustReason] = useState(""),
    [checkoutOpen, setCheckoutOpen] = useState(false),
    [qty, setQty] = useState("0"),
    [mode, setSaleMode] = useState<"KILO" | "SACK" | "PESO">("KILO"),
    [tender, setTender] = useState("0"),
    [name, setName] = useState(""),
    [price, setPrice] = useState(""),
    [sackPrice, setSackPrice] = useState(""),
    [stock, setStock] = useState(""),
    [image, setImage] = useState<string | null>(null),
    [stats, setStats] = useState<any>({}),
    [sales, setSales] = useState<any[]>([]),
    [categorySales, setCategorySales] = useState<any[]>([]),
    [audit, setAudit] = useState<any[]>([]),
    [auditSearch, setAuditSearch] = useState(""),
    [auditType, setAuditType] = useState("ALL"),
    [invSearch, setInvSearch] = useState(""),
    [invStatus, setInvStatus] = useState<"ALL" | "OUT" | "LOW" | "HEALTHY">(
      "ALL",
    ),
    [alertsOpen, setAlertsOpen] = useState(false),
    [toast, setToast] = useState<{
      message: string;
      type: "success" | "warning" | "error" | "info";
    } | null>(null);
  const notify = (
    message: string,
    type: "success" | "warning" | "error" | "info" = "info",
  ) => setToast({ message, type });
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);
  const { width, height } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const isWide = width > 760;
  const modalCentered = true;
  const cols = width > 1240 ? 5 : width > 960 ? 4 : width > 640 ? 3 : 2;
  const reload = async () => {
    await refresh();
    const [s, sl, a, cs] = await Promise.all([
      getStats(),
      getSales(),
      getAudits(),
      getCategorySales(),
    ]);
    setStats(s);
    setSales(sl);
    setAudit(a);
    setCategorySales(cs);
  };
  useEffect(() => {
    reload().catch((e) => notify(String(e), "error"));
  }, []);
  const subcategories = useMemo(
    () =>
      category === "All"
        ? []
        : Array.from(
            new Set(
              items
                .filter((p) => p.category === category)
                .map((p) => p.subcategory),
            ),
          ).sort(),
    [items, category],
  );
  const filtered = useMemo(
    () =>
      sortProducts(
        items.filter(
          (p) =>
            (category === "All" || p.category === category) &&
            (subcategory === "All" || p.subcategory === subcategory) &&
            (p.name + " " + p.sku + " " + p.category + " " + p.subcategory)
              .toLowerCase()
              .includes(search.toLowerCase()),
        ),
        sort,
      ),
    [items, category, subcategory, search, sort],
  );
  const total = cart.reduce((n, l) => n + l.lineTotal, 0);
  const stockAlerts = items
    .filter((p) => p.stock_qty <= 0 || p.stock_qty <= p.low_stock_threshold)
    .sort((a, b) => a.stock_qty - b.stock_qty);
  const salesDelta =
    stats.yesterday > 0
      ? ((stats.today - stats.yesterday) / stats.yesterday) * 100
      : null;
  const remaining = (p: Product) =>
    p.stock_qty -
    cart
      .filter((l) => l.product.id === p.id)
      .reduce((n, l) => n + l.quantityKg, 0);
  function addLine() {
    if (!selected) return;
    let calc;
    try {
      if (mode === "PESO" && !selected.allow_peso_sale)
        throw Error("Peso sales are disabled for this product.");
      calc = calculateSale(
        Number(qty),
        mode,
        selected.price_per_kg,
        selected.sack_kg,
        selected.sack_price,
      );
      assertStockAvailable(calc.quantityKg, remaining(selected));
    } catch (e) {
      notify(String(e), "warning");
      return;
    }
    const old = cart.find(
      (l) => l.product.id === selected.id && l.saleMode === mode,
    );
    const line = {
      product: selected,
      quantityKg: (old?.quantityKg || 0) + calc.quantityKg,
      unitPrice: calc.unitPrice,
      lineTotal: (old?.lineTotal || 0) + calc.lineTotal,
      saleMode: mode,
    };
    setCart(
      old
        ? cart.map((l) =>
            l.product.id === selected.id && l.saleMode === mode ? line : l,
          )
        : [...cart, line],
    );
    setSelected(null);
  }
  function openManage(p: Product) {
    setManage(p);
    setName(p.name);
    setPrice(String(p.price_per_kg));
    setSackPrice(String(p.sack_price));
    setStock(String(p.stock_qty));
    setImage(p.image_uri);
  }
  function openStockAdjustment(p: Product) {
    setManage(null);
    setAdjustProduct(p);
    setAdjustMode("ADD");
    setAdjustAmount("");
    setAdjustReason("");
  }
  async function saveStockAdjustment() {
    if (!adjustProduct) return;
    try {
      await adjustStock(
        adjustProduct.id,
        adjustMode,
        Number(adjustAmount),
        adjustReason,
      );
      setAdjustProduct(null);
      await reload();
      notify("Stock adjustment saved to the audit log.", "success");
    } catch (e) {
      notify(String(e), "error");
    }
  }
  async function save() {
    if (!manage) return;
    if (!name.trim() || !price.trim() || !sackPrice.trim() || !stock.trim()) {
      notify("Product name, price, and stock are required.", "warning");
      return;
    }
    try {
      await saveProduct({
        ...manage,
        name,
        price_per_kg: Number(price),
        sack_price: Number(sackPrice),
        stock_qty: Number(stock),
        image_uri: image,
      });
      setManage(null);
      await reload();
      notify("Product changes saved.", "success");
    } catch (e) {
      notify(String(e), "error");
    }
  }
  async function chooseImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      notify("Allow photo access to choose a product image.", "warning");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.75,
    });
    if (!r.canceled) {
      const source = r.assets[0].uri;
      const ext = source.split(".").pop()?.split("?")[0] || "jpg";
      const base = FileSystem.documentDirectory;
      if (!base) throw Error("App storage is unavailable.");
      const target = base + "product-" + Date.now() + "." + ext;
      await FileSystem.copyAsync({ from: source, to: target });
      setImage(target);
    }
  }
  async function importCsv() {
    try {
      const f = await DocumentPicker.getDocumentAsync({
        type: ["text/csv", "text/comma-separated-values"],
        copyToCacheDirectory: true,
      });
      if (f.canceled) return;
      const text = await FileSystem.readAsStringAsync(f.assets[0].uri);
      const n = await importInventoryCsv(text);
      await reload();
      notify(
        n +
          " products updated. Existing sales and product records were preserved.",
        "success",
      );
    } catch (e) {
      notify(String(e), "error");
    }
  }
  async function exportCsv(kind: "inventory" | "audit" | "sales") {
    try {
      const cell = (v: any) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
      let lines: string[] = [];
      if (kind === "inventory")
        lines = [
          "sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,allow_peso_sale,low_stock_threshold,stock_qty,batch,expiry",
          ...items.map((p) =>
            [
              p.sku,
              p.name,
              p.category,
              p.subcategory,
              p.price_per_kg,
              p.sack_kg,
              p.sack_price,
              p.allow_peso_sale,
              p.low_stock_threshold,
              p.stock_qty,
              p.batch_number,
              p.expiry_date,
            ]
              .map(cell)
              .join(","),
          ),
        ];
      if (kind === "audit")
        lines = [
          "timestamp,action_type,product_name,reference_no,old_value,new_value,delta_display,details",
          ...audit.map((a) =>
            [
              a.timestamp,
              a.action_type,
              a.product_name,
              a.reference_no,
              a.old_value,
              a.new_value,
              a.delta_display,
              a.details,
            ]
              .map(cell)
              .join(","),
          ),
        ];
      if (kind === "sales")
        lines = [
          "invoice_no,created_at,items_summary,total_amount,amount_tendered,change_amount",
          ...sales.map((s) =>
            [
              s.invoice_no,
              s.created_at,
              s.items_summary,
              s.total_amount,
              s.amount_tendered,
              s.change_amount,
            ]
              .map(cell)
              .join(","),
          ),
        ];
      const cache = FileSystem.cacheDirectory;
      if (!cache) throw Error("App cache is unavailable.");
      const uri = cache + "agrivet-" + kind + ".csv";
      await FileSystem.writeAsStringAsync(uri, lines.join("\n"));
      if (await Sharing.isAvailableAsync())
        await Sharing.shareAsync(uri, { mimeType: "text/csv" });
    } catch (e) {
      notify(String(e), "error");
    }
  }

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: C.bg,
        }}
      >
        <Text style={{ color: C.text }}>Preparing local database…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: safe.top }}>
      <View
        style={{
          backgroundColor: C.white,
          borderBottomWidth: 1,
          borderBottomColor: C.border,
          paddingHorizontal: 14,
          paddingVertical: 9,
          gap: 8,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              style={{
                fontSize: width > 700 ? 18 : 16,
                fontWeight: "900",
                color: C.text,
              }}
            >
              {({ POS: "AgriVet POS — Touch Counter", Dashboard: "AgriVet POS — Owner Dashboard", Inventory: "AgriVet POS — Inventory & Stock Manager", Reports: "AgriVet POS — Sales Reports & History", Audit: "AgriVet POS — System Audit Log" } as Record<Tab, string>)[tab]}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 6,
                borderRadius: 18,
                backgroundColor:
                  salesDelta === null
                    ? C.bg
                    : salesDelta >= 0
                      ? "#DCFCE7"
                      : "#FEE2E2",
                borderWidth: 1,
                borderColor:
                  salesDelta === null
                    ? C.border
                    : salesDelta >= 0
                      ? "#86EFAC"
                      : "#FCA5A5",
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  color:
                    salesDelta === null
                      ? C.muted
                      : salesDelta >= 0
                        ? "#15803D"
                        : "#DC2626",
                }}
              >
                {salesDelta === null
                  ? "Today " + money(stats.today || 0)
                  : (salesDelta >= 0 ? "↑ " : "↓ ") +
                    Math.abs(salesDelta).toFixed(1) +
                    "%"}{" "}
                <Text style={{ fontWeight: "600" }}>vs yesterday</Text>
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stock alerts"
              accessibilityState={{ expanded: alertsOpen }}
              onPress={() => setAlertsOpen((v) => !v)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 18,
                backgroundColor: stockAlerts.length ? "#FEF3C7" : C.bg,
                borderWidth: 1,
                borderColor: stockAlerts.length ? "#FCD34D" : C.border,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  color: stockAlerts.length ? "#B45309" : C.muted,
                }}
              >
                ⚠ {stockAlerts.length} alerts
              </Text>
            </Pressable>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              {[
                { id: "forest", color: "#2D6A4F" },
                { id: "ocean", color: "#1D6FA5" },
                { id: "terracotta", color: "#B45309" },
                { id: "plum", color: "#6D28D9" },
              ].map((a) => (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={a.id + " accent"}
                  accessibilityState={{ selected: accent === a.id }}
                  onPress={() => setAccent(a.id as ThemeAccent)}
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 9,
                    backgroundColor: a.color,
                    borderWidth: accent === a.id ? 2 : 1,
                    borderColor: C.text,
                  }}
                />
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel={themeMode === "dark" ? "Dark Mode enabled. Switch to Light Mode" : "Light Mode enabled. Switch to Dark Mode"} onPress={() => setThemeMode(themeMode === "dark" ? "light" : "dark")} style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: C.pale, borderWidth: 1, borderColor: C.border, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ fontSize: 11, color: C.green }}>{themeMode === "dark" ? "☀" : "☾"}</Text>
                <Text style={{ fontSize: 10, fontWeight: "900", color: C.green }}>{themeMode === "dark" ? "Dark Mode" : "Light Mode"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <Modal
        visible={alertsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAlertsOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 18,
            backgroundColor: "#0007",
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 480,
              maxHeight: "80%",
              backgroundColor: C.white,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: C.border,
              padding: 14,
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "900", color: C.text }}>
                Inventory alerts · {stockAlerts.length}
              </Text>
              <Pressable onPress={() => setAlertsOpen(false)} hitSlop={10}>
                <Text style={{ fontSize: 20, color: C.muted }}>×</Text>
              </Pressable>
            </View>
            <ScrollView>
              {stockAlerts.length ? (
                stockAlerts.slice(0, 20).map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      setTab("Inventory");
                      setInvSearch(p.name);
                      setInvStatus("ALL");
                      setAlertsOpen(false);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      paddingVertical: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: C.border,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{ flex: 1, fontSize: 12, color: C.text }}
                    >
                      {p.name}
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: "900",
                        color: p.stock_qty <= 0 ? C.red : "#B45309",
                      }}
                    >
                      {p.stock_qty <= 0
                        ? "OUT OF STOCK"
                        : p.stock_qty.toFixed(2) + " kg · LOW"}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text
                  style={{ fontSize: 12, color: C.muted, paddingVertical: 12 }}
                >
                  No stock alerts. All products are above their low-stock
                  threshold.
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <View style={{ flex: 1, flexDirection: isWide ? "row" : "column" }}>
        {isWide && (
          <View
            style={{
              width: 76,
              backgroundColor: C.green,
              borderRightWidth: 0,
              borderRightColor: C.green,
              paddingVertical: 10,
              paddingHorizontal: 5,
              gap: 6,
            }}
          >
            <View style={{ alignItems: "center", paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.18)", marginBottom: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: "900", letterSpacing: 0.4, color: "#FFFFFF" }}>AgriVet</Text>
            </View>
            {tabs.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected: tab === t }}
                onPress={() => setTab(t)}
                style={{
                  minHeight: 58,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 9,
                  backgroundColor: tab === t ? C.greenMid : "transparent",
                  paddingHorizontal: 2,
                }}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "800",
                    
                    textAlign: "center",
                  }}
                >
                  {t}
                </Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0 }}>
          {tab === "POS" && <PosScreen screenProps={screenProps} />}

          {tab === "Dashboard" && <DashboardScreen screenProps={screenProps} />}

          {tab === "Inventory" && <InventoryScreen screenProps={screenProps} />}

          {tab === "Reports" && <ReportsScreen screenProps={screenProps} />}

          {tab === "Audit" && <AuditScreen screenProps={screenProps} />}
        </View>
      </View>

      {!isWide && (
        <View
          style={{
            flexDirection: "row",
            backgroundColor: C.white,
            borderTopWidth: 1,
            borderTopColor: C.border,
          }}
        >
          {tabs.map((t) => (
            <Pressable
              key={t}
              accessibilityRole="button"
              accessibilityState={{ selected: tab === t }}
              onPress={() => setTab(t)}
              style={{
                flex: 1,
                alignItems: "center",
                paddingVertical: 11,
                borderBottomWidth: tab === t ? 3 : 0,
                borderBottomColor: C.green,
              }}
            >
              <Text
                style={{
                  fontSize: width < 390 ? 9 : 11,
                  fontWeight: "800",
                  color: tab === t ? C.green : C.muted,
                }}
              >
                {t}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Modal
        visible={!!selected}
        transparent
        animationType="fade"
        onRequestClose={() => setSelected(null)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: modalCentered ? "center" : "flex-end",
            paddingHorizontal: modalCentered ? 18 : 0,
            paddingVertical: modalCentered ? 18 : 0,
            backgroundColor: "#0007",
          }}
        >
          <View
            style={{
              backgroundColor: C.white,
              width: "100%",
              maxWidth: 560,
              maxHeight: "94%",
              alignSelf: "center",
              padding: 20,
              borderRadius: modalCentered ? 20 : 0,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontSize: 15, fontWeight: "900", color: C.text }}>{selected?.name}</Text>
              <Pressable onPress={() => setSelected(null)} hitSlop={10}><Text style={{ fontSize: 20, color: C.muted }}>×</Text></Pressable>
            </View>
            <Text style={{ fontSize: 11, color: C.muted }}>
              Price per Kilo: {money(selected?.price_per_kg || 0)}/kg  |  Sack ({selected?.sack_kg || 0}kg): {money(selected?.sack_price || 0)}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: "700", color: C.greenMid }}>
              Available Stock: {selected ? remaining(selected).toFixed(2) : "0"} kg
            </Text>
            <View style={{ flexDirection: "row", gap: 7 }}>
              {(["KILO", "SACK", "PESO"] as const).map((m) => (
                <View key={m} style={{ flex: 1 }}>
                  <Button
                    label={m === "KILO" ? "By Kilo (kg)" : m === "SACK" ? "By Sack" : "By Peso (₱)"}
                    disabled={m === "PESO" && !selected?.allow_peso_sale}
                    secondary={mode !== m}
                    onPress={() => {
                      setSaleMode(m);
                      setQty("0");
                    }}
                  />
                </View>
              ))}
            </View>
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: C.muted }}>
                {mode === "KILO" ? "Type Quantity Directly (kg):" : mode === "SACK" ? "Type Number of Sacks Directly:" : "Type Peso Amount Directly (₱):"}
              </Text>
              <Input
                value={qty}
                onChangeText={(v) => setQty(v.replace(/[^0-9.]/g, "").replace(/^0+(?=\d)/, "") || "0")}
                keyboardType="decimal-pad"
                autoFocus
                onSubmitEditing={addLine}
                placeholder="Type number or use keypad..."
              />
            </View>
            {calculatorPreview && (
              <View style={{ padding: 9, borderRadius: 10, borderWidth: 2, borderColor: calculatorExceedsStock ? C.red : C.greenMid, backgroundColor: C.bg, alignItems: "center", gap: 3 }}>
                <Text style={{ fontSize: 23, fontWeight: "900", color: C.text }}>
                  {mode === "PESO" ? money(Number(qty) || 0) : mode === "KILO" ? (Number(qty) || 0) + " kg" : (Number(qty) || 0) + " sack(s)"}
                </Text>
                <Text style={{ fontSize: 12, color: C.muted, fontWeight: "600" }}>
                  {calculatorPreview.quantityKg.toFixed(3)} kg → {money(calculatorPreview.lineTotal)}
                </Text>
              </View>
            )}
            {calculatorExceedsStock && (
              <Text style={{ padding: 8, borderRadius: 8, backgroundColor: C.redBg, color: C.red, fontSize: 11, fontWeight: "800", textAlign: "center" }}>
                Error: {calculatorPreview?.quantityKg.toFixed(3)} kg exceeds available stock ({remaining(selected!).toFixed(2)} kg)!
              </Text>
            )}
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 5 }}>
              {calculatorPresets.map((v) => <Button key={v} label={v} compact secondary onPress={() => setQty(v)} />)}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "⌫"].map((v) => (
                <View key={v} style={{ width: "31%" }}>
                  <Button label={v} secondary onPress={() => setQty((old) => v === "⌫" ? old.slice(0, -1) || "0" : old === "0" && v !== "." ? v : old + v)} />
                </View>
              ))}
              <View style={{ width: "100%" }}><Button label="Clear Calculator" secondary onPress={() => setQty("0")} /></View>
            </View>
            <Text style={{ fontWeight: "800", color: C.green }}>
              {selected?.sack_kg || 50} kg per sack · Total{" "}
              {money(
                mode === "PESO"
                  ? Number(qty)
                  : mode === "SACK"
                    ? Number(qty) * (selected?.sack_price || 0)
                    : Number(qty) * (selected?.price_per_kg || 0),
              )}
            </Text>
            <View style={{ flexDirection: "row", gap: 7 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Cancel"
                  secondary
                  onPress={() => setSelected(null)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Add to Order" disabled={!calculatorPreview || calculatorPreview.lineTotal <= 0 || calculatorExceedsStock} onPress={addLine} />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!manage}
        transparent
        animationType="fade"
        onRequestClose={() => setManage(null)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: modalCentered ? "center" : "flex-end",
            paddingHorizontal: modalCentered ? 18 : 0,
            paddingVertical: modalCentered ? 18 : 0,
            backgroundColor: "#0007",
          }}
        >
          <ScrollView
            style={{
              maxHeight: "90%",
              width: "100%",
              maxWidth: 620,
              alignSelf: "center",
              backgroundColor: C.white,
              borderRadius: modalCentered ? 20 : 0,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              padding: 18,
            }}
            contentContainerStyle={{ gap: 12, paddingBottom: 28 }}
          >
            <Text style={{ fontSize: 20, fontWeight: "900", color: C.text }}>
              Manage {manage?.name || "Product"} ({manage?.sku || "—"})
            </Text>
            <Button
              label="Quick stock adjustment"
              secondary
              onPress={() => manage && openStockAdjustment(manage)}
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text style={{ color: C.text, fontSize: 11, fontWeight: "700" }}>Product name</Text>
                <Input value={name} onChangeText={setName} />
              </View>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text style={{ color: C.text, fontSize: 11, fontWeight: "700" }}>Price per kilo (₱)</Text>
                <Input value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
              </View>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text style={{ color: C.text, fontSize: 11, fontWeight: "700" }}>Price per sack (₱)</Text>
                <Input value={sackPrice} onChangeText={setSackPrice} keyboardType="decimal-pad" />
              </View>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text style={{ color: C.text, fontSize: 11, fontWeight: "700" }}>Stock quantity (kg)</Text>
                <Input value={stock} onChangeText={setStock} keyboardType="decimal-pad" />
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 11, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg }}>
              {image ? (
                <Image source={{ uri: image }} resizeMode="cover" style={{ width: 88, height: 88, borderRadius: 9, backgroundColor: C.white }} />
              ) : (
                <View style={{ width: 88, height: 88, borderRadius: 9, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 10, color: C.muted }}>No image</Text>
                </View>
              )}
              <View style={{ flex: 1, gap: 7 }}>
                <Text style={{ fontSize: 11, fontWeight: "900", color: C.text }}>Product image</Text>
                <Button label="Choose image" compact secondary onPress={chooseImage} />
                <Button label="Clear image" compact secondary onPress={() => setImage(null)} />
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Cancel"
                  secondary
                  onPress={() => setManage(null)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Save changes" onPress={save} />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={!!adjustProduct}
        transparent
        animationType="fade"
        onRequestClose={() => setAdjustProduct(null)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: modalCentered ? "center" : "flex-end",
            paddingHorizontal: modalCentered ? 18 : 0,
            paddingVertical: modalCentered ? 18 : 0,
            backgroundColor: "#0007",
          }}
        >
          <View
            style={{
              backgroundColor: C.white,
              width: "100%",
              maxWidth: 560,
              maxHeight: "94%",
              alignSelf: "center",
              padding: 20,
              borderRadius: modalCentered ? 20 : 0,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 20, fontWeight: "900", color: C.text }}>
              Adjust stock
            </Text>
            <Text style={{ color: C.muted }}>
              {adjustProduct?.name} · Current{" "}
              {adjustProduct?.stock_qty.toFixed(2)} kg
            </Text>
            <View style={{ flexDirection: "row", gap: 5 }}>
              {([
                ["SET", "Set Exact Stock"],
                ["ADD", "+ Add Restock"],
                ["DEDUCT", "− Deduct / Spoilage"],
              ] as const).map(([value, label]) => (
                <View key={value} style={{ flex: 1 }}>
                  <Button label={label} compact secondary={adjustMode !== value} onPress={() => {
                    setAdjustMode(value);
                    setAdjustAmount(value === "SET" ? String(adjustProduct?.stock_qty ?? 0) : value === "ADD" ? String(adjustProduct?.sack_kg ?? 0) : "5");
                  }} />
                </View>
              ))}
            </View>
            <Text style={{ color: C.text, fontSize: 11, fontWeight: "700" }}>
              {adjustMode === "SET" ? "Set New Exact Stock Quantity (kg)" : adjustMode === "ADD" ? "Quantity to Add / Restock (kg)" : "Quantity to Deduct / Remove (kg)"}
            </Text>
            <Input value={adjustAmount} onChangeText={(v) => setAdjustAmount(v.replace(/[^0-9.]/g, ""))} keyboardType="decimal-pad" placeholder="0.00" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 5 }}>
              {(adjustMode === "SET" ? ["0", "25", "50", "100", "150"] : adjustMode === "ADD" ? ["10", "20", "25", "50", "100"] : ["1", "5", "10", "25"]).map((v) => (
                <Button key={v} label={(adjustMode === "ADD" ? "+" : adjustMode === "DEDUCT" ? "−" : "") + v + " kg"} compact secondary onPress={() => setAdjustAmount(v)} />
              ))}
            </View>
            <View style={{ padding: 9, borderRadius: 10, borderWidth: 1, borderColor: C.greenMid, backgroundColor: C.bg, gap: 3 }}>
              <Text style={{ fontSize: 10, color: C.muted, fontWeight: "700" }}>BEFORE → AFTER STOCK</Text>
              <Text style={{ fontSize: 14, fontWeight: "900", color: C.text }}>
                {(adjustProduct?.stock_qty || 0).toFixed(2)} kg → {(adjustMode === "SET" ? Number(adjustAmount) : adjustMode === "ADD" ? (adjustProduct?.stock_qty || 0) + Number(adjustAmount) : (adjustProduct?.stock_qty || 0) - Number(adjustAmount)).toFixed(2)} kg
              </Text>
            </View>
            <Text style={{ color: C.text }}>Reason</Text>
            <Input
              value={adjustReason}
              onChangeText={setAdjustReason}
              placeholder="e.g. New delivery, damaged stock"
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Cancel"
                  secondary
                  onPress={() => setAdjustProduct(null)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Save adjustment" onPress={saveStockAdjustment} />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={checkoutOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCheckoutOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: modalCentered ? "center" : "flex-end",
            paddingHorizontal: modalCentered ? 18 : 0,
            paddingVertical: modalCentered ? 18 : 0,
            backgroundColor: "#0007",
          }}
        >
          <View
            style={{
              backgroundColor: C.white,
              width: "100%",
              maxWidth: 560,
              maxHeight: "94%",
              alignSelf: "center",
              padding: 20,
              borderRadius: modalCentered ? 20 : 0,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              gap: 12,
            }}
          >
            <Text style={{ fontSize: 20, fontWeight: "900", color: C.text }}>
              Checkout
            </Text>
            <View
              style={{
                padding: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: C.border,
                backgroundColor: C.bg,
                gap: 5,
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: "900", color: C.muted }}>
                TOTAL AMOUNT
              </Text>
              <Text style={{ fontSize: 27, fontWeight: "900", color: C.text }}>
                {money(total)}
              </Text>
            </View>
            <View
              style={{
                padding: 11,
                borderRadius: 10,
                backgroundColor: C.bg,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "800", color: C.text }}>
                {new Set(cart.map((line) => line.product.id)).size} kinds ·{" "}
                {cart
                  .reduce((sum, line) => sum + line.quantityKg, 0)
                  .toFixed(2)}{" "}
                kg total stock deduction
              </Text>
              <Text style={{ fontSize: 10, color: C.muted }}>
                Sack packaging:{" "}
                {cart
                  .filter((line) => line.saleMode === "SACK")
                  .reduce(
                    (sum, line) =>
                      sum + line.quantityKg / (line.product.sack_kg || 50),
                    0,
                  )
                  .toFixed(2)}{" "}
                sacks ·{" "}
                {cart
                  .filter((line) => line.saleMode === "SACK")
                  .reduce((sum, line) => sum + line.quantityKg, 0)
                  .toFixed(2)}{" "}
                kg packed
              </Text>
            </View>
            <Text style={{ color: C.text }}>Amount tendered (₱)</Text>
            <Input
              value={tender}
              onChangeText={setTender}
              keyboardType="decimal-pad"
            />
            <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
              {[
                total,
                Math.ceil(total / 50) * 50,
                Math.ceil(total / 100) * 100,
                Math.ceil(total / 500) * 500,
                1000,
              ]
                .filter((v, i, a) => v >= total && a.indexOf(v) === i)
                .slice(0, 5)
                .map((v) => (
                  <View key={v} style={{ flexGrow: 1 }}>
                    <Button
                      label={v === total ? "Exact" : money(v)}
                      secondary
                      onPress={() => setTender(v.toFixed(2))}
                    />
                  </View>
                ))}
            </View>
            <Text style={{ fontWeight: "800", color: C.green }}>
              Change {money(Math.max(0, Number(tender) - total))}
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Cancel"
                  secondary
                  onPress={() => setCheckoutOpen(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Complete sale"
                  onPress={async () => {
                    try {
                      const invoice = await completeSale(cart, Number(tender));
                      setCheckoutOpen(false);
                      setCart([]);
                      await reload();
                      notify(
                        "Sale " + invoice + " completed and stock deducted.",
                        "success",
                      );
                    } catch (e) {
                      notify(String(e), "error");
                    }
                  }}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {toast && (
        <ToastNotification
          message={toast.message}
          type={toast.type}
          bottom={safe.bottom + 12}
        />
      )}
      <View style={{ height: safe.bottom, backgroundColor: C.white }} />
    </View>
  );
}
