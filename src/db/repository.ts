import {assertLegacyEngine,readLegacyPending,prepareLegacyPending,resolveLegacyPending,type LegacyPending} from "./legacy-checkout-recovery";
import { parseCsv } from "@/utils/csv";
import { getDb } from "./database";
import { assertActiveBusiness } from "./business-scope";
import { serializeWrite } from "./write-queue";
import { validateAgriVetProduct, type NewProduct } from "../templates/agrivet-product";
import type { Product, CartLine, AuditEntry, Sale } from "@/types";

const kg = (n: number) => n.toFixed(2) + " kg";
const cash = (n: number) => "₱" + n.toFixed(2);
const validNonNegative = (n: number) => Number.isFinite(n) && n >= 0;

export async function getProducts(businessId: string) {
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  return d.getAllAsync<Product>(
    "SELECT * FROM products WHERE business_id=? ORDER BY name COLLATE NOCASE",
    [businessId],
  );
}
export async function getAudits(businessId: string) {
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  return d.getAllAsync<AuditEntry>(
    "SELECT * FROM audit_logs WHERE business_id=? ORDER BY timestamp DESC,id DESC",
    [businessId],
  );
}
export async function getSales(businessId: string,limit?:number) {
  if(limit!==undefined&&(!Number.isSafeInteger(limit)||limit<1||limit>30))throw Error("Invalid sales preview limit.");
  const d = await getDb();
  await assertActiveBusiness(d,businessId);
  const source=limit===undefined?"SELECT * FROM sales WHERE business_id=?":"SELECT * FROM sales WHERE business_id=? ORDER BY created_at DESC,id DESC LIMIT ?";
  return d.getAllAsync<Sale>(
    "SELECT s.*,COUNT(i.id) item_count,GROUP_CONCAT(i.product_name, ', ') items_summary FROM ("+source+") s LEFT JOIN sale_items i ON i.sale_id=s.id AND i.business_id=s.business_id GROUP BY s.id ORDER BY s.created_at DESC,s.id DESC",
    limit===undefined?[businessId]:[businessId,limit],
  );
}

export async function saveProduct(businessId: string, p: Product) {
  if (
    !p.name.trim() ||
    !validNonNegative(p.stock_qty) ||
    !validNonNegative(p.price_per_kg) ||
    !validNonNegative(p.sack_price) ||
    !Number.isFinite(p.sack_kg) ||
    p.sack_kg <= 0 ||
    !validNonNegative(p.low_stock_threshold) ||
    ![0, 1].includes(p.allow_peso_sale)
  )
    throw Error(
      "Enter a name and valid non-negative stock and prices, plus a valid sack size.",
    );
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  await serializeWrite(() => d.withTransactionAsync(async () => {
    const old = await d.getFirstAsync<Product>(
      "SELECT * FROM products WHERE id=? AND business_id=?",
      [p.id, businessId],
    );
    if (!old) throw Error("Product not found.");
    const duplicate = await d.getFirstAsync<{ id: number }>(
      "SELECT id FROM products WHERE name=? COLLATE NOCASE AND id<>? AND business_id=?",
      [p.name.trim(), p.id, businessId],
    );
    if (duplicate) throw Error("Another product already uses this name.");
    await d.runAsync(
      "UPDATE products SET name=?,price_per_kg=?,sack_kg=?,sack_price=?,allow_peso_sale=?,stock_qty=?,low_stock_threshold=?,image_uri=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND business_id=?",
      [
        p.name.trim(),
        p.price_per_kg,
        p.sack_kg,
        p.sack_price,
        p.allow_peso_sale ? 1 : 0,
        p.stock_qty,
        p.low_stock_threshold,
        p.image_uri,
        p.id,
        businessId,
        ],
    );
    if (old.stock_qty !== p.stock_qty)
      await d.runAsync(
        "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?)",
        [
          businessId,
          "STOCK_UPDATE",
          p.id,
          p.name,
          kg(old.stock_qty),
          kg(p.stock_qty),
          (p.stock_qty - old.stock_qty >= 0 ? "+" : "") +
            (p.stock_qty - old.stock_qty).toFixed(2) +
            " kg",
          "Manual inventory adjustment",
        ],
      );
    if (
      old.price_per_kg !== p.price_per_kg ||
      old.sack_price !== p.sack_price ||
      old.sack_kg !== p.sack_kg
    )
      await d.runAsync(
        "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?,?)",
        [
          businessId,
          "PRICE_UPDATE",
          p.id,
          p.name,
          cash(old.price_per_kg) + " / kg; " + cash(old.sack_price) + " / sack",
          cash(p.price_per_kg) + " / kg; " + cash(p.sack_price) + " / sack",
          "Product pricing updated",
        ],
      );
    if (
      old.name !== p.name.trim() ||
      old.image_uri !== p.image_uri ||
      old.sack_kg !== p.sack_kg ||
      old.allow_peso_sale !== (p.allow_peso_sale ? 1 : 0) ||
      old.low_stock_threshold !== p.low_stock_threshold
    )
      await d.runAsync(
        "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?,?)",
        [
          businessId,
          "PRODUCT_EDIT",
          p.id,
          p.name,
          old.name,
          p.name.trim(),
          "Product details updated",
        ],
      );
  }));
}

