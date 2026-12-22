import type {Backup} from "./backup-format";

/** Collect readable image data without changing live database records. */
export async function collectBackupImages(tables:Backup["tables"],read:(uri:string)=>Promise<string>){
 const images:Record<string,string>=Object.create(null);
 const unavailable=new Set<string>();
 const omitted:{kind:"logo"|"product";name:string}[]=[];
 for(const [kind,rows,key] of [["logo",tables.business_profiles,"logo_uri"],["product",tables.products,"image_uri"]] as const){
  for(const row of rows){
   const uri=row[key];
   if(typeof uri!=="string")continue;
   if(!unavailable.has(uri)&&!Object.prototype.hasOwnProperty.call(images,uri)){
    try{
     const data=await read(uri);
     if(!data||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error("Invalid image data.");
     images[uri]=data;
    }catch{unavailable.add(uri);}
   }
   if(unavailable.has(uri)){
    row[key]=null;
    omitted.push({kind,name:String(row.name)});
   }
  }
 }
 return {images,omitted};
}
