import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, R, shadow } from './theme';
import { onSpeaking, speak, stopSpeech } from './voice';

export type IconName = keyof typeof Ionicons.glyphMap;
export const Icon = ({ name, size = 22, color = C.ink }: { name: string; size?: number; color?: string }) => (
  <Ionicons name={name as IconName} size={size} color={color} />
);

export const T = {
  h1: { fontSize: 28, fontWeight: '800', color: C.ink, letterSpacing: -0.5 } as const,
  h2: { fontSize: 20, fontWeight: '800', color: C.ink } as const,
  h3: { fontSize: 17, fontWeight: '700', color: C.ink } as const,
  body: { fontSize: 16, lineHeight: 24, color: C.ink } as const,
  small: { fontSize: 14, lineHeight: 20, color: C.muted } as const,
};

export function Screen({ title, subtitle, onBack, right, children, scroll = true, hero, footer }: {
  title?: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode;
  children: React.ReactNode; scroll?: boolean; hero?: boolean; footer?: React.ReactNode;
}) {
  const inset = useSafeAreaInsets();
  const head = title ? (
    <View style={[s.head, hero && s.headHero, { paddingTop: inset.top + 10 }]}>
      <View style={s.headRow}>
        {onBack && (
          <Pressable onPress={onBack} style={[s.back, hero && { backgroundColor: 'rgba(255,255,255,0.2)' }]} accessibilityLabel="Go back" hitSlop={8}>
            <Icon name="arrow-back" color={hero ? '#fff' : C.ink} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[T.h1, hero && { color: '#fff' }]} numberOfLines={2}>{title}</Text>
          {!!subtitle && <Text style={[T.small, { marginTop: 2 }, hero && { color: '#CFEDE9' }]}>{subtitle}</Text>}
        </View>
        {right}
      </View>
    </View>
  ) : <View style={{ height: inset.top }} />;
  const body = scroll ? (
    <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{children}</ScrollView>
  ) : <View style={[s.pad, { flex: 1 }]}>{children}</View>;
  return <View style={{ flex: 1, backgroundColor: C.bg }}>{head}{body}{footer && <View style={s.footer}>{footer}</View>}</View>;
}

export const Card = ({ children, style, onPress, tint }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void; tint?: string }) => {
  const st: ViewStyle[] = [s.card, ...(tint ? [{ backgroundColor: tint }] : []), ...(style ? [style] : [])];
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [...st, pressed ? { opacity: 0.85 } : {}]}>{children}</Pressable>
  ) : <View style={st}>{children}</View>;
};

export function Btn({ label, onPress, icon, variant = 'primary', disabled, style }: {
  label: string; onPress: () => void; icon?: string; variant?: 'primary' | 'soft' | 'ghost' | 'danger'; disabled?: boolean; style?: ViewStyle;
}) {
  const bg = variant === 'primary' ? C.primary : variant === 'soft' ? C.primarySoft : variant === 'danger' ? C.badSoft : 'transparent';
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? C.bad : C.primaryDark;
  return (
    <Pressable
      onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 }, variant === 'ghost' ? { borderWidth: 1.5, borderColor: C.line } : {}, style ?? {}]}
    >
      {icon && <Icon name={icon} size={20} color={fg} />}
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export const Chip = ({ label, on, onPress, icon }: { label: string; on?: boolean; onPress?: () => void; icon?: string }) => (
  <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
    {icon && <Icon name={icon} size={16} color={on ? '#fff' : C.ink} />}
    <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
  </Pressable>
);

export const Pill = ({ label, color = C.primaryDark, bg = C.primarySoft, icon }: { label: string; color?: string; bg?: string; icon?: string }) => (
  <View style={[s.pill, { backgroundColor: bg }]}>
    {icon && <Icon name={icon} size={13} color={color} />}
    <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
  </View>
);

