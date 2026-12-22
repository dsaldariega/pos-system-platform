import { getOperationalTemplate } from "@/templates/registry";
import { pickCatalog, shareCatalogTemplate } from "@/features/inventory/catalog-file";
import { importNewCatalog } from "@/db/catalog-repository";
import { ProductCreateModal } from "@/features/inventory/product-create-modal";
import { formatMoney as money } from "@/utils/currency";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { StatusBar } from "expo-status-bar";
import { useApp } from "@/context/provider";
import type { Product, SortOption, Category } from "@/types";
import { useTheme } from "@/context/theme";
import type { AppearanceConfiguration } from "@/theme/types";
import type { PosLayoutId } from "@/layouts/types";
import { saveAppearance,savePosLayout } from "@/db/business-repository";
import { SettingsModal } from "@/features/settings/settings-modal";
import { AppearanceModal } from "@/features/appearance/appearance-modal";
import { sortProducts } from "@/utils/sort";
import { usePosController } from "@/features/pos/use-pos-controller";
import {
  getProducts,
  getCategories,
  createCategory,
  createProduct,
  getAudits,
  getSales,
  getStats,
  getCategorySales,
  saveProduct,
  importInventoryCsv,
  adjustStock,
} from "@/db/repository";
import { Button, Input, ToastNotification } from "@/components/ui";
import { PosScreen } from "@/screens/pos-screen";
import { DashboardScreen } from "@/screens/dashboard-screen";
import { InventoryScreen } from "@/screens/inventory-screen";
import { ReportsScreen } from "@/screens/reports-screen";
import { AuditScreen } from "@/screens/audit-screen";
import type { ScreenViewModel } from "@/screens/screen-props";
type Tab = "POS" | "Dashboard" | "Inventory" | "Reports" | "Activity";
const tabs: Tab[] = ["POS", "Dashboard", "Inventory", "Reports", "Activity"];
const tabIcons: Record<Tab, string> = {
  POS: "▣",
  Dashboard: "▦",
  Inventory: "⬡",
  Reports: "▥",
  Activity: "☷",
};
const sorts: { label: string; value: SortOption }[] = [
  { label: "A–Z", value: "name_asc" },
  { label: "Z–A", value: "name_desc" },
  { label: "Price ↑", value: "price_asc" },
  { label: "Price ↓", value: "price_desc" },
  { label: "Stock ↓", value: "stock_desc" },
  { label: "Stock ↑", value: "stock_asc" },
  { label: "Available first", value: "available_first" },
];
export function MainScreen() {
  const { items, loading, refresh, business, refreshProfile, restart } = useApp();
  const businessId = business.profile.id;
  const template = getOperationalTemplate(business.profile.templateId);
  const [categories, setCategories] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const {
    mode: themeMode,
    colors: C,
    appearance,
    setAppearance,
  } = useTheme();
  const [layout,setLayout]=useState<PosLayoutId>(business.configuration.layoutId);
  const [appearanceOpen,setAppearanceOpen]=useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [pendingCatalog,setPendingCatalog]=useState<Awaited<ReturnType<typeof pickCatalog>>>(null);
  const [catalogBusy,setCatalogBusy]=useState(false);
  const catalogLock=useRef(false);
  const [layoutBusy,setLayoutBusy]=useState(false);
  const [appearanceBusy,setAppearanceBusy]=useState(false);
  const layoutLock=useRef(false);
  const appearanceLock=useRef(false);
  async function persistAppearance(next:AppearanceConfiguration){
    await saveAppearance(businessId,next);setAppearance(next);
  }
  async function quickAppearance(next:AppearanceConfiguration){
    if(appearanceLock.current)return;appearanceLock.current=true;setAppearanceBusy(true);
    try{await persistAppearance(next);}catch(e){notify(String(e),"error");}finally{appearanceLock.current=false;setAppearanceBusy(false);}
  }
  async function changeLayout(next:PosLayoutId){
    if(layoutLock.current||layout===next)return;layoutLock.current=true;setLayoutBusy(true);
    try{await savePosLayout(businessId,next);setLayout(next);}catch(e){notify(String(e),"error");}finally{layoutLock.current=false;setLayoutBusy(false);}
  }
  const [tab, setTab] = useState<Tab>("POS"),
    [category, setCategory] = useState<"All" | Category>("All"),
    [subcategory, setSubcategory] = useState("All"),
    [search, setSearch] = useState(""),
    [sort, setSort] = useState<SortOption>("name_asc"),
    [manage, setManage] = useState<Product | null>(null),
    [adjustProduct, setAdjustProduct] = useState<Product | null>(null),
    [adjustMode, setAdjustMode] = useState<"SET" | "ADD" | "DEDUCT">("ADD"),
    [adjustAmount, setAdjustAmount] = useState(""),
    [adjustReason, setAdjustReason] = useState(""),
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
  const isPortrait = height > width;
  const safe = useSafeAreaInsets();
  const isCompact = width <= 900;
  const isWide = width > 900;
  const modalCentered = true;
  const cols = isCompact ? 2 : width > 1240 ? 5 : width > 960 ? 4 : 3;
  const reload = async () => {
    await refresh();
    const [s, sl, a, cs, cats] = await Promise.all([
      getStats(businessId),
      getSales(businessId),
      getAudits(businessId),
      getCategorySales(businessId),
      getCategories(businessId),
    ]);
    setStats(s);
    setSales(sl);
    setAudit(a);
    setCategorySales(cs);
    setCategories(cats);
  };
  const {
    cart, selected, setSelected, qty, setQty, mode, setSaleMode, tender, setTender,
    checkoutOpen, checkoutSubmitting, total, remaining, calculatorPreview, calculatorPresets,
    calculatorExceedsStock, selectProduct, addLine, adjustCartLine, clearCart, removeLine,
    openCheckout, closeCheckout, submitCheckout,
  } = usePosController(businessId, reload, notify);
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
  const stockAlerts = items
    .filter((p) => p.stock_qty <= 0 || p.stock_qty <= p.low_stock_threshold)
    .sort((a, b) => a.stock_qty - b.stock_qty);
  const salesDelta =
    stats.yesterday > 0
      ? ((stats.today - stats.yesterday) / stats.yesterday) * 100
      : null;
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
        businessId,
        adjustProduct.id,
        adjustMode,
        Number(adjustAmount),
        adjustReason,
      );
      setAdjustProduct(null);
      await reload();
      notify("Stock adjustment saved to activity history.", "success");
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
      await saveProduct(businessId, {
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
      const n = await importInventoryCsv(businessId, text);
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
          ...(await getProducts(businessId)).map((p) =>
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
          ...(await getAudits(businessId)).map((a) =>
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
          ...(await getSales(businessId)).map((s) =>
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
      const uri = cache + "unipos-" + businessId.replace(/[^a-zA-Z0-9_-]/g, "_") + "-" + kind + ".csv";
      await FileSystem.writeAsStringAsync(uri, lines.join("\n"));
      if (await Sharing.isAvailableAsync())
        await Sharing.shareAsync(uri, { mimeType: "text/csv" });
    } catch (e) {
      notify(String(e), "error");
    }
  }

  async function bulkCreate(){
    try{const catalog=await pickCatalog();if(catalog)setPendingCatalog(catalog);}catch(e){notify(String(e),"error");}
  }
  async function confirmCatalog(){
    if(!pendingCatalog||catalogLock.current)return;catalogLock.current=true;setCatalogBusy(true);
    try{const n=await importNewCatalog(businessId,pendingCatalog.products);setPendingCatalog(null);try{await reload();notify(n+" products created.","success");}catch{notify("Products saved; refresh failed.","warning");}}catch(e){notify(String(e),"error");}finally{catalogLock.current=false;setCatalogBusy(false);}
  }
  const screenProps: ScreenViewModel = {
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
    selectProduct,
    adjustCartLine,
    clearCart,
    removeLine,
    openCheckout,
    name,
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
    layout, layoutBusy, changeLayout,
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
    bulkCreate,
    downloadCatalogTemplate: async () => { try { await shareCatalogTemplate(); } catch(e) { notify(String(e),"error"); } },
    categories,
    openCreate: () => setCreateOpen(true),
    importCsv,
    exportCsv,
    sortProducts,
    audit,
    auditSearch,
    setAuditSearch,
    auditType,
    setAuditType,
  };

  if (isPortrait) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 32,
          paddingVertical: 24,
        }}
      >
        <StatusBar hidden />
        <View
          style={{
            width: 112,
            height: 112,
            borderRadius: 56,
            backgroundColor: C.white,
            borderWidth: 1,
            borderColor: C.border,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
          }}
        >
          <Text style={{ fontSize: 58, fontWeight: "800", color: C.green }}>
            ↻
          </Text>
        </View>
        <Text
          style={{
            color: C.text,
            fontSize: 24,
            fontWeight: "900",
            textAlign: "center",
            marginBottom: 10,
          }}
        >
          Please rotate your device
        </Text>
        <Text
          style={{
            color: C.muted,
            fontSize: 15,
            lineHeight: 22,
            textAlign: "center",
            maxWidth: 340,
          }}
        >
          {business.profile.name} works best in landscape orientation. Turn your device
          sideways to continue.
        </Text>
      </View>
    );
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
      <StatusBar hidden={false} style={themeMode==="dark"?"light":"dark"}/>
      <View
        style={{
          backgroundColor: C.white,
          borderBottomWidth: 1,
          borderBottomColor: C.border,
          paddingHorizontal: isCompact ? 10 : 14,
          paddingVertical: isCompact ? 6 : 9,
          gap: isCompact ? 6 : 8,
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
            {businessId.startsWith("demo-")?<Text style={{color:C.warning,fontSize:12,fontWeight:"900"}}>DEMO — sample data only</Text>:null}
            {isCompact?<Text numberOfLines={1} style={{color:C.muted,fontSize:11,fontWeight:"700"}}>{business.profile.name}</Text>:null}
            <Text numberOfLines={1}
              style={{
                fontSize: isCompact ? 14 : width > 700 ? 18 : 16,
                fontWeight: "900",
                color: C.text,
              }}
            >
              {
                (
                  {
                    POS: "Point of sale",
                    Dashboard: "Dashboard",
                    Inventory: "Inventory",
                    Reports: "Reports",
                    Activity: "Activity history",
                  } as Record<Tab, string>
                )[tab]
              }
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
            {!isCompact && <View
              style={{
                paddingHorizontal: 9,
                paddingVertical: 6,
                borderRadius: 18,
                backgroundColor:
                  salesDelta === null
                    ? C.bg
                    : salesDelta >= 0
                      ? C.successBg
                      : C.redBg,
                borderWidth: 1,
                borderColor:
                  salesDelta === null
                    ? C.border
                    : salesDelta >= 0
                      ? C.success
                      : C.red,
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
                        ? C.success
                        : C.red,
                }}
              >
                {salesDelta === null
                  ? "Today " + money(stats.today || 0)
                  : (salesDelta >= 0 ? "↑ " : "↓ ") +
                    Math.abs(salesDelta).toFixed(1) +
                    "%"}{" "}
                <Text style={{ fontWeight: "600" }}>vs yesterday</Text>
              </Text>
            </View>}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Stock alerts"
              accessibilityState={{ expanded: alertsOpen }}
              onPress={() => setAlertsOpen((v) => !v)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 7,
                minHeight:44,justifyContent:"center",
                borderRadius: 18,
                backgroundColor: stockAlerts.length ? C.warningBg : C.bg,
                borderWidth: 1,
                borderColor: stockAlerts.length ? C.warning : C.border,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "900",
                  color: stockAlerts.length ? C.warning : C.muted,
                }}
              >
                ⚠ {stockAlerts.length} alerts
              </Text>
            </Pressable>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <Button label="Settings" compact secondary onPress={()=>setSettingsOpen(true)}/>
              <Button label="Appearance" compact secondary disabled={appearanceBusy} onPress={()=>setAppearanceOpen(true)}/>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  themeMode === "dark"
                    ? "Dark Mode enabled. Switch to Light Mode"
                    : "Light Mode enabled. Switch to Dark Mode"
                }
                disabled={appearanceBusy}
                onPress={() =>
                  void quickAppearance({...appearance,mode:themeMode === "dark" ? "light" : "dark"})
                }
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  minHeight:44,
                  borderRadius: 8,
                  backgroundColor: C.pale,
                  borderWidth: 1,
                  borderColor: C.border,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Text style={{ fontSize: 11, color: C.green }}>
                  {themeMode === "dark" ? "☀" : "☾"}
                </Text>
                <Text
                  style={{ fontSize: 10, fontWeight: "900", color: C.green }}
                >
                  {themeMode === "dark" ? "Light Mode" : "Dark Mode"}
                </Text>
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
                        color: p.stock_qty <= 0 ? C.red : C.warning,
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
              backgroundColor: C.sidebar,
              borderRightWidth: 0,
              borderRightColor: C.sidebar,
              paddingVertical: 12,
              paddingHorizontal: 4,
              gap: 6,
            }}
          >
            <View
              style={{
                alignItems: "center",
                paddingVertical: 6,
                borderBottomWidth: 1,
                borderBottomColor: "rgba(255,255,255,0.18)",
                marginBottom: 4,
                width: "100%",
              }}
            >
              {business.profile.logoUri?<Image source={{uri:business.profile.logoUri}} resizeMode="contain" style={{width:42,height:42,marginBottom:4}}/>:null}
              <Text numberOfLines={2}
                style={{
                  fontSize: 13,
                  fontWeight: "800",
                  letterSpacing: 0.4,
                  color: "#FFFFFF",
                  textAlign: "center",
                }}
              >
                {business.profile.name}
              </Text>
            </View>
            {tabs.map((t) => (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityState={{ selected: tab === t }}
                onPress={() => setTab(t)}
                style={{
                  width: "100%",
                  minHeight: 58,
                  paddingVertical: 9,
                  paddingHorizontal: 2,
                  borderRadius: 8,
                  backgroundColor: tab === t ? C.navActive : "transparent",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                }}
              >
                <Text
                  accessibilityElementsHidden
                  style={{
                    fontSize: 19,
                    lineHeight: 22,
                    fontWeight: "600",
                    color: tab === t ? "#FFFFFF" : "rgba(255,255,255,0.75)",
                    textAlign: "center",
                  }}
                >
                  {tabIcons[t]}
                </Text>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: "600",
                    color: tab === t ? "#FFFFFF" : "rgba(255,255,255,0.75)",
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

          {tab === "Activity" && <AuditScreen screenProps={screenProps} />}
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
                borderBottomColor: C.border,
              }}
            >
              <Text
                style={{
                  fontSize: width < 390 ? 9 : 11,
                  fontWeight: "800",
                  color: tab === t ? C.greenMid : C.muted,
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
        <KeyboardAvoidingView
          style={{
            flex: 1,
            justifyContent: modalCentered ? "center" : "flex-end",
            paddingHorizontal: modalCentered ? 18 : 0,
            paddingVertical: modalCentered ? 18 : 0,
            backgroundColor: "#0007",
          }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          keyboardVerticalOffset={safe.top}
        >
          <View
            style={{
              backgroundColor: C.white,
              width: "100%",
              maxWidth: 560,
              maxHeight: "100%",
              alignSelf: "center",
              borderTopLeftRadius: C.radiusModal,
              borderTopRightRadius: C.radiusModal,
              borderBottomLeftRadius: modalCentered ? C.radiusModal : 0,
              borderBottomRightRadius: modalCentered ? C.radiusModal : 0,
              overflow: "hidden",
            }}
          >
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ padding: 20, gap: 12 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={
                Platform.OS === "ios" ? "interactive" : "on-drag"
              }
              showsVerticalScrollIndicator={false}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text
                  style={{ fontSize: 15, fontWeight: "900", color: C.text }}
                >
                  {selected?.name}
                </Text>
                <Pressable onPress={() => setSelected(null)} hitSlop={10}>
                  <Text style={{ fontSize: 20, color: C.muted }}>×</Text>
                </Pressable>
              </View>
              <Text style={{ fontSize: 11, color: C.muted }}>
                Price per Kilo: {money(selected?.price_per_kg || 0)}/kg | Sack (
                {selected?.sack_kg || 0}kg): {money(selected?.sack_price || 0)}
              </Text>
              <Text
                style={{ fontSize: 11, fontWeight: "700", color: C.greenMid }}
              >
                Available Stock:{" "}
                {selected ? remaining(selected).toFixed(2) : "0"} kg
              </Text>
              <View style={{ flexDirection: "row", gap: 7 }}>
                {template.saleModes.map((m) => (
                  <View key={m} style={{ flex: 1 }}>
                    <Button
                      label={
                        m === "KILO"
                          ? "By Kilo (kg)"
                          : m === "SACK"
                            ? "By Sack"
                            : "By Peso (₱)"
                      }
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
                <Text
                  style={{ fontSize: 11, fontWeight: "700", color: C.muted }}
                >
                  {mode === "KILO"
                    ? "Type Quantity Directly (kg):"
                    : mode === "SACK"
                      ? "Type Number of Sacks Directly:"
                      : "Type Peso Amount Directly (₱):"}
                </Text>
                <Input
                  value={qty}
                  onChangeText={(v) =>
                    setQty(
                      v.replace(/[^0-9.]/g, "").replace(/^0+(?=\d)/, "") || "0",
                    )
                  }
                  keyboardType="decimal-pad"
                  autoFocus
                  onSubmitEditing={addLine}
                  placeholder="Type number or use keypad..."
                />
              </View>
              {calculatorPreview && (
                <View
                  style={{
                    padding: 9,
                    borderRadius: 10,
                    borderWidth: 2,
                    borderColor: calculatorExceedsStock ? C.red : C.greenMid,
                    backgroundColor: C.bg,
                    alignItems: "center",
                    gap: 3,
                  }}
                >
                  <Text
                    style={{ fontSize: 23, fontWeight: "900", color: C.text }}
                  >
                    {mode === "PESO"
                      ? money(Number(qty) || 0)
                      : mode === "KILO"
                        ? (Number(qty) || 0) + " kg"
                        : (Number(qty) || 0) + " sack(s)"}
                  </Text>
                  <Text
                    style={{ fontSize: 12, color: C.muted, fontWeight: "600" }}
                  >
                    {calculatorPreview.quantityKg.toFixed(3)} kg →{" "}
                    {money(calculatorPreview.lineTotal)}
                  </Text>
                </View>
              )}
              {calculatorExceedsStock && (
                <Text
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    backgroundColor: C.redBg,
                    color: C.red,
                    fontSize: 11,
                    fontWeight: "800",
                    textAlign: "center",
                  }}
                >
                  Error: {calculatorPreview?.quantityKg.toFixed(3)} kg exceeds
                  available stock ({remaining(selected!).toFixed(2)} kg)!
                </Text>
              )}
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: 5,
                }}
              >
                {calculatorPresets.map((v) => (
                  <Button
                    key={v}
                    label={v}
                    compact
                    secondary
                    onPress={() => setQty(v)}
                  />
                ))}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[
                  "7",
                  "8",
                  "9",
                  "4",
                  "5",
                  "6",
                  "1",
                  "2",
                  "3",
                  ".",
                  "0",
                  "⌫",
                ].map((v) => (
                  <View key={v} style={{ width: "31%" }}>
                    <Button
                      label={v}
                      secondary
                      onPress={() =>
                        setQty((old) =>
                          v === "⌫"
                            ? old.slice(0, -1) || "0"
                            : old === "0" && v !== "."
                              ? v
                              : old + v,
                        )
                      }
                    />
                  </View>
                ))}
                <View style={{ width: "100%" }}>
                  <Button
                    label="Clear Calculator"
                    secondary
                    onPress={() => setQty("0")}
                  />
                </View>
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
                  <Button
                    label="Add to Order"
                    disabled={
                      !calculatorPreview ||
                      calculatorPreview.lineTotal <= 0 ||
                      calculatorExceedsStock
                    }
                    onPress={addLine}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
              borderWidth: 1,
              borderColor: C.border,
              borderTopLeftRadius: C.radiusModal,
              borderTopRightRadius: C.radiusModal,
              borderBottomLeftRadius: modalCentered ? C.radiusModal : 0,
              borderBottomRightRadius: modalCentered ? C.radiusModal : 0,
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
                <Text
                  style={{ color: C.text, fontSize: 11, fontWeight: "700" }}
                >
                  Product name
                </Text>
                <Input value={name} onChangeText={setName} />
              </View>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text
                  style={{ color: C.text, fontSize: 11, fontWeight: "700" }}
                >
                  Price per kilo (₱)
                </Text>
                <Input
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text
                  style={{ color: C.text, fontSize: 11, fontWeight: "700" }}
                >
                  Price per sack (₱)
                </Text>
                <Input
                  value={sackPrice}
                  onChangeText={setSackPrice}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ width: "48%", flexGrow: 1, gap: 5 }}>
                <Text
                  style={{ color: C.text, fontSize: 11, fontWeight: "700" }}
                >
                  Stock quantity (kg)
                </Text>
                <Input
                  value={stock}
                  onChangeText={setStock}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <View
              style={{
                padding: 10,
                borderRadius: C.radiusControl,
                borderWidth: 1,
                borderColor: C.border,
                backgroundColor: C.surfaceAlt,
                gap: 9,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "900", color: C.text }}>
                Product image preview
              </Text>
              <View
                style={{
                  width: "100%",
                  height: Math.min(210, Math.max(150, width * 0.34)),
                  borderRadius: C.radiusImage,
                  borderWidth: 1,
                  borderColor: C.border,
                  backgroundColor: C.bg,
                  overflow: "hidden",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {image ? (
                  <Image
                    source={{ uri: image }}
                    resizeMode="contain"
                    style={{ width: "100%", height: "100%" }}
                  />
                ) : (
                  <Text style={{ fontSize: 12, color: C.muted }}>
                    No image selected
                  </Text>
                )}
              </View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <View style={{ flex: 1 }}>
                  <Button
                    label="Choose image"
                    compact
                    secondary
                    onPress={chooseImage}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Clear image"
                    compact
                    secondary
                    disabled={!image}
                    onPress={() => setImage(null)}
                  />
                </View>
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
              borderTopLeftRadius: C.radiusModal,
              borderTopRightRadius: C.radiusModal,
              borderBottomLeftRadius: modalCentered ? C.radiusModal : 0,
              borderBottomRightRadius: modalCentered ? C.radiusModal : 0,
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
              {(
                [
                  ["SET", "Set Exact Stock"],
                  ["ADD", "+ Add Restock"],
                  ["DEDUCT", "− Deduct / Spoilage"],
                ] as const
              ).map(([value, label]) => (
                <View key={value} style={{ flex: 1 }}>
                  <Button
                    label={label}
                    compact
                    secondary={adjustMode !== value}
                    onPress={() => {
                      setAdjustMode(value);
                      setAdjustAmount(
                        value === "SET"
                          ? String(adjustProduct?.stock_qty ?? 0)
                          : value === "ADD"
                            ? String(adjustProduct?.sack_kg ?? 0)
                            : "5",
                      );
                    }}
                  />
                </View>
              ))}
            </View>
            <Text style={{ color: C.text, fontSize: 11, fontWeight: "700" }}>
              {adjustMode === "SET"
                ? "Set New Exact Stock Quantity (kg)"
                : adjustMode === "ADD"
                  ? "Quantity to Add / Restock (kg)"
                  : "Quantity to Deduct / Remove (kg)"}
            </Text>
            <Input
              value={adjustAmount}
              onChangeText={(v) => setAdjustAmount(v.replace(/[^0-9.]/g, ""))}
              keyboardType="decimal-pad"
              placeholder="0.00"
            />
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: 5,
              }}
            >
              {(adjustMode === "SET"
                ? ["0", "25", "50", "100", "150"]
                : adjustMode === "ADD"
                  ? ["10", "20", "25", "50", "100"]
                  : ["1", "5", "10", "25"]
              ).map((v) => (
                <Button
                  key={v}
                  label={
                    (adjustMode === "ADD"
                      ? "+"
                      : adjustMode === "DEDUCT"
                        ? "−"
                        : "") +
                    v +
                    " kg"
                  }
                  compact
                  secondary
                  onPress={() => setAdjustAmount(v)}
                />
              ))}
            </View>
            <View
              style={{
                padding: 9,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: C.greenMid,
                backgroundColor: C.bg,
                gap: 3,
              }}
            >
              <Text style={{ fontSize: 10, color: C.muted, fontWeight: "700" }}>
                BEFORE → AFTER STOCK
              </Text>
              <Text style={{ fontSize: 14, fontWeight: "900", color: C.text }}>
                {(adjustProduct?.stock_qty || 0).toFixed(2)} kg →{" "}
                {(adjustMode === "SET"
                  ? Number(adjustAmount)
                  : adjustMode === "ADD"
                    ? (adjustProduct?.stock_qty || 0) + Number(adjustAmount)
                    : (adjustProduct?.stock_qty || 0) - Number(adjustAmount)
                ).toFixed(2)}{" "}
                kg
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
        onRequestClose={closeCheckout}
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
              backgroundColor: C.white,
              width: "100%",
              maxWidth: 560,
              maxHeight: "94%",
              alignSelf: "center",
              borderTopLeftRadius: C.radiusModal,
              borderTopRightRadius: C.radiusModal,
              borderBottomLeftRadius: modalCentered ? C.radiusModal : 0,
              borderBottomRightRadius: modalCentered ? C.radiusModal : 0,
              overflow: "hidden",
            }}
            contentContainerStyle={{ padding: 20, gap: 12 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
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
                  onPress={closeCheckout}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={
                    checkoutSubmitting ? "Processing sale…" : "Complete sale"
                  }
                  disabled={checkoutSubmitting}
                  onPress={submitCheckout}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <ProductCreateModal visible={createOpen} categories={categories} onClose={() => setCreateOpen(false)}
        onCreateCategory={async (name) => { const value = await createCategory(businessId,name); setCategories(await getCategories(businessId)); return value; }}
        onSave={async (product) => { await createProduct(businessId,product); setCreateOpen(false); try { await reload(); notify("Product created.","success"); } catch { notify("Product saved; refresh failed. Reopen the app.","warning"); } }}
      />
      <SettingsModal visible={settingsOpen} profile={business.profile} canRestore={!cart.length&&!checkoutSubmitting&&!checkoutOpen&&!selected&&!manage&&!adjustProduct&&!catalogBusy&&!layoutBusy&&!appearanceBusy} onClose={()=>setSettingsOpen(false)} onProfileSaved={refreshProfile} onRestored={restart}/>
      <Modal visible={!!pendingCatalog} transparent animationType="fade" onRequestClose={()=>{if(!catalogBusy)setPendingCatalog(null);}}>
        <View style={{flex:1,justifyContent:"center",padding:16,backgroundColor:"#0007"}}><ScrollView style={{width:"100%",maxWidth:650,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:16,gap:10}}>
          <Text style={{fontSize:18,fontWeight:"900",color:C.text}}>Review bulk product import</Text>
          <Text style={{color:C.muted}}>{pendingCatalog?.name} · {pendingCatalog?.products.length} validated products. Existing products will not be overwritten.</Text>
          {pendingCatalog?.products.slice(0,20).map(p=><Text key={p.sku} style={{color:C.text}}>{p.sku} · {p.name} · {p.stock_qty} kg · {money(p.price_per_kg)}/kg</Text>)}
          <Button label={catalogBusy?"Importing…":"Confirm import"} disabled={catalogBusy} onPress={()=>void confirmCatalog()}/>
          <Button label="Cancel" secondary disabled={catalogBusy} onPress={()=>setPendingCatalog(null)}/>
        </ScrollView></View>
      </Modal>
      <AppearanceModal visible={appearanceOpen} onClose={()=>setAppearanceOpen(false)} onSave={persistAppearance}/>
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
