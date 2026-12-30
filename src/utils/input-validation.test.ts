import test from "node:test";
import assert from "node:assert/strict";
import {parseNumericInput,parseRequiredNumericInput,parseLegacyDecimal,numberRule,validateField,validateDateRange,validateFields,inputDefaults,semanticInputKind,fieldIsRequired,type FieldRule} from "./input-validation";

test("numeric grammar rejects malformed complete values without sanitizing",()=>{
 for(const value of ["1e3","1E2","+1","-1","1,000","1,5","1.2.3","12abc","₱10",".5","1.","NaN","Infinity","１２","1 2"])assert.throws(()=>parseRequiredNumericInput(value,{scale:100}));
 assert.equal(parseRequiredNumericInput(" 00012.30 ",{scale:100}),1230);
 assert.equal(parseRequiredNumericInput("0.01",{scale:100}),1);
});
test("numeric precision, zero and missing values are independent policies",()=>{
 assert.equal(parseNumericInput("",{scale:100,required:false,allowZero:true}),null);
 assert.equal(parseNumericInput("  ",{scale:1,required:false}),null);
 assert.throws(()=>parseNumericInput("",{scale:100}));
 assert.throws(()=>parseNumericInput("0",{scale:100}));
 assert.equal(parseRequiredNumericInput("0.00",{scale:100,allowZero:true}),0);
 assert.equal(parseRequiredNumericInput("0",{scale:1,allowZero:true}),0);
 for(const [raw,scale] of [["1.0",1],["0.000",100],["1.001",100],["1.0001",1000]] as const)assert.throws(()=>parseRequiredNumericInput(raw,{scale,allowZero:true}));
 assert.equal(parseRequiredNumericInput("1.234",{scale:1000}),1234);
 assert.equal(parseRequiredNumericInput("1.2",{scale:10}),12);
});
test("scaled integer conversion preserves exact boundary and rejects overflow",()=>{
 assert.equal(parseRequiredNumericInput("90071992547409.91",{scale:100}),Number.MAX_SAFE_INTEGER);
 assert.throws(()=>parseRequiredNumericInput("90071992547409.92",{scale:100}));
 assert.throws(()=>parseRequiredNumericInput("9007199254740992",{scale:1}));
 assert.equal(parseRequiredNumericInput("12",{scale:1,min:1,max:12}),12);
 assert.throws(()=>parseRequiredNumericInput("13",{scale:1,max:12}));
 assert.throws(()=>parseRequiredNumericInput("1",{scale:1,min:2}));
});
test("text and identifier rules preserve Unicode, punctuation and leading zeros",()=>{
 assert.equal(validateField("  Café Niño's (500 mL) ",{kind:"text",label:"Name",required:true}),undefined);
 assert.equal(validateField("000125",{kind:"identifier",label:"SKU",required:true}),undefined);
 assert.ok(validateField("  ",{kind:"text",label:"Name",required:true}));
 assert.ok(validateField("long",{kind:"text",label:"Name",maxLength:3}));
 const rule:FieldRule={kind:"identifier",label:"Barcode",pattern:/^[!-~]+$/g};
 assert.equal(validateField("0001",rule),undefined);
 assert.equal(validateField("0001",rule),undefined);
 assert.ok(validateField("12 34",rule));
 assert.equal(validateField("Call Ana / 0917 555 0123",{kind:"text",label:"Contact"}),undefined);
});
test("only dedicated contact fields apply format validation",()=>{
 assert.equal(validateField("+63 917 555 0123",{kind:"phone",label:"Phone"}),undefined);
 assert.ok(validateField("abc",{kind:"phone",label:"Phone"}));
 assert.equal(validateField("name+shop@example.com",{kind:"email",label:"Email"}),undefined);
 assert.ok(validateField("name@",{kind:"email",label:"Email"}));
});
test("dates retain calendar semantics, optional ranges and ordered bounds",()=>{
 const date:FieldRule={kind:"date",label:"Expiry"};
 assert.equal(validateField("2028-02-29",date),undefined);
 for(const value of ["2026-02-29","2026-04-31","2026-2-01","2026-13-01","2026-01-01 "])assert.ok(validateField(value,date));
 assert.equal(validateField("",date),undefined);
 assert.ok(validateField(" ",date));
 assert.ok(validateDateRange(" ","").from);
 assert.ok(validateField("2026-12-31",{kind:"date",label:"Expense date",max:"2026-12-30"}));
 assert.deepEqual(validateDateRange("","2026-12-30"),{});
 assert.deepEqual(validateDateRange("2026-01-01",""),{});
 assert.ok(validateDateRange("2026-12-31","2026-12-30").to);
 assert.ok(validateDateRange("","",true).from);
});
test("HEX and exact confirmation keep established format",()=>{
 assert.equal(validateField("#1B4332",{kind:"hex",label:"Primary"}),undefined);
 assert.ok(validateField("#abc",{kind:"hex",label:"Primary"}));
 assert.ok(validateField(" #1B4332 ",{kind:"hex",label:"Primary"}));
 const rule:FieldRule={kind:"confirmation",label:"Confirmation",expected:"RESET POS"};
 assert.equal(validateField("RESET POS",rule),undefined);
 for(const value of ["reset pos","RESET POS "," RESET POS",""])assert.ok(validateField(value,rule));
});
test("semantic keyboard settings and submit validation are consistent",()=>{
 assert.equal(inputDefaults("integer").keyboardType,"number-pad");
 assert.equal(inputDefaults("decimal").keyboardType,"decimal-pad");
 assert.equal(inputDefaults("identifier").autoCorrect,false);
 assert.equal(inputDefaults("identifier").autoCapitalize,"none");
 assert.equal(inputDefaults("text").autoCapitalize,"sentences");
 assert.equal(semanticInputKind({kind:"number",label:"Price",scale:100}),"decimal");
 assert.equal(fieldIsRequired({kind:"number",label:"Price",scale:100}),true);
 assert.equal(fieldIsRequired({kind:"number",label:"Cost",scale:100,required:false}),false);
 assert.deepEqual(validateFields([{key:"name",value:"",rule:{kind:"text",label:"Name",required:true}},{key:"qty",value:"0",rule:{kind:"number",label:"Stock",scale:1,allowZero:true}}]),{name:"Name is required."});
});

test("legacy decimal precision is retained without accepting malformed numeric text",()=>{
 assert.equal(parseLegacyDecimal("1.23456"),1.23456);
 assert.equal(parseLegacyDecimal("0",true),0);
 for(const value of ["","1e3","1x2","-1","1.2.3","1,000"])assert.throws(()=>parseLegacyDecimal(value,true));
 assert.throws(()=>parseLegacyDecimal("0"));
 assert.equal(semanticInputKind({kind:"legacy-number",label:"Legacy stock"}),"decimal");
});
test("optional trimmed dates are explicit and dynamic numeric scales are checked",()=>{
 assert.equal(validateField(" 2028-02-29 ",{kind:"date",label:"Expiry",trim:true}),undefined);
 assert.ok(validateField(" 2028-02-29 ",{kind:"date",label:"Report date"}));
 assert.equal(numberRule("Stock",1000,{allowZero:true}).scale,1000);
 assert.throws(()=>numberRule("Stock",99));
});
