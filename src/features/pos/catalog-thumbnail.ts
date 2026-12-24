export type ThumbnailKind="placeholder"|"feed"|"farm"|"grocery"|"drink"|"coffee"|"household"|"care"|"meal"|"snack"|"dessert";
/** Sample illustrations are presentation-only; never stored as product photos. */
export function catalogThumbnailKind(category:string,sample:boolean):ThumbnailKind{
 if(!sample)return "placeholder";
 const c=category.trim().toLowerCase();
 if(c.includes("feed")||c==="cat food"||c==="dog food")return "feed";
 if(c==="farm supplies")return "farm";
 if(c==="grocery")return "grocery";
 if(c==="coffee"||c==="non-coffee")return "coffee";
 if(["beverages","milk tea","fruit tea","drinks"].includes(c))return "drink";
 if(c==="household")return "household";
 if(c==="personal care")return "care";
 if(c==="meals"||c==="sides")return "meal";
 if(c==="snacks")return "snack";
 if(c==="desserts")return "dessert";
 return "placeholder";
}
