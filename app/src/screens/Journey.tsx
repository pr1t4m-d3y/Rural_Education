import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as LG, Path, Stop } from 'react-native-svg';
import { C, R } from '../theme';
import { Icon, Press, T } from '../ui';

export interface Stop_ { id: string; label: string; sub: string; icon: string; done: boolean; onPress: () => void }
/** The student's path as a living map: Talk → Try → Learn → Apply → Earn. Lit nodes are done, the pulsing node is next. */
export function Journey({ stops }: { stops: Stop_[] }) {
  const [w, setW] = useState(320);
  const cur = stops.findIndex((s) => !s.done);
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true })); l.start(); return () => l.stop(); }, []);
  const H = 66, top = 34;
  const pts = stops.map((_, i) => ({ x: i % 2 === 0 ? w * 0.2 : w * 0.8, y: top + i * H }));
  const seg = (a: any, b: any) => `C ${a.x} ${(a.y + b.y) / 2}, ${b.x} ${(a.y + b.y) / 2}, ${b.x} ${b.y}`;
  const full = pts.reduce((d, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${d} ${seg(pts[i - 1], p)}`), '');
  const doneN = cur === -1 ? stops.length - 1 : Math.max(0, cur);
  const donePts = pts.slice(0, doneN + 1);
  const part = donePts.reduce((d, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${d} ${seg(donePts[i - 1], p)}`), '');
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: top * 2 + H * (stops.length - 1) }}>
      <Svg width={w} height={top * 2 + H * (stops.length - 1)} style={{ position: 'absolute' }}>
        <Defs><LG id="g" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={C.heroA} /><Stop offset="1" stopColor="#F5A524" /></LG></Defs>
        <Path d={full} stroke={C.line} strokeWidth={7} strokeDasharray="2 12" strokeLinecap="round" fill="none" />
        {donePts.length > 1 && <Path d={part} stroke="url(#g)" strokeWidth={7} strokeLinecap="round" fill="none" />}
      </Svg>
      {stops.map((s, i) => {
        const p = pts[i]; const left = i % 2 === 0;
        return (
          <Press key={s.id} onPress={s.onPress} style={{ position: 'absolute', left: p.x - 27, top: p.y - 27 }}>
            <View style={{ width: 54, height: 54 }}>
              {i === cur && <Animated.View style={{ position: 'absolute', width: 54, height: 54, borderRadius: 27, backgroundColor: C.accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }] }} />}
              <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? C.primary : i === cur ? C.accent : C.surface, borderWidth: 3, borderColor: s.done ? C.primaryDark : i === cur ? '#E08A06' : C.line }}>
                <Icon name={s.done ? 'checkmark' : s.icon} size={24} color={s.done || i === cur ? '#fff' : C.muted} />
              </View>
            </View>
            <View style={{ position: 'absolute', top: 6, [left ? 'left' : 'right']: 64, width: w * 0.5 }}>
              <Text style={[T.h3, { fontSize: 15, textAlign: left ? 'left' : 'right', color: s.done || i === cur ? C.ink : C.muted }]}>{s.label}</Text>
              <Text style={[T.small, { fontSize: 12, textAlign: left ? 'left' : 'right' }]} numberOfLines={2}>{s.sub}</Text>
            </View>
          </Press>
        );
      })}
    </View>
  );
}
