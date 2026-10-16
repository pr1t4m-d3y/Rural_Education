import React, { useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';
import { C } from '../theme';
import { Btn, Card, Chip, Icon, IconBadge, Input, Notice, Pill, Screen, Section, Speak, T } from '../ui';
import { conceptMastery, hashPin, isMinor, useData, useProfile, useStore, useSens } from '../store';
import { careers, concepts, tryits } from '../data';
import { HELPLINES, rankCareers } from '../engine';
import { LANGS, speak, speakGreeting } from '../voice';
import { syncBlocked, syncLabel, syncNow } from '../sync';
import { PackCard } from './PackCard';
import QRCode from 'react-native-qrcode-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { defaultHub, hubBase, hubFetch, hubPost } from '../hub';

const Row = ({ icon, label, sub, onPress, bg = C.primarySoft, color = C.primary }: any) => (
  <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
    <IconBadge name={icon} bg={bg} color={color} />
    <View style={{ flex: 1 }}><Text style={T.h3}>{label}</Text>{sub && <Text style={T.small}>{sub}</Text>}</View>
    <Icon name="chevron-forward" color={C.muted} />
  </Card>
);
const Toggle = ({ label, sub, on, set }: { label: string; sub?: string; on: boolean; set: (v: boolean) => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <View style={{ flex: 1 }}><Text style={T.h3}>{label}</Text>{sub && <Text style={T.small}>{sub}</Text>}</View>
    <Chip label={on ? 'On' : 'Off'} on={on} onPress={() => set(!on)} />
  </View>
);

export function Me() {
  const p = useProfile()!;
  const data = useData();
  const s = useStore();
  const { lang, set, push, selectProfile, removeProfile, patch, updateProfile } = s;
  const [pin, setPin] = useState('');
  const mine = s.classes.find((k) => k.members.includes(p.id));
  const waiting = data.outbox.length;
  return (
    <Screen title="Me" hero subtitle={`${p.name} · ${p.role === 'teacher' ? 'Teacher' : `Class ${p.classLevel}`}`} onBack={s.back} right={<Text style={{ fontSize: 40 }}>{p.avatar}</Text>}>
      <Card style={{ gap: 12 }}>
        <Text style={T.h3}>I hear in</Text>
        <Text style={T.small}>Text stays in English. Only the audio changes.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {LANGS.map((l) => <Chip key={l.code} label={l.native} on={lang === l.code} onPress={() => { set({ lang: l.code }); speakGreeting(l); }} />)}
        </View>
        <PackCard />
        <Toggle label="Read aloud automatically" sub={s.voiceFirst ? 'Voice-first' : 'Text-first: tap the speaker'} on={s.voiceFirst} set={(v) => set({ voiceFirst: v })} />
        <Toggle label="Private mode" sub="Quieter audio on a shared phone" on={s.privateMode} set={(v) => set({ privateMode: v })} />
        <Toggle label="Data saver" sub="Download classes only on Wi-Fi" on={s.dataSaver} set={(v) => set({ dataSaver: v })} />
        <Toggle label="Daily study time" sub={`10 minutes at ${data.reminder.hour}:00 (shown in Today)`} on={data.reminder.on} set={(v) => patch((d) => { d.reminder.on = v; })} />
        {data.reminder.on && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{[6, 16, 18, 20].map((h) => <Chip key={h} label={`${h}:00`} on={data.reminder.hour === h} onPress={() => patch((d) => { d.reminder.hour = h; })} />)}</View>}
      </Card>

      <Row icon="id-card" label="My Door Card" sub="Your skills, ready to share" onPress={() => push('doorcard')} bg={C.goodSoft} color={C.good} />
      <Row icon="hammer" label="Try a job" sub="2-minute activities" onPress={() => push('tryits')} bg={C.plumSoft} color={C.plum} />
      <Row icon="lock-closed" label="What we know about me" sub="See it and delete it" onPress={() => push('privacy')} bg={C.infoSoft} color={C.info} />

      <HubCard />
      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>Sync</Text>
        <Text style={T.small}>{syncLabel(s.lastSync)} · {waiting} item(s) waiting{syncBlocked(p) ? ' for guardian consent' : ''}.</Text>
        <Btn variant="soft" icon="sync" label="Sync now" onPress={syncNow} />
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>PIN lock</Text>
        <Text style={T.small}>{p.pin ? 'Locks after 3 minutes idle. A PIN keeps siblings out; it cannot stop an adult who controls the phone.' : 'No PIN set.'}</Text>
        <Input value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, ''))} placeholder="New 4-digit PIN" keyboardType="number-pad" secureTextEntry maxLength={4} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn style={{ flex: 1 }} variant="soft" label="Save PIN" onPress={() => { if (pin.length !== 4) return s.say('PIN must be 4 digits.'); updateProfile(p.id, (x) => { x.pin = hashPin(pin); }); setPin(''); s.say('PIN saved.'); }} />
          {p.pin && <Btn style={{ flex: 1 }} variant="ghost" label="Remove" onPress={() => updateProfile(p.id, (x) => { x.pin = undefined; })} />}
        </View>
      </Card>

      <Card style={{ gap: 6 }} tint={C.badSoft}>
        <Text style={[T.h3, { color: C.bad }]}>Feeling unsafe or very sad?</Text>
        {HELPLINES.map((h) => <Text key={h.number} style={T.body}>{h.name}: <Text style={{ fontWeight: '800' }}>{h.number}</Text> (free, 24/7)</Text>)}
      </Card>

      <Btn label="Switch person" variant="ghost" icon="swap-horizontal" onPress={() => selectProfile(null)} />
      <Btn label="Delete my data" variant="danger" icon="trash" onPress={() => Alert.alert('Delete all your data?', 'This removes your profile and progress from this phone right away. If you synced before, deletion is also queued for the server.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => removeProfile(p.id) }])} />
    </Screen>
  );
}

function HubCard() {
  const { hubUrl, hubOnline, set, say } = useStore();
  const [url, setUrl] = useState(hubUrl || defaultHub());
  const [info, setInfo] = useState<string>('');
  const test = async () => {
    set({ hubUrl: url.trim() });
    try { const h = await hubFetch<any>('/health', {}, 4000); const a = await hubFetch<any>('/v1/ai/status', {}, 4000); setInfo(`AI: ${a.provider === 'mlx' ? 'open model ' + String(a.model).split('/').pop() : a.provider} · speech: ${h.stt} · ${a.docs_indexed} records indexed`); say('Connected to the Vazhi Hub.'); }
    catch { setInfo(''); say('Could not reach the hub. Check the address and that the server is running.'); }
  };
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconBadge name={hubOnline ? 'cloud-done' : 'server'} bg={hubOnline ? C.goodSoft : C.infoSoft} color={hubOnline ? C.good : C.info} /><View style={{ flex: 1 }}><Text style={T.h3}>Vazhi Hub</Text><Text style={T.small}>Sync, speech, grounded AI and partner listings. Optional: the app works without it.</Text></View></View>
      <Input value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} placeholder="http://192.168.1.10:8000" />
      <Btn variant="soft" icon="pulse" label="Save and test" onPress={test} />
      {!!info && <Text style={[T.small, { color: C.good, fontWeight: '700' }]}>{info}</Text>}
    </Card>
  );
}