export const Bar = ({ value, color = C.primary }: { value: number; color?: string }) => (
  <View style={s.bar}><View style={{ width: `${Math.max(3, Math.min(100, value))}%`, height: '100%', backgroundColor: color, borderRadius: 6 }} /></View>
);

export const Section = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <View style={s.section}>
    <Text style={T.h2}>{title}</Text>
    {action && <Pressable onPress={onAction} hitSlop={8}><Text style={{ color: C.primary, fontWeight: '700' }}>{action}</Text></Pressable>}
  </View>
);

export const IconBadge = ({ name, color = C.primary, bg = C.primarySoft, size = 48 }: { name: string; color?: string; bg?: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={name} size={size * 0.5} color={color} />
  </View>
);

/** Speaker button: reads the English text aloud in the language the student chose. */
export function Speak({ text, label, id, size = 44 }: { text: string; label?: string; id?: string; size?: number }) {
  const key = id ?? text.slice(0, 24);
  const [on, setOn] = useState(false);
  useEffect(() => onSpeaking((cur) => setOn(cur === key)), [key]);
  return (
    <Pressable
      onPress={() => (on ? stopSpeech() : speak(text, key))} accessibilityLabel={on ? 'Stop audio' : 'Listen'} hitSlop={6}
      style={[s.speak, { height: size, minWidth: size, borderRadius: size / 2, backgroundColor: on ? C.accent : C.primary, paddingHorizontal: label ? 16 : 0 }]}
    >
      <Icon name={on ? 'stop' : 'volume-high'} size={size * 0.46} color="#fff" />
      {label && <Text style={{ color: '#fff', fontWeight: '800', marginLeft: 6 }}>{on ? 'Stop' : label}</Text>}
    </Pressable>
  );
}

export const Empty = ({ icon, text }: { icon: string; text: string }) => (
  <View style={{ alignItems: 'center', padding: 32, gap: 10 }}>
    <Icon name={icon} size={40} color={C.muted} />
    <Text style={[T.small, { textAlign: 'center' }]}>{text}</Text>
  </View>
);

export const Input = (p: TextInputProps) => (
  <TextInput placeholderTextColor={C.muted} {...p} style={[s.input, p.multiline && { minHeight: 88, textAlignVertical: 'top', paddingTop: 14 }, p.style]} />
);

export const Notice = ({ icon, text, tone = 'info', children }: { icon: string; text: string; tone?: 'info' | 'warn' | 'bad' | 'good'; children?: React.ReactNode }) => {
  const t = { info: [C.infoSoft, C.info], warn: [C.accentSoft, '#92600A'], bad: [C.badSoft, C.bad], good: [C.goodSoft, C.good] }[tone];
  return (
    <View style={{ backgroundColor: t[0], borderRadius: R.md, padding: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Icon name={icon} size={22} color={t[1]} />
        <Text style={{ flex: 1, color: t[1], fontSize: 14, lineHeight: 20, fontWeight: '600' }}>{text}</Text>
      </View>
      {children}
    </View>
  );
};

const s = StyleSheet.create({
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line, gap: 8 },
  input: { minHeight: 52, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, paddingHorizontal: 16, fontSize: 17, color: C.ink, backgroundColor: C.bg },
  pad: { padding: 20, paddingBottom: 40, gap: 14 },
  head: { paddingHorizontal: 20, paddingBottom: 14 },
  headHero: { backgroundColor: C.primary, borderBottomLeftRadius: R.lg, borderBottomRightRadius: R.lg, paddingBottom: 22 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  card: { backgroundColor: C.surface, borderRadius: R.md, padding: 16, ...shadow },
  btn: { minHeight: 52, borderRadius: R.pill, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontSize: 17, fontWeight: '800' },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: 1.5, borderColor: C.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 15, fontWeight: '700', color: C.ink },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill, alignSelf: 'flex-start' },
  bar: { height: 8, backgroundColor: C.line, borderRadius: 6, overflow: 'hidden' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 },
  speak: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
