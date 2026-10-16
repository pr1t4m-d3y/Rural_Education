import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C } from '../theme';
import { Btn, Card, Chip, Empty, Icon, IconBadge, Input, Notice, Pill, Screen, Section, T } from '../ui';
import { PData, Profile, classCode, conceptMastery, newId, useProfile, useStore } from '../store';
import { concepts, opportunities, questions } from '../data';
import { masteryScore } from '../engine';

const band = (v: number) => (v >= 75 ? { bg: C.goodSoft, c: C.good, s: '●' } : v >= 40 ? { bg: C.accentSoft, c: '#92600A', s: '▲' } : { bg: C.badSoft, c: C.bad, s: '■' });
const DAY = 86400000;

function flagsFor(d: PData) {
  const out: { rule: string; why: string }[] = [];
  const cutoff = Date.now() - 21 * DAY;
  for (const c of concepts) {
    const list = d.attempts.filter((a) => a.conceptId === c.id && a.at >= cutoff);
    if (list.length >= 4) {
      const start = masteryScore(list.slice(0, 2)), end = masteryScore(list);
      if (end - start >= 30) out.push({ rule: 'Growth surge', why: `${c.name_en}: mastery up ${end - start} points in 21 days` });
    }
  }
  for (const [fam, v] of Object.entries(d.tryit)) if (v.reaction === 'POSITIVE' && v.score >= 67) out.push({ rule: 'Practical aptitude', why: `Enjoyed the ${fam.replace(/_/g, ' ')} try-it and scored ${v.score}%` });
  return out;
}

