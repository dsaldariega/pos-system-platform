import type {MigrationDatabase} from "./migrations";
/** Additive metadata: old staged sales lack a verifiable replay payload. */
export async function addCutoverMetadata(db:MigrationDatabase){
 const columns=async(table:string)=>new Set((await db.getAllAsync<{name:string}>(`PRAGMA table_info(${table})`)).map(c=>c.name));
 const product=await columns("universal_products");
 for(const [name,definition] of [["subcategory","TEXT NOT NULL DEFAULT ''"],["image_uri","TEXT"],["batch_number","TEXT"],["expiry_date","TEXT"],["allow_value_sale","INTEGER NOT NULL DEFAULT 0 CHECK(allow_value_sale IN (0,1))"]] as const)
  if(!product.has(name))await db.execAsync("ALTER TABLE universal_products ADD COLUMN "+name+" "+definition);
 if(!(await columns("universal_sales")).has("request_payload"))await db.execAsync("ALTER TABLE universal_sales ADD COLUMN request_payload TEXT");
 if(!(await columns("universal_sale_items")).has("category_snapshot"))await db.execAsync("ALTER TABLE universal_sale_items ADD COLUMN category_snapshot TEXT");
}
