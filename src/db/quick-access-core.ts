import type {MigrationDatabase} from "./migrations";
import type {CheckoutDatabase} from "./universal-checkout";
export const RECENT_SALE_LIMIT=100;
export const RECENT_PRODUCT_LIMIT=24;
export type QuickAccessData={favorites:number[];recent:number[]};
export async function createQuickAccessSchema(db:MigrationDatabase){
 await db.execAsync(`CREATE TABLE IF NOT EXISTS pos_favorites (
 business_id TEXT NOT NULL REFERENCES business_profiles(id) ON DELETE CASCADE,
 engine TEXT NOT NULL CHECK(engine IN ('legacy','universal')),
 product_id INTEGER NOT NULL CHECK(typeof(product_id)='integer' AND product_id>0),
 PRIMARY KEY(business_id,engine,product_id)
 );`);
}
async function activeEngine(db:CheckoutDatabase,businessId:string){
 const rows=await db.getAllAsync<{id:string;operational_engine:string}>("SELECT id,operational_engine FROM business_profiles LIMIT 2");
 if(rows.length!==1||rows[0].id!==businessId)throw Error("Active business changed.");
 const engine=rows[0].operational_engine;
 if(engine!=="legacy"&&engine!=="universal")throw Error("Unknown POS engine.");
 return engine;
}
function catalog(engine:"legacy"|"universal"){return engine==="legacy"?"products":"universal_products";}
function available(engine:"legacy"|"universal"){return engine==="universal"?" AND p.archived=0":"";}
async function favoriteIds(db:CheckoutDatabase,businessId:string,engine:"legacy"|"universal"){
 const rows=await db.getAllAsync<{product_id:number}>(`SELECT f.product_id FROM pos_favorites f JOIN ${catalog(engine)} p ON p.business_id=f.business_id AND p.id=f.product_id WHERE f.business_id=? AND f.engine=?${available(engine)} ORDER BY f.product_id`,[businessId,engine]);
 return rows.map(v=>v.product_id);
}
/** Only committed sales in the active engine; bounded sale window and product result. */
export async function readQuickAccess(db:CheckoutDatabase,businessId:string):Promise<QuickAccessData>{
 const engine=await activeEngine(db,businessId),sales=engine==="legacy"?"sales":"universal_sales",lines=engine==="legacy"?"sale_items":"universal_sale_items";
 const recent=await db.getAllAsync<{product_id:number}>(`WITH latest AS (SELECT business_id,id,created_at FROM ${sales} WHERE business_id=? ORDER BY created_at DESC,id DESC LIMIT ${RECENT_SALE_LIMIT})
 SELECT i.product_id FROM latest s JOIN ${lines} i ON i.business_id=s.business_id AND i.sale_id=s.id
 JOIN ${catalog(engine)} p ON p.business_id=i.business_id AND p.id=i.product_id
 WHERE 1=1${available(engine)}
 GROUP BY i.product_id ORDER BY MAX(s.created_at) DESC,MAX(s.id) DESC,i.product_id ASC LIMIT ${RECENT_PRODUCT_LIMIT}`,[businessId]);
 return {favorites:await favoriteIds(db,businessId,engine),recent:recent.map(v=>v.product_id)};
}
export async function setQuickFavorite(db:CheckoutDatabase,businessId:string,productId:number,enabled:boolean){
 if(!Number.isSafeInteger(productId)||productId<=0)throw Error("Invalid product.");
 const engine=await activeEngine(db,businessId);
 if(enabled){
  if(!await db.getFirstAsync(`SELECT p.id FROM ${catalog(engine)} p WHERE p.business_id=? AND p.id=?${available(engine)}`,[businessId,productId]))throw Error("Product unavailable.");
  await db.runAsync("INSERT OR IGNORE INTO pos_favorites(business_id,engine,product_id) VALUES(?,?,?)",[businessId,engine,productId]);
 }else await db.runAsync("DELETE FROM pos_favorites WHERE business_id=? AND engine=? AND product_id=?",[businessId,engine,productId]);
 return favoriteIds(db,businessId,engine);
}