export function Privacy() {
  const p = useProfile()!;
  const data = useData();
  const sens = useSens();
  const { back, updateProfile, say, removeProfile } = useStore();
  const minor = isMinor(p);
  const rows: [string, string][] = [
    ['Name and picture', `${p.name} ${p.avatar}`], ['Class and age', `Class ${p.classLevel}, born ${p.birthYear}`],
    ['Career answers', data.signals ? `${data.signals.interests.length} interests, ${data.signals.skills.length} skills` : 'None yet'],
    ['Practice', `${data.attempts.length} answers saved`], ['Try-its', `${Object.keys(data.tryit).length} reactions`],
    ['Family income', sens.income ? 'Saved, locked on this phone' : 'Not saved'], ['Category', sens.category ? 'Saved, locked on this phone' : 'Not saved'],
    ['Waiting to sync', `${data.outbox.length} item(s)`],
  ];
  const spoken = `Here is what we know about you. ${rows.map(([a, b]) => `${a}: ${b}.`).join(' ')} We never show ads and never sell your data.`;
  return (
    <Screen title="What we know" onBack={back} hero right={<Speak text={spoken} id="privacy" />}>
      <Card style={{ gap: 10 }}>{rows.map(([a, b]) => <View key={a}><Text style={T.small}>{a}</Text><Text style={T.body}>{b}</Text></View>)}</Card>
      <Notice icon="shield-checkmark" tone="good" text="No ads. No selling data. No tracking for ads. Raw voice is never kept." />
      {minor && (
        <Card style={{ gap: 8 }}>
          <Text style={T.h3}>Guardian consent</Text>
          <Text style={T.body}>{p.consent === 'verified' ? `Consent recorded${p.consentAt ? ` on ${new Date(p.consentAt).toDateString()}` : ''}.` : p.consent === 'withdrawn' ? 'Consent was withdrawn. Nothing syncs. Deletion is scheduled.' : 'Not recorded yet. Your teacher records the guardian form. Until then, nothing leaves this phone.'}</Text>
          {p.consent === 'verified' && <Btn variant="danger" label="Guardian withdraws consent" onPress={() => { updateProfile(p.id, (x) => { x.consent = 'withdrawn'; x.deleteAt = Date.now() + 7 * 86400000; }); say('Consent withdrawn. Sync is stopped and deletion is scheduled.'); }} />}
        </Card>
      )}
      <Btn label="Delete everything" variant="danger" icon="trash" onPress={() => Alert.alert('Delete all your data?', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => removeProfile(p.id) }])} />
    </Screen>
  );
}

