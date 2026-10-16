import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, LayoutAnimation, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tab, hashPin, loadState, useProfile, useStore } from './src/store';
import { C, shadow } from './src/theme';
import { Btn, Icon, Input, Press, T, animateLayout } from './src/ui';
import { fontAssets, installFonts } from './src/fonts';
import { speak, stopSpeech } from './src/voice';
import { syncNow, syncBlocked } from './src/sync';
import { refreshListings } from './src/hub';
import { Welcome } from './src/screens/Welcome';
import { Home } from './src/screens/Home';
import { Discover, CareerDetail } from './src/screens/Discover';
import { TryItList, TryItPlay } from './src/screens/TryIt';
import { Learn, Lesson } from './src/screens/Learn';
import { Jobs, OppDetail } from './src/screens/Jobs';
import { Classes, NewClass, ModuleDetail, Builder } from './src/screens/Classes';
import { ClassDetail, GroupSession } from './src/screens/Teacher';
import { Me, Privacy, DoorCard } from './src/screens/Me';
import { AskSheet } from './src/screens/Ask';

const TABS: { id: Tab; label: string; icon: string; on: string }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline', on: 'home' },
  { id: 'discover', label: 'Discover', icon: 'compass-outline', on: 'compass' },
  { id: 'learn', label: 'Learn', icon: 'book-outline', on: 'book' },
  { id: 'jobs', label: 'Opportunities', icon: 'ribbon-outline', on: 'ribbon' },
  { id: 'classes', label: 'Classes', icon: 'people-outline', on: 'people' },
];
const TAB_VIEW: Record<Tab, React.FC> = { home: Home, discover: Discover, learn: Learn, jobs: Jobs, classes: Classes };
const PAGES: Record<string, React.FC<{ params?: any }>> = {
  career: CareerDetail, tryits: TryItList, tryit: TryItPlay, lesson: Lesson, opp: OppDetail, doorcard: DoorCard, privacy: Privacy, me: Me,
  module: ModuleDetail, builder: Builder, newclass: NewClass, class: ClassDetail, group: GroupSession,
};

function Shell() {
  const { tab, stack, go, push, set, fabHide } = useStore();
  const p = useProfile()!;
  const inset = useSafeAreaInsets();
  const top = stack[stack.length - 1];
  const Page = top ? PAGES[top.name] : null;
  const TabView = TAB_VIEW[tab];
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, paddingBottom: top ? 0 : Math.max(inset.bottom, 10) + 78 }}>{Page ? <Page key={stack.length} params={top.params} /> : <TabView key={tab} />}</View>
      {!top && (
        <>
          <Press onPress={() => { stopSpeech(); push('me'); }} style={[st.me, { top: inset.top + 10 }]}><Text style={{ fontSize: 24 }}>{p.avatar}</Text></Press>
          {!fabHide && <Press onPress={() => set({ askOpen: true })} style={[st.fab, { bottom: Math.max(inset.bottom, 10) + 92 }]}>
            <LinearGradient colors={['#6D3FD0', '#9B6BF2']} style={st.fabIn}><Icon name="sparkles" size={20} color="#fff" /><Text style={{ color: '#fff', fontWeight: '800' }}>Ask Vazhi</Text></LinearGradient>
          </Press>}
          <View style={[st.barWrap, { bottom: Math.max(inset.bottom, 10) }]}>
            <View style={st.bar}>
              {TABS.map((t) => {
                const on = tab === t.id;
                return (
                  <Press key={t.id} style={st.tab} onPress={() => { stopSpeech(); go(t.id); }} onLongPress={() => speak(t.label, `nav-${t.id}`)}>
                    <View style={[st.dot, on && { backgroundColor: C.primary }]}><Icon name={on ? t.on : t.icon} size={21} color={on ? '#fff' : C.muted} /></View>
                    <Text style={[st.label, on && { color: C.primaryDark, fontWeight: '800' }]} numberOfLines={1}>{t.label}</Text>
                  </Press>
                );
              })}
            </View>
          </View>
        </>
      )}
      <AskSheet />
    </View>
  );
}