export const loadLegacyPending=(id:string)=>serializeWrite(async()=>readLegacyPending(await getDb(),id));
export const prepareLegacyCheckout=(id:string,p:LegacyPending)=>serializeWrite(async()=>prepareLegacyPending(await getDb(),id,p));
export const resolveLegacyCheckout=(id:string,requestId:string,cancel=false)=>serializeWrite(async()=>resolveLegacyPending(await getDb(),id,requestId,cancel));
export const newLegacyRequestId=()=>serializeWrite(async()=>{const d=await getDb();const row=await d.getFirstAsync<{id:string}>("SELECT lower(hex(randomblob(16))) id");if(!row)throw Error("Cannot create request.");return row.id;});
export async function completeSale(businessId: string, lines: CartLine[], tender: number, requestId?:string) {
  if (!lines.length) throw Error("Order is empty.");
  const total = lines.reduce((a,l)=>a+Math.round(l.lineTotal*100),0)/100;
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(tender))
    throw Error("Order total and tender must be valid amounts.");
  const amountTendered = Number(tender.toFixed(2));
  if (amountTendered < total)
    throw Error("Tendered amount must cover the valid order total.");
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  let invoice = "";
  await serializeWrite(() => d.withTransactionAsync(async () => {
    await assertLegacyEngine(d,businessId);
    const pending=await readLegacyPending(d,businessId);
    if(requestId){
      const payload=JSON.stringify({requestId,lines,tender});
      const saved=await d.getFirstAsync<{invoice:string;request_json:string}>("SELECT invoice,request_json FROM legacy_checkout_receipts WHERE business_id=? AND request_id=?",[businessId,requestId]);
      if(saved){if(saved.request_json!==payload)throw Error("Checkout request changed.");invoice=saved.invoice;return;}
      if(!pending||JSON.stringify(pending)!==payload)throw Error("Checkout must be prepared first.");
    }else if(pending)throw Error("Resolve the existing checkout first.");
    let stamp=Date.now();
    while(await d.getFirstAsync("SELECT id FROM sales WHERE invoice_no=?",["AV-"+stamp]))stamp++;
    invoice="AV-"+stamp;
    const requestedByProduct = new Map<number, number>();
    for (const l of lines) {
      if (
        !Number.isFinite(l.quantityKg) ||
        l.quantityKg <= 0 ||
        !Number.isFinite(l.unitPrice) ||
        l.unitPrice <= 0 ||
        !Number.isFinite(l.lineTotal) ||
        l.lineTotal <= 0 ||
        !["KILO", "SACK", "PESO"].includes(l.saleMode)
      )
        throw Error("Invalid sale line for " + l.product.name);
      if (
        l.saleMode === "KILO" &&
        Math.abs(l.quantityKg * l.unitPrice - l.lineTotal) > 0.02
      )
        throw Error("Invalid kilo sale total for " + l.product.name);
      if (
        l.saleMode === "PESO" &&
        Math.abs(l.quantityKg * l.unitPrice - l.lineTotal) >
          Math.max(0.02, l.product.price_per_kg * 0.0005 + 0.01)
      )
        throw Error("Invalid peso sale total for " + l.product.name);
      if (
        l.saleMode === "SACK" &&
        (!Number.isFinite(l.product.sack_kg) ||
          l.product.sack_kg <= 0 ||
          Math.abs(
            (l.quantityKg / l.product.sack_kg) * l.unitPrice - l.lineTotal,
          ) > 0.02)
      )
        throw Error("Invalid sack sale total for " + l.product.name);
      requestedByProduct.set(
        l.product.id,
        (requestedByProduct.get(l.product.id) || 0) + l.quantityKg,
      );
    }
    for (const [productId, requestedKg] of requestedByProduct) {
      const p = await d.getFirstAsync<Product>(
        "SELECT * FROM products WHERE id=? AND business_id=?",
        [productId, businessId],
      );
      if (!p || p.stock_qty + 1e-8 < requestedKg)
        throw Error("Insufficient stock for " + (p?.name || "product"));
      for(const line of lines.filter(l=>l.product.id===productId)){
        const expected=line.saleMode==="SACK"?p.sack_price:p.price_per_kg;
        if(line.unitPrice!==expected||(line.saleMode==="SACK"&&line.product.sack_kg!==p.sack_kg)||(line.saleMode==="PESO"&&!p.allow_peso_sale))throw Error("Product pricing or selling options changed for "+p.name+". Remove and re-add the product.");
      }
    }
    const sale = await d.runAsync(
      "INSERT INTO sales(business_id,invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES(?,?,?,?,?,?)",
      [businessId, invoice, total, total, amountTendered, Number((amountTendered - total).toFixed(2))],
    );
    for (const l of lines) {
      const p = await d.getFirstAsync<Product>(
        "SELECT * FROM products WHERE id=? AND business_id=?",
        [l.product.id, businessId],
      );
      const after = Math.max(0,(p?.stock_qty || 0) - l.quantityKg);
      await d.runAsync(
        "INSERT INTO sale_items(business_id,sale_id,product_id,product_name,category,sale_mode,quantity_kg,unit_price,line_total) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          businessId,
          sale.lastInsertRowId,
          l.product.id,
          l.product.name,
          l.product.category,
          l.saleMode,
          l.quantityKg,
          l.unitPrice,
          l.lineTotal,
        ],
      );
      await d.runAsync(
        "UPDATE products SET stock_qty=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND business_id=?",
        [after, l.product.id, businessId],
      );
      await d.runAsync(
        "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,reference_no,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?,?)",
        [
          businessId,
          "SALE",
          l.product.id,
          l.product.name,
          invoice,
          kg(p?.stock_qty || 0),
          kg(after),
          "-" + l.quantityKg.toFixed(2) + " kg",
          "POS checkout " + invoice + " · " + cash(l.lineTotal),
        ],
      );
    }
    if(requestId)await d.runAsync("INSERT INTO legacy_checkout_receipts(business_id,request_id,invoice,request_json) VALUES(?,?,?,?)",[businessId,requestId,invoice,JSON.stringify({requestId,lines,tender})]);
  }));
  return invoice;
}

