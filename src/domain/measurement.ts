/** Future inventory dimensions. Existing persisted stock remains piece/gram until schema migration. */
export const MEASUREMENT_UNITS={
 piece:{dimension:"count",base:"piece",factor:1,quantityScale:1},
 gram:{dimension:"mass",base:"gram",factor:1,quantityScale:1},
 kilogram:{dimension:"mass",base:"gram",factor:1000,quantityScale:1000},
 millimeter:{dimension:"length",base:"millimeter",factor:1,quantityScale:1},
 centimeter:{dimension:"length",base:"millimeter",factor:10,quantityScale:10},
 meter:{dimension:"length",base:"millimeter",factor:1000,quantityScale:1000},
 milliliter:{dimension:"volume",base:"milliliter",factor:1,quantityScale:1},
 liter:{dimension:"volume",base:"milliliter",factor:1000,quantityScale:1000}
} as const;
export type MeasurementUnit=keyof typeof MEASUREMENT_UNITS;
export type BaseMeasurementUnit=(typeof MEASUREMENT_UNITS)[MeasurementUnit]["base"];
/** Use scaled integer inputs, reject fractional base units rather than silently rounding stock. */
export function toBaseMeasurement(unit:MeasurementUnit,inputUnits:number):{unit:BaseMeasurementUnit;quantity:number}{
 const def=MEASUREMENT_UNITS[unit];
 if(!def||!Number.isSafeInteger(inputUnits)||inputUnits<0)throw Error("Invalid measurement.");
 const numerator=BigInt(inputUnits)*BigInt(def.factor),denominator=BigInt(def.quantityScale);
 if(numerator%denominator!==0n)throw Error("Quantity cannot be represented in the base unit.");
 const quantity=Number(numerator/denominator);
 if(!Number.isSafeInteger(quantity))throw Error("Measurement exceeds supported range.");
 return {unit:def.base,quantity};
}
/** Independent price per selling option; exact inventory ratio and half-up centavo rounding. */
export function quoteMeasuredQuantity(unit:MeasurementUnit,inputUnits:number,priceCentavos:number){
 if(!Number.isSafeInteger(priceCentavos)||priceCentavos<=0||inputUnits<=0)throw Error("Invalid selling price or quantity.");
 const stock=toBaseMeasurement(unit,inputUnits),scale=BigInt(MEASUREMENT_UNITS[unit].quantityScale);
 const totalCentavos=Number((BigInt(inputUnits)*BigInt(priceCentavos)+scale/2n)/scale);
 if(!Number.isSafeInteger(totalCentavos)||totalCentavos<=0)throw Error("Sale amount outside supported range.");
 return {stock,totalCentavos};
}
