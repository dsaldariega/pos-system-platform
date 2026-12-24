/** Only the latest single-line removal may be undone. Preserve the original quote,
 * including accumulated legacy rounding, rather than recalculating a removed line. */
export type RemovalUndo<T>={before:T[];after:T[];label:string};
export function createRemovalUndo<T>(before:T[],after:T[],label:string):RemovalUndo<T>|null{
 if(before.length!==after.length+1)return null;
 let i=0;
 for(const line of before){if(i<after.length&&line===after[i])i++;}
 return i===after.length?{before,after,label}:null;
}
export function restoreRemoval<T>(undo:RemovalUndo<T>|null,current:T[]):T[]|null{
 return undo&&undo.after===current?undo.before:null;
}
