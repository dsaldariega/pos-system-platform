import {AppState,Platform,Vibration} from "react-native";
import {loadCheckoutFeedback} from "../../db/checkout-feedback-repository";
import type {CheckoutFeedback} from "../../db/checkout-feedback-core";
import {deliverCheckoutFeedback} from "./feedback-delivery";
let stopPrevious:(()=>void)|undefined;
/** Lazy native loading protects app startup when an older native binary lacks audio support. */
function playChime(){
 if(AppState.currentState!=="active")return;
 const {createAudioPlayer}=require("expo-audio") as typeof import("expo-audio");
 stopPrevious?.();
 const player=createAudioPlayer(require("../../../assets/checkout-success.wav"));
 let released=false;
 let timer:ReturnType<typeof setTimeout>|undefined;
 const release=()=>{if(released)return;released=true;if(timer)clearTimeout(timer);if(stopPrevious===release)stopPrevious=undefined;try{player.release();}catch{}};
 stopPrevious=release;
 try{player.volume=0.55;player.play();timer=setTimeout(release,1800);}catch(e){release();throw e;}
}
function vibrate(){
 if(AppState.currentState!=="active")return;
 if(Platform.OS==="web")throw Error("Vibration unavailable on web.");
 Vibration.vibrate(65);
}
export function previewCheckoutFeedback(settings:CheckoutFeedback){
 return deliverCheckoutFeedback(settings,{sound:playChime,vibration:vibrate});
}
/** Invoke only after the database has confirmed a completed checkout. */
export async function signalCompletedSale(businessId:string){
 try{const settings=await loadCheckoutFeedback(businessId);if(AppState.currentState==="active")await previewCheckoutFeedback(settings);}catch{/* Never affect checkout. */}
}
