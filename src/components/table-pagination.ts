export const TABLE_PAGE_SIZES=[10,20,30] as const;
export type TablePageSize=typeof TABLE_PAGE_SIZES[number];
export const DEFAULT_TABLE_PAGE_SIZE:TablePageSize=20;
export function tablePage(count:number,size:TablePageSize,requested:number){
 const pageCount=Math.max(1,Math.ceil(count/size));
 const page=Math.max(0,Math.min(pageCount-1,Number.isFinite(requested)?Math.floor(requested):0));
 const offset=page*size,end=Math.min(count,offset+size);
 return {page,pageCount,offset,end,first:count?offset+1:0};
}
