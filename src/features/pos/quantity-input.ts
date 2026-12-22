/** Parse a displayed decimal into exact scaled units; no rounding of fractional pieces. */
export function parseScaledInput(text:string,scale:number):number{
 if(![1,100,1000].includes(scale))throw Error("Unsupported quantity scale.");
 const precision=scale===1?0:scale===100?2:3;
 const value=text.trim();
 if(!/^\d+(?:\.\d+)?$/.test(value))throw Error("Enter a valid quantity.");
 const [whole,fraction=""]=value.split(".");
 if(fraction.length>precision)throw Error(precision===0?"Enter whole pieces.":"Too many decimal places.");
 const n=Number(whole)*scale+Number(fraction.padEnd(precision,"0")||"0");
 if(!Number.isSafeInteger(n)||n<=0)throw Error("Enter a positive supported quantity.");return n;
}
