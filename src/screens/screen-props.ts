import type {
  Product,
  CartLine,
  SortOption,
  Category,
  Sale,
  AuditEntry,
} from "@/types";
import type { ThemeColors } from "@/context/theme";

export type Setter<T> = (value: T | ((current: T) => T)) => void;

export interface ScreenViewModel {
  items: Product[];
  businessId:string;
  C: ThemeColors;
  category: "All" | Category;
  setCategory: Setter<"All" | Category>;
  subcategory: string;
  setSubcategory: Setter<string>;
  search: string;
  setSearch: Setter<string>;
  sort: SortOption;
  setSort: Setter<SortOption>;
  cart: CartLine[];
  clearCart: () => void;
  removeLine: (line: CartLine) => void;
  undoName:string|null;
  undoRemoved:()=>void;
  selectProduct: (product: Product) => import("@/features/pos/barcode-lookup").ProductSelectionResult;
  scanDisabled:boolean;
  adjustCartLine: (line: CartLine, direction: "increase" | "decrease") => void;
  openCheckout: () => void;
  name: string;
  width: number;
  height: number;
  isWide: boolean;
  isCompact: boolean;
  cols: number;
  layout: import("@/layouts/types").PosLayoutId;
  layoutBusy: boolean;
  changeLayout: (layout:import("@/layouts/types").PosLayoutId)=>Promise<void>;
  subcategories: string[];
  filtered: Product[];
  total: number;
  money: (amount: number) => string;
  sorts: { label: string; value: SortOption }[];
  setTab: Setter<"POS" | "Dashboard" | "Inventory" | "Reports" | "Activity">;
  stock: string;
  stats: {
    today: number;
    count: number;
    yesterday: number;
    month: number;
    previousMonth: number;
    sealed: number;
    low: number;
    inventoryCount: number;
  };
  sales: Sale[];
  categorySales: { category: string; total: number }[];
  stockAlerts: Product[];
  price: string;
  image: string | null;
  invSearch: string;
  setInvSearch: Setter<string>;
  invStatus: "ALL" | "OUT" | "LOW" | "HEALTHY";
  setInvStatus: Setter<"ALL" | "OUT" | "LOW" | "HEALTHY">;
  openManage: (product: Product) => void;
  categories: string[];
  openCreate: () => void;
  bulkCreate: () => Promise<void>;
  downloadCatalogTemplate: () => Promise<void>;
  importCsv: () => Promise<void>;
  exportCsv: (kind: "inventory" | "audit" | "sales") => Promise<void>;
  sortProducts: typeof import("@/utils/sort").sortProducts;
  audit: AuditEntry[];
  auditSearch: string;
  setAuditSearch: Setter<string>;
  auditType: string;
  setAuditType: Setter<string>;
}
