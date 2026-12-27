import {UniPOSBrand} from "@/components/unipos-brand";
import {createDefaultBusinessConfiguration} from "../business/configuration";
import {CanonicalHost} from "../screens/canonical-host";
import React, { createContext, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { Product } from "@/types";
import type { BusinessDefinition } from "@/business/types";
import { getBusinessDefinition } from "@/db/business-repository";
import { getProducts } from "@/db/repository";
import {upgradeExistingAgriVet} from "@/db/upgrade-existing-business";
import { useTheme } from "@/context/theme";
import { BusinessSetup } from "@/features/onboarding/business-setup";
type Value = {
  items: Product[];
  loading: boolean;
  business: BusinessDefinition;
  refresh: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  restart: () => void;
};
const Ctx = createContext<Value | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Product[]>([]);
  const [business, setBusiness] = useState<BusinessDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [upgradeIssue,setUpgradeIssue]=useState("");
  const { colors: C, setAppearance } = useTheme();
  const refresh = async () => {
    if (!business) throw new Error("Business is not configured.");
    setItems(await getProducts(business.profile.id));
  };
  const refreshProfile=async()=>{const next=await getBusinessDefinition();if(!next)throw Error("Business missing.");setBusiness(next);};
  const restart=()=>{setLoading(true);setAttempt(n=>n+1);};
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);setUpgradeIssue("");
    async function initialize() {
      try {
        let definition = await getBusinessDefinition();
        if(definition?.operationalEngine==="legacy"&&definition.profile.templateId==="agrivet"){
          try{await upgradeExistingAgriVet(definition.profile.id);definition=await getBusinessDefinition();}
          catch(e){if(active)setUpgradeIssue(e instanceof Error?e.message:String(e));}
        }
        const products = definition&&definition.operationalEngine!=="universal"&&definition.profile.templateId==="agrivet" ? await getProducts(definition.profile.id) : [];
        if (active) {
          // An unconfigured database must never inherit a deleted business’s theme.
          setAppearance(definition?.configuration.appearance ?? createDefaultBusinessConfiguration().appearance);
          setBusiness(definition); setItems(products);
        }
      } catch (failure) {
        if (active) setError(failure instanceof Error ? failure.message : String(failure));
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialize();
    return () => { active = false; };
  }, [attempt]);
  if (loading || error) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12, backgroundColor: C.bg }}>
        <UniPOSBrand centered tagline={!error}/>
        {loading ? <ActivityIndicator color={C.greenMid} /> : null}
        <Text style={{ color: C.text, fontSize: 20, fontWeight: "700", textAlign: "center" }}>
          {loading ? "Preparing UniPOS" : error ? "Unable to open local data" : "No business configured"}
        </Text>
        <Text style={{ color: C.muted, textAlign: "center" }}>
          {loading ? "Checking local database." : error ? error : "Set up your business to get started."}
        </Text>
        {error ? <Pressable accessibilityRole="button" onPress={() => setAttempt(n => n + 1)} style={{ padding: 14, borderRadius: C.radiusControl, backgroundColor: C.primaryButton }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Retry</Text>
        </Pressable> : null}
      </View>
    );
  }
  if (!business) return <BusinessSetup onComplete={() => { setLoading(true); setAttempt(n=>n+1); }} />;
  if(business.operationalEngine==="universal"||business.profile.templateId==="general-retail")return <CanonicalHost key={business.profile.id} business={business} restart={restart} refreshProfile={refreshProfile}/>;
  return (
    <Ctx.Provider value={{ items, loading, business, refresh, refreshProfile, restart }}><View style={{flex:1}}>{upgradeIssue?<View style={{backgroundColor:C.warningBg,paddingHorizontal:12,paddingVertical:8,gap:4}}><Text style={{color:C.text,fontWeight:"800"}}>Universal upgrade paused — existing data preserved</Text><Text style={{color:C.text}} numberOfLines={3}>{upgradeIssue}</Text><Text style={{color:C.text}}>Resolve the issue and reopen UniPOS when no order is active.</Text></View>:null}<View style={{flex:1}}>{children}</View></View></Ctx.Provider>
  );
}
export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw Error("AppProvider missing");
  return v;
}
