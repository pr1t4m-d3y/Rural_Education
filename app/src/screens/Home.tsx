import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as Network from 'expo-network';
import { LinearGradient } from 'expo-linear-gradient';
import { C, R, shadow } from '../theme';
import { Btn, Card, Icon, IconBadge, Notice, Pill, Press, Ring, Screen, Section, Speak, T } from '../ui';
import { Journey } from './Journey';
import { conceptMastery, isMinor, useData, useProfile, useStore } from '../store';
import { concepts, opportunities } from '../data';
import { langOf } from '../voice';
import { syncBlocked, syncLabel, syncNow } from '../sync';

export const daysLeft = (d?: string | null) => (d ? Math.ceil(((new Date(d).getTime()) - (Date.now() + useStore.getState().clockSkew)) / 86400000) : null);

/** North star (PRD 15): a verified next step = enrolled, first checklist item ticked with a reminder, accepted recommendation, or applied. */
export function nextSteps(data: ReturnType<typeof useData>, recs: { studentId: string; state: string }[], pid: string) {
  const enrolled = Object.keys(data.enrol).length > 0;
  const checklist = Object.values(data.checklist);
  const ticked = checklist.some((c) => c.done.length > 0 && c.remind);
  const accepted = recs.some((r) => r.studentId === pid && r.state === 'accepted');
  const applied = checklist.some((c) => c.status === 'applied');
  return { enrolled, ticked, accepted, applied, any: enrolled || ticked || accepted || applied };
}

