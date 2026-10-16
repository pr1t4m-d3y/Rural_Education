import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import * as Network from 'expo-network';
import { C } from '../theme';
import { Bar, Btn, Card, Chip, Confetti, Empty, Icon, IconBadge, Input, Notice, Pill, Screen, Section, Speak, T, tap } from '../ui';
import { hubFetch, hubPost } from '../hub';
import { conceptMastery, isMinor, newId, classCode, useData, useProfile, useStore } from '../store';
import { concepts, conceptById } from '../data';
import { Module, QuizQ, minutes, sizeMb } from '../community';
import { hasBadContent } from '../engine';
import { speak, stopSpeech } from '../voice';
import { Ring } from '../ui';

const price = (m: Module) => (m.sponsored ? 'Sponsored · free for you' : m.priceType === 'subscription' ? `₹${m.price}/month` : m.price ? `₹${m.price}` : 'Free');

export function ModuleCard({ m, onPress }: { m: Module; onPress: () => void }) {
  const done = useData().enrol[m.id];
  return (
    <Card onPress={onPress} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <IconBadge name="headset" bg={C.infoSoft} color={C.info} />
        <View style={{ flex: 1 }}>
          <Text style={T.h3}>{m.title}</Text>
          <Text style={T.small}>{m.owner}{m.verified ? ' ✓ verified' : ''}</Text>
        </View>
        <Icon name="chevron-forward" color={C.muted} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Pill label={price(m)} bg={m.price && !m.sponsored ? C.accentSoft : C.goodSoft} color={m.price && !m.sponsored ? '#92600A' : C.good} />
        <Pill label={`${minutes(m)} min · ${sizeMb(m)} MB`} icon="download" />
        <Pill label={m.gain !== null && m.learners >= 10 ? `+${m.gain} pts avg gain` : 'New class'} icon="trending-up" bg={C.bg} color={C.muted} />
        {done && <Pill label="Enrolled" icon="checkmark" bg={C.goodSoft} color={C.good} />}
      </View>
    </Card>
  );
}

