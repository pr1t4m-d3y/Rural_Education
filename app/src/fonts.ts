import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { FONT } from './theme';

export const fontAssets = { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold };
let done = false;
/** Gives every <Text> the Plus Jakarta Sans face that matches its fontWeight. Call once after fonts load. */
export function installFonts() {
  if (done) return; done = true;
  const T: any = Text; const orig = T.render;
  const face = (st: any) => {
    const w = String(st.fontWeight ?? '400');
    const key = (w === 'bold' ? '700' : w === 'normal' ? '400' : w);
    return (FONT as any)[key] ?? (Number(key) >= 800 ? FONT[800] : Number(key) >= 700 ? FONT[700] : Number(key) >= 600 ? FONT[600] : Number(key) >= 500 ? FONT[500] : FONT[400]);
  };
  const apply = (node: any): any => {
    if (!React.isValidElement(node)) return node;
    const p: any = (node as any).props;
    if (p.style === undefined && p.children && React.isValidElement(p.children)) return React.cloneElement(node as any, {}, apply(p.children));
    const st: any = StyleSheet.flatten(p.style) || {};
    if (st.fontFamily) return node;
    return React.cloneElement(node as any, { style: [p.style, { fontFamily: face(st), fontWeight: undefined }] });
  };
  T.render = function (...args: any[]) { return apply(orig.apply(this, args)); };
}
