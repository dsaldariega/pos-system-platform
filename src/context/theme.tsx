import React,{createContext,useContext,useMemo,useState} from 'react';
import type {ReactNode} from 'react';

export type ThemeMode='light'|'dark';
export type ThemeAccent='forest'|'ocean'|'terracotta'|'plum';
export type ThemeColors={green:string;greenMid:string;pale:string;bg:string;white:string;border:string;text:string;muted:string;red:string;redBg:string};
const accents:Record<ThemeAccent,{green:string;greenMid:string;pale:string}>={forest:{green:'#1B4332',greenMid:'#2D6A4F',pale:'#D8F3DC'},ocean:{green:'#0F3D5E',greenMid:'#1D6FA5',pale:'#DCEEFB'},terracotta:{green:'#7C2D12',greenMid:'#B45309',pale:'#FEF3C7'},plum:{green:'#4C1D95',greenMid:'#6D28D9',pale:'#EDE9FE'}};
export function createTheme(mode:ThemeMode,accent:ThemeAccent):ThemeColors{
 const a=accents[accent];
 if(mode==='dark')return {...a,green:a.greenMid,greenMid:a.green,pale:'#29352F',bg:'#121513',white:'#1B201D',border:'#2E3631',text:'#F1F5F2',muted:'#9BA69F',red:'#F87171',redBg:'#4B2424'};
 return {...a,bg:'#F5F5F0',white:'#FFFFFF',border:'#E2E4DC',text:'#1E2420',muted:'#647068',red:'#B91C1C',redBg:'#FEE2E2'};
}
type ThemeValue={mode:ThemeMode;accent:ThemeAccent;colors:ThemeColors;setMode:(mode:ThemeMode)=>void;setAccent:(accent:ThemeAccent)=>void};
const ThemeContext=createContext<ThemeValue|null>(null);
export function ThemeProvider({children}:{children:ReactNode}){const [mode,setMode]=useState<ThemeMode>('light');const [accent,setAccent]=useState<ThemeAccent>('forest');const colors=useMemo(()=>createTheme(mode,accent),[mode,accent]);return <ThemeContext.Provider value={{mode,accent,colors,setMode,setAccent}}>{children}</ThemeContext.Provider>}
export function useTheme(){const value=useContext(ThemeContext);if(!value)throw Error('ThemeProvider missing');return value}