export async function getCategorySales(businessId: string) {
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  return d.getAllAsync<{ category: string; total: number }>(
    "SELECT COALESCE(NULLIF(i.category,''),p.category) category,SUM(i.line_total) total FROM sale_items i JOIN products p ON p.id=i.product_id AND p.business_id=i.business_id JOIN sales s ON s.id=i.sale_id AND s.business_id=i.business_id WHERE i.business_id=? AND date(s.created_at,'localtime')=date('now','localtime') GROUP BY COALESCE(NULLIF(i.category,''),p.category) ORDER BY total DESC",
    [businessId],
  );
}
export async function getStats(businessId: string) {
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  const t = await d.getFirstAsync<any>(
    "SELECT COALESCE(SUM(total_amount),0) total,COUNT(*) count FROM sales WHERE business_id=? AND date(created_at,'localtime')=date('now','localtime')",
    [businessId],
  );
  const y = await d.getFirstAsync<any>(
    "SELECT COALESCE(SUM(total_amount),0) total FROM sales WHERE business_id=? AND date(created_at,'localtime')=date('now','localtime','-1 day')",
    [businessId],
  );
  const month = await d.getFirstAsync<any>(
    "SELECT COALESCE(SUM(total_amount),0) total FROM sales WHERE business_id=? AND strftime('%Y-%m',created_at,'localtime')=strftime('%Y-%m','now','localtime')",
    [businessId],
  );
  const previousMonth = await d.getFirstAsync<any>(
    "SELECT COALESCE(SUM(total_amount),0) total FROM sales WHERE business_id=? AND strftime('%Y-%m',created_at,'localtime')=strftime('%Y-%m',date('now','localtime','start of month','-1 day'))",
    [businessId],
  );
  const s = await d.getFirstAsync<any>(
    "SELECT SUM(stock_qty<=0) sealed,SUM(stock_qty>0 AND stock_qty<=low_stock_threshold) low,COUNT(*) total FROM products WHERE business_id=?",
    [businessId],
  );
  return {
    today: t?.total || 0,
    count: t?.count || 0,
    yesterday: y?.total || 0,
    month: month?.total || 0,
    previousMonth: previousMonth?.total || 0,
    sealed: s?.sealed || 0,
    low: s?.low || 0,
    inventoryCount: s?.total || 0,
  };
}

