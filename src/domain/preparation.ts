import {sumCentavos} from "./selling";
export type RecipeIngredient={productId:number;quantity:number};
export type Recipe={ingredients:readonly RecipeIngredient[]};
export type ModifierChoice={id:string;label:string;priceCentavos:number;ingredients?:readonly RecipeIngredient[]};
export type ModifierGroup={id:string;label:string;min:number;max:number;choices:readonly ModifierChoice[]};
export type ModifierSelection={groupId:string;choiceIds:readonly string[]};
const positive=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0;
const identifier=(v:unknown):v is string=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=120;
export function validateIngredients(input:unknown,outputId:number,allowEmpty=false):RecipeIngredient[]{
 if(!Array.isArray(input)||(!allowEmpty&&!input.length)||input.length>100)throw Error("Choose 1 to 100 ingredients.");
 const seen=new Set<number>();
 return input.map(row=>{
  if(!row||!positive(row.productId)||row.productId===outputId||seen.has(row.productId)||!positive(row.quantity))throw Error("Invalid or duplicate ingredient.");
  seen.add(row.productId);return {productId:row.productId,quantity:row.quantity};
 });
}
/** Recipe quantities are integer base stock units per one finished item. */
export function planProduction(outputId:number,recipe:Recipe,quantity:number){
 if(!positive(outputId)||!positive(quantity))throw Error("Invalid production quantity.");
 const ingredients=validateIngredients(recipe.ingredients,outputId).map(i=>{const n=i.quantity*quantity;if(!positive(n))throw Error("Ingredient quantity exceeds supported range.");return {...i,quantity:n};});
 return {outputId,quantity,ingredients};
}
export function validateModifierGroups(input:unknown,outputId:number):ModifierGroup[]{
 if(!Array.isArray(input)||input.length>20)throw Error("Invalid modifier groups.");
 const groupIds=new Set<string>();
 return input.map(g=>{
  if(!g||!identifier(g.id)||!identifier(g.label)||groupIds.has(g.id)||!Number.isSafeInteger(g.min)||g.min<0||!positive(g.max)||g.max<g.min||!Array.isArray(g.choices)||g.choices.length<g.max||g.choices.length>50)throw Error("Invalid modifier group.");
  groupIds.add(g.id);const choiceIds=new Set<string>();
  const choices:ModifierChoice[]=g.choices.map((v:any)=>{
   if(!v||!identifier(v.id)||!identifier(v.label)||choiceIds.has(v.id)||!Number.isSafeInteger(v.priceCentavos)||v.priceCentavos<0)throw Error("Invalid modifier choice.");
   choiceIds.add(v.id);return {id:v.id,label:v.label,priceCentavos:v.priceCentavos,ingredients:validateIngredients(v.ingredients??[],outputId,true)};
  });
  return {id:g.id,label:g.label,min:g.min,max:g.max,choices};
 });
}
/** Select distinct options per group. Prices and ingredient quantities are per finished item. */
export function quoteModifiers(groups:readonly ModifierGroup[],selections:readonly ModifierSelection[],outputId:number,quantity:number){
 if(!positive(quantity)||!Array.isArray(selections))throw Error("Invalid modifier quantity.");
 const validated=validateModifierGroups(groups,outputId),selected=new Map<string,readonly string[]>();
 for(const s of selections){if(!s||!identifier(s.groupId)||selected.has(s.groupId)||!Array.isArray(s.choiceIds)||new Set(s.choiceIds).size!==s.choiceIds.length)throw Error("Invalid modifier selection.");selected.set(s.groupId,s.choiceIds);}
 const choices:{groupId:string;choiceId:string;label:string;priceCentavos:number}[]=[],ingredients=new Map<number,number>();
 for(const g of validated){const ids=selected.get(g.id)??[];selected.delete(g.id);
  if(ids.length<g.min||ids.length>g.max)throw Error("Choose "+g.min+" to "+g.max+" options for "+g.label+".");
  for(const id of ids){const choice=g.choices.find(v=>v.id===id);if(!choice)throw Error("Modifier choice unavailable.");
   const price=choice.priceCentavos*quantity;if(!Number.isSafeInteger(price))throw Error("Modifier price overflow.");
   choices.push({groupId:g.id,choiceId:id,label:choice.label,priceCentavos:price});
   for(const ingredient of choice.ingredients??[]){const n=(ingredients.get(ingredient.productId)??0)+ingredient.quantity*quantity;if(!positive(n))throw Error("Modifier ingredient overflow.");ingredients.set(ingredient.productId,n);}
  }
 }
 if(selected.size)throw Error("Unknown modifier group.");
 return {extraCentavos:sumCentavos(choices.map(c=>c.priceCentavos)),choices,ingredients:[...ingredients].map(([productId,quantity])=>({productId,quantity}))};
}

/** Prepared-stock customization, with optional independent ingredient consumption. */
export function quotePreparedModifiers(groups:readonly ModifierGroup[],selections:readonly ModifierSelection[],productId:number,quantity:number){
 const normalized=validateModifierGroups(groups,productId);
 const result=quoteModifiers(normalized,selections,productId,quantity);
 return {...result,configuration:JSON.stringify(normalized),label:result.choices.map(c=>c.label+(c.priceCentavos?" (+PHP "+(c.priceCentavos/quantity/100).toFixed(2)+")":"")).join(", ")};
}

export function mergeIngredientRequirements(...groups:readonly (readonly RecipeIngredient[])[]):RecipeIngredient[]{
 const totals=new Map<number,number>();
 for(const group of groups)for(const i of group){const n=(totals.get(i.productId)??0)+i.quantity;if(!positive(i.productId)||!positive(i.quantity)||!positive(n))throw Error("Invalid ingredient requirement.");totals.set(i.productId,n);}
 if(totals.size>100)throw Error("A sale line may consume at most 100 distinct ingredients.");
 return [...totals].map(([productId,quantity])=>({productId,quantity}));
}
export function recipeConfiguration(recipe:Recipe,productId:number){return JSON.stringify({ingredients:validateIngredients(recipe.ingredients,productId)});}
