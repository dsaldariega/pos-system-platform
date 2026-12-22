import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTheme } from "@/context/theme";

export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  compact = false,
  tone = "default",
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  compact?: boolean;
  tone?: "default" | "import" | "export";
}) {
  const { colors: C } = useTheme();
  const actionBg =
    tone === "import"
      ? C.infoBg
      : tone === "export"
        ? C.successBg
        : secondary
          ? C.surfaceAlt
          : C.primaryButton;
  const actionText =
    tone === "import"
      ? C.info
      : tone === "export"
        ? C.success
        : secondary
          ? C.text
          : "#FFFFFF";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: compact ? 40 : 48,
        paddingHorizontal: compact ? 13 : 18,
        paddingVertical: compact ? 8 : 13,
        borderRadius: compact ? C.radiusCompact : C.radiusControl,
        backgroundColor: actionBg,
        borderWidth: secondary || tone !== "default" ? 1 : 0,
        borderColor:
          tone === "import" ? C.info : tone === "export" ? C.success : C.border,
        opacity: disabled ? 0.42 : pressed ? 0.78 : 1,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <Text
        style={{
          fontSize: compact ? 12 : 14,
          fontWeight: "900",
          color: actionText,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Input({
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  autoFocus = false,
  onSubmitEditing,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: any;
  autoFocus?: boolean;
  onSubmitEditing?: () => void;
}) {
  const { colors: C } = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={C.muted}
      keyboardType={keyboardType}
      autoFocus={autoFocus}
      returnKeyType="done"
      onSubmitEditing={onSubmitEditing}
      style={{
        minHeight: 48,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: C.radiusControl,
        borderWidth: 1,
        borderColor: C.border,
        backgroundColor: C.surfaceAlt,
        color: C.text,
        fontSize: 15,
      }}
    />
  );
}

export function FilterDropdown({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onSelect: (value: string) => void;
}) {
  const { colors: C } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ position: "relative", zIndex: 30 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => ({
          minHeight: 44,
          minWidth: 116,
          maxWidth: 200,
          paddingHorizontal: 12,
          borderRadius: C.radiusCompact,
          borderWidth: 1,
          borderColor: open ? C.greenMid : C.border,
          backgroundColor: C.surfaceAlt,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text
          numberOfLines={1}
          style={{ flex: 1, fontSize: 12, fontWeight: "800", color: C.text }}
        >
          {label}: {value}
        </Text>
        <Text style={{ fontSize: 13, color: C.muted }}>{open ? "⌃" : "⌄"}</Text>
      </Pressable>
      {open && (
        <>
          <Pressable
            onPress={() => setOpen(false)}
            style={{
              position: "absolute",
              top: 0,
              bottom: -600,
              left: -600,
              right: -600,
              zIndex: 1,
            }}
          />
          <View
            style={{
              position: "absolute",
              top: 48,
              left: 0,
              width: 220,
              maxHeight: 280,
              zIndex: 2,
              backgroundColor: C.surfaceAlt,
              borderWidth: 1,
              borderColor: C.border,
              borderRadius: C.radiusControl,
              padding: 5,
              elevation: 8,
              shadowColor: "#000",
              shadowOpacity: 0.16,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 5 },
            }}
          >
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    onSelect(option.value);
                    setOpen(false);
                  }}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: 10,
                    paddingVertical: 9,
                    borderRadius: C.radiusCompact,
                    backgroundColor:
                      option.value === value ? C.pale : "transparent",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: option.value === value ? "900" : "600",
                      color: C.text,
                    }}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </>
      )}
    </View>
  );
}

export function ScreenHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const { colors: C } = useTheme();
  return (
    <View style={{ width: "100%", gap: 3 }}>
      <Text style={{ fontSize: 22, fontWeight: "900", color: C.text }}>
        {title}
      </Text>
      {description ? (
        <Text style={{ fontSize: 12, color: C.muted }}>{description}</Text>
      ) : null}
    </View>
  );
}

export function SummaryCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: any;
}) {
  const { colors: C } = useTheme();
  return (
    <View
      style={[
        {
          minHeight: 120,
          width: "100%",
          flex: 1,
          alignSelf: "stretch",
          padding: 13,
          borderRadius: C.radiusCard,
          borderWidth: 1,
          borderColor: C.border,
          backgroundColor: C.white,
          gap: 8,
          elevation: 1,
          justifyContent: "flex-start",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Panel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: any;
}) {
  const { colors: C } = useTheme();
  return (
    <View
      style={[
        {
          padding: 13,
          borderRadius: C.radiusCard,
          borderWidth: 1,
          borderColor: C.border,
          backgroundColor: C.white,
          gap: 9,
          elevation: 1,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function TablePanel({
  title,
  description,
  search,
  filters,
  actions,
  children,
  style,
}: {
  title: string;
  description?: string;
  search?: React.ReactNode;
  filters?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  style?: any;
}) {
  const { colors: C } = useTheme();
  return (
    <View
      style={[
        {
          padding: 13,
          borderRadius: C.radiusCard,
          borderWidth: 1,
          borderColor: C.border,
          backgroundColor: C.white,
          gap: 10,
          elevation: 1,
          width: "100%",
          alignSelf: "stretch",
        },
        style,
      ]}
    >
      <View style={{ gap: 3 }}>
        <Text style={{ fontSize: 15, fontWeight: "900", color: C.text }}>
          {title}
        </Text>
        {description ? (
          <Text style={{ fontSize: 12, color: C.muted }}>{description}</Text>
        ) : null}
      </View>
      {search || filters || actions ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            width: "100%",
          }}
        >
          {search ? (
            <View style={{ flex: 1, minWidth: 190 }}>{search}</View>
          ) : null}
          {filters ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              {filters}
            </View>
          ) : null}
          {actions ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                flexWrap: "wrap",
                marginLeft: "auto",
              }}
            >
              {actions}
            </View>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function ToastNotification({
  message,
  type = "info",
  bottom = 12,
}: {
  message: string;
  type?: "success" | "warning" | "error" | "info";
  bottom?: number;
}) {
  const { colors: C } = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const bg =
    type === "success"
      ? C.successBg
      : type === "warning"
        ? C.warningBg
        : type === "error"
          ? C.redBg
          : C.infoBg;
  const fg =
    type === "success"
      ? C.success
      : type === "warning"
        ? C.warning
        : type === "error"
          ? C.red
          : C.info;
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [opacity, message]);
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        bottom,
        padding: 13,
        borderRadius: C.radiusToast,
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: fg,
        elevation: 8,
        opacity,
        transform: [
          {
            translateY: opacity.interpolate({
              inputRange: [0, 1],
              outputRange: [5, 0],
            }),
          },
        ],
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: "800", color: fg }}>
        {message}
      </Text>
    </Animated.View>
  );
}