export function ClassDetail({ params }: { params?: any }) {
  const me = useProfile()!;
  const { back, mut, say, profiles, data, recs, patchOf, updateProfile } = useStore();
  const k = useStore((s) => s.classes.find((x) => x.id === params.id))!;
  const [pick, setPick] = useState<string | null>(null);
  const [oppId, setOppId] = useState(opportunities[0].id);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [reply, setReply] = useState<Record<string, string>>({});
  const students = profiles.filter((p) => k.members.includes(p.id));
  const visible = students.filter((p) => p.consent === 'verified'); // dashboard shows only what consent allows
  const monthRecs = recs.filter((r) => r.by === me.name && Date.now() - r.at < 30 * DAY).length;

  const attest = (p: Profile) => {
    updateProfile(p.id, (x) => { x.consent = 'verified'; x.consentBy = me.id; x.consentAt = Date.now(); });
    mut('classes', (v) => { v.find((c) => c.id === k.id)!.attested[p.id] = { at: Date.now(), by: me.id }; });
    say(`Recorded: guardian form received for ${p.name}.`);
  };
  // top misconceptions this week
  const week = Date.now() - 7 * DAY;
  const tagCount: Record<string, { n: number; fb: string; ex: string }> = {};
  visible.forEach((p) => (data[p.id]?.attempts ?? []).filter((a) => !a.correct && a.tag && a.at >= week).forEach((a) => {
    const o = questions.find((q) => q.id === a.questionId)?.options.find((x: any) => x.id === a.optionId);
    const key = a.tag!;
    tagCount[key] = { n: (tagCount[key]?.n ?? 0) + 1, fb: o?.feedback ?? '', ex: o?.example ?? '' };
  }));
  const topTags = Object.entries(tagCount).sort((a, b) => b[1].n - a[1].n).slice(0, 3);
  const needHelp = visible.flatMap((p) => {
    const d = data[p.id];
    const out: string[] = [];
    concepts.forEach((c) => { const l = d.attempts.filter((a) => a.conceptId === c.id); if (l.filter((a) => !a.correct).length >= 3 && !conceptMastery(d.attempts, c.id).mastered) out.push(`${p.name}: stuck on ${c.name_en}`); });
    const last = d.attempts[d.attempts.length - 1]?.at;
    out.push(...(last ? (Date.now() - last > 14 * DAY ? [`${p.name}: has not practised for 14 days. A short check-in may help.`] : []) : [`${p.name}: has not started yet. A short check-in may help.`]));
    return out;
  });
  const doubts = students.flatMap((p) => (data[p.id]?.doubts ?? []).map((d) => ({ p, d })));
  const target = students.find((s) => s.id === pick);

  return (
    <Screen title={k.name} subtitle={`Class code ${k.code} · ${students.length} student(s)`} onBack={back} hero>
      <Card style={{ gap: 8, alignItems: 'center' }}>
        <Text style={T.small}>STUDENTS JOIN WITH THIS CODE</Text>
        <Text style={{ fontSize: 40, fontWeight: '900', letterSpacing: 6, color: C.primaryDark }}>{k.code}</Text>
        <Btn variant="ghost" icon="refresh" label="Change the code" onPress={() => mut('classes', (v) => { v.find((c) => c.id === k.id)!.code = classCode(); })} />
      </Card>

      <Section title="Roster and consent" />
      {students.length === 0 && <Empty icon="people" text="No students yet. Share the code. Students join from Classes → My classes." />}
      {students.map((p) => (
        <Card key={p.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Text style={{ fontSize: 30 }}>{p.avatar}</Text>
            <View style={{ flex: 1 }}><Text style={T.h3}>{p.name}</Text><Text style={T.small}>Class {p.classLevel} · {p.consent === 'verified' ? 'Guardian consent recorded' : 'Waiting for guardian form'}</Text></View>
            <Pressable hitSlop={10} onPress={() => mut('classes', (v) => { const c = v.find((x) => x.id === k.id)!; c.members = c.members.filter((m) => m !== p.id); })}><Icon name="close-circle" size={26} color={C.muted} /></Pressable>
          </View>
          {p.consent !== 'verified' && <Btn variant="soft" icon="document-text" label="Guardian form received" onPress={() => attest(p)} />}
        </Card>
      ))}

      <Section title="Class heatmap" />
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row' }}>
          <Text style={[T.small, { width: 78 }]}>Student</Text>
          {concepts.map((c, i) => <Text key={c.id} style={[T.small, { flex: 1, textAlign: 'center', fontWeight: '700' }]}>C{i + 1}</Text>)}
        </View>
        {visible.length === 0 && <Text style={T.small}>Shown once guardian forms are recorded.</Text>}
        {visible.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Text style={{ width: 78, color: C.ink, fontWeight: '600' }} numberOfLines={1}>{p.name}</Text>
            {concepts.map((c) => { const m = conceptMastery(data[p.id]?.attempts ?? [], c.id); const b = band(m.score); return <View key={c.id} style={{ flex: 1, height: 40, borderRadius: 8, backgroundColor: m.tried ? b.bg : C.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: m.tried ? b.c : C.muted, fontWeight: '800', fontSize: 10 }}>{m.tried ? `${b.s}${m.score}` : '–'}</Text></View>; })}
          </View>
        ))}
        <Text style={T.small}>● strong 75+ ▲ growing 40+ ■ needs support · – not tried</Text>
        {concepts.map((c, i) => <Text key={c.id} style={[T.small, { fontSize: 11 }]}>C{i + 1} = {c.name_en}</Text>)}
      </Card>

      <Section title="Top misconceptions this week" />
      {topTags.length === 0 && <Text style={T.small}>None yet.</Text>}
      {topTags.map(([tag, v]) => <Card key={tag} style={{ gap: 4 }}><Text style={T.h3}>{tag.replace(/_/g, ' ').toLowerCase()} · {v.n} time(s)</Text><Text style={T.small}>{v.fb}</Text><Text style={T.body}>5-minute activity: {v.ex}</Text></Card>)}

      <Section title="Who may need help" />
      {needHelp.length === 0 && <Text style={T.small}>No one right now.</Text>}
      {needHelp.map((t) => <Text key={t} style={T.body}>• {t}</Text>)}

      <Section title="Strengths we noticed" />
      {visible.flatMap((p) => flagsFor(data[p.id]).map((f) => ({ p, f }))).map(({ p, f }, i) => (
        <Card key={i} tint={C.goodSoft} style={{ gap: 4 }}><Text style={T.h3}>{p.name} · {f.rule}</Text><Text style={T.body}>{f.why}</Text></Card>
      ))}
      {visible.every((p) => flagsFor(data[p.id]).length === 0) && <Text style={T.small}>Flags use clear rules, and show why. None yet.</Text>}

      <Section title="Doubts from students" />
      {doubts.length === 0 && <Text style={T.small}>No doubts.</Text>}
      {doubts.map(({ p, d }) => (
        <Card key={d.id} style={{ gap: 8 }}>
          <Text style={T.small}>{p.name} · {concepts.find((c) => c.id === d.conceptId)?.name_en}</Text>
          <Text style={T.body}>{d.text}</Text>
          {d.answer ? <Pill label={`Answered: ${d.answer}`} bg={C.goodSoft} color={C.good} /> : (
            <><Input value={reply[d.id] ?? ''} onChangeText={(t) => setReply({ ...reply, [d.id]: t })} placeholder="Your answer" /><Btn variant="soft" label="Send answer" onPress={() => { if (!reply[d.id]?.trim()) return; patchOf(p.id, (x) => { x.doubts.find((y) => y.id === d.id)!.answer = reply[d.id].trim(); }); }} /></>
          )}
        </Card>
      ))}

      <Section title="Recommend or endorse" />
      <Card style={{ gap: 10 }}>
        <Text style={T.small}>Student</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{visible.map((p) => <Chip key={p.id} label={p.name} on={pick === p.id} onPress={() => setPick(p.id)} />)}</View>
        {target && (
          <>
            <Text style={T.small}>Skill note for {target.name} (shown on their Door Card)</Text>
            <Input value={note} onChangeText={setNote} placeholder="e.g. Good at fixing things" />
            <Btn variant="soft" label="Add endorsement" onPress={() => { if (!note.trim()) return; patchOf(target.id, (x) => { x.endorsements.push({ by: me.name, text: note.trim(), at: Date.now() }); }); setNote(''); say('Endorsement added.'); }} />
            <Text style={T.small}>Recommend an opportunity (the student can say no)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{opportunities.map((o) => <Chip key={o.id} label={o.title.en.split(' ').slice(0, 3).join(' ')} on={oppId === o.id} onPress={() => setOppId(o.id)} />)}</View>
            <Input value={reason} onChangeText={setReason} placeholder="Why? e.g. Strong in maths this month" />
            <Btn label="Send recommendation" icon="send" onPress={() => {
              if (!reason.trim()) return say('Please give a reason.');
              if (monthRecs >= 5) return say('You have reached the monthly limit of 5 recommendations.');
              mut('recs', (v) => { v.push({ id: newId('r'), classId: k.id, studentId: target.id, oppId, reason: reason.trim(), by: me.name, state: 'pending', at: Date.now() }); });
              setReason(''); say(`Sent to ${target.name}. They can accept or decline.`);
            }} />
          </>
        )}
        {!visible.length && <Text style={T.small}>Record a guardian form first.</Text>}
        {recs.filter((r) => r.classId === k.id).map((r) => <Text key={r.id} style={T.small}>• {profiles.find((p) => p.id === r.studentId)?.name}: {r.state}</Text>)}
      </Card>
    </Screen>
  );
}
