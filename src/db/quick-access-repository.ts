import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {readQuickAccess,setQuickFavorite} from "./quick-access-core";
export function loadQuickAccess(businessId:string){return serializeWrite(async()=>readQuickAccess(await getDb(),businessId));}
export function saveQuickFavorite(businessId:string,productId:number,enabled:boolean){return serializeWrite(async()=>setQuickFavorite(await getDb(),businessId,productId,enabled));}
