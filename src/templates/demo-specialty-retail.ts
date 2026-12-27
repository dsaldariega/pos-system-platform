import type {CatalogDraft} from "../db/canonical-inventory";
import {buildRetailOptions} from "./retail-options";
import {buildAgriVetOptions} from "./agrivet-options";
import {measuredOption} from "../domain/selling";
export type SpecialtyRetailId="hardware-construction"|"grocery-convenience"|"pharmacy-medical-supplies";
export function isSpecialtyRetail(id:string):id is SpecialtyRetailId{return id==="hardware-construction"||id==="grocery-convenience"||id==="pharmacy-medical-supplies";}
const hardware=[["Tools","Hammer","Screwdriver","Pliers","Wrench","Tape measure"],["Fasteners","Screws","Nails","Bolts","Nuts","Washers"],["Building Materials","Cement","Gravel","Sand","Tile adhesive","Grout"],["Electrical","Electrical tape","Switch","Outlet","Cable","Conduit"],["Plumbing","Pipe","Elbow","Valve","Coupling","Seal tape"],["Paint & Finishes","Paint","Primer","Thinner","Brush","Roller"],["Safety Equipment","Gloves","Goggles","Helmet","Mask","Safety vest"],["Other Supplies","Rope","Hose","Mesh","Sandpaper","Sealant"]];
const grocery=[["Pantry","Rice","Pasta","Sugar","Salt","Flour"],["Beverages","Water","Juice","Coffee","Tea","Soda"],["Snacks","Crackers","Chips","Cookies","Nuts","Biscuits"],["Canned Goods","Tuna","Sardines","Beans","Corn","Peas"],["Household","Detergent","Dish soap","Tissue","Sponge","Trash bags"],["Personal Care","Shampoo","Soap","Toothpaste","Toothbrush","Lotion"],["Frozen Goods","Frozen vegetables","Frozen fruit","Ice cubes","Frozen bread","Frozen pastry"],["Other Goods","Batteries","Paper cups","Napkins","Food containers","Storage bags"]];
const medical=[["First Aid","Bandage","Gauze","Medical tape","First aid kit","Cold pack"],["Medical Devices","Thermometer","Blood pressure monitor","Pulse oximeter","Stethoscope","Digital scale"],["Protective Equipment","Gloves","Face mask","Face shield","Apron","Goggles"],["Hygiene","Hand soap","Hand sanitizer","Wipes","Cotton pads","Tissue"],["Mobility Aids","Walking cane","Crutch","Support brace","Elastic support","Grip aid"],["Wellness Supplies","Hot water bottle","Pill organizer","Eye mask","Ear plugs","Support cushion"],["Clinical Consumables","Disposable cup","Exam paper","Specimen container","Gauze roll","Applicator"],["Other Supplies","Medical pouch","Storage tray","Instrument case","Disposable cover","Patient bib"]];
export function demoSpecialtyRetail(id:SpecialtyRetailId):CatalogDraft[]{
 const groups=id==="hardware-construction"?hardware:id==="grocery-convenience"?grocery:medical;
 return groups.flatMap(([category,...names],g)=>names.flatMap((name,i)=>[0,1].map(j=>{
  const sku="DEMO-"+id+"-"+g+"-"+i+"-"+j,price=3500+g*700+i*450+j*2000;
  const base={sku,name:name+" · "+(j?"Large":"Standard"),category,subcategory:j?"Large":"Standard",imageUri:null,allowValueSale:false};
  if(id==="hardware-construction"&&g===2&&i<3)return {...base,stockUnit:"gram" as const,openingStock:200000,lowStock:25000,options:buildAgriVetOptions(price,25000,price*24,false)};
  if(id==="hardware-construction"&&(g===3&&i>=3||g===4&&i===0||g===7&&i<3))return {...base,stockUnit:"millimeter" as const,openingStock:100000,lowStock:10000,options:[measuredOption("millimeter",price)]};
  if(id==="hardware-construction"&&g===5&&i<3)return {...base,stockUnit:"milliliter" as const,openingStock:60000,lowStock:5000,options:[measuredOption("milliliter",price)]};
  return {...base,stockUnit:"piece" as const,openingStock:60+i*8+j*10,lowStock:8,barcodes:["DEMO-"+(g*10+i)*2+"-"+j],options:buildRetailOptions(price,[{id:"pack",label:"Pack",pieces:6,priceCentavos:price*5}])};
 })));
}