/** Auto-lock after 3 minutes idle or 5 minutes in the background (PRD F2). Only for profiles that set a PIN. */
function LockScreen() {
  const p = useProfile()!;
  const { set, say, selectProfile } = useStore();
  const [pin, setPin] = useState('');
  const [tries, setTries] = useState(0);
  const [until, setUntil] = useState(0);
  const go = () => {
    if (Date.now() < until) return say('Too many tries. Please wait.');
    if (hashPin(pin) === p.pin) return set({ locked: false });
    const t = tries + 1; setPin(''); setTries(t);
    if (t >= 5) { setUntil(Date.now() + 30000); setTries(0); say('Locked for 30 seconds.'); } else say('Wrong PIN.');
  };
  return (
    <View style={[StyleSheet.absoluteFill, st.lock]}>
      <Text style={{ fontSize: 56 }}>{p.avatar}</Text>
      <Text style={T.h1}>Hi, {p.name}</Text>
      <Text style={T.small}>Locked to keep your progress private.</Text>
      <View style={{ width: '80%', gap: 12, marginTop: 12 }}>
        <Input value={pin} onChangeText={setPin} placeholder="4-digit PIN" keyboardType="number-pad" secureTextEntry maxLength={4} />
        <Btn label="Unlock" icon="lock-open" onPress={go} />
        <Btn label="Not me" variant="ghost" onPress={() => selectProfile(null)} />
      </View>
    </View>
  );
}

function Root() {
  const { ready, activeId, toast, back, stack, locked, set } = useStore();
  const p = useProfile();
  const last = useRef(Date.now());
  const bg = useRef(0);
  useEffect(() => { loadState().then(() => { refreshListings(); syncNow(true); }); }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (useStore.getState().askOpen) { set({ askOpen: false }); return true; }
      if (stack.length) { stopSpeech(); return back(); } return false;
    });
    return () => sub.remove();
  }, [stack.length]);
  useEffect(() => {
    const a = AppState.addEventListener('change', (s) => {
      const pr = () => useStore.getState().profiles.find((x) => x.id === useStore.getState().activeId);
      if (s !== 'active') bg.current = Date.now();
      else { if (bg.current && Date.now() - bg.current > 5 * 60000 && pr()?.pin) set({ locked: true }); syncNow(true); }
    });
    const iv = setInterval(() => {
      const pr = useStore.getState().profiles.find((x) => x.id === useStore.getState().activeId);
      if (pr?.pin && Date.now() - last.current > 3 * 60000) set({ locked: true });
      if (pr) syncNow(true); // opportunistic background sync while the app is open
    }, 45000);
    return () => { a.remove(); clearInterval(iv); };
  }, []);
  if (!ready) return <View style={st.center}><ActivityIndicator color={C.primary} size="large" /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} onTouchStart={() => { last.current = Date.now(); }}>
      {activeId && p ? <Shell /> : <Welcome />}
      {activeId && locked && p?.pin && <LockScreen />}
      {toast && <View style={st.toast} pointerEvents="none"><Text style={st.toastText}>{toast}</Text></View>}
    </View>
  );
}

export default function App() {
  const [loaded] = useFonts(fontAssets);
  useEffect(() => { if (loaded) installFonts(); }, [loaded]);
  if (!loaded) return <View style={st.center}><ActivityIndicator color={C.primary} size="large" /></View>;
  installFonts();
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Root />
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  barWrap: { position: 'absolute', left: 14, right: 14 },
  bar: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: 32, paddingVertical: 8, paddingHorizontal: 6, ...shadow, shadowOpacity: 0.2 },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  dot: { width: 48, height: 34, borderRadius: 17, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 10.5, fontWeight: '600', color: C.muted },
  me: { position: 'absolute', right: 16, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  fab: { position: 'absolute', right: 16, borderRadius: 26, ...shadow },
  fabIn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 46, borderRadius: 26 },
  lock: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 8 },
  toast: { position: 'absolute', left: 20, right: 20, bottom: 170, backgroundColor: '#16212B', borderRadius: 18, padding: 14 },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
