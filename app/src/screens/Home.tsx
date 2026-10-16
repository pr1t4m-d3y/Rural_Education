import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import * as Network from 'expo-network';
import { C } from '../theme';
import { Btn, Card, Icon, IconBadge, Notice, Pill, Screen, Section, Speak, T } from '../ui';
import { conceptMastery, isMinor, useData, useProfile, useStore } from '../store';
import { concepts, opportunities } from '../data';
import { langOf } from '../voice';
import { syncBlocked, syncLabel, syncNow } from '../sync';

export const daysLeft = (d?: string | null) => (d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null);

export function Home() {
  const p = useProfile()!;
  const data = useData();
  const { lang, push, go, recs, mut, lastSync, classes } = useStore();
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => { Network.getNetworkStateAsync().then((n) => setOnline(!!n.isInternetReachable)).catch(() => setOnline(false)); }, []);

  const isTeacher = p.role === 'teacher';
  const next = concepts.find((c) => !conceptMastery(data.attempts, c.id).mastered);
  const mastered = concepts.filter((c) => conceptMastery(data.attempts, c.id).mastered).length;
  const myRecs = recs.filter((r) => r.studentId === p.id && r.state === 'pending');
  const waiting = data.outbox.length;

  const todo: { icon: string; title: string; sub: string; cta: string; run: () => void }[] = [];
  if (isTeacher) todo.push({ icon: 'easel', title: 'Your classes', sub: `${classes.filter((c) => c.teacherId === p.id).length} class(es) on this phone`, cta: 'Open', run: () => go('classes') });
  else if (!data.signals) todo.push({ icon: 'compass', title: data.talk ? 'Finish your quick talk' : 'Find careers that fit you', sub: data.talk ? `You are on question ${data.talk.step + 1} of 7` : '7 quick questions, about 2 minutes', cta: data.talk ? 'Continue' : 'Start', run: () => go('discover') });
  else if (next) todo.push({ icon: 'book', title: next.name_en, sub: 'Your next lesson in Quadratic Equations', cta: 'Continue', run: () => push('lesson', { id: next.id }) });
  else todo.push({ icon: 'trophy', title: 'Chapter complete!', sub: 'See what you can apply for', cta: 'Open', run: () => go('jobs') });

  const reminders: { id: string; text: string; d: number; run: () => void }[] = [];
  for (const o of opportunities) {
    const d = daysLeft(o.deadline);
    const st = data.checklist[o.id];
    if (d !== null && d >= 0 && d <= 90 && st?.status !== 'applied') reminders.push({ id: o.id, text: o.title.en, d, run: () => push('opp', { id: o.id }) });
  }
  reminders.sort((a, b) => a.d - b.d);
  const spoken = `${todo[0].title}. ${todo[0].sub}.`;

  return (
    <Screen title={`Hi, ${p.name}`} subtitle={`${isTeacher ? 'Teacher' : `Class ${p.classLevel}`} · hearing in ${langOf(lang).english}`} hero>
      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBadge name={todo[0].icon} bg={C.accentSoft} color={C.accent} />
          <View style={{ flex: 1 }}>
            <Text style={T.small}>YOUR NEXT STEP</Text>
            <Text style={T.h2}>{todo[0].title}</Text>
            <Text style={T.small}>{todo[0].sub}</Text>
          </View>
          <Speak text={spoken} id="homeplan" />
        </View>
        <Btn label={todo[0].cta} icon="arrow-forward" onPress={todo[0].run} />
      </Card>

      {myRecs.map((r) => {
        const o = opportunities.find((x) => x.id === r.oppId);
        return (
          <Card key={r.id} tint={C.plumSoft} style={{ gap: 10 }}>
            <Text style={T.h3}>{r.by} recommends: {o?.title.en}</Text>
            <Text style={T.body}>{r.reason}</Text>
            <Text style={T.small}>If you say no, nothing is shared with anyone.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn style={{ flex: 1 }} label="Accept" onPress={() => { mut('recs', (v) => { v.find((x) => x.id === r.id)!.state = 'accepted'; }); push('opp', { id: r.oppId }); }} />
              <Btn style={{ flex: 1 }} variant="ghost" label="No thanks" onPress={() => mut('recs', (v) => { v.find((x) => x.id === r.id)!.state = 'declined'; })} />
            </View>
          </Card>
        );
      })}

      {!isTeacher && (
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 6 }}><Icon name="checkmark-done-circle" color={C.good} size={26} /><Text style={T.h1}>{mastered}</Text><Text style={T.small}>concepts mastered</Text></Card>
          <Card style={{ flex: 1, gap: 6 }}><Icon name="hammer" color={C.plum} size={26} /><Text style={T.h1}>{Object.keys(data.tryit).length}</Text><Text style={T.small}>try-its done</Text></Card>
        </View>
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

      {isMinor(p) && p.consent !== 'verified' && (
        <Notice icon="shield-checkmark" tone="warn" text={waiting ? `${waiting} item(s) are waiting for guardian consent. Nothing has left this phone.` : 'Guest mode: your data stays on this phone until your guardian or school gives consent.'} />
      )}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={online ? 'wifi' : 'cloud-offline'} size={22} color={online ? C.good : '#92600A'} />
        <View style={{ flex: 1 }}>
          <Text style={T.h3}>{online ? 'Online' : 'Offline. Everything still works.'}</Text>
          <Text style={T.small}>{syncLabel(lastSync)}{waiting && !syncBlocked(p) ? ` · ${waiting} waiting` : ''}</Text>
        </View>
        {online && waiting > 0 && <Btn style={{ minHeight: 44, paddingHorizontal: 16 }} variant="soft" label="Sync" onPress={syncNow} />}
      </Card>
    </Screen>
  );
}
