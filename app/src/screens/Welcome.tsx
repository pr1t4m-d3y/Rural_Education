import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, R, shadow } from '../theme';
import { Btn, Card, Chip, Icon, IconBadge, Input, Notice, Screen, Speak, T } from '../ui';
import { Profile, Role, hashPin, newId, useStore } from '../store';
import { LANGS, speak, speakGreeting, stopSpeech } from '../voice';
import { PackCard } from './PackCard';

const AVATARS = ['🦁', '🐘', '🦚', '🦌', '🐅'];
const HELLO = 'Welcome to Vazhi. Pick the language you want to hear. Everything on screen stays in English.';
const ROLES: { id: Role; label: string; icon: string }[] = [
  { id: 'student', label: 'Student', icon: 'school' },
  { id: 'peer_tutor', label: 'Peer tutor', icon: 'people' },
  { id: 'teacher', label: 'Teacher', icon: 'easel' },
];

export function Welcome() {
  const { lang, voiceFirst, privateMode, profiles, set, addProfile, selectProfile, say, classes } = useStore();
  const [step, setStep] = useState<'lang' | 'who' | 'new'>(profiles.length ? 'who' : 'lang');
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [cls, setCls] = useState(10);
  const [age, setAge] = useState(15);
  const [role, setRole] = useState<Role>('student');
  const [udise, setUdise] = useState('');
  const [pin, setPin] = useState('');
  const [asking, setAsking] = useState<Profile | null>(null);
  const [entered, setEntered] = useState('');
  const [tries, setTries] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [forgot, setForgot] = useState(false);

  useEffect(() => { const t = setTimeout(() => speak(HELLO, 'hello'), 600); return () => { clearTimeout(t); stopSpeech(); }; }, []);

  const create = () => {
    if (!name.trim()) return say('Please type your name.');
    if (pin && pin.length !== 4) return say('PIN must be 4 digits, or leave it empty.');
    if (role === 'teacher' && udise.trim().length < 6) return say('Teachers: please enter your school UDISE code.');
    addProfile({
      id: newId('p'), name: name.trim(), avatar, classLevel: role === 'teacher' ? 0 : cls, birthYear: new Date().getFullYear() - (role === 'teacher' ? 35 : age),
      role, udise: role === 'teacher' ? udise.trim() : undefined, pin: pin ? hashPin(pin) : undefined, consent: role === 'teacher' ? 'verified' : 'guest',
    });
  };
  const open = (p: Profile) => { if (p.pin) { setAsking(p); setEntered(''); setForgot(false); } else selectProfile(p.id); };
  const unlock = () => {
    if (Date.now() < lockUntil) return say(`Too many tries. Wait ${Math.ceil((lockUntil - Date.now()) / 1000)} seconds.`);
    if (asking && hashPin(entered) === asking.pin) { setTries(0); selectProfile(asking.id); return; }
    const t = tries + 1;
    setTries(t); setEntered('');
    if (t >= 5) { setLockUntil(Date.now() + 30000); setTries(0); say('Too many wrong PINs. Locked for 30 seconds.'); } else say('Wrong PIN. Try again.');
  };
  const resetPin = () => {
    const c = classes.find((k) => k.code === entered.trim().toUpperCase() && asking && k.members.includes(asking.id));
    if (c && asking) { useStore.getState().updateProfile(asking.id, (p) => { p.pin = undefined; }); say('PIN removed. Set a new one in Me.'); setAsking(null); } else say('That class code does not match this student.');
  };

  return (
    <Screen
      footer={step === 'lang' ? <Btn label="Continue" icon="arrow-forward" onPress={() => { stopSpeech(); setStep(profiles.length ? 'who' : 'new'); }} /> : step === 'new' ? <Btn label={role === 'teacher' ? 'Create teacher profile' : 'Start learning'} icon="rocket" onPress={create} /> : undefined}
    >
      <LinearGradient colors={[C.heroA, C.heroB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 32, padding: 24, alignItems: 'center', gap: 8, overflow: 'hidden' }}>
        <View style={s.logo}><Icon name="trail-sign" size={38} color={C.primaryDark} /></View>
        <Text style={[T.display, { color: '#fff', fontSize: 40 }]}>Vazhi</Text>
        <Text style={{ color: '#CFF5EC', fontSize: 15, fontWeight: '600', textAlign: 'center' }}>Learn. Discover your path.{'\n'}Find your door to a livelihood.</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>{['Talk', 'Try', 'Learn', 'Apply', 'Earn'].map((w) => <View key={w} style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{w}</Text></View>)}</View>
      </LinearGradient>

      {step === 'lang' && (
        <>
          <Card style={{ gap: 4 }}>
            <Text style={T.h3}>I want to hear in…</Text>
            <Text style={[T.small, { marginBottom: 10 }]}>Tap a language to hear it say hello. Text on screen always stays in English.</Text>
            <View style={s.grid}>
              {LANGS.map((l) => {
                const on = lang === l.code;
                return (
                  <Pressable key={l.code} style={[s.lang, on && s.langOn]} onPress={() => { set({ lang: l.code }); speakGreeting(l); }}>
                    <Text style={[s.langNative, on && { color: '#fff' }]}>{l.native}</Text>
                    <Text style={[s.langEn, on && { color: '#D5F2EE' }]}>{l.english}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
          <PackCard />
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="volume-high" bg={C.accentSoft} color={C.accent} />
              <View style={{ flex: 1 }}><Text style={T.h3}>{voiceFirst ? 'Voice-first' : 'Text-first'}</Text><Text style={T.small}>{voiceFirst ? 'Reads aloud on every screen' : 'Tap the speaker to listen'}</Text></View>
              <Chip label={voiceFirst ? 'On' : 'Off'} on={voiceFirst} onPress={() => set({ voiceFirst: !voiceFirst })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="moon" bg={C.infoSoft} color={C.info} />
              <View style={{ flex: 1 }}><Text style={T.h3}>Private mode</Text><Text style={T.small}>Quiet audio for a shared home</Text></View>
              <Chip label={privateMode ? 'On' : 'Off'} on={privateMode} onPress={() => set({ privateMode: !privateMode })} />
            </View>
          </Card>
        </>
      )}

      {step === 'who' && (
        <>
          <Text style={T.h2}>Who is using the phone?</Text>
          {profiles.filter((p) => !p.demo).map((p) => (
            <Card key={p.id} onPress={() => open(p)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <Text style={{ fontSize: 38 }}>{p.avatar}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={T.h3}>{p.name}</Text>
                  <Text style={T.small}>{p.role === 'teacher' ? 'Teacher' : `Class ${p.classLevel}`}{p.pin ? ' · PIN lock' : ''}</Text>
                </View>
                <Icon name={p.pin ? 'lock-closed' : 'chevron-forward'} color={C.muted} />
              </View>
              {asking?.id === p.id && (
                <View style={{ marginTop: 12, gap: 10 }}>
                  <Input value={entered} onChangeText={setEntered} placeholder={forgot ? 'Your class code' : 'Enter 4-digit PIN'} keyboardType={forgot ? 'default' : 'number-pad'} autoCapitalize="characters" secureTextEntry={!forgot} maxLength={forgot ? 6 : 4} />
                  <Btn label={forgot ? 'Reset PIN' : 'Unlock'} onPress={forgot ? resetPin : unlock} />
                  <Text style={[T.small, { color: C.primary, fontWeight: '700', textAlign: 'center' }]} onPress={() => { setForgot(!forgot); setEntered(''); }}>{forgot ? 'Back to PIN' : 'Forgot PIN? Use your class code'}</Text>
                </View>
              )}
            </Card>
          ))}
          {profiles.filter((p) => !p.demo).length >= 6 && <Notice icon="warning" tone="warn" text="This phone has 6 profiles. Please delete ones nobody uses." />}
          <Btn label="Add a new person" icon="add" variant="soft" onPress={() => setStep('new')} />
          <Btn label="Change language" variant="ghost" onPress={() => setStep('lang')} />
        </>
      )}

      {step === 'new' && (
        <Card style={{ gap: 12 }}>
          <Text style={T.h2}>Create your profile</Text>
          <Text style={T.small}>I am a…</Text>
          <View style={s.row}>{ROLES.map((r) => <Chip key={r.id} label={r.label} icon={r.icon} on={role === r.id} onPress={() => setRole(r.id)} />)}</View>
          <Text style={T.small}>Your name</Text>
          <Input value={name} onChangeText={setName} placeholder="e.g. Anitha" />
          <Text style={T.small}>Pick your picture</Text>
          <View style={s.row}>{AVATARS.map((a) => <Pressable key={a} onPress={() => setAvatar(a)} style={[s.av, avatar === a && s.avOn]}><Text style={{ fontSize: 28 }}>{a}</Text></Pressable>)}</View>
          {role !== 'teacher' ? (
            <>
              <Text style={T.small}>Your class</Text>
              <View style={s.row}>{[8, 9, 10, 11, 12].map((c) => <Chip key={c} label={String(c)} on={cls === c} onPress={() => setCls(c)} />)}</View>
              <Text style={T.small}>Your age</Text>
              <View style={s.row}>{[12, 13, 14, 15, 16, 17, 18, 19].map((a) => <Chip key={a} label={String(a)} on={age === a} onPress={() => setAge(a)} />)}</View>
            </>
          ) : (
            <>
              <Text style={T.small}>School UDISE code</Text>
              <Input value={udise} onChangeText={setUdise} placeholder="11 digit code" keyboardType="number-pad" maxLength={11} />
              <Notice icon="information-circle" text="Private classes for your own school work right away. Public classes need admin approval when you are online." />
            </>
          )}
          <Text style={T.small}>Secret PIN (optional, 4 digits)</Text>
          <Input value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ''))} placeholder="••••" keyboardType="number-pad" secureTextEntry maxLength={4} />
          <Text style={[T.small, { fontSize: 12 }]}>A PIN keeps siblings out. It cannot stop an adult who controls the phone.</Text>
          {role !== 'teacher' && age < 18 && <Notice icon="shield-checkmark" text="Under 18: your data stays on this phone until your guardian or school gives consent. Nothing leaves without it."><Speak text="Hello. This app helps your child learn and find opportunities. Your child's information stays on this phone until you or the school give permission. We never show ads and never sell any information. You can ask us to delete everything at any time." id="guardian-notice" label="Play notice for my guardian" /></Notice>}
          {profiles.length > 0 && <Btn label="Back" variant="ghost" onPress={() => setStep('who')} />}
        </Card>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  logo: { width: 72, height: 72, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  lang: { width: '48%', paddingVertical: 14, paddingHorizontal: 14, borderRadius: R.md, backgroundColor: C.bg, borderWidth: 1.5, borderColor: C.line },
  langOn: { backgroundColor: C.primary, borderColor: C.primary },
  langNative: { fontSize: 20, fontWeight: '800', color: C.ink },
  langEn: { fontSize: 13, color: C.muted, marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  av: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, borderWidth: 2, borderColor: C.line },
  avOn: { borderColor: C.primary, backgroundColor: C.primarySoft },
});
