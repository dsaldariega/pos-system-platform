import type {NewProduct} from "./agrivet-product";
export function demoCatalog():NewProduct[]{
 const categories=["Cat Food","Dog Food","Chicken Feeds","Pig Feeds","Fish Feeds","Bird Feeds","Farm Supplies","Specialty Feeds"];
 const names=["Daily Feed","Premium Mix","Healthy Choice","Farm Blend","Growth Formula","Balanced Nutrition","Energy Mix","Complete Feed","Select Formula","Value Blend"];
 return categories.flatMap((category,c)=>names.map((name,i)=>({sku:"DEMO-"+c+"-"+(i+1),name:category+" "+name,category,subcategory:"Sample",price_per_kg:40+c*15+i*5,sack_kg:c===2?50:20,sack_price:(40+c*15+i*5)*(c===2?50:20)-50,stock_qty:80+i*10,low_stock_threshold:25,allow_peso_sale:1,image_uri:null,batch_number:null,expiry_date:null})));
}
