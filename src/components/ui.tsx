import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  ActivityIndicator,
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  StyleSheet,
  type TextInputProps,
} from "react-native";
import { useTheme } from "@/context/theme";
import {TOUCH_TARGET,UI_TYPE} from "../theme/ui-metrics";
import {fieldIsRequired,inputDefaults,semanticInputKind,validateField,type FieldRule,type SemanticInputKind} from "../utils/input-validation";

export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  compact = false,
  tone = "default",
  accessibilityLabel,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  compact?: boolean;
  tone?: "default" | "import" | "export";
  accessibilityLabel?: string;
  busy?: boolean;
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
      accessibilityLabel={accessibilityLabel??label}
      accessibilityState={{ disabled:disabled||busy,busy }}
      disabled={disabled||busy}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: TOUCH_TARGET,
        minWidth: TOUCH_TARGET,
        paddingHorizontal: compact ? 10 : 16,
        paddingVertical: compact ? 7 : 10,
        borderRadius: C.radiusControl,
        backgroundColor: actionBg,
        borderWidth: secondary || tone !== "default" ? 1 : 0,
        borderColor:
          tone === "import" ? C.info : tone === "export" ? C.success : C.border,
        opacity: busy ? 0.8 : disabled ? 0.42 : pressed ? 0.78 : 1,
        flexDirection:"row",
        gap:8,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      {busy?<ActivityIndicator size="small" color={actionText}/>:null}
      <Text
        style={{
          flexShrink:1,
          fontSize: compact ? UI_TYPE.body : UI_TYPE.emphasis,
          fontWeight: "800",
          textAlign:"center",
          color: actionText,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export type InputProps={
 value:string;
 onChangeText:(value:string)=>void;
 placeholder?:string;
 keyboardType?:TextInputProps["keyboardType"];
 autoFocus?:boolean;
 onSubmitEditing?:()=>void;
 onBlur?:TextInputProps["onBlur"];
 multiline?:boolean;
 autoCapitalize?:TextInputProps["autoCapitalize"];
 autoCorrect?:boolean;
 editable?:boolean;
 accessibilityLabel?:string;
 /** Derive the native instance ref from the installed React Native component. */
 inputRef?:React.ComponentPropsWithRef<typeof TextInput>["ref"];
 /** Opt-in semantics; existing callers keep their original keyboard behavior. */
 inputKind?:SemanticInputKind;
 rule?:FieldRule;
 label?:string;
 required?:boolean;
 hint?:string;
 error?:string;
 submitted?:boolean;
};

export function Input({
 value,onChangeText,placeholder,keyboardType,autoFocus=false,onSubmitEditing,onBlur,
 multiline=false,autoCapitalize,autoCorrect,editable=true,accessibilityLabel,inputRef,
 inputKind,rule,label,required,hint,error,submitted=false,
}:InputProps){
 const {colors:C}=useTheme();
 const [touched,setTouched]=useState(false);
 const kind=inputKind??(rule?semanticInputKind(rule):"text");
 const defaults=inputDefaults(kind);
 const isRequired=required??(rule?fieldIsRequired(rule):false);
 const issue=error||(rule&&(touched||submitted)?validateField(value,rule):undefined);
 const fieldLabel=label??rule?.label;
 const control=<TextInput
   ref={inputRef}
   value={value}
   onChangeText={onChangeText}
   placeholder={placeholder}
   placeholderTextColor={C.muted}
   keyboardType={keyboardType??defaults.keyboardType}
   autoFocus={autoFocus}
   multiline={multiline}
   autoCapitalize={autoCapitalize??defaults.autoCapitalize}
   autoCorrect={autoCorrect??defaults.autoCorrect}
   editable={editable}
   accessibilityLabel={accessibilityLabel??fieldLabel??placeholder}
   accessibilityHint={[isRequired?"Required":undefined,issue||hint].filter(Boolean).join(". ")||undefined}
   returnKeyType={multiline?"default":"done"}
   onSubmitEditing={onSubmitEditing}
   onBlur={event=>{setTouched(true);onBlur?.(event);}}
   style={{
    minHeight:multiline?96:TOUCH_TARGET,
    textAlignVertical:multiline?"top":"center",
    opacity:editable?1:0.65,
    paddingHorizontal:14,
    paddingVertical:10,
    borderRadius:C.radiusControl,
    borderWidth:1,
    borderColor:issue?C.red:C.border,
    backgroundColor:C.surfaceAlt,
    color:C.text,
    fontSize:UI_TYPE.emphasis,
   }}
 />;
 // Keep legacy/search layout unchanged; semantic fields retain a stable wrapper as errors appear.
 if(!fieldLabel&&!hint&&!issue&&!rule&&!required&&(!inputKind||inputKind==="search"))return control;
 return <View style={{gap:4}}>
   {fieldLabel?<Text style={{fontSize:UI_TYPE.body,fontWeight:"700",color:C.text}}>{fieldLabel}{isRequired?" *":""}</Text>:null}
   {control}
   {issue?<Text accessibilityLiveRegion="polite" style={{fontSize:UI_TYPE.caption,color:C.red}}>{issue}</Text>:hint?<Text style={{fontSize:UI_TYPE.caption,color:C.muted}}>{hint}</Text>:null}
 </View>;
}

export function FilterDropdown({
  label,
  value,
  options,
  onSelect, actionMode=false,disabled=false,
}: {
  label: string;
  value: string;
  options: { label: string; value: string; shortLabel?:string }[];
  onSelect: (value: string) => void;
  actionMode?:boolean;disabled?:boolean;
}) {
  const { colors: C } = useTheme();
  const [open,setOpen]=useState(false);
  const [anchor,setAnchor]=useState({x:0,y:0,width:0,height:0});
  const trigger=useRef<React.ComponentRef<typeof View>>(null);
  const {width,height}=useWindowDimensions();
  const selected=options.find(o=>o.value===value);
  const menuWidth=Math.min(Math.max(anchor.width,250),width-16);
  const menuHeight=Math.min(Math.max(options.length*TOUCH_TARGET+8,52),260,Math.max(52,height-24));
  const below=height-anchor.y-anchor.height-8,above=anchor.y-8;
  const top=below>=menuHeight||below>=above?Math.min(anchor.y+anchor.height+4,height-menuHeight-8):Math.max(8,anchor.y-menuHeight-4);
  const left=Math.max(8,Math.min(anchor.x,width-menuWidth-8));
  const unavailable=disabled||options.length===0;
  const request=useRef(0);
  const close=()=>{request.current++;setOpen(false);};
  useEffect(()=>{request.current++;setOpen(false);return()=>{request.current++;};},[width,height,unavailable]);
  function show(){if(unavailable)return;const id=++request.current;trigger.current?.measureInWindow((x,y,w,h)=>{if(id===request.current&&w>0&&h>0){setAnchor({x,y,width:w,height:h});setOpen(true);}});}
  return <View ref={trigger} collapsable={false}>
    <Pressable accessibilityRole="button" accessibilityLabel={actionMode?label:label+": "+(selected?.label??value)} accessibilityState={{expanded:open&&!unavailable,disabled:unavailable}} disabled={unavailable} onPress={show} style={({pressed})=>({minHeight:TOUCH_TARGET,minWidth:126,maxWidth:250,paddingHorizontal:12,paddingVertical:7,borderRadius:C.radiusControl,borderWidth:1,borderColor:open?C.greenMid:C.border,backgroundColor:C.surfaceAlt,flexDirection:"row",alignItems:"center",gap:6,opacity:unavailable?0.48:pressed?0.8:1})}>
      {actionMode?<Text numberOfLines={1} ellipsizeMode="tail" style={{flexShrink:1,minWidth:0,fontSize:UI_TYPE.body,fontWeight:"800",color:C.text}}>{label}</Text>:<View style={{flexDirection:"row",alignItems:"center",flexShrink:1,minWidth:0,gap:4}}><Text numberOfLines={1} style={{flexShrink:0,fontSize:UI_TYPE.caption,fontWeight:"700",color:C.muted}}>{label}:</Text><Text numberOfLines={1} ellipsizeMode="tail" style={{flexShrink:1,minWidth:0,fontSize:UI_TYPE.body,fontWeight:"800",color:C.text}}>{selected?.shortLabel??selected?.label??value}</Text></View>}
      <View style={{width:14,height:14,flexShrink:0,marginLeft:"auto",alignItems:"center",justifyContent:"center"}}><View style={{width:8,height:8,borderRightWidth:2,borderBottomWidth:2,borderColor:C.muted,transform:[{rotate:open?"225deg":"45deg"},{translateY:-1}]}}/></View>
    </Pressable>
    <Modal visible={open&&!unavailable} transparent animationType="none" onRequestClose={close}>
      <View style={{flex:1}}>
        <Pressable accessibilityLabel="Dismiss menu" onPress={close} style={StyleSheet.absoluteFill}/>
        <View style={{position:"absolute",left,top,width:menuWidth,maxHeight:menuHeight,padding:4,borderRadius:C.radiusControl,borderWidth:1,borderColor:C.border,backgroundColor:C.white,elevation:8,shadowColor:"#000",shadowOpacity:0.16,shadowRadius:8,shadowOffset:{width:0,height:3}}}>
          <ScrollView keyboardShouldPersistTaps="handled">{options.map(o=><Pressable key={o.value} accessibilityRole="button" accessibilityState={{selected:!actionMode&&o.value===value,disabled:unavailable}} disabled={unavailable} onPress={()=>{close();if(!unavailable)onSelect(o.value);}} style={({pressed})=>({minHeight:TOUCH_TARGET,paddingHorizontal:10,paddingVertical:8,flexDirection:"row",alignItems:"center",gap:8,borderRadius:C.radiusControl,backgroundColor:o.value===value?C.pale:pressed?C.surfaceAlt:C.white})}><Text style={{flex:1,color:C.text,fontSize:UI_TYPE.body,fontWeight:o.value===value?"800":"600"}}>{o.label}</Text>{!actionMode&&o.value===value?<Text style={{fontSize:UI_TYPE.body,color:C.greenMid,fontWeight:"800"}}>✓</Text>:null}</Pressable>)}</ScrollView>
        </View>
      </View>
    </Modal>
  </View>;
}

/** Separate sibling backdrop: touches inside the dialog never dismiss it. */
export function DialogBackdrop({onClose}:{onClose:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel="Close dialog" onPress={onClose} style={StyleSheet.absoluteFill}/>;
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
      <Text style={{ fontSize:UI_TYPE.heading, fontWeight: "900", color: C.text }}>
        {title}
      </Text>
      {description ? (
        <Text style={{ fontSize: UI_TYPE.body, color: C.muted }}>{description}</Text>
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
          minHeight: 108,
          width: "100%",
          flex: 1,
          alignSelf: "stretch",
          padding: 12,
          borderRadius: C.radiusCard,
          borderWidth: 1,
          borderColor: C.border,
          backgroundColor: C.white,
          gap: 8,
          elevation: 1,
          justifyContent: "space-between",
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
  title?: string;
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
      {title || description ? <View style={{ gap: 3 }}>
        {title ? <Text accessibilityRole="header" style={{ fontSize:UI_TYPE.emphasis, fontWeight: "900", color: C.text }}>{title}</Text> : null}
        {description ? (
          <Text style={{ fontSize: UI_TYPE.body, color: C.muted }}>{description}</Text>
        ) : null}
      </View> : null}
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
    let active=true;
    opacity.setValue(0);
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{if(active)Animated.timing(opacity,{toValue:1,duration:reduced?0:180,useNativeDriver:true}).start();}).catch(()=>{if(active)opacity.setValue(1);});
    return ()=>{active=false;opacity.stopAnimation();};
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
      <Text style={{ fontSize: UI_TYPE.body, fontWeight: "800", color: fg }}>
        {message}
      </Text>
    </Animated.View>
  );
}

export function ActionMenu({label="Manage",actions,disabled=false}:{label?:string;actions:readonly {label:string;onPress:()=>void}[];disabled?:boolean}){
 return <FilterDropdown label={label} value="" actionMode disabled={disabled||!actions.length} options={actions.map((a,i)=>({label:a.label,value:String(i)}))} onSelect={v=>actions[Number(v)]?.onPress()}/>;
}
export function InlineNotice({message,tone="info"}:{message:string;tone?:"info"|"error"|"success"|"warning"}){
 const {colors:C}=useTheme();const color=tone==="error"?C.red:tone==="success"?C.success:tone==="warning"?C.warning:C.info;
 const backgroundColor=tone==="error"?C.redBg:tone==="success"?C.successBg:tone==="warning"?C.warningBg:C.infoBg;
 return <View accessibilityRole={tone==="error"?"alert":undefined} accessibilityLiveRegion="polite" style={{padding:8,gap:4,borderRadius:C.radiusControl,backgroundColor,borderWidth:1,borderColor:color}}><Text style={{color,fontSize:UI_TYPE.body,fontWeight:"700"}}>{message}</Text></View>;
}

/** Distinguish a pending read from a genuinely empty result. */
export function LoadingNotice({label="Loading…"}:{label?:string}){
 const {colors:C}=useTheme();
 return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{busy:true}} style={{flexDirection:"row",alignItems:"center",gap:8,padding:10,borderRadius:C.radiusControl,backgroundColor:C.surfaceAlt}}><ActivityIndicator size="small" color={C.text}/><Text style={{flexShrink:1,color:C.muted,fontSize:UI_TYPE.body}}>{label}</Text></View>;
}
export function EmptyState({title,description,actionLabel,onAction}:{title:string;description?:string;actionLabel?:string;onAction?:()=>void}){
 const {colors:C}=useTheme();
 return <View style={{alignItems:"center",justifyContent:"center",padding:16,gap:6}}><Text accessibilityRole="header" style={{color:C.text,fontWeight:"800",fontSize:UI_TYPE.emphasis,textAlign:"center"}}>{title}</Text>{description?<Text style={{color:C.muted,fontSize:UI_TYPE.body,textAlign:"center"}}>{description}</Text>:null}{actionLabel&&onAction?<Button compact secondary label={actionLabel} onPress={onAction}/>:null}</View>;
}
