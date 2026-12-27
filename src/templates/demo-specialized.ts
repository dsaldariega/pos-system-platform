import type {CatalogDraft} from "../db/canonical-inventory";
import {buildRetailOptions} from "./retail-options";
import {measuredOption} from "../domain/selling";
import {resolveBusinessCapabilities} from "./business-features";
export const SPECIALIZED_TEMPLATE_IDS=["bakery-pastry","fashion-apparel","electronics-accessories","water-refilling","salon-barbershop"] as const;
export type SpecializedTemplateId=typeof SPECIALIZED_TEMPLATE_IDS[number];
export function isSpecializedTemplate(id:string):id is SpecializedTemplateId{return SPECIALIZED_TEMPLATE_IDS.some(v=>v===id);}
const catalogs:Record<SpecializedTemplateId,readonly (readonly string[])[]>={
 "bakery-pastry":[["Bread","Pandesal","Spanish bread","Ensaymada","Brioche","Milk bread"],["Pastries","Croissant","Danish","Turnover","Puff pastry","Tart"],["Cakes","Chocolate cake","Vanilla cake","Ube cake","Carrot cake","Cheesecake"],["Cookies","Butter cookie","Chocolate chip cookie","Oat cookie","Shortbread","Crinkle"],["Savory Bakes","Empanada","Pizza roll","Cheese bun","Sausage roll","Chicken pie"],["Desserts","Brownie","Custard","Muffin","Cupcake","Banana loaf"],["Beverages","Bottled water","Coffee","Tea","Juice","Milk drink"],["Packaged Goods","Breadsticks","Toast","Crackers","Granola","Biscotti"]],
 "fashion-apparel":[["Tops","T-shirt","Polo shirt","Blouse","Tank top","Linen shirt"],["Bottoms","Jeans","Chinos","Shorts","Joggers","Skirt"],["Dresses","Casual dress","Midi dress","Maxi dress","Shirt dress","Wrap dress"],["Outerwear","Jacket","Cardigan","Hoodie","Blazer","Vest"],["Footwear","Sneakers","Sandals","Slippers","Loafers","Flats"],["Bags","Tote","Backpack","Sling bag","Pouch","Wallet"],["Accessories","Cap","Belt","Scarf","Socks","Hair band"],["Other Apparel","Sleepwear","Sportswear","Raincoat","Apron","Uniform"]],
 "electronics-accessories":[["Phones","Smartphone","Feature phone","Tablet","Portable hotspot","Handset"],["Audio","Earbuds","Headphones","Speaker","Microphone","Audio adapter"],["Chargers","Wall charger","Car charger","Power bank","Wireless charger","Charging dock"],["Cables","USB cable","HDMI cable","Audio cable","Extension cable","Data cable"],["Cases","Phone case","Tablet case","Screen protector","Laptop sleeve","Pouch"],["Computing","Mouse","Keyboard","USB hub","Flash drive","Webcam"],["Accessories","Phone stand","Tripod","Stylus","Memory card","Cable organizer"],["Services","Setup","Screen protector installation","Device cleaning","Data transfer","Diagnostic"]],
 "water-refilling":[["Water Refills","Purified water","Mineral water","Drinking water","Filtered water","Refill water"],["Bottled Water","Bottle water","Small bottle","Large bottle","Travel bottle","Water jug"],["Containers","Round jug","Slim jug","Square jug","Portable container","Storage tank"],["Dispensers","Manual pump","Table dispenser","Tap dispenser","Bottle stand","Dispenser spout"],["Filters","Sediment filter","Carbon filter","Filter housing","Filter cartridge","Pre-filter"],["Accessories","Bottle cap","Seal","Handle","Hose connector","Funnel"],["Cleaning Supplies","Bottle brush","Cleaning cloth","Rinse cup","Cleaning sponge","Sanitation tray"],["Services","Delivery","Container cleaning","Pump installation","Dispenser cleaning","Pickup"]],
 "salon-barbershop":[["Haircuts","Haircut","Trim","Layer cut","Kids haircut","Clipper cut"],["Hair Color","Root touch-up","Full color","Highlights","Toner","Color refresh"],["Hair Treatments","Hair spa","Conditioning","Scalp treatment","Hair mask service","Blow dry"],["Grooming","Beard trim","Shave","Eyebrow trim","Hair styling","Wash and style"],["Haircare","Shampoo","Conditioner","Hair mask","Scalp tonic","Hair serum"],["Styling","Hair wax","Pomade","Hair gel","Hair spray","Styling cream"],["Tools","Comb","Brush","Hair clip","Hair roller","Hair towel"],["Accessories","Hair band","Scrunchie","Hair tie","Headband","Travel kit"]]
};
export function demoSpecializedCatalog(id:SpecializedTemplateId):CatalogDraft[]{
 const caps=resolveBusinessCapabilities(id);
 return catalogs[id].flatMap(([category,...names],g)=>names.flatMap((name,i)=>[0,1].map(j=>{
  const service=category==="Services"||id==="salon-barbershop"&&g<4;
  const variant=id==="fashion-apparel"?(j?"M / Black":"S / White"):(j?"Premium":"Standard");
  const price=id==="electronics-accessories"&&g===0?350000+i*75000+j*150000:3500+g*900+i*550+j*2500;
  const base={sku:"DEMO-"+id+"-"+g+"-"+i+"-"+j,name:name+" · "+variant,category,subcategory:variant,imageUri:null,allowValueSale:false};
  if(service)return {...base,service:true,stockUnit:"piece" as const,openingStock:0,lowStock:0,options:buildRetailOptions(price,[])};
  if(id==="water-refilling"&&g===0)return {...base,stockUnit:"milliliter" as const,openingStock:250000,lowStock:25000,options:[measuredOption("milliliter",500+j*200+i*100)]};
  return {...base,stockUnit:"piece" as const,openingStock:40+i*5+j*10,lowStock:5,options:buildRetailOptions(price,caps.sellingModes.includes("PACK")&&g===7&&id!=="fashion-apparel"?[{id:"pack",label:"Pack",pieces:6,priceCentavos:price*5}]:[])};
 })));
}
