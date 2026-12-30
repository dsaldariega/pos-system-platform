import {UniPOSBrand} from "@/components/unipos-brand";
import {createDefaultBusinessConfiguration} from "../business/configuration";
import {CanonicalHost} from "../screens/canonical-host";
import React, { createContext, useContext, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { Product } from "@/types";
import type { BusinessDefinition } from "@/business/types";
import { getBusinessDefinition } from "@/db/business-repository";
import {resolveBusinessStartup,type StartupResolution} from "../business/startup-resolution";
import {MigrationRecoveryScreen} from "../screens/migration-recovery-screen";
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
export function AppProvider(_props: { children: React.ReactNode }) {
  const [resolution,setResolution]=useState<StartupResolution|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { colors: C, setAppearance } = useTheme();
  const refreshProfile=async()=>{const next=await getBusinessDefinition();if(!next||next.operationalEngine!=="universal")throw Error("Universal business unavailable.");setResolution({kind:"ready",business:next});};
  const restart=()=>{setLoading(true);setAttempt(n=>n+1);};
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);setResolution(null);
    async function initialize() {
      try {
        const next=await resolveBusinessStartup(getBusinessDefinition,upgradeExistingAgriVet);
        if(active){setAppearance(next.kind==="setup"?createDefaultBusinessConfiguration().appearance:next.business.configuration.appearance);setResolution(next);}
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
  if(!resolution)return null;
  if(resolution.kind==="setup")return <BusinessSetup onComplete={restart}/>;
  if(resolution.kind==="recovery")return <MigrationRecoveryScreen key={resolution.business.profile.id} business={resolution.business} reason={resolution.reason} onRetry={restart}/>;
  return <CanonicalHost key={resolution.business.profile.id} business={resolution.business} restart={restart} refreshProfile={refreshProfile}/>;
}
export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw Error("Original operational route retired.");
  return v;
}
