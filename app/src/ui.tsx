import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, LayoutAnimation, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, UIManager, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { C, R, shadow, shadowSm } from './theme';
import { onSpeaking, speak, stopSpeech } from './voice';
import { useStore } from './store';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) UIManager.setLayoutAnimationEnabledExperimental(true);
export const animateLayout = () => LayoutAnimation.configureNext({ duration: 200, update: { type: 'easeInEaseOut' } });
export const tap = (kind: 'light' | 'good' | 'bad' = 'light') => {
  try { kind === 'good' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : kind === 'bad' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
};

export type IconName = keyof typeof Ionicons.glyphMap;
export const Icon = ({ name, size = 22, color = C.ink }: { name: string; size?: number; color?: string }) => <Ionicons name={name as IconName} size={size} color={color} />;

export const T = {
  display: { fontSize: 34, fontWeight: '800', color: C.ink, letterSpacing: -1 } as const,
  h1: { fontSize: 28, fontWeight: '800', color: C.ink, letterSpacing: -0.6 } as const,
  h2: { fontSize: 20, fontWeight: '800', color: C.ink, letterSpacing: -0.2 } as const,
  h3: { fontSize: 17, fontWeight: '700', color: C.ink } as const,
  body: { fontSize: 16, lineHeight: 25, color: C.ink, fontWeight: '500' } as const,
  small: { fontSize: 14, lineHeight: 20, color: C.muted, fontWeight: '500' } as const,
  label: { fontSize: 11, lineHeight: 14, color: C.muted, fontWeight: '800', letterSpacing: 1.1 } as const,
};

/** Spring-press wrapper used by every tappable surface. */
export function Press({ children, onPress, style, disabled, onLongPress, hit }: { children: React.ReactNode; onPress?: () => void; style?: any; disabled?: boolean; onLongPress?: () => void; hit?: number }) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  const flat: any = StyleSheet.flatten(style) || {};
  const OUT = ['position', 'top', 'right', 'bottom', 'left', 'zIndex', 'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical'];
  const outer: any = {}; const inner: any = {};
  for (const k of Object.keys(flat)) (OUT.includes(k) ? outer : inner)[k] = flat[k];
  return (
    <Pressable style={outer} disabled={disabled} onPress={() => { tap(); onPress?.(); }} onLongPress={onLongPress} onPressIn={() => to(0.97)} onPressOut={() => to(1)} hitSlop={hit}>
      <Animated.View style={[inner, { alignSelf: 'stretch', flexGrow: 1 }, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Kolam-inspired decorative pattern for hero headers. */
function Pattern() {
  const dots = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) dots.push(<Circle key={`${r}-${c}`} cx={16 + c * 26} cy={16 + r * 26} r={(r + c) % 2 ? 2.2 : 3.4} fill="#fff" opacity={0.16} />);
  return (
    <Svg width={170} height={110} style={{ position: 'absolute', right: -6, top: 0 }}>
      <G>{dots}</G>
    </Svg>
  );
}

export function Screen({ title, subtitle, onBack, right, children, scroll = true, hero, footer, tall }: {
  title?: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode;
  children: React.ReactNode; scroll?: boolean; hero?: boolean; footer?: React.ReactNode; tall?: boolean;
}) {
  const inset = useSafeAreaInsets();
  const op = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(op, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  const hasFooter = !!footer;
  useEffect(() => { if (!hasFooter) return; useStore.getState().set({ fabHide: true }); return () => useStore.getState().set({ fabHide: false }); }, [hasFooter]);
  const head = title ? (
    hero ? (
      <LinearGradient colors={[C.heroA, C.heroB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.headHero, { paddingTop: inset.top + 14, paddingBottom: tall ? 34 : 24 }]}>
        <Pattern />
        <View style={s.headRow}>
          {onBack && <Press onPress={onBack} style={[s.back, { backgroundColor: 'rgba(255,255,255,0.22)' }]} hit={8}><Icon name="arrow-back" color="#fff" /></Press>}
          <View style={{ flex: 1 }}>
            <Text style={[T.h1, { color: '#fff' }]} numberOfLines={2}>{title}</Text>
            {!!subtitle && <Text style={[T.small, { marginTop: 3, color: '#CFF5EC' }]}>{subtitle}</Text>}
          </View>
          {right}
        </View>
      </LinearGradient>
    ) : (
      <View style={[s.head, { paddingTop: inset.top + 10 }]}>
        <View style={s.headRow}>
          {onBack && <Press onPress={onBack} style={s.back} hit={8}><Icon name="arrow-back" /></Press>}
          <View style={{ flex: 1 }}><Text style={T.h1} numberOfLines={2}>{title}</Text>{!!subtitle && <Text style={[T.small, { marginTop: 2 }]}>{subtitle}</Text>}</View>
          {right}
        </View>
      </View>
    )
  ) : <View style={{ height: inset.top }} />;
  const body = scroll ? (
    <ScrollView contentContainerStyle={[s.pad, { paddingBottom: footer ? 24 : 48 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  ) : <View style={[s.pad, { flex: 1 }]}>{children}</View>;
  return (
    <Animated.View style={{ flex: 1, backgroundColor: C.bg, opacity: op, transform: [{ translateY: op.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      {head}{body}{footer && <View style={s.footer}>{footer}</View>}
    </Animated.View>
  );
}

export const Card = ({ children, style, onPress, tint, flat }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; tint?: string; flat?: boolean }) => {
  const st: ViewStyle[] = [s.card, flat ? { shadowOpacity: 0, elevation: 0, borderWidth: 1, borderColor: C.line } : {}, ...(tint ? [{ backgroundColor: tint }] : []), ...(style ? [style] : [])];
  return onPress ? <Press onPress={onPress} style={st}>{children}</Press> : <View style={st}>{children}</View>;
};

export function Btn({ label, onPress, icon, variant = 'primary', disabled, style }: {
  label: string; onPress: () => void; icon?: string; variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'accent'; disabled?: boolean; style?: ViewStyle;
}) {
  const fg = variant === 'primary' || variant === 'accent' ? '#fff' : variant === 'danger' ? C.bad : C.primaryDark;
  const inner = (<>{icon && <Icon name={icon} size={20} color={fg} />}<Text style={[s.btnText, { color: fg }]}>{label}</Text></>);
  const grad = variant === 'primary' ? [C.heroA, C.heroB] : variant === 'accent' ? ['#E88B0C', '#F5B53D'] : null;
  return (
    <Press onPress={onPress} disabled={disabled} style={[{ opacity: disabled ? 0.4 : 1 }, style]}>
      {grad ? (
        <LinearGradient colors={grad as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.btn, shadowSm]}>{inner}</LinearGradient>
      ) : (
        <View style={[s.btn, { backgroundColor: variant === 'soft' ? C.primarySoft : variant === 'danger' ? C.badSoft : 'transparent' }, variant === 'ghost' ? { borderWidth: 1.5, borderColor: C.line } : {}]}>{inner}</View>
      )}
    </Press>
  );
}

export const Chip = ({ label, on, onPress, icon }: { label: string; on?: boolean; onPress?: () => void; icon?: string }) => (
  <Press onPress={onPress} style={[s.chip, on && s.chipOn]}>
    {icon && <Icon name={icon} size={16} color={on ? '#fff' : C.ink} />}
    <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
  </Press>
);

export const Pill = ({ label, color = C.primaryDark, bg = C.primarySoft, icon }: { label: string; color?: string; bg?: string; icon?: string }) => (
  <View style={[s.pill, { backgroundColor: bg }]}>
    {icon && <Icon name={icon} size={13} color={color} />}
    <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
  </View>
);

export const Bar = ({ value, color = C.primary, h = 8 }: { value: number; color?: string; h?: number }) => {
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: Math.max(3, Math.min(100, value)), duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [value]);
  return <View style={{ height: h, backgroundColor: C.line, borderRadius: h, overflow: 'hidden' }}><Animated.View style={{ width: w.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), height: '100%', backgroundColor: color, borderRadius: h }} /></View>;
};

const ACircle = Animated.createAnimatedComponent(Circle);
/** Animated progress ring. */
export function Ring({ value, size = 76, stroke = 9, color = C.primary, label, sub, track = C.line, text = C.ink }: { value: number; size?: number; stroke?: number; color?: string; label?: string; sub?: string; track?: string; text?: string }) {
  const v = useRef(new Animated.Value(0)).current;
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  useEffect(() => { Animated.timing(v, { toValue: Math.min(100, value), duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [value]);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${circ}`} strokeDashoffset={v.interpolate({ inputRange: [0, 100], outputRange: [circ, 0] }) as any} />
      </Svg>
      <Text style={{ fontSize: size * 0.27, fontWeight: '800', color: text }}>{label ?? `${Math.round(value)}%`}</Text>
      {sub && <Text style={{ fontSize: size * 0.14, color: C.muted, fontWeight: '600' }}>{sub}</Text>}
    </View>
  );
}

export const Section = ({ title, action, onAction, sub }: { title: string; action?: string; onAction?: () => void; sub?: string }) => (
  <View style={{ marginTop: 8 }}>
    <View style={s.section}><Text style={T.h2}>{title}</Text>{action && <Pressable onPress={onAction} hitSlop={10}><Text style={{ color: C.primary, fontWeight: '800' }}>{action}</Text></Pressable>}</View>
    {!!sub && <Text style={[T.small, { marginTop: 2 }]}>{sub}</Text>}
  </View>
);

export const IconBadge = ({ name, color = C.primary, bg = C.primarySoft, size = 48 }: { name: string; color?: string; bg?: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Icon name={name} size={size * 0.5} color={color} /></View>
);

/** Animated speaking bars. */
export function Wave({ on, color = '#fff', size = 20 }: { on: boolean; color?: string; size?: number }) {
  const bars = useRef([0, 1, 2, 3].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (!on) { bars.forEach((b) => b.setValue(0.3)); return; }
    const loops = bars.map((b, i) => Animated.loop(Animated.sequence([Animated.timing(b, { toValue: 1, duration: 260 + i * 70, useNativeDriver: true }), Animated.timing(b, { toValue: 0.25, duration: 260 + i * 70, useNativeDriver: true })])));
    loops.forEach((l) => l.start()); return () => loops.forEach((l) => l.stop());
  }, [on]);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2.5, height: size }}>{bars.map((b, i) => <Animated.View key={i} style={{ width: 3.5, height: size, borderRadius: 2, backgroundColor: color, transform: [{ scaleY: b }] }} />)}</View>;
}

/** Speaker button: reads the English text aloud in the language the student chose. */
export function Speak({ text, label, id, size = 44 }: { text: string; label?: string; id?: string; size?: number }) {
  const key = id ?? text.slice(0, 24);
  const [on, setOn] = useState(false);
  useEffect(() => onSpeaking((cur) => setOn(cur === key)), [key]);
  return (
    <Press onPress={() => (on ? stopSpeech() : speak(text, key))} style={[s.speak, { height: size, minWidth: size, borderRadius: size / 2, backgroundColor: on ? C.accent : C.primary, paddingHorizontal: label ? 16 : 0 }]} hit={6}>
      {on ? <Wave on size={size * 0.4} /> : <Icon name="volume-high" size={size * 0.46} color="#fff" />}
      {label && <Text style={{ color: '#fff', fontWeight: '800', marginLeft: 8 }}>{on ? 'Playing' : label}</Text>}
    </Press>
  );
}

export const Empty = ({ icon, text }: { icon: string; text: string }) => (
  <View style={{ alignItems: 'center', padding: 32, gap: 10 }}><Icon name={icon} size={40} color={C.muted} /><Text style={[T.small, { textAlign: 'center' }]}>{text}</Text></View>
);

export const Input = (p: TextInputProps) => (
  <TextInput placeholderTextColor={C.muted} {...p} style={[s.input, p.multiline && { minHeight: 88, textAlignVertical: 'top', paddingTop: 14 }, p.style]} />
);

export const Notice = ({ icon, text, tone = 'info', children }: { icon: string; text: string; tone?: 'info' | 'warn' | 'bad' | 'good'; children?: React.ReactNode }) => {
  const t = { info: [C.infoSoft, C.info], warn: [C.accentSoft, C.accentDark], bad: [C.badSoft, C.bad], good: [C.goodSoft, C.good] }[tone];
  return (
    <View style={{ backgroundColor: t[0], borderRadius: R.md, padding: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}><Icon name={icon} size={22} color={t[1]} /><Text style={{ flex: 1, color: t[1], fontSize: 14, lineHeight: 20, fontWeight: '700' }}>{text}</Text></View>
      {children}
    </View>
  );
};

/** Confetti burst for mastery moments. */
export function Confetti({ fire }: { fire: number }) {
  const parts = useMemo(() => Array.from({ length: 26 }, (_, i) => ({ x: Math.random() * 340 - 20, d: 900 + Math.random() * 900, c: ['#F5A524', '#0E7C6B', '#F2685B', '#7C4DDB', '#2F6FED'][i % 5], r: Math.random() * 360, w: 6 + Math.random() * 6, v: new Animated.Value(0) })), [fire]);
  useEffect(() => { if (fire) parts.forEach((p) => Animated.timing(p.v, { toValue: 1, duration: p.d, easing: Easing.out(Easing.quad), useNativeDriver: true }).start()); }, [fire]);
  if (!fire) return null;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{parts.map((p, i) => <Animated.View key={i} style={{ position: 'absolute', left: p.x, top: 80, width: p.w, height: p.w * 1.6, borderRadius: 2, backgroundColor: p.c, opacity: p.v.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }), transform: [{ translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, 520] }) }, { rotate: `${p.r}deg` }, { translateX: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, (i % 2 ? 1 : -1) * 40] }) }] }} />)}</View>;
}

/** Pulsing orb for voice. state: idle | listening | thinking */
export function Orb({ state, onPress, size = 120 }: { state: 'idle' | 'listening' | 'thinking'; onPress: () => void; size?: number }) {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    p.setValue(0);
    const l = Animated.loop(Animated.timing(p, { toValue: 1, duration: state === 'listening' ? 1000 : 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    if (state !== 'idle') l.start(); return () => l.stop();
  }, [state]);
  const ring = (d: number) => ({ position: 'absolute' as const, width: size, height: size, borderRadius: size / 2, backgroundColor: state === 'listening' ? C.coral : C.primary, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9 - d] }) }] });
  return (
    <View style={{ width: size * 1.9, height: size * 1.9, alignItems: 'center', justifyContent: 'center' }}>
      {state !== 'idle' && <><Animated.View style={ring(0)} /><Animated.View style={ring(0.4)} /></>}
      <Press onPress={onPress} style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', ...shadow }}>
        <LinearGradient colors={state === 'listening' ? ['#E8493D', '#F58A5B'] : [C.heroA, C.heroB]} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={state === 'listening' ? 'stop' : state === 'thinking' ? 'ellipsis-horizontal' : 'mic'} size={size * 0.42} color="#fff" />
        </LinearGradient>
      </Press>
    </View>
  );
}

/** Bottom sheet modal. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(10,25,30,0.45)' }} onPress={onClose} />
      <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 30, borderTopRightRadius: 30, maxHeight: '100%', paddingBottom: inset.bottom + 8 }}>
        <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.line }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10 }}>
          <Text style={[T.h2, { flex: 1 }]}>{title}</Text>
          <Press onPress={onClose} style={s.back} hit={8}><Icon name="close" /></Press>
        </View>
        {children}
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  pad: { padding: 20, gap: 14 },
  head: { paddingHorizontal: 20, paddingBottom: 14 },
  headHero: { paddingHorizontal: 20, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', ...shadowSm },
  card: { backgroundColor: C.surface, borderRadius: R.md, padding: 16, ...shadow },
  btn: { minHeight: 54, borderRadius: R.pill, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontSize: 16, fontWeight: '800' },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 14.5, fontWeight: '700', color: C.ink },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.pill, alignSelf: 'flex-start' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  speak: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line, gap: 8 },
  input: { minHeight: 54, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 16, fontSize: 16, color: C.ink, backgroundColor: C.surface, fontWeight: '500' },
});
