import {validateField,type FieldRule} from "../../utils/input-validation";
import {UI_TYPE} from "../../theme/ui-metrics";
import {demoSpecializedCatalog,isSpecializedTemplate} from "@/templates/demo-specialized";
import {BusinessFeaturePicker} from "../settings/business-feature-picker";
import {defaultBusinessFeatures,resolveBusinessCapabilities,type BusinessFeatures} from "../../templates/business-features";
import {demoSpecialtyRetail,isSpecialtyRetail} from "@/templates/demo-specialty-retail";
import {UniPOSBrand} from "@/components/unipos-brand";
import {isAvailableTemplate,type AvailableTemplateId} from "@/templates/types";
import {getOperationalTemplate} from "@/templates/registry";
import {demoMenuCatalog} from "@/templates/demo-menu";
import {demoRetailCatalog} from "@/templates/demo-retail";
import {ThemePicker} from "../appearance/theme-picker";
import {demoCatalog} from "@/templates/demo-catalog";
import * as DocumentPicker from "expo-document-picker";
import {restoreBackup} from "@/db/backup-repository";
import {validateBackup,type Backup} from "@/db/backup-format";
import {readBackupFile} from "@/db/backup-file";
import React,{useRef,useState} from "react";
import { Image, ScrollView, Text, View, Pressable, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Button,Input } from "@/components/ui";
import { useTheme,createTheme,type ThemeAccent } from "@/context/theme";
import { BUSINESS_CURRENCY } from "@/utils/currency";
import { TEMPLATE_REGISTRY } from "@/templates/registry";
import {createUniversalBusiness} from "@/db/business-repository";
import {agrivetSetupDraft,pieceSetupDraft} from "@/templates/setup-catalog";
import { pickCatalog,shareCatalogTemplate,pickRetailCatalog,shareRetailTemplate } from "@/features/inventory/catalog-file";

