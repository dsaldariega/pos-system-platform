/** Shared tablet-first sizing. Font sizes remain scalable via native accessibility settings. */
export const UI_TYPE={caption:12,body:14,emphasis:16,heading:20,price:19,total:28} as const;
export const TOUCH_TARGET=48;
export const SIDE_NAV_WIDTH=100;
/** Compute columns from the actual catalog area, not the whole device. */
export const CATALOG_MIN_TILE_WIDTH=212;
export function catalogColumnCount(availableWidth:number,max=5,gap=8){
 return Math.max(1,Math.min(max,Math.floor((availableWidth+gap)/(CATALOG_MIN_TILE_WIDTH+gap))));
}
