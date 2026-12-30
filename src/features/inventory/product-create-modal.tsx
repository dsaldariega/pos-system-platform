import {parseLegacyDecimal} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {DialogBackdrop} from "@/components/ui";
import React, { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { Button, Input, FilterDropdown } from "@/components/ui";
import { useTheme } from "@/context/theme";
import type { NewProduct } from "@/templates/agrivet-product";

type Props = {
  visible: boolean;
  categories: string[];
  onClose: () => void;
  onCreateCategory: (name: string) => Promise<string>;
  onSave: (product: NewProduct) => Promise<void>;
};
export function ProductCreateModal({ visible, categories, onClose, onCreateCategory, onSave }: Props) {
  const { colors: C } = useTheme();
  const [sku,setSku] = useState("");
  const [name,setName] = useState("");
  const [category,setCategory] = useState("");
  const [newCategory,setNewCategory] = useState("");
  const [subcategory,setSubcategory] = useState("");
  const [price,setPrice] = useState("");
  const [sackKg,setSackKg] = useState("50");
  const [sackPrice,setSackPrice] = useState("");
  const [stock,setStock] = useState("0");
  const [low,setLow] = useState("25");
  const [allow,setAllow] = useState(true);
  const [batch,setBatch] = useState("");
  const [expiry,setExpiry] = useState("");
  const [error,setError] = useState(""),[submitted,setSubmitted]=useState(false);
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!visible) return;
    setSku(""); setName(""); setCategory(""); setNewCategory(""); setSubcategory("");
    setPrice(""); setSackKg("50"); setSackPrice(""); setStock("0"); setLow("25");
    setSubmitted(false); setAllow(true); setBatch(""); setExpiry(""); setError("");
  }, [visible]);
  async function perform(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { lock.current = false; setBusy(false); }
  }
  function close() { if (!lock.current) onClose(); }
  function save() {setSubmitted(true);
    void perform(async () => {
      if (![price,sackKg,sackPrice,stock,low].every(v => v.trim())) throw Error("Complete all price, stock and sack size fields.");
      await onSave({sku,name,category,subcategory,price_per_kg:parseLegacyDecimal(price,true),sack_kg:parseLegacyDecimal(sackKg,false),sack_price:parseLegacyDecimal(sackPrice,true),stock_qty:parseLegacyDecimal(stock,true),low_stock_threshold:parseLegacyDecimal(low,true),allow_peso_sale:allow?1:0,image_uri:null,batch_number:batch.trim()||null,expiry_date:expiry.trim()||null});
    });
  }
  const field = (label:string,value:string,onChangeText:(value:string)=>void,numeric=false) => (
    <View key={label} style={{width:"48%",flexGrow:1,gap:4}}>
      <Input rule={numeric?{kind:"legacy-number",label,allowZero:label!=="Sack size (kg)"}:label.startsWith("Expiry")?{kind:"date",label,trim:true}:{kind:label.startsWith("SKU")||label.startsWith("Batch")?"identifier":"text",label,required:!label.includes("(optional)")}} submitted={submitted} value={value} onChangeText={onChangeText} editable={!busy} />
    </View>
  );
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
    <View style={{flex:1,justifyContent:"center",padding:16,backgroundColor:"#0009"}}><DialogBackdrop onClose={close}/>
      <ScrollView keyboardShouldPersistTaps="handled" style={{width:"100%",maxWidth:680,maxHeight:"94%",alignSelf:"center",backgroundColor:C.white,borderRadius:C.radiusModal}} contentContainerStyle={{padding:18,gap:12}}>
        <Text style={{fontSize:UI_TYPE.heading,fontWeight:"900",color:C.text}}>Add product</Text>
        <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
          {field("SKU / barcode",sku,setSku)}{field("Product name",name,setName)}
          {field("Subcategory (optional)",subcategory,setSubcategory)}
          <View style={{width:"48%",flexGrow:1,gap:4}}>
            <Text style={{color:C.text,fontWeight:"700",fontSize:UI_TYPE.body}}>Category</Text>
            <FilterDropdown label="Category" value={category||"Select category"} options={categories.map(c=>({label:c,value:c}))} onSelect={setCategory}/>
          </View>
          {field("New category (optional)",newCategory,setNewCategory)}
          <View style={{width:"48%",justifyContent:"flex-end",flexGrow:1}}>
            <Button label="Add category" secondary disabled={busy||!newCategory.trim()} onPress={()=>void perform(async()=>{setCategory(await onCreateCategory(newCategory));setNewCategory("");})}/>
          </View>
          {field("Price per kilo (₱)",price,setPrice,true)}{field("Sack size (kg)",sackKg,setSackKg,true)}
          {field("Independent sack price (₱)",sackPrice,setSackPrice,true)}{field("Initial stock (kg)",stock,setStock,true)}
          {field("Low stock threshold (kg)",low,setLow,true)}{field("Batch (optional)",batch,setBatch)}
          {field("Expiry YYYY-MM-DD (optional)",expiry,setExpiry)}
          <View style={{width:"48%",flexGrow:1,justifyContent:"flex-end"}}><Button label={allow?"Peso selling: enabled":"Peso selling: disabled"} secondary onPress={()=>setAllow(v=>!v)}/></View>
        </View>
        {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}
        <View style={{flexDirection:"row",gap:8}}><View style={{flex:1}}><Button label="Cancel" secondary disabled={busy} onPress={close}/></View><View style={{flex:1}}><Button label={busy?"Saving…":"Save product"} disabled={busy} onPress={save}/></View></View>
      </ScrollView>
    </View>
  </Modal>;
}