export async function importInventoryCsv(businessId: string, text: string) {
  const rows = parseCsv(text);
  if (rows.length < 2) throw Error("CSV has no data rows.");
  const h = rows[0].map((x) => x.trim().toLowerCase().replace(/\s+/g, "_"));
  const index = (...names: string[]) => h.findIndex((x) => names.includes(x));
  const skuI = index("sku", "product_sku"),
    nameI = index("name", "product", "item"),
    categoryI = index("category"),
    subI = index("subcategory", "sub_category");
  const stockI = index(
      "stock_qty",
      "stock",
      "quantity",
      "qty",
      "kg",
      "stock_base",
    ),
    priceI = index("price_per_kg", "price", "kilo_or_unit_price");
  const sackKgI = index("sack_kg", "sack_size_kg"),
    sackPriceI = index("sack_price", "price_per_sack");
  const lowI = index(
      "low_threshold",
      "low_stock_threshold",
      "low_threshold_base",
    ),
    allowI = index("allow_peso_sale", "allow_scoop"),
    batchI = index("batch", "batch_number"),
    expiryI = index("expiry", "expiry_date");
  if ((skuI < 0 && nameI < 0) || stockI < 0)
    throw Error(
      "CSV needs a SKU or product name column, plus stock_base/stock_qty.",
    );
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  let updated = 0,
    skipped = 0;
  await serializeWrite(() => d.withTransactionAsync(async () => {
    for (const [rowIndex, r] of rows.slice(1).entries()) {
      const sku = skuI >= 0 ? r[skuI]?.trim() : "";
      const name = nameI >= 0 ? r[nameI]?.trim() : "";
      if (!sku && !name) {
        skipped++;
        continue;
      }
      if (!r[stockI]?.trim())
        throw Error(
          "Missing stock quantity on CSV row " + (rowIndex + 2) + ".",
        );
      const stock = Number(r[stockI]);
      const price = priceI >= 0 && r[priceI]?.trim() ? Number(r[priceI]) : null;
      const sackKg =
        sackKgI >= 0 && r[sackKgI]?.trim() ? Number(r[sackKgI]) : null;
      const sackPrice =
        sackPriceI >= 0 && r[sackPriceI]?.trim() ? Number(r[sackPriceI]) : null;
      const low = lowI >= 0 && r[lowI]?.trim() ? Number(r[lowI]) : null;
      const batch = batchI >= 0 && r[batchI]?.trim() ? r[batchI].trim() : null;
      const expiry =
        expiryI >= 0 && r[expiryI]?.trim() ? r[expiryI].trim() : null;
      const allowText =
        allowI >= 0 && r[allowI]?.trim() ? r[allowI].trim() : null;
      if (allowText !== null && !/^(true|false|1|0|yes|no)$/i.test(allowText))
        throw Error(
          "Invalid Peso-sale flag on CSV row " + (rowIndex + 2) + ".",
        );
      const allow =
        allowText === null ? null : /^(true|1|yes)$/i.test(allowText) ? 1 : 0;
      if (
        !validNonNegative(stock) ||
        (price !== null && !validNonNegative(price)) ||
        (sackKg !== null && (!Number.isFinite(sackKg) || sackKg <= 0)) ||
        (sackPrice !== null && !validNonNegative(sackPrice)) ||
        (low !== null && !validNonNegative(low))
      )
        throw Error("Invalid numeric value on CSV row " + (rowIndex + 2) + ".");
      let p = sku
        ? await d.getFirstAsync<Product>(
            "SELECT * FROM products WHERE sku=? COLLATE NOCASE AND business_id=?",
            [sku, businessId],
          )
        : null;
      if (!p && name)
        p = await d.getFirstAsync<Product>(
          "SELECT * FROM products WHERE name=? COLLATE NOCASE AND business_id=?",
          [name, businessId],
        );
      if (!p) {
        skipped++;
        continue;
      }
      const nextSku = sku || p.sku;
      if (nextSku !== p.sku) {
        const duplicateSku = await d.getFirstAsync<{ id: number }>(
          "SELECT id FROM products WHERE sku=? COLLATE NOCASE AND id<>? AND business_id=?",
          [nextSku, p.id, businessId],
        );
        if (duplicateSku)
          throw Error("Duplicate SKU on CSV row " + (rowIndex + 2) + ".");
      }
      const nextName = name || p.name;
      const nextCategory =
        categoryI >= 0 && r[categoryI]?.trim()
          ? r[categoryI].trim()
          : p.category;
      if (!(await d.getFirstAsync<{ name: string }>("SELECT name FROM business_categories WHERE business_id=? AND name=? COLLATE NOCASE", [businessId, nextCategory])))
        throw Error("Unknown category on CSV row " + (rowIndex + 2) + ".");
      if (
        expiry !== null &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) ||
          new Date(expiry + "T00:00:00Z").toISOString().slice(0, 10) !== expiry)
      )
        throw Error(
          "Expiry must be a valid YYYY-MM-DD date on CSV row " +
            (rowIndex + 2) +
            ".",
        );
      const nextSub =
        subI >= 0 && r[subI]?.trim() ? r[subI].trim() : p.subcategory;
      if (nextName !== p.name) {
        const duplicate = await d.getFirstAsync<{ id: number }>(
          "SELECT id FROM products WHERE name=? COLLATE NOCASE AND id<>? AND business_id=?",
          [nextName, p.id, businessId],
        );
        if (duplicate)
          throw Error(
            "Duplicate product name on CSV row " + (rowIndex + 2) + ".",
          );
      }
      const nextPrice = price ?? p.price_per_kg;
      const nextSackKg = sackKg ?? p.sack_kg;
      const nextSackPrice =
        sackPrice ??
        (price !== null || sackKg !== null
          ? nextPrice * nextSackKg
          : p.sack_price);
      await d.runAsync(
        "UPDATE products SET sku=?,name=?,category=?,subcategory=?,stock_qty=?,price_per_kg=?,sack_kg=?,sack_price=?,allow_peso_sale=?,low_stock_threshold=?,batch_number=?,expiry_date=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND business_id=?",
        [
          nextSku,
          nextName,
          nextCategory,
          nextSub,
          stock,
          nextPrice,
          nextSackKg,
          nextSackPrice,
          allow ?? p.allow_peso_sale,
          low ?? p.low_stock_threshold,
          batch ?? p.batch_number,
          expiry ?? p.expiry_date,
          p.id,
          businessId,
          ],
      );
      if (stock !== p.stock_qty)
        await d.runAsync(
          "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?)",
          [
            businessId,
            "CSV_IMPORT",
            p.id,
            nextName,
            kg(p.stock_qty),
            kg(stock),
            (stock - p.stock_qty >= 0 ? "+" : "") +
              (stock - p.stock_qty).toFixed(2) +
              " kg",
            "Inventory CSV import",
          ],
        );
      if (nextPrice !== p.price_per_kg || nextSackPrice !== p.sack_price)
        await d.runAsync(
          "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?,?)",
          [
            businessId,
            "PRICE_UPDATE",
            p.id,
            nextName,
            cash(p.price_per_kg) + " / kg; " + cash(p.sack_price) + " / sack",
            cash(nextPrice) + " / kg; " + cash(nextSackPrice) + " / sack",
            "Pricing updated through inventory CSV import",
          ],
        );
      if (
        nextSku !== p.sku ||
        nextName !== p.name ||
        nextCategory !== p.category ||
        nextSub !== p.subcategory ||
        nextSackKg !== p.sack_kg ||
        (allow !== null && allow !== p.allow_peso_sale) ||
        (low !== null && low !== p.low_stock_threshold) ||
        (batch !== null && batch !== p.batch_number) ||
        (expiry !== null && expiry !== p.expiry_date)
      )
        await d.runAsync(
          "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?,?)",
          [
            businessId,
            "PRODUCT_EDIT",
            p.id,
            nextName,
            p.sku + " · " + p.name,
            nextSku + " · " + nextName,
            "Product details updated through inventory CSV import",
          ],
        );
      updated++;
    }
    await d.runAsync(
      "INSERT INTO audit_logs(business_id,action_type,product_name,details) VALUES(?,?,?,?)",
      [
        businessId,
        "CSV_IMPORT",
        "Inventory CSV",
        "Updated " +
          updated +
          " products; skipped " +
          skipped +
          " unmatched or blank rows.",
      ],
    );
  }));
  return updated;
}