export function BusinessSetup({onComplete}:{onComplete:()=>void}){
  const {colors:C}=useTheme();
  const {height,width}=useWindowDimensions();
  const compact=height<450;
  const bottomSpace=compact?24:40;
  const [step,setStep]=useState(0);
  const [templateSearch,setTemplateSearch]=useState("");
  const shownTemplates=TEMPLATE_REGISTRY.filter(t=>(t.name+" "+t.description).toLowerCase().includes(templateSearch.trim().toLowerCase()));
  const [demo,setDemo]=useState(false);
  const [name,setName]=useState(""),[submitted,setSubmitted]=useState(false);
  const nameRule:FieldRule={kind:"text",label:"Business name",required:true};
  const [address,setAddress]=useState("");
  const [contact,setContact]=useState("");
  const [logo,setLogo]=useState<string|null>(null);
  const mode="light" as const;
  const [accent,setAccent]=useState<ThemeAccent>("forest");
  const [confirmed,setConfirmed]=useState(false);
  const [template,setTemplate]=useState<AvailableTemplateId>("general-retail");
  const [features,setFeatures]=useState<BusinessFeatures>(()=>defaultBusinessFeatures("general-retail"));
  const caps=resolveBusinessCapabilities(template,features),pieceCSV=caps.sellingModes.includes("PIECE"),weightCSV=caps.sellingModes.includes("KILO")&&caps.sellingModes.includes("SACK")&&caps.sellingModes.includes("PESO");
  const usePieceCSV=pieceCSV;
  function changeFeatures(next:BusinessFeatures){setFeatures(next);setCatalog(null);setRetailCatalog(null);setConfirmed(false);}
  const [retailCatalog,setRetailCatalog]=useState<Awaited<ReturnType<typeof pickRetailCatalog>>>(null);
  const [catalog,setCatalog]=useState<Awaited<ReturnType<typeof pickCatalog>>>(null);
  const [recovery,setRecovery]=useState<Backup|null>(null);
  const [recoveryConfirm,setRecoveryConfirm]=useState("");
  async function selectRecovery(){
    setRecovery(null);setRecoveryConfirm("");
    const result=await DocumentPicker.getDocumentAsync({type:"application/json",copyToCacheDirectory:true});if(result.canceled)return;
    setRecovery(validateBackup(await readBackupFile(result.assets[0].uri,result.assets[0].size)));
  }
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const preview=createTheme(mode,accent);
  async function perform(action:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");
    try{await action();}catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{lock.current=false;setBusy(false);}
  }
  async function chooseLogo(){
    const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!permission.granted)throw Error("Photo permission is required.");
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,quality:0.75});
    if(result.canceled)return;
    if(!FileSystem.documentDirectory)throw Error("App storage unavailable.");
    const target=FileSystem.documentDirectory+"business-logo-"+Date.now()+".jpg";
    await FileSystem.copyAsync({from:result.assets[0].uri,to:target});setLogo(target);
  }
  const templateName=getOperationalTemplate(template).name;
  const demoName="DEMO — "+(template==="general-retail"?"General":template==="agrivet"?"AgriVet":templateName);
  async function submitDemo(){
    if(!confirmed)throw Error("Confirm the template first.");
    const products=isSpecializedTemplate(template)?demoSpecializedCatalog(template):isSpecialtyRetail(template)?demoSpecialtyRetail(template):template==="agrivet"?demoCatalog().map(agrivetSetupDraft):(template==="general-retail"||template==="custom-business"?demoRetailCatalog():demoMenuCatalog(template)).map(pieceSetupDraft);
    await createUniversalBusiness({profile:{id:"demo-"+Date.now(),name:demoName,logoUri:null,address:null,contact:null,templateId:template,currency:BUSINESS_CURRENCY},configuration:{templateVersion:1,layoutId:"product-grid",appearance:{mode,preset:accent}}},products);
    onComplete();
  }
  async function submit(){
    if(!name.trim()||!confirmed)throw Error("Enter a business name and confirm your template.");
    const products=usePieceCSV?(retailCatalog?.products??[]).map(pieceSetupDraft):weightCSV?(catalog?.products??[]).map(agrivetSetupDraft):[];
    await createUniversalBusiness({profile:{id:"business-"+Date.now(),name:name.trim(),logoUri:logo,address:address.trim()||null,contact:contact.trim()||null,templateId:template,currency:BUSINESS_CURRENCY},configuration:{features,templateVersion:1,layoutId:"product-grid",appearance:{mode,preset:accent}}},products);
    onComplete();
  }
  const heading=(label:string)=><Text style={{fontWeight:"900",fontSize:UI_TYPE.body,color:C.text}}>{label}</Text>;
  const panel={backgroundColor:C.white,borderColor:C.border,borderWidth:1,borderRadius:C.radiusCard,padding:compact?14:20,gap:12};
  const steps=["Get started","Business details","Template","Appearance","Review"];
  const canNext=step===1?!!name.trim():step===2?confirmed:true;
  function navigate(next:number){setError("");setStep(next);}
  return <SafeAreaView style={{flex:1,backgroundColor:C.bg}}>
    <View style={{paddingHorizontal:16,paddingTop:compact?10:16,paddingBottom:12,gap:8}}>
      <UniPOSBrand compact={compact}/>
      <Text style={{color:C.muted,fontSize:UI_TYPE.body}}>{steps[step]} · {step+1} of {steps.length}</Text>
      <View style={{flexDirection:"row",gap:5}}>{steps.map((label,i)=><View key={label} style={{flex:1,height:5,borderRadius:4,backgroundColor:i<=step?C.greenMid:C.border}}/>)}</View>
    </View>
    <ScrollView key={step} style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingTop:8,paddingBottom:bottomSpace,gap:16}}>
      <View style={{width:"100%",maxWidth:900,alignSelf:"center",gap:16}}>
      {step===0?<View style={{gap:16}}><View style={panel}>{heading("How would you like to start?")}<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Create a business, explore sample products, or recover an existing backup. Sample setup creates a local test business; reset it before setting up a real business.</Text><Button label="Set up my business" disabled={busy||!!recovery} onPress={()=>{setDemo(false);setTemplate("general-retail");setFeatures(defaultBusinessFeatures("general-retail"));setConfirmed(false);setCatalog(null);setRetailCatalog(null);navigate(1);}}/><Button label="Try a sample business" secondary disabled={busy||!!recovery} onPress={()=>{setDemo(true);setTemplate("general-retail");setFeatures(defaultBusinessFeatures("general-retail"));setConfirmed(false);navigate(2);}}/></View>
<View style={panel}><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Already have a UniPOS backup?</Text><Button label="Select backup to recover" secondary disabled={busy} onPress={()=>void perform(selectRecovery)}/>{recovery?<View style={{gap:8}}><Text style={{fontSize:UI_TYPE.body,color:C.text}}>{String(recovery.tables.business_profiles[0].name)} · {recovery.universal?.universal_products.length??recovery.tables.products.length} products · {recovery.tables.sales.length+(recovery.universal?.universal_sales.length??0)} sales</Text><Input rule={{kind:"confirmation",label:"Confirmation",expected:"RESTORE"}} value={recoveryConfirm} onChangeText={setRecoveryConfirm} placeholder="Type RESTORE"/><Button label="Restore business" disabled={busy||recoveryConfirm!=="RESTORE"} onPress={()=>void perform(async()=>{await restoreBackup(recovery,null);onComplete();})}/><Button label="Cancel recovery" secondary disabled={busy} onPress={()=>setRecovery(null)}/></View>:null}</View>
</View>:null}
      {step===1?<View style={panel}>
            {heading("Business details")}
            <Input rule={nameRule} submitted={submitted} value={name} onChangeText={setName} placeholder="Your business name"/>
            <Input rule={{kind:"text",label:"Address (optional)"}} value={address} onChangeText={setAddress}/>
            <Input rule={{kind:"text",label:"Contact (optional)"}} value={contact} onChangeText={setContact}/>
            <View style={{flexDirection:"row",gap:8,alignItems:"center"}}>
              {logo?<Image source={{uri:logo}} style={{width:56,height:56,borderRadius:C.radiusImage}} resizeMode="contain"/>:null}
              <Button label="Choose logo" secondary disabled={busy} onPress={()=>void perform(chooseLogo)}/>
              {logo?<Button label="Remove" secondary disabled={busy} onPress={()=>setLogo(null)}/>:null}
            </View>
          </View>:null}
      {step===2?<View style={panel}>
            {heading("Business template")}
            <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Choose a starting preset. You can customize its features later.</Text><Input inputKind="search" value={templateSearch} onChangeText={setTemplateSearch} placeholder="Find a business template"/><Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>Selected: {templateName}</Text>
            <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{shownTemplates.map(t=><Pressable key={t.id} accessibilityRole="button" accessibilityState={{selected:t.id===template,disabled:t.status!=="available"}} disabled={busy||t.status!=="available"} onPress={()=>{if(isAvailableTemplate(t.id)){setTemplate(t.id);setFeatures(defaultBusinessFeatures(t.id));setConfirmed(false);setCatalog(null);setRetailCatalog(null);}}} style={{width:width>=740?"48%":"100%",minHeight:94,padding:10,borderWidth:1,borderColor:t.id===template?C.greenMid:C.border,borderRadius:C.radiusControl,backgroundColor:t.id===template?C.pale:C.surfaceAlt}}>
              <Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{t.name} · {t.id===template?"Selected":t.status==="available"?"Available":"Coming soon"}</Text>
              <Text style={{color:C.muted,fontSize:UI_TYPE.body}}>{t.description}</Text>
            </Pressable>)}{!shownTemplates.length?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>No matching templates. Try another search.</Text>:null}</View>
            {!demo?<BusinessFeaturePicker templateId={template} value={features} onChange={changeFeatures} disabled={busy}/>:<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Sample businesses use their preset features. Customize after setup.</Text>}
            <Pressable accessibilityRole="checkbox" accessibilityState={{checked:confirmed}} disabled={busy} onPress={()=>setConfirmed(v=>!v)} style={{minHeight:48,paddingVertical:12,paddingHorizontal:10,justifyContent:"center",borderWidth:1,borderColor:confirmed?C.greenMid:C.border,borderRadius:C.radiusControl,backgroundColor:confirmed?C.pale:C.surfaceAlt}}>
              <Text style={{fontSize:UI_TYPE.body,color:C.text}}>{confirmed?"☑":"☐"} I confirm this starting preset. Business Features can be customized later in Settings.</Text>
            </Pressable>
          </View>:null}
      {step===3?<View style={panel}>
            {heading("Appearance")}
            <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Choose your business color theme. Light mode is the default; switch modes anytime in the POS.</Text>
            <ThemePicker value={accent} disabled={busy} onChange={v=>{if(v!=="custom")setAccent(v);}}/>
            <View style={{backgroundColor:preview.bg,borderColor:preview.border,borderWidth:1,borderRadius:preview.radiusCard,padding:12,gap:8}}>
              <View style={{backgroundColor:preview.sidebar,padding:10,borderRadius:preview.radiusControl,flexDirection:"row",gap:8,alignItems:"center"}}>
                {logo?<Image source={{uri:logo}} style={{width:32,height:32}} resizeMode="contain"/>:null}
                <Text style={{fontSize:UI_TYPE.body,color:"#FFFFFF",fontWeight:"800",flex:1}}>{demo?demoName:name.trim()||"Your business"}</Text>
              </View>
              <Text style={{fontSize:UI_TYPE.body,color:preview.text}}>Product Grid</Text>
              <Text style={{fontSize:UI_TYPE.body,color:preview.muted}}>Change your layout and customize colors later in the POS.</Text>
            </View>
          </View>:null}
      {step===4?<View style={{gap:16}}><View style={panel}>{heading(demo?"Review sample business":"Review your business")}<Text style={{fontSize:UI_TYPE.body,color:C.text,fontWeight:"800"}}>{demo?demoName:name.trim()}</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{templateName} · {accent[0].toUpperCase()+accent.slice(1)} · {features.length} features</Text><Text style={{fontSize:UI_TYPE.body,color:C.muted}}>{demo?"80 synthetic products and approximately two years of sample sales, stock deliveries and activity.":usePieceCSV&&retailCatalog?retailCatalog.products.length+" products ready to import.":catalog?catalog.products.length+" products ready to import.":"Start with an empty inventory or import products below."}</Text></View>{!demo&&(pieceCSV||weightCSV)?<View style={panel}>
            {heading("Product catalog (optional)")}
            <Text style={{fontSize:UI_TYPE.body,color:C.muted}}>Download the CSV, fill in your products, then upload it. Leave this empty to start with zero products. Blank stock defaults to zero.{template==="hardware-construction"?" Hardware CSV imports piece products; add measured stock in Inventory after setup.":""}</Text>
            <Button label="Download CSV template" secondary disabled={busy} onPress={()=>void perform(usePieceCSV?()=>shareRetailTemplate(caps.batchExpiry):shareCatalogTemplate)}/>
            <Button label="Upload product CSV" secondary disabled={busy} onPress={()=>void perform(async()=>{if(usePieceCSV){setRetailCatalog(null);const next=await pickRetailCatalog();if(next)setRetailCatalog(next);}else{setCatalog(null);const next=await pickCatalog(true);if(next)setCatalog(next);}})}/>
            {retailCatalog?<View style={{gap:6}}><Text style={{fontSize:UI_TYPE.body,color:C.success}}>{retailCatalog.name} · {retailCatalog.products.length} products validated</Text><Button label="Remove CSV" secondary disabled={busy} onPress={()=>setRetailCatalog(null)}/></View>:null}
            {catalog?<View style={{gap:6}}><Text style={{fontSize:UI_TYPE.body,color:C.success,fontWeight:"800"}}>{catalog.name} · {catalog.products.length} products validated</Text>
              {catalog.products.slice(0,5).map(p=><Text key={p.sku} style={{fontSize:UI_TYPE.body,color:C.text}}>{p.sku} · {p.name} · {p.stock_qty} kg</Text>)}
              {catalog.products.length>5?<Text style={{fontSize:UI_TYPE.body,color:C.muted}}>and {catalog.products.length-5} more</Text>:null}
              <Button label="Remove CSV" secondary disabled={busy} onPress={()=>setCatalog(null)}/>
            </View>:null}
          </View>:null}</View>:null}
      {error?<Text accessibilityRole="alert" style={{fontSize:UI_TYPE.body,color:C.red}}>{error}</Text>:null}
      </View>
    </ScrollView>
    {step>0?<View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:10,paddingHorizontal:16,paddingTop:compact?12:16,paddingBottom:compact?14:20,borderTopWidth:1,borderColor:C.border,backgroundColor:C.white}}>
      <Button label="Back" secondary disabled={busy} onPress={()=>navigate(step===2&&demo?0:step-1)}/>
      {step<4?<Button label="Next" disabled={busy||step!==1&&!canNext} onPress={()=>{if(step===1){setSubmitted(true);if(validateField(name,nameRule))return;}navigate(step+1);}}/>:<Button label={busy?(demo?"Generating sample…":"Working…"):demo?"Generate sample":"Create business & open POS"} disabled={busy||!confirmed||(!demo&&!name.trim())} onPress={()=>void perform(demo?submitDemo:submit)}/>}
    </View>:null}
  </SafeAreaView>;
}
