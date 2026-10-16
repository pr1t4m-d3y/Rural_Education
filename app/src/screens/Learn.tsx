import React, { useEffect, useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { C } from '../theme';
import { Bar, Btn, Card, Chip, Empty, Icon, IconBadge, Input, Notice, Pill, Screen, Speak, T } from '../ui';
import { conceptMastery, isMinor, newId, useData, useProfile, useStore } from '../store';
import { concepts, conceptById, lessonFor, questionsFor } from '../data';
import { HELPLINES, detectDistress, hasBadContent, redactPII } from '../engine';
import { speak, stopSpeech } from '../voice';
import { BACKEND, syncBlocked } from '../sync';

export function Learn() {
  const data = useData();
  const { push } = useStore();
  const [mode, setMode] = useState<'path' | 'revise'>('path');
  const rows = concepts.map((c) => ({ c, m: conceptMastery(data.attempts, c.id) }));
  const done = rows.filter((r) => r.m.mastered).length;
  // Revise (PRD F14): concepts still below mastery that the student has tried, in prerequisite order.
  const revise = rows.filter((r) => r.m.tried > 0 && !r.m.mastered);
  const list = mode === 'path' ? rows : revise;
  const nextId = rows.find((r) => !r.m.mastered)?.c.id;
  return (
    <Screen title="Learn" subtitle="Class 10 · Quadratic Equations" hero>
      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>{done} of {concepts.length} concepts mastered</Text>
        <Bar value={(done / concepts.length) * 100} color={C.good} />
      </Card>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Chip label="Learning path" icon="trail-sign" on={mode === 'path'} onPress={() => setMode('path')} />
        <Chip label={`Revise${revise.length ? ` (${revise.length})` : ''}`} icon="refresh" on={mode === 'revise'} onPress={() => setMode('revise')} />
      </View>
      {mode === 'revise' && <Text style={T.small}>A 10-minute review of concepts you are still working on. No streaks, no pressure.</Text>}
      {list.length === 0 && <Empty icon="sparkles" text="Nothing to revise yet. Finish a practice round in the learning path first." />}
      {list.map(({ c, m }) => (
        <Card key={c.id} onPress={() => push('lesson', { id: c.id })} style={{ gap: 10, borderWidth: 2, borderColor: c.id === nextId && mode === 'path' ? C.accent : 'transparent' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconBadge name={m.mastered ? 'checkmark-done' : m.tried ? 'trending-up' : 'book'} bg={m.mastered ? C.goodSoft : C.primarySoft} color={m.mastered ? C.good : C.primary} />
            <View style={{ flex: 1 }}>
              <Text style={T.h3}>{c.name_en}</Text>
              <Text style={T.small}>{m.mastered ? 'Mastered' : m.tried ? `${m.score}% · keep going` : c.id === nextId ? 'Up next' : 'Not started'}</Text>
            </View>
            <Icon name="chevron-forward" color={C.muted} />
          </View>
          {m.tried > 0 && <Bar value={m.score} color={m.mastered ? C.good : C.accent} />}
        </Card>
      ))}
    </Screen>
  );
}

export function Lesson({ params }: { params?: any }) {
  const concept = conceptById(params.id)!;
  const lesson = lessonFor(concept.id);
  const qs = questionsFor(concept.id);
  const data = useData();
  const { back, recordAttempt, voiceFirst, say } = useStore();
  const [qi, setQi] = useState(-1); // -1 = reading the lesson
  const [picked, setPicked] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const t0 = useRef(Date.now());
  const m = conceptMastery(data.attempts, concept.id);
  const q = qi >= 0 && qi < qs.length ? qs[qi] : null;
  const opt = q?.options.find((o: any) => o.id === picked);
  const wrongTries = data.attempts.filter((a) => a.conceptId === concept.id && !a.correct).length;

  useEffect(() => { if (voiceFirst && lesson) speak(lesson.text_content, 'lesson'); return () => stopSpeech(); }, []);

  const answer = (o: any) => {
    if (picked) return;
    setPicked(o.id);
    const ms = Date.now() - t0.current;
    recordAttempt({ questionId: q.id, conceptId: concept.id, optionId: o.id, tag: o.misconception_id, correct: !!o.is_correct, hint: false, ms, at: Date.now() });
    // Guessing check (PRD F13): 3 quick answers in a row -> calm nudge, replay question, no penalty.
    const recent = [...data.attempts.filter((a) => a.conceptId === concept.id).slice(-2).map((a) => a.ms), ms];
    if (recent.length === 3 && recent.every((x) => x < 5000)) { say('Take your time. Listen to the question again.'); setTimeout(() => speak(q.stem, 'stem'), 600); }
    else speak(o.is_correct ? 'Great job!' : o.feedback, 'fb');
  };
  const next = () => { setPicked(null); setStuck(false); setQi(qi + 1); t0.current = Date.now(); };

  if (qi >= qs.length && qs.length) {
    return (
      <Screen title="Practice done" onBack={back} hero>
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 56 }}>{m.mastered ? '🏆' : '💪'}</Text>
          <Text style={T.h1}>{m.score}%</Text>
          <Text style={[T.body, { textAlign: 'center' }]}>{m.mastered ? 'You mastered this concept!' : 'Good effort. Two correct answers in a row without help earns mastery.'}</Text>
        </Card>
        <Btn label="Practice again" icon="refresh" onPress={() => { setQi(0); setPicked(null); t0.current = Date.now(); }} />
        <Btn label="Back to path" variant="ghost" onPress={back} />
      </Screen>
    );
  }

  return (
    <Screen title={concept.name_en} onBack={() => { stopSpeech(); back(); }} hero subtitle={m.tried ? `Mastery ${m.score}%` : 'New concept'}
      footer={q && picked ? <Btn label={qi + 1 >= qs.length ? 'See result' : opt?.is_correct ? 'Next question' : 'Try a similar question'} icon="arrow-forward" onPress={next} /> : !q && lesson && qs.length ? <Btn label="Start practice" icon="pencil" onPress={() => { setQi(0); t0.current = Date.now(); stopSpeech(); }} /> : undefined}>
      {!q && lesson && (
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pill label="Lesson" icon="book" />
            <Speak text={lesson.text_content} id="lesson" label="Listen" />
          </View>
          <Text style={[T.body, { fontSize: 18, lineHeight: 28 }]}>{lesson.text_content}</Text>
        </Card>
      )}
      {!q && !!lesson && m.tried > 0 && !m.mastered && <StuckHelp conceptId={concept.id} lastExample={undefined} />}
      {q && (
        <>
          <Bar value={((qi + (picked ? 1 : 0)) / qs.length) * 100} color={C.accent} />
          <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Text style={[T.h3, { flex: 1, fontSize: 19 }]}>{q.stem}</Text><Speak text={q.stem} id="stem" />
          </Card>
          {q.options.map((o: any) => {
            const show = !!picked;
            const bd = show ? (o.is_correct ? C.good : picked === o.id ? C.bad : 'transparent') : 'transparent';
            return (
              <Card key={o.id} onPress={() => answer(o)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', borderWidth: 2, borderColor: bd, backgroundColor: show && o.is_correct ? C.goodSoft : show && picked === o.id ? C.badSoft : C.surface }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontWeight: '800' }}>{o.id.toUpperCase()}</Text></View>
                <Text style={[T.body, { flex: 1 }]}>{o.text}</Text>
              </Card>
            );
          })}
          {picked && (
            <Card tint={opt?.is_correct ? C.goodSoft : C.infoSoft} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <Icon name={opt?.is_correct ? 'checkmark-circle' : 'bulb'} size={26} color={opt?.is_correct ? C.good : C.info} />
                <Text style={[T.h3, { flex: 1 }]}>{opt?.is_correct ? 'Great job!' : 'Let us fix that idea'}</Text>
                {!opt?.is_correct && <Speak text={`${opt.feedback} ${opt.example}`} id="fb" />}
              </View>
              {!opt?.is_correct && <Text style={T.body}>{opt.feedback}</Text>}
              {!opt?.is_correct && <Text style={[T.body, { fontWeight: '700' }]}>{opt.example}</Text>}
              {!opt?.is_correct && wrongTries >= 3 && lesson && <Text style={T.small}>Another way to see it: {lesson.text_content.split('. ').slice(0, 2).join('. ')}.</Text>}
            </Card>
          )}
          {(!picked || wrongTries >= 3) && <Btn variant="soft" icon="help-buoy" label={stuck ? 'Close help' : 'Stuck?'} onPress={() => setStuck(!stuck)} />}
          {stuck && <StuckHelp conceptId={concept.id} lastExample={opt && !opt.is_correct ? opt.example : undefined} />}
        </>
      )}
      {!q && !qs.length && <Card tint={C.accentSoft}><Text style={T.small}>Practice questions for this concept are coming soon.</Text></Card>}
    </Screen>
  );
}

/** PRD F21 "Stuck?": cheapest first. 1 explain again -> 2 ask my teacher -> 3 community class -> 4 AI (online, labelled). */
export function StuckHelp({ conceptId, lastExample }: { conceptId: string; lastExample?: string }) {
  const c = conceptById(conceptId)!;
  const p = useProfile()!;
  const { patch, say, push, classes, modules, data: all } = useStore();
  const prereq = c.prereqs.length ? lessonFor(c.prereqs[0]) : null;
  const mine = classes.find((k) => k.members.includes(p.id));
  const found = modules.filter((m) => m.concepts.includes(conceptId));
  const demanded = (all[p.id]?.demand ?? []).includes(conceptId);
  const [tier, setTier] = useState(1);
  const [note, setNote] = useState('');
  const [alert, setAlert] = useState(false);
  const [ask, setAsk] = useState('');
  const [ai, setAi] = useState<{ text: string; src?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const alt = lastExample ?? (prereq ? `Let us go back one step. ${prereq.text_content}` : 'Read the lesson slowly once more, then try an example with small numbers.');
  const send = () => {
    if (!note.trim()) return;
    if (detectDistress(note)) { setAlert(true); return; } // stop, show helplines, store nothing
    patch((d) => { const doubt = { id: newId('d'), conceptId, classCode: mine?.code, text: redactPII(note), at: Date.now() }; d.doubts.push(doubt); d.outbox.push({ id: doubt.id, type: 'SUBMIT_DOUBT', payload: doubt, at: doubt.at }); });
    setNote(''); say('Doubt saved. It will be sent when you are online.');
  };
  const askAi = async () => {
    if (!ask.trim()) return;
    if (detectDistress(ask)) { setAlert(true); return; }
    if (syncBlocked(p)) return setAi({ text: 'The AI helper needs guardian consent first. Your teacher can help you now.' });
    setBusy(true);
    const fallback = { text: 'I cannot verify this right now. Please check the official lesson page.', src: 'https://diksha.gov.in' };
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 8000);
      const r = await fetch(`${BACKEND}/v1/ai/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: redactPII(ask), retrieved_records: [{ id: lessonFor(conceptId)?.id, text: lessonFor(conceptId)?.text_content }], language_code: 'en' }), signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json();
      setAi(r.ok && j.answer ? { text: j.answer } : fallback);
    } catch { setAi(fallback); }
    setBusy(false);
  };
  const tiers = ['Explain again', 'Ask my teacher', 'Find a class', 'Ask AI'];
  return (
    <Card style={{ gap: 12 }}>
      <Text style={T.h2}>Need help?</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{tiers.map((l, i) => <Chip key={l} label={`${i + 1}. ${l}`} on={tier === i + 1} onPress={() => setTier(i + 1)} />)}</View>
      {tier === 1 && <View style={{ gap: 8 }}><Text style={T.body}>{alt}</Text><Speak text={alt} id="alt" label="Listen" /></View>}
      {tier === 2 && (mine ? (
        <View style={{ gap: 10 }}>
          <Text style={T.small}>Your class {mine.name}. Write your doubt. Do not include phone numbers.</Text>
          <Input value={note} onChangeText={(t) => { setNote(t); setAlert(false); }} multiline placeholder="What did not make sense?" />
          <Btn label="Send to my teacher" icon="send" onPress={send} />
        </View>
      ) : (
        <View style={{ gap: 8 }}><Text style={T.body}>You have not joined a class yet, so let us look for a community class.</Text><Btn variant="soft" label="Find a class" onPress={() => setTier(3)} /></View>
      ))}
      {tier === 3 && (found.length ? found.map((m) => (
        <Card key={m.id} onPress={() => push('module', { id: m.id })} style={{ backgroundColor: C.bg, shadowOpacity: 0, elevation: 0, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <IconBadge name="headset" size={40} bg={C.infoSoft} color={C.info} />
          <View style={{ flex: 1 }}><Text style={T.h3}>{m.title}</Text><Text style={T.small}>{m.price ? `₹${m.price}` : m.sponsored ? 'Sponsored, free for you' : 'Free'} · {m.owner}</Text></View>
        </Card>
      )) : (
        <View style={{ gap: 8 }}>
          <Text style={T.body}>No class yet for this concept.</Text>
          <Btn variant="soft" icon="hand-left" disabled={demanded} label={demanded ? 'Teachers can see you asked' : 'Ask teachers to make one'} onPress={() => patch((d) => { d.demand.push(conceptId); })} />
        </View>
      ))}
      {tier === 4 && (
        <View style={{ gap: 10 }}>
          <Pill label="AI answer · needs internet" icon="sparkles" bg={C.plumSoft} color={C.plum} />
          <Input value={ask} onChangeText={(t) => { setAsk(t); setAlert(false); }} placeholder="Ask about this lesson" />
          <Btn label={busy ? 'Thinking…' : 'Ask'} disabled={busy} onPress={askAi} />
          {ai && <Notice icon="information-circle" tone="warn" text={ai.text}>{ai.src && <Text style={{ color: C.info, fontWeight: '700' }} onPress={() => Linking.openURL(ai.src!)}>Open official page</Text>}</Notice>}
        </View>
      )}
      {alert && (
        <Notice icon="heart" tone="bad" text="You are not alone. This was not saved. Please talk to someone you trust:">
          {HELPLINES.map((h) => <Text key={h.number} style={{ color: C.bad, fontWeight: '800', fontSize: 16 }}>{h.name}: {h.number}</Text>)}
        </Notice>
      )}
    </Card>
  );
}