export async function adjustStock(
  businessId: string,
  productId: number,
  mode: "SET" | "ADD" | "DEDUCT",
  amount: number,
  reason: string,
) {
  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    (mode !== "SET" && amount === 0)
  )
    throw Error(
      mode === "SET"
        ? "Enter a valid stock quantity."
        : "Enter a stock quantity greater than zero.",
    );
  if (!reason.trim())
    throw Error("A reason is required for the stock adjustment.");
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  let resultingStock = 0;
  await serializeWrite(() => d.withTransactionAsync(async () => {
    const p = await d.getFirstAsync<Product>(
      "SELECT * FROM products WHERE id=? AND business_id=?",
      [productId, businessId],
    );
    if (!p) throw Error("Product not found.");
    resultingStock =
      mode === "SET"
        ? amount
        : mode === "ADD"
          ? p.stock_qty + amount
          : p.stock_qty - amount;
    if (resultingStock < 0)
      throw Error("Cannot deduct more stock than is currently available.");
    await d.runAsync(
      "UPDATE products SET stock_qty=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND business_id=?",
      [resultingStock, productId, businessId],
    );
    await d.runAsync(
      "INSERT INTO audit_logs(business_id,action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?)",
      [
        businessId,
        "STOCK_UPDATE",
        productId,
        p.name,
        kg(p.stock_qty),
        kg(resultingStock),
        (resultingStock - p.stock_qty >= 0 ? "+" : "") +
          (resultingStock - p.stock_qty).toFixed(2) +
          " kg",
        reason.trim(),
      ],
    );
  }));
  return resultingStock;
}

