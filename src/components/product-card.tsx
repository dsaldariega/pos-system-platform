import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import type { Product } from "@/types";
import {presentLegacyProduct,type CatalogPresentation} from "@/features/pos/catalog-presentation";
import { useTheme } from "@/context/theme";

export function ProductCard({p,onPress,compact=false}:{p:Product;onPress:()=>void;compact?:boolean}){
 return <CatalogCard p={presentLegacyProduct(p)} onPress={onPress} compact={compact}/>;
}
export function CatalogCard({
  p,
  onPress,
  compact=false,
}: {
  p: CatalogPresentation;
  onPress: () => void;
  compact?:boolean;
}) {
  const { colors: C } = useTheme();
  const out = p.outOfStock;
  const low = p.lowStock;
  const stockColor = out ? C.red : low ? C.warning : C.success;
  const stockBg = out ? C.redBg : low ? C.warningBg : C.successBg;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        p.name +
        (out
          ? ", out of stock"
          : ", " + p.stockLabel + " available")
      }
      accessibilityState={{ disabled: !p.selectable }}
      disabled={!p.selectable}
      onPress={onPress}
      style={({ pressed }) => ({
        width: "100%",
        height: compact ? 218 : 246,
        minHeight: compact ? 218 : 246,
        maxHeight: compact ? 218 : 246,
        flexGrow: 0,
        flexShrink: 0,
        padding: 10,
        backgroundColor: C.white,
        borderRadius: C.radiusCard,
        borderWidth: 1,
        borderColor: out ? C.red : C.border,
        opacity: pressed ? 0.86 : 1,
        gap: compact ? 6 : 9,
        overflow: "hidden",
        elevation: 1,
      })}
    >
      <View
        style={{
          height: compact ? 64 : 88,
          width: "100%",
          borderRadius: C.radiusImage,
          borderWidth: 1,
          borderColor: C.border,
          overflow: "hidden",
          backgroundColor: C.surfaceAlt,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {p.imageUri ? (
          <Image
            source={{ uri: p.imageUri }}
            resizeMode="cover"
            style={{ width: "100%", height: "100%" }}
          />
        ) : (
          <View
            style={{ alignItems: "center", justifyContent: "center", gap: 3 }}
          >
            <Text style={{ fontSize: 22, color: C.muted }}>▧</Text>
            <Text style={{ fontSize: 10, fontWeight: "700", color: C.muted }}>
              Product image
            </Text>
          </View>
        )}
      </View>
      <View style={{ flex: 1, justifyContent: "space-between", gap: 7 }}>
        <View style={{ gap: 3 }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 10,
              fontWeight: "800",
              textTransform: "uppercase",
              color: C.greenMid,
              letterSpacing: 0.35,
            }}
          >
            {p.category}
          </Text>
          <Text
            numberOfLines={2}
            style={{
              minHeight: 36,
              fontSize: 13,
              lineHeight: 18,
              fontWeight: "800",
              color: C.text,
            }}
          >
            {p.name}
          </Text>
        </View>
        <View style={{ gap: 4 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 4,
            }}
          >
            <View
              style={{
                alignSelf: "flex-start",
                paddingHorizontal: 7,
                paddingVertical: 4,
                borderRadius: C.radiusBadge,
                backgroundColor: stockBg,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: low || out ? "800" : "600",
                  color: stockColor,
                }}
              >
                {out ? "Out of stock" : p.stockLabel}
              </Text>
            </View>
            {low && (
              <Text
                style={{ fontSize: 9, fontWeight: "800", color: C.warning }}
              >
                LOW
              </Text>
            )}
          </View>
          <Text
            style={{
              fontSize: 15,
              fontWeight: "900",
              color: C.greenMid,
              fontVariant: ["tabular-nums"],
            }}
          >
            {p.priceLabel}
            <Text style={{ fontSize: 10, fontWeight: "600", color: C.muted }}>
              {p.priceUnit}
            </Text>
          </Text>
          <Text style={{ fontSize: 11, color: C.muted }}>
            {p.secondaryPriceLabel}
          </Text>
        </View>
      </View>
      {out && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: C.modeOverlay,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: C.red,
              backgroundColor: C.redBg,
              borderColor: C.red,
              borderWidth: 1,
              borderRadius: C.radiusBadge,
              paddingHorizontal: 10,
              paddingVertical: 6,
              fontSize: 11,
              fontWeight: "900",
            }}
          >
            OUT OF STOCK
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function CatalogListRow({p,onPress}:{p:CatalogPresentation;onPress:()=>void}){
 const {colors:C}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityLabel={p.name+", "+(p.outOfStock?"out of stock":p.stockLabel+" available")} accessibilityState={{disabled:!p.selectable}} disabled={!p.selectable} onPress={onPress} style={{flexDirection:"row",alignItems:"center",gap:10,padding:10,minHeight:60,borderRadius:C.radiusCard,borderWidth:1,borderColor:C.border,backgroundColor:C.white,opacity:p.selectable?1:0.65}}>
 {p.imageUri?<Image source={{uri:p.imageUri}} style={{width:42,height:42,borderRadius:C.radiusImage}}/>:<View style={{width:42,height:42,backgroundColor:C.bg,borderRadius:C.radiusImage}}/>}
 <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{color:C.text,fontWeight:"800"}}>{p.name}</Text><Text numberOfLines={1} style={{color:C.muted,fontSize:11}}>{p.sku} · {p.category}</Text><Text numberOfLines={1} style={{fontSize:11,fontWeight:"700",color:p.outOfStock?C.red:p.lowStock?C.warning:C.success}}>{p.outOfStock?"Out of stock":p.stockLabel+(p.lowStock?" · Low stock":" available")}</Text></View>
 <Text style={{color:C.green,fontWeight:"800"}}>{p.priceLabel}{p.priceUnit}</Text>
 </Pressable>;
}
