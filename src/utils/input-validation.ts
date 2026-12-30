import {validDateKey} from "../features/pos/report-period";
import {isHexColor} from "../theme/types";

export type NumericPolicy={
 scale:1|10|100|1000;
 required?:boolean;
 allowZero?:boolean;
 /** Bounds are in scaled integer units, not displayed decimal units. */
 min?:number;
 max?:number;
};

/** Parse the complete string, never strip characters, round, or coerce a blank into zero. */
export function parseNumericInput(raw:string,policy:NumericPolicy):number|null{
 const {scale,required=true,allowZero=false,min,max}=policy;
 if(![1,10,100,1000].includes(scale))throw Error("Unsupported numeric scale.");
 if((min!==undefined&&(!Number.isSafeInteger(min)||min<0))||(max!==undefined&&(!Number.isSafeInteger(max)||max<0))||(min!==undefined&&max!==undefined&&min>max))throw Error("Invalid numeric bounds.");
 const text=raw.trim();
 if(!text){if(required)throw Error("This field is required.");return null;}
 if(!/^\d+(?:\.\d+)?$/.test(text))throw Error("Enter a valid number without signs or separators.");
 const precision=scale===1?0:scale===10?1:scale===100?2:3;
 const [whole,fraction=""]=text.split(".");
 if(fraction.length>precision)throw Error(precision===0?"Enter a whole number.":"Use up to "+precision+" decimal places.");
 // Concatenate decimal digits before numeric conversion to avoid floating-point rounding.
 const digits=(whole+fraction.padEnd(precision,"0")).replace(/^0+(?=\d)/,"");
 const value=Number(digits);
 if(!Number.isSafeInteger(value))throw Error("Amount exceeds the supported range.");
 if(!allowZero&&value===0)throw Error("Enter a value greater than zero.");
 if(min!==undefined&&value<min)throw Error("Value is below the allowed minimum.");
 if(max!==undefined&&value>max)throw Error("Value exceeds the allowed maximum.");
 return value;
}
export function parseRequiredNumericInput(raw:string,policy:Omit<NumericPolicy,"required">):number{
 const value=parseNumericInput(raw,{...policy,required:true});
 if(value===null)throw Error("This field is required.");
 return value;
}

type TextPolicy={label:string;required?:boolean;maxLength?:number;pattern?:RegExp;patternMessage?:string};
export type FieldRule=
 | ({kind:"number";label:string}&NumericPolicy)
 | {kind:"legacy-number";label:string;required?:boolean;allowZero?:boolean}
 | ({kind:"text"|"identifier"|"phone"|"email"}&TextPolicy)
 | {kind:"date";label:string;required?:boolean;min?:string;max?:string;trim?:boolean}
 | {kind:"hex";label:string;required?:boolean}
 | {kind:"confirmation";label:string;expected:string};

export type SemanticInputKind="text"|"search"|"identifier"|"integer"|"decimal"|"phone"|"email"|"date"|"hex"|"confirmation";
export function semanticInputKind(rule:FieldRule):SemanticInputKind{
 return rule.kind==="number"?(rule.scale===1?"integer":"decimal"):rule.kind==="legacy-number"?"decimal":rule.kind;
}
export function inputDefaults(kind:SemanticInputKind){
 const keyboardType=kind==="integer"?"number-pad":kind==="decimal"?"decimal-pad":kind==="phone"?"phone-pad":kind==="email"?"email-address":"default";
 const natural=kind==="text";
 return {keyboardType,autoCapitalize:natural?"sentences":"none",autoCorrect:natural} as const;
}

export function fieldIsRequired(rule:FieldRule):boolean{
 return rule.kind==="confirmation"||(rule.kind==="number"||rule.kind==="legacy-number"?rule.required!==false:rule.required===true);
}

