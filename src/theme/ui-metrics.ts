/** Shared tablet-first sizing. Font sizes remain scalable via native accessibility settings. */
export const UI_TYPE={caption:12,body:14,emphasis:16,heading:20,price:19,total:28} as const;
export const TOUCH_TARGET=48;
export const SIDE_NAV_WIDTH=100;
/** Compute columns from the actual catalog area, not the whole device. */
export const CATALOG_MIN_TILE_WIDTH=212;
export function catalogColumnCount(availableWidth:number,max=5,gap=8){
 return Math.max(1,Math.min(max,Math.floor((availableWidth+gap)/(CATALOG_MIN_TILE_WIDTH+gap))));
}

export const UI_SPACE={xs:4,sm:8,md:12,lg:16,xl:24} as const;
export const UI_RADIUS={card:12,modal:16,control:10,badge:8} as const;
/** Keep enough vertical catalog space on short landscape phones. */
export function operationalLayout(width:number,height:number){
 const wide=width>900,sideNav=wide||width>=700&&height<=540;
 return {wide,sideNav,navWidth:wide?SIDE_NAV_WIDTH:82,panelWidth:Math.max(320,Math.min(390,width*0.32)),padding:height<=440?6:10};
}
export function dashboardColumns(width:number){return width>=1020?5:width>=660?3:width>=320?2:1;}
