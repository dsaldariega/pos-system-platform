import {parseCsv} from '@/utils/csv';
import {getDb} from './database';
import type {Product,CartLine,AuditEntry,Sale} from '@/types';

const kg=(n:number)=>n.toFixed(2)+' kg';
const cash=(n:number)=>'₱'+n.toFixed(2);
const validNonNegative=(n:number)=>Number.isFinite(n)&&n>=0;

export async function getProducts(){const d=await getDb();return d.getAllAsync<Product>('SELECT * FROM products ORDER BY name COLLATE NOCASE');}
export async function getAudits(){const d=await getDb();return d.getAllAsync<AuditEntry>('SELECT * FROM audit_logs ORDER BY timestamp DESC,id DESC');}
export async function getSales(){const d=await getDb();return d.getAllAsync<Sale>('SELECT s.*,COUNT(i.id) item_count FROM sales s LEFT JOIN sale_items i ON i.sale_id=s.id GROUP BY s.id ORDER BY s.created_at DESC');}

export async function saveProduct(p:Product){
  if(!p.name.trim()||!validNonNegative(p.stock_qty)||!validNonNegative(p.price_per_kg)||!validNonNegative(p.sack_price)||!Number.isFinite(p.sack_kg)||p.sack_kg<=0||!validNonNegative(p.low_stock_threshold))throw Error('Enter a name and valid non-negative stock and prices, plus a valid sack size.');
  const d=await getDb();
  await d.withTransactionAsync(async()=>{
    const old=await d.getFirstAsync<Product>('SELECT * FROM products WHERE id=?',[p.id]);
    if(!old)throw Error('Product not found.');
    const duplicate=await d.getFirstAsync<{id:number}>('SELECT id FROM products WHERE name=? COLLATE NOCASE AND id<>?',[p.name.trim(),p.id]);
    if(duplicate)throw Error('Another product already uses this name.');
    await d.runAsync('UPDATE products SET name=?,price_per_kg=?,sack_kg=?,sack_price=?,allow_peso_sale=?,stock_qty=?,low_stock_threshold=?,image_uri=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',[p.name.trim(),p.price_per_kg,p.sack_kg,p.sack_price,p.allow_peso_sale?1:0,p.stock_qty,p.low_stock_threshold,p.image_uri,p.id]);
    if(old.stock_qty!==p.stock_qty)await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?)',['STOCK_UPDATE',p.id,p.name,kg(old.stock_qty),kg(p.stock_qty),(p.stock_qty-old.stock_qty>=0?'+':'')+(p.stock_qty-old.stock_qty).toFixed(2)+' kg','Manual inventory adjustment']);
    if(old.price_per_kg!==p.price_per_kg||old.sack_price!==p.sack_price)await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?)',['PRICE_UPDATE',p.id,p.name,cash(old.price_per_kg)+' / kg; '+cash(old.sack_price)+' / sack',cash(p.price_per_kg)+' / kg; '+cash(p.sack_price)+' / sack','Product pricing updated']);
    if(old.name!==p.name.trim()||old.image_uri!==p.image_uri||old.sack_kg!==p.sack_kg||old.allow_peso_sale!==(p.allow_peso_sale?1:0)||old.low_stock_threshold!==p.low_stock_threshold)await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?)',['PRODUCT_EDIT',p.id,p.name,old.name,p.name.trim(),'Product details updated']);
  });
}

export async function completeSale(lines:CartLine[],tender:number){
  if(!lines.length)throw Error('Order is empty.');
  const total=lines.reduce((a,l)=>a+l.lineTotal,0);
  if(!Number.isFinite(total)||total<=0||!Number.isFinite(tender)||tender<total)throw Error('Tendered amount must cover the valid order total.');
  const d=await getDb();const invoice='AV-'+Date.now();
  await d.withTransactionAsync(async()=>{
    const requestedByProduct=new Map<number,number>();
    for(const l of lines){
      if(!Number.isFinite(l.quantityKg)||l.quantityKg<=0||!Number.isFinite(l.unitPrice)||l.unitPrice<0||!Number.isFinite(l.lineTotal)||l.lineTotal<=0)throw Error('Invalid sale line for '+l.product.name);
      requestedByProduct.set(l.product.id,(requestedByProduct.get(l.product.id)||0)+l.quantityKg);
    }
    for(const [productId,requestedKg] of requestedByProduct){const p=await d.getFirstAsync<Product>('SELECT * FROM products WHERE id=?',[productId]);if(!p||p.stock_qty+1e-8<requestedKg)throw Error('Insufficient stock for '+(p?.name||'product'));}
    const sale=await d.runAsync('INSERT INTO sales(invoice_no,subtotal,total_amount,amount_tendered,change_amount) VALUES(?,?,?,?,?)',[invoice,total,total,tender,tender-total]);
    for(const l of lines){
      const p=await d.getFirstAsync<Product>('SELECT * FROM products WHERE id=?',[l.product.id]);
      const after=(p?.stock_qty||0)-l.quantityKg;
      await d.runAsync('INSERT INTO sale_items(sale_id,product_id,product_name,sale_mode,quantity_kg,unit_price,line_total) VALUES(?,?,?,?,?,?,?)',[sale.lastInsertRowId,l.product.id,l.product.name,l.saleMode,l.quantityKg,l.unitPrice,l.lineTotal]);
      await d.runAsync('UPDATE products SET stock_qty=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',[after,l.product.id]);
      await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,reference_no,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?,?)',['SALE',l.product.id,l.product.name,invoice,kg(p?.stock_qty||0),kg(after),'-'+l.quantityKg.toFixed(2)+' kg','POS checkout '+invoice+' · '+cash(l.lineTotal)]);
    }
  });
  return invoice;
}

