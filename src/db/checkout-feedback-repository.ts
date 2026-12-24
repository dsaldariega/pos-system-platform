import {getDb} from "./database";
import {serializeWrite} from "./write-queue";
import {readCheckoutFeedback,writeCheckoutFeedback,type CheckoutFeedback} from "./checkout-feedback-core";
export function loadCheckoutFeedback(id:string){return serializeWrite(async()=>readCheckoutFeedback(await getDb(),id));}
export function saveCheckoutFeedback(id:string,value:CheckoutFeedback){return serializeWrite(async()=>writeCheckoutFeedback(await getDb(),id,value));}