/** Categories are business-scoped; existing labels are preserved for historical records. */
export async function getCategories(businessId: string): Promise<string[]> {
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  const rows = await d.getAllAsync<{name: string}>("SELECT name FROM business_categories WHERE business_id=? ORDER BY id", [businessId]);
  return rows.map(row => row.name);
}

export async function createCategory(businessId: string, name: string): Promise<string> {
  const value = name.trim();
  if (!value || value.toLowerCase() === "all") throw Error("Enter a valid category name.");
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  await serializeWrite(() => d.withTransactionAsync(async () => {
    const existing = await d.getFirstAsync<{name: string}>("SELECT name FROM business_categories WHERE business_id=? AND name=? COLLATE NOCASE", [businessId,value]);
    if (existing) throw Error("Category already exists.");
    await d.runAsync("INSERT INTO business_categories(business_id,name) VALUES(?,?)", [businessId,value]);
    await d.runAsync("INSERT INTO audit_logs(business_id,action_type,product_name,details) VALUES(?,?,?,?)", [businessId,"CATEGORY_CREATE",value,"Category created"]);
  }));
  return value;
}

export async function createProduct(businessId: string, product: NewProduct): Promise<number> {
  validateAgriVetProduct(product);
  const d = await getDb();
  await assertActiveBusiness(d, businessId);
  let id = 0;
  await serializeWrite(() => d.withTransactionAsync(async () => {
    const category = await d.getFirstAsync<{name:string}>("SELECT name FROM business_categories WHERE business_id=? AND name=? COLLATE NOCASE", [businessId,product.category.trim()]);
    if (!category) throw Error("Select an existing category.");
    const duplicate = await d.getFirstAsync<{id:number}>("SELECT id FROM products WHERE business_id=? AND (sku=? COLLATE NOCASE OR name=? COLLATE NOCASE)", [businessId,product.sku.trim(),product.name.trim()]);
    if (duplicate) throw Error("A product with this SKU or name already exists.");
    const result = await d.runAsync("INSERT INTO products(business_id,sku,name,category,subcategory,price_per_kg,sack_kg,sack_price,allow_peso_sale,stock_qty,low_stock_threshold,image_uri,batch_number,expiry_date) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)", [
      businessId,product.sku.trim(),product.name.trim(),category.name,product.subcategory.trim(),product.price_per_kg,product.sack_kg,product.sack_price,product.allow_peso_sale,product.stock_qty,product.low_stock_threshold,product.image_uri,product.batch_number,product.expiry_date
    ]);
    id = result.lastInsertRowId;
    await d.runAsync("INSERT INTO audit_logs(business_id,action_type,product_id,product_name,new_value,details) VALUES(?,?,?,?,?,?)", [businessId,"PRODUCT_CREATE",id,product.name.trim(),kg(product.stock_qty),"Product created"]);
  }));
  return id;
}