export async function getCategorySales(){const d=await getDb();return d.getAllAsync<{category:string;total:number}>("SELECT p.category category,SUM(i.line_total) total FROM sale_items i JOIN products p ON p.id=i.product_id JOIN sales s ON s.id=i.sale_id WHERE date(s.created_at)=date('now','localtime') GROUP BY p.category ORDER BY total DESC");}
export async function getStats(){const d=await getDb();const t=await d.getFirstAsync<any>("SELECT COALESCE(SUM(total_amount),0) total,COUNT(*) count FROM sales WHERE date(created_at)=date('now','localtime')");const y=await d.getFirstAsync<any>("SELECT COALESCE(SUM(total_amount),0) total FROM sales WHERE date(created_at)=date('now','localtime','-1 day')");const s=await d.getFirstAsync<any>('SELECT SUM(stock_qty<=0) sealed,SUM(stock_qty>0 AND stock_qty<=low_stock_threshold) low FROM products');return {today:t?.total||0,count:t?.count||0,yesterday:y?.total||0,sealed:s?.sealed||0,low:s?.low||0};}

export async function importInventoryCsv(text:string){
  const rows=parseCsv(text);if(rows.length<2)throw Error('CSV has no data rows.');
  const h=rows[0].map(x=>x.trim().toLowerCase().replace(/\\s+/g,'_'));
  const index=(...names:string[])=>h.findIndex(x=>names.includes(x));
  const skuI=index('sku','product_sku'),nameI=index('name','product','item'),categoryI=index('category'),subI=index('subcategory','sub_category');
  const stockI=index('stock_qty','stock','quantity','qty','kg','stock_base'),priceI=index('price_per_kg','price','kilo_or_unit_price');
  const sackKgI=index('sack_kg','sack_size_kg'),sackPriceI=index('sack_price','price_per_sack');
  const lowI=index('low_threshold','low_stock_threshold','low_threshold_base'),allowI=index('allow_peso_sale','allow_scoop');
  if((skuI<0&&nameI<0)||stockI<0)throw Error('CSV needs a SKU or product name column, plus stock_base/stock_qty.');
  const d=await getDb();let updated=0,skipped=0;
  await d.withTransactionAsync(async()=>{
    for(const [rowIndex,r] of rows.slice(1).entries()){
      const sku=skuI>=0?r[skuI]?.trim():'';const name=nameI>=0?r[nameI]?.trim():'';
      if(!sku&&!name){skipped++;continue;}
      const stock=Number(r[stockI]);const price=priceI>=0&&r[priceI]?.trim()?Number(r[priceI]):null;
      const sackKg=sackKgI>=0&&r[sackKgI]?.trim()?Number(r[sackKgI]):null;const sackPrice=sackPriceI>=0&&r[sackPriceI]?.trim()?Number(r[sackPriceI]):null;
      const low=lowI>=0&&r[lowI]?.trim()?Number(r[lowI]):null;const allow=allowI>=0&&r[allowI]?.trim()?(/^(true|1|yes)$/i.test(r[allowI].trim())?1:0):null;
      if(!validNonNegative(stock)||(price!==null&&!validNonNegative(price))||(sackKg!==null&&(!Number.isFinite(sackKg)||sackKg<=0))||(sackPrice!==null&&!validNonNegative(sackPrice))||(low!==null&&!validNonNegative(low)))throw Error('Invalid numeric value on CSV row '+(rowIndex+2)+'.');
      let p=sku?await d.getFirstAsync<Product>('SELECT * FROM products WHERE sku=? COLLATE NOCASE',[sku]):null;
      if(!p&&name)p=await d.getFirstAsync<Product>('SELECT * FROM products WHERE name=? COLLATE NOCASE',[name]);
      if(!p){skipped++;continue;}
      const nextSku=sku||p.sku;
      if(nextSku!==p.sku){const duplicateSku=await d.getFirstAsync<{id:number}>('SELECT id FROM products WHERE sku=? COLLATE NOCASE AND id<>?',[nextSku,p.id]);if(duplicateSku)throw Error('Duplicate SKU on CSV row '+(rowIndex+2)+'.');}
      const nextName=name||p.name;const nextCategory=categoryI>=0&&r[categoryI]?.trim()?r[categoryI].trim():p.category;const nextSub=subI>=0&&r[subI]?.trim()?r[subI].trim():p.subcategory;
      if(nextName!==p.name){const duplicate=await d.getFirstAsync<{id:number}>('SELECT id FROM products WHERE name=? COLLATE NOCASE AND id<>?',[nextName,p.id]);if(duplicate)throw Error('Duplicate product name on CSV row '+(rowIndex+2)+'.');}
      const nextPrice=price??p.price_per_kg;const nextSackKg=sackKg??p.sack_kg;const nextSackPrice=sackPrice??(sackKg!==null&&price!==null?price*sackKg:p.sack_price);
      await d.runAsync('UPDATE products SET sku=?,name=?,category=?,subcategory=?,stock_qty=?,price_per_kg=?,sack_kg=?,sack_price=?,allow_peso_sale=?,low_stock_threshold=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',[nextSku,nextName,nextCategory,nextSub,stock,nextPrice,nextSackKg,nextSackPrice,allow??p.allow_peso_sale,low??p.low_stock_threshold,p.id]);
      if(stock!==p.stock_qty)await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?)',['CSV_IMPORT',p.id,nextName,kg(p.stock_qty),kg(stock),(stock-p.stock_qty>=0?'+':'')+(stock-p.stock_qty).toFixed(2)+' kg','Inventory CSV import']);
      if(nextPrice!==p.price_per_kg||nextSackPrice!==p.sack_price)await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?)',['PRICE_UPDATE',p.id,nextName,cash(p.price_per_kg)+' / kg; '+cash(p.sack_price)+' / sack',cash(nextPrice)+' / kg; '+cash(nextSackPrice)+' / sack','Pricing updated through inventory CSV import']);
      if(nextSku!==p.sku||nextName!==p.name||nextCategory!==p.category||nextSub!==p.subcategory||nextSackKg!==p.sack_kg||allow!==null&&allow!==p.allow_peso_sale||low!==null&&low!==p.low_stock_threshold)await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,details) VALUES(?,?,?,?,?,?)',['PRODUCT_EDIT',p.id,nextName,p.sku+' · '+p.name,nextSku+' · '+nextName,'Product details updated through inventory CSV import']);
      updated++;
    }
    await d.runAsync('INSERT INTO audit_logs(action_type,product_name,details) VALUES(?,?,?)',['CSV_IMPORT','Inventory CSV','Updated '+updated+' products; skipped '+skipped+' unmatched or blank rows.']);
  });
  return updated;
}


export async function adjustStock(productId:number,mode:'ADD'|'DEDUCT',amount:number,reason:string){
  if(!Number.isFinite(amount)||amount<=0)throw Error('Enter a stock quantity greater than zero.');
  if(!reason.trim())throw Error('A reason is required for the stock adjustment.');
  const d=await getDb();let resultingStock=0;
  await d.withTransactionAsync(async()=>{
    const p=await d.getFirstAsync<Product>('SELECT * FROM products WHERE id=?',[productId]);
    if(!p)throw Error('Product not found.');
    resultingStock=mode==='ADD'?p.stock_qty+amount:p.stock_qty-amount;
    if(resultingStock<0)throw Error('Cannot deduct more stock than is currently available.');
    await d.runAsync('UPDATE products SET stock_qty=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',[resultingStock,productId]);
    await d.runAsync('INSERT INTO audit_logs(action_type,product_id,product_name,old_value,new_value,delta_display,details) VALUES(?,?,?,?,?,?,?)',['STOCK_UPDATE',productId,p.name,kg(p.stock_qty),kg(resultingStock),(mode==='ADD'?'+':'-')+amount.toFixed(2)+' kg',reason.trim()]);
  });
  return resultingStock;
}
