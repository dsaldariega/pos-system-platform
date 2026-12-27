import {validateBackup,type Backup} from "./backup-format";
import {previewLegacyCatalog} from "./legacy-conversion";
import {exactScaled} from "./legacy-precision";
import {universalNames} from "./universal-backup";

/** Upgrade old AgriVet backup input without altering historical sale/activity rows. */
export function normalizeBackupForUniversal(input:unknown):Backup{
 const b=validateBackup(JSON.parse(JSON.stringify(input)));
 if(b.operationalEngine==="universal")return b;
 if(b.tables.business_profiles[0].template_id!=="agrivet")throw Error("Unsupported historical template.");
 if(b.universal&&universalNames.some(t=>b.universal![t].length))throw Error("Staged backup needs manual recovery; no records were replaced.");
 for(const sale of b.tables.sales)for(const field of ["subtotal","total_amount","amount_tendered","change_amount"])exactScaled(Number(sale[field]),100);
 for(const line of b.tables.sale_items){exactScaled(Number(line.quantity_kg),1000);exactScaled(Number(line.unit_price),100);exactScaled(Number(line.line_total),100);}
 const id=String(b.tables.business_profiles[0].id);
 const universal=previewLegacyCatalog(id,b.tables.products,new Date().toISOString());
 return validateBackup({...b,schemaVersion:13,operationalEngine:"universal",universal,catalogActivity:[]});
}
