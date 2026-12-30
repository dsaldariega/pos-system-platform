import {parseRequiredNumericInput} from "../../utils/input-validation";
/** Preserve supported selling scales; delegate exact positive parsing to the shared validator. */
export function parseScaledInput(text:string,scale:number):number{
 if(scale!==1&&scale!==100&&scale!==1000)throw Error("Unsupported quantity scale.");
 return parseRequiredNumericInput(text,{scale});
}
