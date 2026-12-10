import React, { createContext, useContext, useEffect, useState } from "react";
import type { Product } from "@/types";
import { getDb } from "@/db/database";
import { getProducts } from "@/db/repository";
type Value = {
  items: Product[];
  loading: boolean;
  refresh: () => Promise<void>;
};
const Ctx = createContext<Value | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const refresh = async () => setItems(await getProducts());
  useEffect(() => {
    getDb()
      .then(getProducts)
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);
  return (
    <Ctx.Provider value={{ items, loading, refresh }}>{children}</Ctx.Provider>
  );
}
export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw Error("AppProvider missing");
  return v;
}
