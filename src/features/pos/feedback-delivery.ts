import type {CheckoutFeedback} from "../../db/checkout-feedback-core";
type Ports={sound:()=>void|Promise<void>;vibration:()=>void|Promise<void>};
/** A feedback failure is never a sale failure. Each enabled channel is independent. */
export async function deliverCheckoutFeedback(settings:CheckoutFeedback,ports:Ports){
 const run=async(enabled:boolean,fn:()=>void|Promise<void>)=>{if(!enabled)return true;try{await fn();return true;}catch{return false;}};
 const [sound,vibration]=await Promise.all([run(settings.sound,ports.sound),run(settings.vibration,ports.vibration)]);
 return {sound,vibration};
}
