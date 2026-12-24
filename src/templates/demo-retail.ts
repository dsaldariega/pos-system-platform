import type {RetailProductInput} from "./retail-product";
export function demoRetailCatalog():RetailProductInput[]{
 const groups=[["Grocery",["Rice","Pasta","Crackers","Cereal","Canned Tuna","Cooking Oil","Sugar","Salt","Noodles","Biscuits"]],["Beverages",["Water","Juice","Coffee","Tea","Soda","Milk","Chocolate Drink","Sports Drink","Lemon Drink","Coconut Water"]],["Household",["Detergent","Dish Soap","Tissue","Trash Bags","Sponge","Floor Cleaner","Laundry Soap","Broom","Air Freshener","Wipes"]],["Personal Care",["Shampoo","Soap","Toothpaste","Toothbrush","Lotion","Hand Wash","Comb","Deodorant","Face Wash","Cotton Buds"]]] as const;
 return groups.flatMap(([category,names],g)=>names.flatMap((name,i)=>["Regular","Large"].map((size,j)=>({sku:"DEMO-R-"+g+"-"+i+"-"+j,name:name+" "+size,category,subcategory:size,unitPriceCentavos:1500+g*900+i*350+j*1200,stockPieces:40+i*8+j*15,lowStockPieces:8,imageUri:null}))));
}
