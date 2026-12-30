import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DocumentPicker from "expo-document-picker";
import { CATALOG_CSV_TEMPLATE, parseCatalogCsv } from "@/templates/catalog-csv";
export async function shareCatalogTemplate(){
  if(!FileSystem.cacheDirectory)throw Error("App storage unavailable.");
  const uri=FileSystem.cacheDirectory+"unipos-agrivet-product-template.csv";
  await FileSystem.writeAsStringAsync(uri,CATALOG_CSV_TEMPLATE);
  if(!await Sharing.isAvailableAsync())throw Error("File sharing unavailable.");
  await Sharing.shareAsync(uri,{mimeType:"text/csv"});
}
export async function pickCatalog(canonicalPrecision=false){
  const result=await DocumentPicker.getDocumentAsync({type:["text/csv","text/comma-separated-values","application/vnd.ms-excel"],copyToCacheDirectory:true});
  if(result.canceled)return null;
  if((result.assets[0].size??0)>5_000_000)throw Error("CSV is too large.");
  return {name:result.assets[0].name,products:parseCatalogCsv(await FileSystem.readAsStringAsync(result.assets[0].uri),canonicalPrecision)};
}

import {RETAIL_CSV_TEMPLATE,RETAIL_CSV_METADATA_TEMPLATE,parseRetailCatalog} from "../../templates/retail-csv";
export async function shareRetailTemplate(metadata=false){if(!FileSystem.cacheDirectory)throw Error("Storage unavailable.");const uri=FileSystem.cacheDirectory+"unipos-retail-template.csv";await FileSystem.writeAsStringAsync(uri,metadata?RETAIL_CSV_METADATA_TEMPLATE:RETAIL_CSV_TEMPLATE);if(!await Sharing.isAvailableAsync())throw Error("Sharing unavailable.");await Sharing.shareAsync(uri,{mimeType:"text/csv"});}
export async function pickRetailCatalog(){const result=await DocumentPicker.getDocumentAsync({type:["text/csv","text/comma-separated-values","application/vnd.ms-excel"],copyToCacheDirectory:true});if(result.canceled)return null;if((result.assets[0].size??0)>5_000_000)throw Error("CSV is too large.");return {name:result.assets[0].name,products:parseRetailCatalog(await FileSystem.readAsStringAsync(result.assets[0].uri))};}