export function DoorCard() {
  const p = useProfile()!;
  const data = useData();
  const { back, patch, say } = useStore();
  const [days, setDays] = useState(30);
  const [shared, setShared] = useState<{ token: string; until: string } | null>(null);
  const minor = isMinor(p);
  const mastered = concepts.filter((c) => conceptMastery(data.attempts, c.id).mastered);
  const shown = mastered.filter((c) => !data.hideSkills.includes(c.id));
  const likes = tryits.filter((t) => data.tryit[t.career_family]?.reaction === 'POSITIVE');
  const top = data.signals ? rankCareers(careers, data.signals, Object.fromEntries(Object.entries(data.tryit).map(([k, v]) => [k, v.reaction]))).slice(0, 3) : [];
  const text = `${p.name}, Class ${p.classLevel} — Vazhi Door Card\nVerified skills: ${shown.map((c) => c.name_en).join(', ') || 'building skills'}\nEnjoyed trying: ${likes.map((t) => t.title).join(', ') || '—'}\nInterested in: ${top.map((t) => t.career.name.en).join(', ') || '—'}\nEndorsed by: ${data.endorsements.map((e) => `${e.by}: ${e.text}`).join('; ') || '—'}`;
  const canShare = !minor || p.consent === 'verified';
  const share = async () => {
    try {
      const body = { profile_id: p.id, name: p.name, class_level: p.classLevel, days, skills: shown.map((c) => ({ id: c.id, name: c.name_en })), tryit: likes.map((t) => t.title), careers: top.map((t) => t.career.name.en), endorsements: data.endorsements.map((e) => `${e.by}: ${e.text}`) };
      const r = await hubPost<any>('/v1/doorcard/shares', body, 8000);
      setShared({ token: r.token, until: new Date(r.expires * 1000).toDateString() });
    } catch { say('The hub is not reachable, so I will share the card as text.'); Share.share({ message: text }); }
  };
  return (
    <Screen title="Door Card" onBack={back} hero subtitle="Your skills, owned by you">
      <LinearGradient colors={['#0A5C51', '#17A08A', '#F5A524']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 3 }}>
        <View style={{ backgroundColor: '#FFFDF8', borderRadius: 26, padding: 18, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 70, height: 70, borderRadius: 24, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 40 }}>{p.avatar}</Text></View>
            <View style={{ flex: 1 }}><Text style={T.label}>VAZHI DOOR CARD</Text><Text style={T.h1}>{p.name}</Text><Text style={T.small}>Class {p.classLevel}</Text></View>
            <Speak text={text.replace(/\n/g, '. ')} id="door" />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={T.label}>VERIFIED SKILLS</Text>
            {mastered.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{mastered.map((c) => <Chip key={c.id} label={c.name_en} icon={data.hideSkills.includes(c.id) ? 'eye-off' : 'ribbon'} on={!data.hideSkills.includes(c.id)} onPress={() => patch((d) => { d.hideSkills = d.hideSkills.includes(c.id) ? d.hideSkills.filter((x) => x !== c.id) : [...d.hideSkills, c.id]; })} />)}</View> : <Text style={T.small}>Master a lesson to earn your first skill.</Text>}
            {mastered.length > 0 && <Text style={[T.small, { fontSize: 12 }]}>Tap a skill to hide or show it.</Text>}
          </View>
          <View style={{ gap: 6 }}><Text style={T.label}>ENJOYED TRYING</Text>{likes.length ? likes.map((t) => <Pill key={t.id} label={t.title} icon="happy" bg={C.plumSoft} color={C.plum} />) : <Text style={T.small}>Try a job to add highlights.</Text>}</View>
          <View style={{ gap: 6 }}><Text style={T.label}>INTERESTED IN</Text>{top.length ? top.map((t) => <Pill key={t.career.id} label={t.career.name.en} icon="compass" />) : <Text style={T.small}>Answer the Discover questions.</Text>}</View>
          <View style={{ gap: 6 }}><Text style={T.label}>TEACHER ENDORSEMENTS</Text>{data.endorsements.length ? data.endorsements.map((e, i) => <Pill key={i} label={`${e.by}: ${e.text}`} icon="ribbon" bg={C.goodSoft} color={C.good} />) : <Text style={T.small}>None yet.</Text>}</View>
          {shared && (
            <View style={{ alignItems: 'center', gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.line }}>
              <QRCode value={`${hubBase()}/verify/${shared.token}`} size={150} color={C.primaryDark} backgroundColor="#FFFDF8" />
              <Text style={T.small}>Scan to verify. Open Badges, signed. Valid until {shared.until}.</Text>
            </View>
          )}
          <Text style={[T.small, { fontSize: 12 }]}>Marks, income and category are never shown.</Text>
        </View>
      </LinearGradient>
      {!canShare && <Notice icon="shield-checkmark" tone="warn" text="Sharing needs your guardian's consent because you are under 18. Ask your teacher to record the form." />}
      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>Link lasts</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>{[7, 30, 90].map((d) => <Chip key={d} label={`${d} days`} on={days === d} onPress={() => setDays(d)} />)}</View>
        {shared && <Btn variant="danger" icon="close-circle" label="Revoke link" onPress={async () => { try { await hubFetch(`/v1/doorcard/${shared.token}`, { method: 'DELETE' }, 5000); } catch {} setShared(null); say('Link revoked.'); }} />}
      </Card>
      <Btn label={shared ? 'Share again' : 'Create QR and share'} icon="qr-code" disabled={!canShare} onPress={share} />
      <Btn variant="ghost" icon="share-social" label="Share as text" disabled={!canShare} onPress={() => Share.share({ message: text })} />
    </Screen>
  );
}
