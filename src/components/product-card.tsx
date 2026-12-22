import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import type { Product } from "@/types";
import { useTheme } from "@/context/theme";

export function ProductCard({
  p,
  onPress,
  compact=false,
}: {
  p: Product;
  onPress: () => void;
  compact?:boolean;
}) {
  const { colors: C } = useTheme();
  const out = p.stock_qty <= 0;
  const low = !out && p.stock_qty <= p.low_stock_threshold;
  const stockColor = out ? C.red : low ? C.warning : C.success;
  const stockBg = out ? C.redBg : low ? C.warningBg : C.successBg;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        p.name +
        (out
          ? ", out of stock"
          : ", " + p.stock_qty.toFixed(2) + " kilograms available")
      }
      accessibilityState={{ disabled: out }}
      disabled={out}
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
        {p.image_uri ? (
          <Image
            source={{ uri: p.image_uri }}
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
                {out ? "Out of stock" : p.stock_qty.toFixed(2) + " kg"}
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
            ₱{p.price_per_kg.toFixed(2)}
            <Text style={{ fontSize: 10, fontWeight: "600", color: C.muted }}>
              /kg
            </Text>
          </Text>
          <Text style={{ fontSize: 11, color: C.muted }}>
            ₱{p.sack_price.toFixed(2)} / {p.sack_kg} kg sack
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
