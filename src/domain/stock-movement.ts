import type {StockUnit} from "./selling";
export type MovementKind="opening"|"restock"|"sale"|"adjustment"|"return"|"damage";
export type StockMovement={businessId:string;productId:number;unit:StockUnit;kind:MovementKind;delta:number;reference:string};
export function applyStockMovement(balance:number,movement:StockMovement):number{
 if(!movement.businessId.trim()||!movement.reference.trim()||!Number.isSafeInteger(movement.productId)||movement.productId<=0||!["piece","gram"].includes(movement.unit))throw Error("Invalid movement identity.");
 if(!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(movement.delta)||movement.delta===0)throw Error("Invalid stock quantity.");
 if(!["opening","restock","sale","adjustment","return","damage"].includes(movement.kind))throw Error("Invalid movement type.");
 if(["sale","damage"].includes(movement.kind)&&movement.delta>0)throw Error("Stock deduction must be negative.");
 if(["opening","restock","return"].includes(movement.kind)&&movement.delta<0)throw Error("Stock addition must be positive.");
 if(movement.kind==="opening"&&balance!==0)throw Error("Opening balance requires empty stock.");
 const next=balance+movement.delta;if(!Number.isSafeInteger(next)||next<0)throw Error("Insufficient stock or quantity out of range.");return next;
}