/** Return a field-specific error, or undefined. This does not mutate the draft. */
export function validateField(raw:string,rule:FieldRule):string|undefined{
 if(rule.kind==="confirmation")return raw===rule.expected?undefined:"Type "+rule.expected+" exactly.";
 const valueForDate=rule.kind==="date"&&rule.trim?raw.trim():raw;
 const blank=rule.kind==="date"?valueForDate==="":rule.kind==="hex"?raw==="":!raw.trim();
 if(blank)return fieldIsRequired(rule)?rule.label+" is required.":undefined;
 if(rule.kind==="number"){
  try{parseNumericInput(raw,rule);return undefined;}catch(e){return e instanceof Error?e.message:"Invalid number.";}
 }
 if(rule.kind==="legacy-number"){try{parseLegacyDecimal(raw,rule.allowZero);return undefined;}catch(e){return e instanceof Error?e.message:"Invalid number.";}}
 if(rule.kind==="date"){
  if(!validDateKey(valueForDate))return "Enter a valid date (YYYY-MM-DD).";
  if(rule.min&&valueForDate<rule.min)return "Date must be on or after "+rule.min+".";
  if(rule.max&&valueForDate>rule.max)return "Date must be on or before "+rule.max+".";
  return undefined;
 }
 if(rule.kind==="hex")return isHexColor(raw)?undefined:"Enter a six-digit HEX color, e.g. #1B4332.";
 const value=raw.trim();
 if(rule.maxLength!==undefined&&value.length>rule.maxLength)return rule.label+" must be at most "+rule.maxLength+" characters.";
 // A fresh regexp avoids stateful lastIndex for caller-supplied global/sticky expressions.
 if(rule.pattern&&!new RegExp(rule.pattern.source,rule.pattern.flags).test(value))return rule.patternMessage??"Enter a valid "+rule.label.toLowerCase()+".";
 // Only dedicated contact fields opt in. Combined contact information stays free text.
 if(rule.kind==="phone"&&(!/^\+?[0-9][0-9 ()-]*$/.test(value)||value.replace(/\D/g,"").length<3||value.replace(/\D/g,"").length>15))return "Enter a valid phone number.";
 if(rule.kind==="email"&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))return "Enter a valid email address.";
 return undefined;
}

/** Open-ended filters retain blank endpoints; required dates are checked by the caller. */
export function validateDateRange(from:string,to:string,required=false):{from?:string;to?:string}{
 const start=validateField(from,{kind:"date",label:"Start date",required});
 const end=validateField(to,{kind:"date",label:"End date",required});
 if(start||end)return {...(start?{from:start}:{}),...(end?{to:end}:{})};
 if(from&&to&&from>to)return {to:"End date must be on or after start date."};
 return {};
}

export function validateFields<K extends string>(fields:readonly {key:K;value:string;rule:FieldRule}[]):Partial<Record<K,string>>{
 const errors:Partial<Record<K,string>>={};
 for(const field of fields){const error=validateField(field.value,field.rule);if(error)errors[field.key]=error;}
 return errors;
}

/** Numeric rule for existing dynamic scales; reject unsupported configuration. */
export function numberRule(label:string,scale:number,policy:Omit<NumericPolicy,"scale">={}):Extract<FieldRule,{kind:"number"}>{
 if(scale!==1&&scale!==10&&scale!==100&&scale!==1000)throw Error("Unsupported numeric scale.");
 return {kind:"number",label,scale,...policy};
}

/** Legacy AgriVet can retain pre-canonical decimal precision. Strict syntax only;
 * no canonical precision cap or conversion is imposed on historical workflows. */
export function parseLegacyDecimal(raw:string,allowZero=false):number{
 const text=raw.trim();
 if(!/^\d+(?:\.\d+)?$/.test(text))throw Error("Enter a valid decimal number.");
 const value=Number(text);
 if(!Number.isFinite(value)||(value===0&&(!allowZero||/[1-9]/.test(text))))throw Error(allowZero?"Enter a supported non-negative number.":"Enter a supported positive number.");
 return value;
}