export function Classes() {
  const p = useProfile()!;
  const data = useData();
  const { classes, modules, push, mut, say, recs, data: all } = useStore();
  const teaches = p.role !== 'student';
  const [tab, setTab] = useState<'mine' | 'find' | 'teach'>(p.role === 'teacher' ? 'teach' : 'mine');
  const [code, setCode] = useState('');
  const [fee, setFee] = useState<'all' | 'free' | 'paid'>('all');
  const [cid, setCid] = useState<string | null>(null);
  const mine = classes.find((k) => k.members.includes(p.id));
  const myClasses = classes.filter((k) => k.teacherId === p.id);
  const enrolled = modules.filter((m) => data.enrol[m.id]);
  const list = modules.filter((m) => m.status === 'published' || m.ownerId === p.id || (mine && m.ownerId === mine.teacherId))
    .filter((m) => fee === 'all' || (fee === 'free' ? !m.price || m.sponsored : m.price > 0 && !m.sponsored))
    .filter((m) => !cid || m.concepts.includes(cid));
  const join = () => {
    const k = classes.find((x) => x.code === code.trim().toUpperCase());
    if (!k) return say('No class found with that code. Check with your teacher.');
    mut('classes', (v) => { const t = v.find((x) => x.id === k.id)!; if (!t.members.includes(p.id)) t.members.push(p.id); });
    useStore.getState().enqueue('CLASS_JOIN', { code: k.code });
    setCode('');
    say(isMinor(p) && p.consent !== 'verified' ? `Joined ${k.name}. Your teacher still needs your guardian's form before sharing your progress.` : `Joined ${k.name}.`);
  };
  const demand: Record<string, number> = {};
  Object.values(all).forEach((d) => d.demand.forEach((c) => { demand[c] = (demand[c] ?? 0) + 1; }));

  return (
    <Screen title="Classes" subtitle="Learn from teachers and peers" hero>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Chip label="My classes" icon="people" on={tab === 'mine'} onPress={() => setTab('mine')} />
        <Chip label="Find a class" icon="search" on={tab === 'find'} onPress={() => setTab('find')} />
        {teaches && <Chip label="Teach" icon="easel" on={tab === 'teach'} onPress={() => setTab('teach')} />}
      </View>

      {tab === 'mine' && (
        <>
          {mine ? (
            <Card style={{ gap: 8 }}>
              <Text style={T.small}>MY CLASS</Text><Text style={T.h2}>{mine.name}</Text>
              <Text style={T.small}>Teacher: {useStore.getState().profiles.find((x) => x.id === mine.teacherId)?.name ?? '—'} · code {mine.code}</Text>
              <Btn variant="ghost" label="Leave class" onPress={() => mut('classes', (v) => { const t = v.find((x) => x.id === mine.id)!; t.members = t.members.filter((m) => m !== p.id); })} />
            </Card>
          ) : (
            <Card style={{ gap: 10 }}>
              <Text style={T.h3}>Join your teacher's class</Text>
              <Input value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="6-character class code" autoCapitalize="characters" maxLength={6} />
              <Btn label="Join" icon="enter" disabled={code.length < 6} onPress={join} />
            </Card>
          )}
          {recs.filter((r) => r.studentId === p.id && r.state !== 'pending').length > 0 && <Text style={T.small}>You have answered {recs.filter((r) => r.studentId === p.id && r.state !== 'pending').length} recommendation(s) from teachers.</Text>}
          <Section title="My doubts" />
          {data.doubts.length === 0 && <Text style={T.small}>No doubts yet. Use "Stuck?" inside a lesson.</Text>}
          {data.doubts.slice().reverse().map((d) => (
            <Card key={d.id} style={{ gap: 6 }}>
              <Text style={T.small}>{conceptById(d.conceptId)?.name_en} · {new Date(d.at).toDateString()}</Text>
              <Text style={T.body}>{d.text}</Text>
              {d.answer ? <Notice icon="chatbubble" tone="good" text={`Teacher: ${d.answer}`}><Speak text={d.answer} id={d.id} size={38} /></Notice> : <Pill label={mine ? 'Waiting for your teacher' : 'Saved · will send when you join a class'} bg={C.accentSoft} color="#92600A" />}
            </Card>
          ))}
          <Section title="My modules" />
          {enrolled.length === 0 && <Empty icon="headset" text="You have not enrolled in a module. Try Find a class." />}
          {enrolled.map((m) => <ModuleCard key={m.id} m={m} onPress={() => push('module', { id: m.id })} />)}
        </>
      )}

      {tab === 'find' && (
        <>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {(['all', 'free', 'paid'] as const).map((f) => <Chip key={f} label={f === 'all' ? 'Any price' : f === 'free' ? 'Free' : 'Paid'} on={fee === f} onPress={() => setFee(f)} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Chip label="All topics" on={!cid} onPress={() => setCid(null)} />
            {concepts.filter((c) => conceptMastery(data.attempts, c.id).tried && !conceptMastery(data.attempts, c.id).mastered).map((c) => <Chip key={c.id} label={c.name_en} on={cid === c.id} onPress={() => setCid(c.id)} />)}
          </View>
          {list.length === 0 && <Empty icon="search" text="No class matches yet. Tap Stuck? in a lesson to ask teachers for one." />}
          {list.map((m) => <ModuleCard key={m.id} m={m} onPress={() => push('module', { id: m.id })} />)}
        </>
      )}

      {tab === 'teach' && teaches && (
        <>
          {p.role === 'teacher' && <Notice icon="information-circle" text="Your classes and modules work for your own students now. Public classes need admin approval when you are online." />}
          <Section title="My classes" />
          {myClasses.map((k) => (
            <Card key={k.id} onPress={() => push('class', { id: k.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="people" /><View style={{ flex: 1 }}><Text style={T.h3}>{k.name}</Text><Text style={T.small}>Code {k.code} · {k.members.length} student(s)</Text></View><Icon name="chevron-forward" color={C.muted} />
            </Card>
          ))}
          <Btn label="Create a class" icon="add" variant="soft" onPress={() => push('newclass')} />
          <Section title="My modules" />
          {modules.filter((m) => m.ownerId === p.id).map((m) => (
            <View key={m.id} style={{ gap: 8 }}>
              <ModuleCard m={m} onPress={() => push('module', { id: m.id })} />
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Pill label={m.status === 'school' ? 'Visible to my students' : m.status} bg={C.bg} color={C.muted} />
                <Btn style={{ minHeight: 40, paddingHorizontal: 14 }} variant="soft" icon="cloud-upload" label="Submit for public review" onPress={() => { useStore.getState().enqueue('MODULE_PUBLISH', { ...m, owner_id: p.id }); say('Queued. Sent for admin review when you sync.'); }} />
              </View>
            </View>
          ))}
          <Btn label="Build a module" icon="create" onPress={() => push('builder')} />
          <Earnings tid={p.id} />
          {Object.keys(demand).length > 0 && (
            <Card style={{ gap: 6 }}>
              <Text style={T.h3}>Students are asking for classes on</Text>
              {Object.entries(demand).map(([c, n]) => <Text key={c} style={T.body}>• {conceptById(c)?.name_en} ({n})</Text>)}
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}

function Earnings({ tid }: { tid: string }) {
  const [e, setE] = useState<any>(null);
  React.useEffect(() => { hubFetch(`/v1/teachers/${tid}/earnings`, {}, 5000).then(setE).catch(() => setE(false)); }, []);
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><IconBadge name="wallet" bg={C.goodSoft} color={C.good} /><View style={{ flex: 1 }}><Text style={T.h3}>Earnings</Text><Text style={T.small}>You keep 85%. The platform fee is 15% on paid classes only.</Text></View><Pill label="TEST MODE" bg={C.coralSoft} color={C.coral} /></View>
      {e === null && <Text style={T.small}>Loading…</Text>}
      {e === false && <Text style={T.small}>Connect to the Vazhi Hub to see earnings and payouts.</Text>}
      {e && (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[['Enrolments', e.enrolments], ['You earned', `₹${e.net}`], ['Payout after 7 days', `₹${e.available}`]].map(([l, v]) => <View key={l as string} style={{ flex: 1, backgroundColor: C.bg, borderRadius: 14, padding: 10 }}><Text style={T.h2}>{v as any}</Text><Text style={[T.small, { fontSize: 12 }]}>{l as string}</Text></View>)}
          </View>
          <Text style={T.small}>On hold for 7 days: ₹{e.pending_hold}. Payouts go to your UPI after the hold. Real money is not used in this prototype.</Text>
        </>
      )}
    </Card>
  );
}

export function NewClass() {
  const p = useProfile()!;
  const { back, mut, say } = useStore();
  const [name, setName] = useState('');
  return (
    <Screen title="Create a class" onBack={back} hero footer={<Btn label="Create" icon="checkmark" onPress={() => {
      if (!name.trim()) return say('Give the class a name.');
      mut('classes', (v) => { const k = { id: newId('c'), code: classCode(), name: name.trim(), teacherId: p.id, teacherKey: Math.random().toString(36).slice(2, 10), members: [] as string[], attested: {} }; v.push(k); useStore.getState().enqueue('CLASS_CREATE', { code: k.code, name: k.name, teacher_key: k.teacherKey, teacher_name: p.name }); });
      back();
    }} />}>
      <Card style={{ gap: 10 }}>
        <Text style={T.small}>Class name, for example "Class 10 A, GHSS Karur"</Text>
        <Input value={name} onChangeText={setName} placeholder="Class name" />
        <Text style={T.small}>You get a 6-character code. Students join with it. Ask a co-teacher to join as a backup.</Text>
      </Card>
    </Screen>
  );
}

export function ModuleDetail({ params }: { params?: any }) {
  const m = useStore((s) => s.modules.find((x) => x.id === params.id))!;
  const p = useProfile()!;
  const data = useData();
  const { back, patch, say, voiceFirst } = useStore();
  const en = data.enrol[m.id];
  const [pay, setPay] = useState(false);
  const [boom, setBoom] = useState(0);
  const { enqueue } = useStore();
  const [lessonIx, setLessonIx] = useState<number | null>(null);
  const [quiz, setQuiz] = useState<number[] | null>(null);
  const [sel, setSel] = useState<number[]>(m.lessons.map((_, i) => i));
  const needsPay = m.price > 0 && !m.sponsored;
  const isSub = m.priceType === 'subscription';
  const first = m.lessons[0].text.split(' ').slice(0, 55).join(' ') + '…'; // ~30 second sample

  const enrol = (source: 'free' | 'paid' | 'sponsor') => patch((d) => { if (!d.enrol[m.id]) d.enrol[m.id] = { downloaded: [], done: [], source }; d.outbox.push({ id: `enrol-${m.id}`, type: 'ENROL', payload: { module_id: m.id, source }, at: Date.now() }); }); // module id is the idempotency key
  const download = async () => {
    const n = await Network.getNetworkStateAsync().catch(() => null);
    if (useStore.getState().dataSaver && n?.type === Network.NetworkStateType.CELLULAR) return say('Data saver is on. Connect to Wi-Fi to download.');
    patch((d) => { d.enrol[m.id].downloaded = Array.from(new Set([...d.enrol[m.id].downloaded, ...sel])); });
    say('Saved for offline listening.');
  };

  if (en && lessonIx !== null) {
    const l = m.lessons[lessonIx];
    return (
      <Screen title={l.title} subtitle={`Lesson ${lessonIx + 1} of ${m.lessons.length}`} onBack={() => { stopSpeech(); setLessonIx(null); }} hero
        footer={<Btn label={lessonIx + 1 < m.lessons.length ? 'Next lesson' : m.quiz.length ? 'Take the quiz' : 'Finish'} icon="arrow-forward" onPress={() => { patch((d) => { d.enrol[m.id].done = Array.from(new Set([...d.enrol[m.id].done, lessonIx])); }); stopSpeech(); if (lessonIx + 1 < m.lessons.length) setLessonIx(lessonIx + 1); else { setLessonIx(null); if (m.quiz.length) setQuiz([]); } }} />}>
        <Card style={{ gap: 14 }}>
          <Speak text={l.text} id="mod-lesson" label="Listen" />
          <Text style={[T.body, { fontSize: 18, lineHeight: 28 }]}>{l.text}</Text>
        </Card>
      </Screen>
    );
  }
  if (en && quiz) {
    const qi = quiz.length;
    const q = m.quiz[Math.min(qi, m.quiz.length - 1)];
    if (qi >= m.quiz.length) {
      const correct = quiz.filter((a, i) => a === m.quiz[i].correct).length;
      return (
        <Screen title="Quiz result" onBack={() => setQuiz(null)} hero>
          <Card style={{ alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 56 }}>{correct === m.quiz.length ? '🏅' : '👍'}</Text>
            <Text style={T.h1}>{correct} / {m.quiz.length}</Text>
            <Text style={T.body}>{correct === m.quiz.length ? 'Badge earned: module complete.' : 'Listen again and retry to earn the badge.'}</Text>
          </Card>
          <Btn label="Save my result" onPress={() => { patch((d) => { d.enrol[m.id].score = Math.round((correct / m.quiz.length) * 100); }); setQuiz(null); }} />
        </Screen>
      );
    }
    return (
      <Screen title="Quick quiz" subtitle={`Question ${qi + 1} of ${m.quiz.length}`} onBack={() => setQuiz(null)} hero>
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Text style={[T.h3, { flex: 1 }]}>{q.q}</Text><Speak text={q.q} id="mq" /></Card>
        {q.options.map((o, i) => <Card key={o} onPress={() => setQuiz([...quiz, i])}><Text style={T.body}>{o}</Text></Card>)}
      </Screen>
    );
  }

  return (
    <Screen title={m.title} onBack={() => { stopSpeech(); back(); }} hero>
      <Confetti fire={boom} />
      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>{m.owner}{m.verified ? ' ✓' : ''}</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Pill label={price(m)} /><Pill label={`${minutes(m)} min · ${sizeMb(m)} MB`} icon="download" />
          <Pill label={m.gain !== null && m.learners >= 10 ? `+${m.gain} pts avg mastery gain (${m.learners} learners)` : 'New class: outcome shown after 10 learners'} bg={C.bg} color={C.muted} />
        </View>
        {m.concepts.map((c) => <Text key={c} style={T.small}>Topic: {conceptById(c)?.name_en}</Text>)}
        {m.sponsored && <Notice icon="heart" tone="good" text={`Seat sponsored by ${m.sponsorName ?? 'a partner'}. You pay nothing. The sponsor sees only anonymous totals.`} />}
        {isSub && <Text style={T.small}>A subscription gives you this teacher's monthly doubt class. Cancel any month.</Text>}
      </Card>
      {!en && (
        <Card style={{ gap: 10 }}>
          <Text style={T.h3}>Free 30-second sample</Text>
          <Text style={T.body}>{first}</Text>
          <Speak text={first} id="sample" label="Listen" />
        </Card>
      )}
      {!en && !needsPay && <Btn label="Enrol (free)" icon="add-circle" onPress={() => enrol(m.sponsored ? 'sponsor' : 'free')} />}
      {!en && needsPay && !pay && <Btn label={isSub ? `Subscribe ₹${m.price}/month` : `Enrol for ₹${m.price}`} icon="card" onPress={() => setPay(true)} />}
      {!en && needsPay && pay && (
        <Notice icon="shield-checkmark" tone="warn" text={isMinor(p) ? `You are under 18, so your guardian must approve the payment of ₹${m.price}.` : `Approve the payment of ₹${m.price}.`}>
          <Pill label="TEST MODE · no real money" bg="#fff" color={C.bad} />
          <Btn label="Guardian approves (test)" onPress={async () => {
            const key = `pay-${p.id}-${m.id}${isSub ? '-' + new Date().toISOString().slice(0, 7) : ''}`; // idempotency key: a replay never double-charges
            const body = { idempotency_key: key, module_id: m.id, teacher_id: m.ownerId, amount: m.price, kind: isSub ? 'subscription' : 'module', is_minor: isMinor(p), guardian_approved: true };
            say('Payment received, activating.'); enrol('paid'); setPay(false); setBoom(Date.now()); tap('good');
            try { await hubPost('/v1/payments/intents', { ...body, student_id: p.id }, 6000); } catch { enqueue('PAYMENT', body); }
          }} />
          <Btn variant="ghost" label="Cancel" onPress={() => setPay(false)} />
        </Notice>
      )}
      {en && (
        <>
          <Section title="Lessons" />
          {m.lessons.map((l, i) => (
            <Card key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => setLessonIx(i)}><Icon name={en.done.includes(i) ? 'checkmark-circle' : 'play-circle'} size={30} color={en.done.includes(i) ? C.good : C.primary} /></Pressable>
              <Text style={[T.h3, { flex: 1 }]} onPress={() => setLessonIx(i)}>{l.title}</Text>
              <Chip label={en.downloaded.includes(i) ? 'Offline' : sel.includes(i) ? `${Math.max(1, Math.round(sizeMb(m) / m.lessons.length))} MB` : 'Skip'} on={en.downloaded.includes(i) || sel.includes(i)} onPress={() => setSel(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i])} />
            </Card>
          ))}
          <Btn variant="soft" icon="download" label="Download chosen lessons" onPress={download} />
          <Text style={T.small}>About {sel.length * Math.max(1, Math.round(sizeMb(m) / m.lessons.length))} MB of data. Data saver downloads only on Wi-Fi.</Text>
          {m.quiz.length > 0 && <Btn label={en.score !== undefined ? `Quiz score ${en.score}% · retry` : 'Take the quiz'} icon="help-circle" onPress={() => setQuiz([])} />}
        </>
      )}
      <Btn variant="ghost" icon="flag" label="Report this class" onPress={() => say('Thanks. An admin and the teacher will review it.')} />
    </Screen>
  );
}

export function Builder() {
  const p = useProfile()!;
  const { back, mut, say } = useStore();
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [lessons, setLessons] = useState([{ title: '', text: '' }]);
  const [quiz, setQuiz] = useState<{ q: string; o: string[]; c: number }[]>([]);
  const [attest, setAttest] = useState(false);
  const [ptype, setPtype] = useState<'free' | 'module' | 'subscription'>('free');
  const [amt, setAmt] = useState(49);
  const save = () => {
    const all = [title, ...lessons.flatMap((l) => [l.title, l.text]), ...quiz.flatMap((x) => [x.q, ...x.o])].join(' ');
    if (!title.trim() || !lessons[0].text.trim()) return say('Add a title and at least one lesson.');
    if (!tags.length) return say('Pick at least one topic.');
    if (hasBadContent(all)) return say('Remove phone numbers, links and rude words before saving.');
    if (!attest) return say('Please confirm the content is original or licensed.');
    const quizOk: QuizQ[] = quiz.filter((x) => x.q.trim() && x.o.filter(Boolean).length >= 2).map((x) => ({ q: x.q.trim(), options: x.o.filter(Boolean), correct: Math.min(x.c, x.o.filter(Boolean).length - 1) }));
    mut('modules', (v) => { v.push({ id: newId('mod'), title: title.trim(), owner: `${p.name}${p.role === 'teacher' ? ', Teacher' : ', Peer tutor'}`, ownerId: p.id, verified: false, concepts: tags, language: 'en', price: ptype === 'free' ? 0 : amt, priceType: ptype, lessons: lessons.filter((l) => l.text.trim()).map((l, i) => ({ title: l.title.trim() || `Lesson ${i + 1}`, text: l.text.trim() })), quiz: quizOk, status: 'school', source: 'user', learners: 0, gain: null }); });
    say('Saved. It is visible to your own students. Public listing needs review when you are online.');
    back();
  };
  return (
    <Screen title="Build a module" subtitle="Draft saved here. Review is needed to go public." onBack={back} hero footer={<Btn label="Save module" icon="save" onPress={save} />}>
      <Card style={{ gap: 10 }}>
        <Text style={T.small}>Title</Text><Input value={title} onChangeText={setTitle} placeholder="e.g. Sum and product of roots" />
        <Text style={T.small}>Topics</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{concepts.map((c) => <Chip key={c.id} label={c.name_en} on={tags.includes(c.id)} onPress={() => setTags(tags.includes(c.id) ? tags.filter((x) => x !== c.id) : [...tags, c.id])} />)}</View>
      </Card>
      {lessons.map((l, i) => (
        <Card key={i} style={{ gap: 8 }}>
          <Text style={T.h3}>Lesson {i + 1}</Text>
          <Input value={l.title} onChangeText={(t) => setLessons(lessons.map((x, j) => (j === i ? { ...x, title: t } : x)))} placeholder="Lesson title" />
          <Input multiline value={l.text} onChangeText={(t) => setLessons(lessons.map((x, j) => (j === i ? { ...x, text: t } : x)))} placeholder="Write or type what you would say (about 3 minutes)" />
        </Card>
      ))}
      {lessons.length < 5 && <Btn variant="soft" icon="add" label="Add a lesson" onPress={() => setLessons([...lessons, { title: '', text: '' }])} />}
      {quiz.map((x, i) => (
        <Card key={i} style={{ gap: 8 }}>
          <Text style={T.h3}>Question {i + 1}</Text>
          <Input value={x.q} onChangeText={(t) => setQuiz(quiz.map((y, j) => (j === i ? { ...y, q: t } : y)))} placeholder="Question" />
          {x.o.map((o, k) => <Input key={k} value={o} onChangeText={(t) => setQuiz(quiz.map((y, j) => (j === i ? { ...y, o: y.o.map((z, a) => (a === k ? t : z)) } : y)))} placeholder={`Option ${'ABC'[k]}`} />)}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Text style={T.small}>Correct:</Text>{['A', 'B', 'C'].map((l, k) => <Chip key={l} label={l} on={x.c === k} onPress={() => setQuiz(quiz.map((y, j) => (j === i ? { ...y, c: k } : y)))} />)}</View>
        </Card>
      ))}
      {quiz.length < 5 && <Btn variant="soft" icon="help-circle" label="Add a quiz question" onPress={() => setQuiz([...quiz, { q: '', o: ['', '', ''], c: 0 }])} />}
      <Card style={{ gap: 10 }}>
        <Text style={T.h3}>How will students get it?</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {([['free', 'Free'], ['module', 'Pay per module'], ['subscription', 'Monthly subscription']] as const).map(([k, l]) => <Chip key={k} label={l} on={ptype === k} onPress={() => setPtype(k)} />)}
        </View>
        {ptype !== 'free' && (
          <>
            <Text style={T.small}>{ptype === 'module' ? 'Price per student' : 'Price per month'} (capped at ₹199 for students under 18)</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{(ptype === 'module' ? [29, 49, 79, 99, 149, 199] : [29, 49, 99]).map((v) => <Chip key={v} label={`₹${v}`} on={amt === v} onPress={() => setAmt(v)} />)}</View>
            <Text style={T.small}>You keep ₹{Math.round(amt * 0.85)} of every ₹{amt}. A guardian approves each payment. Payouts come after 7 days.</Text>
          </>
        )}
      </Card>
      <Chip label="This content is original or licensed" icon={attest ? 'checkbox' : 'square-outline'} on={attest} onPress={() => setAttest(!attest)} />
      <Text style={T.small}>Audio recording and AI drafting are not in this build. Type or paste your lesson text.</Text>
    </Screen>
  );
}