export function Home() {
  const p = useProfile()!;
  const data = useData();
  const { lang, push, go, recs, mut, lastSync, classes, set, hubOnline } = useStore();
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => { Network.getNetworkStateAsync().then((n) => setOnline(!!n.isInternetReachable)).catch(() => setOnline(false)); }, []);

  const isTeacher = p.role === 'teacher';
  const next = concepts.find((c) => !conceptMastery(data.attempts, c.id).mastered);
  const mastered = concepts.filter((c) => conceptMastery(data.attempts, c.id).mastered).length;
  const myRecs = recs.filter((r) => r.studentId === p.id && r.state === 'pending');
  const waiting = data.outbox.length;
  const ns = nextSteps(data, recs, p.id);

  const todo = isTeacher ? { icon: 'easel', title: 'Your classes', sub: `${classes.filter((c) => c.teacherId === p.id).length} class(es) on this phone`, cta: 'Open', run: () => go('classes') }
    : !data.signals ? { icon: 'compass', title: data.talk ? 'Finish your quick talk' : 'Find careers that fit you', sub: data.talk ? `You are on question ${Math.min(data.talk.step + 1, 7)} of 7` : '7 quick questions, about 2 minutes. Talk or tap.', cta: data.talk ? 'Continue' : 'Start', run: () => go('discover') }
    : next ? { icon: 'book', title: next.name_en, sub: 'Your next lesson in Quadratic Equations', cta: 'Continue', run: () => push('lesson', { id: next.id }) }
    : { icon: 'trophy', title: 'Chapter complete!', sub: 'See what you can apply for', cta: 'Open', run: () => go('jobs') };

  const reminders: { id: string; text: string; d: number; run: () => void }[] = [];
  for (const o of opportunities) {
    const d = daysLeft(o.deadline);
    if (d !== null && d >= 0 && d <= 90 && data.checklist[o.id]?.status !== 'applied') reminders.push({ id: o.id, text: o.title.en, d, run: () => push('opp', { id: o.id }) });
  }
  reminders.sort((a, b) => a.d - b.d);

  const stops = [
    { id: 'talk', label: 'Talk', sub: 'Tell Vazhi what you enjoy', icon: 'chatbubbles', done: !!data.signals, onPress: () => go('discover') },
    { id: 'try', label: 'Try a job', sub: 'Two minutes, real tasks', icon: 'hammer', done: Object.keys(data.tryit).length > 0, onPress: () => push('tryits') },
    { id: 'learn', label: 'Learn', sub: `${mastered} of ${concepts.length} concepts mastered`, icon: 'book', done: mastered > 0, onPress: () => go('learn') },
    { id: 'apply', label: 'Apply', sub: 'Tick documents, set a reminder', icon: 'document-text', done: Object.values(data.checklist).some((c) => c.done.length > 0), onPress: () => go('jobs') },
    { id: 'earn', label: 'Verified next step', sub: ns.any ? 'You have taken it' : 'Enrol, apply or accept', icon: 'flag', done: ns.any, onPress: () => go('jobs') },
  ];

  return (
    <Screen title={`Hi, ${p.name}`} subtitle={`${isTeacher ? 'Teacher' : `Class ${p.classLevel}`} · hearing in ${langOf(lang).english}`} hero>
      <Press onPress={() => set({ askOpen: true })} style={{ backgroundColor: '#fff', borderRadius: 26, paddingHorizontal: 18, height: 54, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow }}>
        <Icon name="sparkles" size={20} color={C.plum} /><Text style={[T.small, { flex: 1, color: C.muted }]}>Ask about schemes, careers, exams…</Text><Icon name="mic" size={20} color={C.primary} />
      </Press>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBadge name={todo.icon} bg={C.accentSoft} color={C.accent} size={52} />
          <View style={{ flex: 1 }}><Text style={T.label}>YOUR NEXT STEP</Text><Text style={T.h2}>{todo.title}</Text><Text style={T.small}>{todo.sub}</Text></View>
          <Speak text={`${todo.title}. ${todo.sub}`} id="homeplan" />
        </View>
        <Btn label={todo.cta} icon="arrow-forward" onPress={todo.run} />
      </Card>

      {myRecs.map((r) => {
        const o = opportunities.find((x) => x.id === r.oppId);
        return (
          <Card key={r.id} tint={C.plumSoft} style={{ gap: 10 }}>
            <Text style={T.h3}>{r.by} recommends: {o?.title.en}</Text><Text style={T.body}>{r.reason}</Text><Text style={T.small}>If you say no, nothing is shared with anyone.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn style={{ flex: 1 }} label="Accept" onPress={() => { mut('recs', (v) => { v.find((x) => x.id === r.id)!.state = 'accepted'; }); useStore.getState().enqueue('REC_ANSWER', { id: r.id, state: 'accepted' }); push('opp', { id: r.oppId }); }} />
              <Btn style={{ flex: 1 }} variant="ghost" label="No thanks" onPress={() => { mut('recs', (v) => { v.find((x) => x.id === r.id)!.state = 'declined'; }); useStore.getState().enqueue('REC_ANSWER', { id: r.id, state: 'declined' }); }} />
            </View>
          </Card>
        );
      })}

      {!isTeacher && (
        <>
          <Section title="Your journey" sub="Tap a stop. The glowing one is next." />
          <Card style={{ paddingVertical: 8 }}><Journey stops={stops} /></Card>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Card style={{ flex: 1, alignItems: 'center', gap: 6 }}><Ring value={(mastered / concepts.length) * 100} label={`${mastered}/${concepts.length}`} /><Text style={T.small}>concepts mastered</Text></Card>
            <Card style={{ flex: 1, gap: 6 }}>
              <Text style={T.label}>VERIFIED NEXT STEP</Text>
              {[['Enrolled in a class', ns.enrolled], ['Checklist + reminder', ns.ticked], ['Accepted a recommendation', ns.accepted], ['Applied', ns.applied]].map(([l, d]) => (
                <View key={l as string} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name={d ? 'checkmark-circle' : 'ellipse-outline'} size={16} color={d ? C.good : C.line} /><Text style={{ fontSize: 12, color: d ? C.ink : C.muted, fontWeight: '600', flex: 1 }}>{l as string}</Text></View>
              ))}
            </Card>
          </View>
        </>
      )}

      <Section title="Today" />
      {data.reminder.on && <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><IconBadge name="book" bg={C.infoSoft} color={C.info} /><Text style={[T.h3, { flex: 1 }]}>Study time: 10 minutes at {data.reminder.hour}:00</Text></Card>}
      {reminders.slice(0, 3).map((r) => (
        <Card key={r.id} onPress={r.run} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBadge name="alarm" bg={r.d <= 30 ? C.badSoft : C.accentSoft} color={r.d <= 30 ? C.bad : C.accent} />
          <View style={{ flex: 1 }}><Text style={T.h3} numberOfLines={2}>{r.text}</Text><Text style={T.small}>{r.d === 0 ? 'Deadline today' : `${r.d} days left`}</Text></View>
        </Card>
      ))}
      {!reminders.length && !data.reminder.on && <Text style={T.small}>Nothing due. Set a study time in Me if you like.</Text>}

      {isMinor(p) && p.consent !== 'verified' && <Notice icon="shield-checkmark" tone="warn" text={waiting ? `${waiting} item(s) are waiting for guardian consent. Nothing has left this phone.` : 'Guest mode: your data stays on this phone until your guardian or school gives consent.'} />}
      <Card flat style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={hubOnline ? 'cloud-done' : online ? 'wifi' : 'cloud-offline'} size={22} color={hubOnline ? C.good : C.accentDark} />
        <View style={{ flex: 1 }}>
          <Text style={T.h3}>{hubOnline ? 'Connected to Vazhi Hub' : online ? 'Online' : 'Offline. Everything still works.'}</Text>
          <Text style={T.small}>{syncLabel(lastSync)}{waiting && !syncBlocked(p) ? ` · ${waiting} waiting` : ''}</Text>
        </View>
        {waiting > 0 && <Btn style={{ minHeight: 44 }} variant="soft" label="Sync" onPress={() => syncNow()} />}
      </Card>
    </Screen>
  );
}
