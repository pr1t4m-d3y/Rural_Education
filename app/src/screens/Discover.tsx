import React, { useEffect, useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, R } from '../theme';
import { Bar, Btn, Card, Chip, Icon, IconBadge, Input, Notice, Orb, Pill, Press, Ring, Screen, Section, Speak, T, animateLayout, tap } from '../ui';
import { ageOf, isMinor, useData, useProfile, useStore } from '../store';
import { careerById, careers, exams, listings as bundledListings, mentors, opportunities, pathways, FAMILY_ICON, tryits } from '../data';
import { HELPLINES, Signals, detectDistress, evaluateEligibility, rankCareers, threeSignals } from '../engine';
import { speak, stopSpeech } from '../voice';
import { PROMPTS } from '../talk';
import { guardianText } from '../texts';
import { BADGE, stale, useAttrs } from '../elig';
import { cancelListening, startListening, stopAndHear } from '../stt';
import { ConvProfile, Turn, converse, emptyProfile, toSignals } from '../converse';
import { MoneyChart, breakEven, projection } from '../charts';

const NEAREST: [RegExp, string, string][] = [
  [/doctor|nurse|medic/i, 'career_026', 'A doctor needs MBBS after the NEET exam, which takes many years and costs a lot. Nursing starts sooner and is in high demand.'],
  [/engineer|technic/i, 'career_003', 'Engineering needs a diploma or degree. An electrician or EV technician path starts sooner.'],
  [/teach|tutor/i, 'career_006', ''], [/police|army|soldier|collector|ias|government/i, 'career_016', ''], [/farm|agri/i, 'career_001', ''],
  [/tailor|fashion|design/i, 'career_002', ''], [/shop|business|trade/i, 'career_005', ''], [/computer|software|coder/i, 'career_007', ''], [/drone|pilot/i, 'career_028', ''],
];

export function Discover() {
  const data = useData();
  const p = useProfile()!;
  const { patch, voiceFirst, enqueue } = useStore();
  const [review, setReview] = useState(false);
  const [mode, setMode] = useState<'tap' | 'voice'>('tap');
  const talk = data.talk ?? { step: 0, picks: {}, other: '' };
  const [other, setOther] = useState('');
  const [help, setHelp] = useState(false);
  const [heard, setHeard] = useState<{ idx: number; text: string } | null>(null);
  const [rec, setRec] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const step = Math.min(talk.step, PROMPTS.length - 1);
  const q = PROMPTS[step];
  const inTalk = !data.signals || review;

  useEffect(() => {
    if (inTalk && !review && mode === 'tap' && voiceFirst && talk.step < PROMPTS.length) speak(q.q, `q${step}`);
    return () => { stopSpeech(); cancelListening(); };
  }, [step, inTalk, review, mode]);

  if (!inTalk) return <Results onEdit={() => setReview(true)} />;
  if (talk.step >= PROMPTS.length) return <Review onDone={() => setReview(false)} />;
  if (mode === 'voice') return <VoiceTalk onBack={() => setMode('tap')} onDone={(sig) => { patch((d) => { d.signals = sig; d.talk = { step: PROMPTS.length, picks: {}, other: '' }; }); enqueue('DISCOVER_DONE', { seconds: Math.round((Date.now() - (data.talkStartedAt ?? Date.now())) / 1000) }); setReview(false); }} />;

  const save = (fn: (t: NonNullable<typeof data.talk>) => void) => patch((d) => { const t = d.talk ?? { step: 0, picks: {}, other: '' }; fn(t); if (!d.talkStartedAt) d.talkStartedAt = Date.now(); d.talk = t; });
  const sel = talk.picks[q.key] ?? [];
  const toggle = (i: number) => { tap(); save((t) => { t.picks[q.key] = q.multi ? (sel.includes(i) ? sel.filter((x) => x !== i) : sel.length < 3 || q.key === 'helpers' ? [...sel, i] : sel) : [i]; }); };
  const next = () => {
    if (step === 0 && other.trim()) { if (detectDistress(other)) { setHelp(true); return; } save((t) => { t.other = other.trim(); }); }
    save((t) => { t.step = step + 1; });
  };
  const speakAnswer = async () => {
    if (rec === 'listening') {
      setRec('thinking');
      const h = await stopAndHear(q.opts.map((o, i) => ({ id: String(i), label: o.label, synonyms: o.vals.map((v) => v.replace(/_/g, ' ')) })));
      setRec('idle');
      if (!h) return useStore.getState().say('The hub is not reachable, so please tap your answer.');
      if (h.distress) { setHelp(true); return; }
      if (!h.match) return useStore.getState().say(h.transcript ? `I heard "${h.transcript}" but could not match it. Please tap.` : 'I could not hear that. Please tap your answer.');
      const idx = Number(h.match.id);
      if (h.match.confirm) setHeard({ idx, text: h.transcript }); else toggle(idx);
      return;
    }
    const r = await startListening();
    if (r === 'ok') setRec('listening'); else useStore.getState().say(r === 'denied' ? 'Microphone is off. Please tap your answer.' : 'Could not start the microphone. Please tap.');
  };

  return (
    <Screen title="Talk to Vazhi" subtitle={`Question ${step + 1} of ${PROMPTS.length}`} hero
      onBack={step > 0 ? () => save((t) => { t.step = step - 1; }) : undefined}
      footer={<Btn label={step === PROMPTS.length - 1 ? 'See what I understood' : 'Next'} icon="arrow-forward" disabled={!sel.length && !(step === 0 && other.trim())} onPress={next} />}>
      <Bar value={((step + 1) / PROMPTS.length) * 100} color={C.accent} />
      {step === 0 && <Press onPress={() => setMode('voice')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.plumSoft, borderRadius: 18, padding: 12 }}><Icon name="chatbubbles" size={22} color={C.plum} /><Text style={[T.h3, { flex: 1, color: C.plum, fontSize: 15 }]}>Prefer to just talk? Say it in your own words</Text><Icon name="chevron-forward" size={18} color={C.plum} /></Press>}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}><Text style={T.h2}>{q.q}</Text><Text style={T.small}>{q.hint} · or say it</Text></View>
        <Press onPress={speakAnswer} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: rec === 'listening' ? C.coral : C.accentSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={rec === 'listening' ? 'stop' : rec === 'thinking' ? 'ellipsis-horizontal' : 'mic'} size={22} color={rec === 'listening' ? '#fff' : C.accentDark} /></Press>
        <Speak text={q.q} id={`q${step}`} />
      </Card>
      {heard && (
        <Notice icon="ear" tone="warn" text={`I heard “${heard.text}”. Did you mean ${q.opts[heard.idx].label}?`}>
          <View style={{ flexDirection: 'row', gap: 10 }}><Btn style={{ flex: 1 }} label="Yes" onPress={() => { toggle(heard.idx); setHeard(null); }} /><Btn style={{ flex: 1 }} variant="ghost" label="No, I will tap" onPress={() => setHeard(null)} /></View>
        </Notice>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {q.opts.map((o, i) => {
          const on = sel.includes(i);
          return (
            <Card key={o.label} onPress={() => toggle(i)} style={{ width: '47.5%', alignItems: 'center', gap: 10, paddingVertical: 18, borderWidth: 2, borderColor: on ? C.primary : 'transparent', backgroundColor: on ? C.primarySoft : C.surface }}>
              <IconBadge name={o.icon} bg={on ? C.primary : C.primarySoft} color={on ? '#fff' : C.primary} size={56} />
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink, textAlign: 'center' }}>{o.label}</Text>
            </Card>
          );
        })}
      </View>
      {step === 0 && (
        <View style={{ gap: 8 }}>
          <Text style={T.small}>Something else you dream of? Type it (optional)</Text>
          <Input value={other} onChangeText={(t) => { setOther(t); setHelp(false); }} placeholder="e.g. doctor, police, farmer" />
        </View>
      )}
      {help && (
        <Notice icon="heart" tone="bad" text="You are not alone. This was not saved. You can talk to someone now:">
          {HELPLINES.map((h) => <Text key={h.number} style={{ color: C.bad, fontWeight: '800', fontSize: 16 }}>{h.name}: {h.number} (free, 24/7)</Text>)}
          <Text style={{ color: C.bad }}>You can also tell your teacher when you feel ready.</Text>
        </Notice>
      )}
    </Screen>
  );
}

/** Free conversation: speak or type, the open model (online) or rules (offline) fills the same profile schema. */
function VoiceTalk({ onBack, onDone }: { onBack: () => void; onDone: (s: Signals) => void }) {
  const { voiceFirst, say } = useStore();
  const [turns, setTurns] = useState<Turn[]>([{ who: 'v', text: 'Tell me in your own words: what do you enjoy doing, and what does your family hope for you?' }]);
  const [prof, setProf] = useState<ConvProfile>(emptyProfile());
  const [rec, setRec] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const [typed, setTyped] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [help, setHelp] = useState(false);
  const [mode, setMode] = useState('');
  useEffect(() => { if (voiceFirst) speak(turns[0].text, 'v0'); return () => { stopSpeech(); cancelListening(); }; }, []);

  const send = async (text: string) => {
    if (!text.trim()) return;
    animateLayout(); setPending(null); setTyped(''); setRec('thinking');
    const hist = [...turns, { who: 's' as const, text }];
    setTurns(hist);
    const r = await converse(hist, prof);
    setRec('idle'); setMode(r.mode);
    if (r.distress) { setHelp(true); setTurns(turns); return; }
    animateLayout(); setProf(r.profile); setDone(r.done);
    const reply = r.done ? 'Thank you. I think I understand you well enough. Check the chips above, then see your careers.' : r.next || 'Tell me a little more.';
    setTurns([...hist, { who: 'v', text: reply }]);
    if (voiceFirst) speak(reply, `v${hist.length}`);
  };
  const mic = async () => {
    if (rec === 'listening') {
      setRec('thinking'); const h = await stopAndHear(); 
      if (!h || !h.transcript) { setRec('idle'); return say(h ? 'I could not hear that. Please try again or type.' : 'The speech service is not reachable. Please type instead.'); }
      if (h.distress) { setRec('idle'); setHelp(true); return; }
      setRec('idle'); if (h.confidence < 0.6) setPending(h.transcript); else send(h.transcript); return;
    }
    const r = await startListening();
    if (r === 'ok') { stopSpeech(); setRec('listening'); } else say(r === 'denied' ? 'Microphone is off. You can type instead.' : 'Could not start the microphone.');
  };
  return (
    <Screen title="Talk freely" subtitle="Say it, or type it. Same careers either way." hero onBack={onBack}
      footer={done || prof.interests.length >= 3 ? <Btn label="See my careers" icon="arrow-forward" onPress={() => onDone(toSignals(prof))} /> : undefined}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {prof.interests.slice(0, 8).map((i) => <Pill key={i} label={i.replace(/_/g, ' ')} icon="sparkles" bg={C.plumSoft} color={C.plum} />)}
        {prof.needs_income_in_years != null && <Pill label={`earn in ${prof.needs_income_in_years} yr`} icon="time" bg={C.accentSoft} color={C.accentDark} />}
        {!prof.interests.length && <Text style={T.small}>What I understand about you will appear here.</Text>}
      </View>
      {turns.map((t, i) => (
        <View key={i} style={{ alignSelf: t.who === 'v' ? 'flex-start' : 'flex-end', maxWidth: '88%', backgroundColor: t.who === 'v' ? C.surface : C.primary, borderRadius: 20, borderBottomLeftRadius: t.who === 'v' ? 4 : 20, borderBottomRightRadius: t.who === 's' ? 4 : 20, padding: 14, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Text style={[T.body, { flex: 1, color: t.who === 'v' ? C.ink : '#fff' }]}>{t.text}</Text>
          {t.who === 'v' && <Speak text={t.text} id={`v${i}`} size={34} />}
        </View>
      ))}
      {pending && <Notice icon="ear" tone="warn" text={`I heard: “${pending}”. Is that right?`}><View style={{ flexDirection: 'row', gap: 10 }}><Btn style={{ flex: 1 }} label="Yes" onPress={() => send(pending)} /><Btn style={{ flex: 1 }} variant="ghost" label="Edit" onPress={() => { setTyped(pending); setPending(null); }} /></View></Notice>}
      {help && <Notice icon="heart" tone="bad" text="You are not alone. This was not saved. You can talk to someone now:">{HELPLINES.map((h) => <Text key={h.number} style={{ color: C.bad, fontWeight: '800', fontSize: 16 }}>{h.name}: {h.number}</Text>)}</Notice>}
      <View style={{ alignItems: 'center', height: 150, justifyContent: 'center' }}><Orb state={rec} onPress={mic} size={84} /></View>
      <Text style={[T.small, { textAlign: 'center', marginTop: -20 }]}>{rec === 'listening' ? 'Listening… tap to finish' : rec === 'thinking' ? 'Thinking…' : 'Tap the mic and speak'}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}><View style={{ flex: 1 }}><Input value={typed} onChangeText={setTyped} placeholder="…or type here" onSubmitEditing={() => send(typed)} returnKeyType="send" /></View><Btn label="Send" onPress={() => send(typed)} disabled={!typed.trim()} /></View>
      {!!mode && <Text style={[T.small, { textAlign: 'center', fontSize: 12 }]}>Understanding by: {mode.startsWith('llm') ? 'open AI model on the Vazhi Hub' : mode}</Text>}
    </Screen>
  );
}

function Review({ onDone }: { onDone: () => void }) {
  const data = useData();
  const { patch, enqueue } = useStore();
  const t = data.talk!;
  const flat = (k: string) => (t.picks[k] ?? []).flatMap((i) => PROMPTS.find((x) => x.key === k)!.opts[i].vals);
  const labels = (k: string) => (t.picks[k] ?? []).map((i) => PROMPTS.find((x) => x.key === k)!.opts[i].label);
  const study = flat('study');
  const sig: Signals = {
    interests: Array.from(new Set([...flat('interests'), ...flat('around')])), skills: flat('skills'), aspiration: flat('aspiration'),
    needsIncomeInYears: Number(flat('income')[0] ?? 3), canStudyYears: Number(study[0] ?? 4), canRelocate: (study[1] as any) ?? 'maybe',
    familyExpectation: flat('aspiration'), homeHelpers: flat('helpers'), freeText: t.other ? [t.other] : [], updatedBy: 'guided',
  };
  const rows: [string, string[]][] = [['You enjoy', labels('interests')], ['You are good at', labels('skills')], ['Work you see around you', labels('around')], ['Can study or travel', labels('study')], ['Need to earn', labels('income')], ['Family hopes', labels('aspiration')]];
  const spoken = `This is what I understood. ${rows.map(([a, b]) => `${a}: ${b.join(', ') || 'not sure'}`).join('. ')}.`;
  return (
    <Screen title="This is what I understood" subtitle="Tap a row to change it" hero right={<Speak text={spoken} id="review" />}
      footer={<Btn label="Yes, show my careers" icon="checkmark" onPress={() => { patch((d) => { d.signals = sig; d.talk = { step: PROMPTS.length, picks: t.picks, other: t.other }; }); enqueue('DISCOVER_DONE', { seconds: Math.round((Date.now() - (data.talkStartedAt ?? Date.now())) / 1000) }); onDone(); }} />}>
      {rows.map(([a, b], i) => (
        <Card key={a} onPress={() => patch((d) => { d.talk!.step = [0, 1, 3, 4, 5, 6][i]; })} style={{ gap: 6 }}>
          <Text style={T.label}>{a.toUpperCase()}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(b.length ? b : ['Not sure']).map((x) => <Pill key={x} label={x} />)}</View>
        </Card>
      ))}
      {!!t.other && <Card><Text style={T.label}>YOU ALSO SAID</Text><Text style={T.h3}>{t.other}</Text></Card>}
    </Screen>
  );
}

function Results({ onEdit }: { onEdit: () => void }) {
  const data = useData();
  const { push, patch } = useStore();
  const [extra, setExtra] = useState(false);
  const sig = data.signals!;
  const tr = Object.fromEntries(Object.entries(data.tryit).map(([k, v]) => [k, v.reaction]));
  let ranked = rankCareers(careers, sig, tr);
  const sparse = sig.interests.length < 2 && sig.skills.length < 1;
  if (extra) ranked = rankCareers(careers.filter((c) => !ranked.some((r) => r.career.id === c.id)), { ...sig, interests: [], aspiration: [] }, tr).slice(0, 4);
  const named = sig.freeText.map((t) => NEAREST.find(([re]) => re.test(t))).filter(Boolean) as typeof NEAREST;
  const sign = threeSignals(sig, data.attempts);
  const topScore = Math.max(...ranked.map((x) => x.score), 0.01);
  const pct = (sc: number) => Math.max(40, Math.round((96 * sc) / topScore));
  return (
    <Screen title="Careers for you" subtitle={`Matched from ${careers.length} careers: ${careers.filter((c) => c.is_vocational).length} vocational, ${careers.filter((c) => !c.is_stem).length} non-STEM`} hero>
      {sparse && <Notice icon="information-circle" text="Low confidence: we know little so far. Treat these as ideas to explore, and try a job below." />}
      {Object.keys(data.tryit).length === 0 && (
        <Card tint={C.plumSoft} onPress={() => push('tryits')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBadge name="hammer" bg="#fff" color={C.plum} />
          <View style={{ flex: 1 }}><Text style={T.h3}>Try a job for 2 minutes</Text><Text style={T.small}>What you enjoy counts more than what you say.</Text></View>
          <Icon name="chevron-forward" color={C.plum} />
        </Card>
      )}
      {named.map(([re, id, msg], i) => (
        <Notice key={i} icon="sparkles" tone="good" text={`You mentioned "${sig.freeText[0]}". ${msg || 'Here is the closest path we have.'}`}><Btn variant="soft" label={careerById(id)!.name.en} onPress={() => push('career', { id })} /></Notice>
      ))}
      {ranked.map((r, i) => (
        <Card key={r.career.id} onPress={() => push('career', { id: r.career.id })} style={{ gap: 12, padding: 0, overflow: 'hidden' }}>
          <LinearGradient colors={i === 0 ? [C.heroA, C.heroB] : ['#F7F1E6', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 58, height: 58, borderRadius: 20, backgroundColor: i === 0 ? 'rgba(255,255,255,0.22)' : C.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={FAMILY_ICON[r.career.family] ?? 'briefcase'} size={30} color={i === 0 ? '#fff' : C.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[T.label, { color: i === 0 ? '#CFF5EC' : C.muted }]}>{r.why.toUpperCase()}</Text>
              <Text style={[T.h3, { fontSize: 18, color: i === 0 ? '#fff' : C.ink }]}>{r.career.name.en}</Text>
              <Text style={[T.small, { color: i === 0 ? '#CFF5EC' : C.muted }]}>{r.career.earn_block?.income_range?.split(' (')[0]}</Text>
            </View>
            <Ring value={pct(r.score)} size={58} stroke={6} color={i === 0 ? '#fff' : C.primary} track={i === 0 ? 'rgba(255,255,255,0.3)' : C.line} text={i === 0 ? '#fff' : C.ink} label={`${pct(r.score)}%`} />
          </LinearGradient>
          <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Pill label={`Earn in ~${r.career.time_to_income} yr`} icon="time" />
              {r.career.has_stipend && <Pill label="Stipend" bg={C.goodSoft} color={C.good} />}
              {r.career.is_vocational && <Pill label="Vocational" bg={C.infoSoft} color={C.info} />}
              {!r.career.is_stem && <Pill label="Non-STEM" bg={C.plumSoft} color={C.plum} />}
            </View>
            {r.reasons.map((x) => <Text key={x} style={T.small}>• {x}</Text>)}
          </View>
        </Card>
      ))}
      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>Your three signals</Text><Text style={T.small}>Kept separate on purpose. Never one score.</Text>
        <Text style={T.body}>Interest: {sign.interest.slice(0, 3).join(', ') || '—'}</Text>
        <Text style={T.body}>Readiness: {sign.readiness.conceptsPracticed} concept(s) practised, can study {sign.readiness.canStudyYears} years</Text>
        <Text style={T.body}>Support needed: {sign.support.join(', ') || 'none noted'}</Text>
      </Card>
      {!extra ? <Btn label="None of these" variant="ghost" icon="close" onPress={() => setExtra(true)} /> : <Btn label="Back to my matches" variant="ghost" onPress={() => setExtra(false)} />}
      <Btn label="Change my answers" variant="ghost" icon="create" onPress={() => { patch((d) => { d.talk = { step: PROMPTS.length, picks: d.talk?.picks ?? {}, other: d.talk?.other ?? '' }; }); onEdit(); }} />
    </Screen>
  );
}

export function CareerDetail({ params }: { params?: any }) {
  const c = careerById(params.id)!;
  const p = useProfile()!;
  const data = useData();
  const attrs = useAttrs();
  const { back, push, say, listings: hubListings, patch, enqueue } = useStore();
  const [full, setFull] = useState(false);
  const [ask, setAsk] = useState<string | null>(null);
  const [mq, setMq] = useState('');
  useEffect(() => { if (!data.viewed.includes(c.id)) { patch((d) => { d.viewed.push(c.id); }); enqueue('VIEW_CAREER', { career_id: c.id }); } }, []);
  const routes = pathways.filter((x) => x.career_id === c.id);
  const e = c.earn_block ?? {};
  const tryit = tryits.find((t) => t.career_family === c.family);
  const alt = careerById(c.alt);
  const guardian = guardianText(c);
  const schemes = opportunities.filter((o: any) => (o.families ?? []).includes(c.family)).slice(0, 4);
  const age = ageOf(p);
  const all = hubListings.length ? hubListings : bundledListings;
  const jobs = all.filter((l: any) => (l.families.includes(c.family) || l.families.includes('*')) && age >= l.min_age && (!l.max_age || age <= l.max_age)).slice(0, 3);
  const mentor = mentors.filter((m: any) => m.families.includes(c.family));
  const mine = projection(c), theirs = alt ? projection(alt) : null;
  const be = breakEven(mine);
  const interested = (l: any) => {
    if (isMinor(p) && p.consent !== 'verified') return say('Your guardian must agree first. Ask your teacher to record the guardian form.');
    patch((d) => { if (!d.interested.includes(l.id)) d.interested.push(l.id); });
    enqueue('LISTING_INTEREST', { listing_id: l.id });
    say(l.apply_method === 'teacher' ? 'Noted. Your teacher will help you apply.' : 'Noted. The organisation sees only a count, never your name.');
  };
  return (
    <Screen title={c.name.en} onBack={() => { stopSpeech(); back(); }} hero right={<Speak text={`${c.name.en}. ${c.work}`} id="career" />}
      footer={<Btn label="Play for my guardian" icon="people" variant="accent" onPress={() => { speak(guardian, 'guardian'); say('Playing the guardian card. Hand the phone to your family.'); }} />}>
      <Card style={{ gap: 8 }}><Text style={T.h2}>The work</Text><Text style={T.body}>{c.work}</Text><Text style={[T.body, { fontWeight: '700' }]}>{c.note}</Text></Card>

      <Section title="Money timeline" sub="Cumulative money over 8 years: training cost against income." />
      <Card style={{ gap: 10, alignItems: 'center' }}>
        <MoneyChart w={300} series={[{ name: c.name.en, color: C.primary, data: mine }, ...(theirs ? [{ name: alt.name.en, color: C.coral, data: theirs }] : [])]} />
        <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.primary }} /><Text style={T.small}>{c.name.en.split(' ').slice(0, 2).join(' ')} · {Math.min(...mine) >= 0 ? 'earns while learning' : be !== null ? `break-even ~${(be / 12).toFixed(1)} yr` : 'break-even after 8 yr'}</Text></View>
          {alt && <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.coral }} /><Text style={T.small}>{alt.name.en.split(' ').slice(0, 2).join(' ')} (nearby path)</Text></View>}
        </View>
        <Text style={[T.small, { fontSize: 12, textAlign: 'center' }]}>An illustration from typical ranges, not a promise. Your result depends on your work and your area.</Text>
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={T.h2}>Earn block</Text>
        {[
          ['time', 'First income in', `${e.years_to_first_income ?? c.time_to_income} year(s)`], ['cash', 'Typical income', e.income_range ?? '—'], ['wallet', 'Training cost', e.cost_of_training ?? '—'],
          ['gift', 'Stipend while learning', e.stipend_available ? `Yes${(e.stipend_schemes ?? []).length ? ` (${e.stipend_schemes.join(', ')})` : ''}` : 'No'], ['person', 'Own business', e.self_employment ? 'Possible' : 'Rare'],
          ['construct', 'Skills needed', c.skills_needed.map((x: string) => x.replace(/_/g, ' ')).join(', ')],
        ].map(([i, l, v]) => (
          <View key={l} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}><IconBadge name={i} size={36} /><View style={{ flex: 1 }}><Text style={T.small}>{l}</Text><Text style={T.body}>{v}</Text></View></View>
        ))}
        {age >= 18 && p.role !== 'teacher' && <Btn variant="soft" icon="school" label="Teach what you know" onPress={() => push('builder')} />}
      </Card>

      {routes.map((r) => {
        const steps = full ? r.steps : r.steps.slice(0, 3);
        return (
          <Card key={r.id} style={{ gap: 12 }}>
            <Text style={T.h2}>{r.route_name}</Text>
            {steps.map((s: any) => (
              <View key={s.step} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '800' }}>{s.step}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={T.h3}>{s.title}</Text><Text style={T.small}>{s.description}</Text>
                  <Text style={[T.small, { color: C.primaryDark, fontWeight: '700' }]}>{s.duration_months ? `${s.duration_months} months · ` : ''}{s.cost_inr ? `₹${s.cost_inr.toLocaleString('en-IN')}` : 'Free'}</Text>
                  {s.links?.[0] && <Text style={{ color: C.info, fontWeight: '700', marginTop: 2 }} onPress={() => Linking.openURL(s.links[0])}>Official website</Text>}
                </View>
              </View>
            ))}
            {r.steps.length > 3 && <Btn variant="ghost" label={full ? 'Show next 3 steps' : 'See full path'} onPress={() => setFull(!full)} />}
          </Card>
        );
      })}

      {schemes.length > 0 && (<><Section title="Schemes that can help" sub="Checked against what you told us." />
        {schemes.map((o: any) => { const r = evaluateEligibility(o.eligibility_rules, attrs); const b = BADGE[r.result];
          return <Card key={o.id} onPress={() => push('opp', { id: o.id })} style={{ gap: 6 }}><Text style={T.h3}>{o.title.en}</Text><Text style={T.small}>{o.benefit}</Text><View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Pill label={b.t} icon={b.i} bg={b.bg} color={b.c} />{o.confidence === 'draft' && <Pill label="Confirm on official site" bg={C.accentSoft} color={C.accentDark} />}</View></Card>; })}</>)}

      {jobs.length > 0 && (<><Section title="Open to you" sub="Listings from partners. Organisations see counts only, never your name." />
        {jobs.map((l: any) => (
          <Card key={l.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><IconBadge name={l.type === 'mentoring' ? 'chatbubbles' : l.type === 'exposure_visit' ? 'bus' : 'briefcase'} bg={C.infoSoft} color={C.info} /><View style={{ flex: 1 }}><Text style={T.h3}>{l.title}</Text><Text style={T.small}>{l.org_name ?? partnerName(l.org_id)} · {l.district}</Text></View></View>
            <Text style={T.small}>{l.description}</Text>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Pill label={l.type.replace('_', ' ')} /><Pill label={l.stipend ? `₹${l.stipend}/month` : 'Free'} bg={C.goodSoft} color={C.good} /><Pill label="Demo listing" bg={C.bg} color={C.muted} /></View>
            <Btn variant={data.interested.includes(l.id) ? 'soft' : 'primary'} icon={data.interested.includes(l.id) ? 'checkmark' : 'hand-left'} label={data.interested.includes(l.id) ? 'Noted' : l.apply_method === 'teacher' ? 'Ask my teacher to help me apply' : "I'm interested"} onPress={() => interested(l)} />
          </Card>))}</>)}

      {mentor.length > 0 && (<><Section title="Talk to someone who did it" sub="Group sessions. Your teacher approves every question first." />
        {mentor.slice(0, 2).map((m: any) => (
          <Card key={m.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.plumSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="person" size={22} color={C.plum} /></View><View style={{ flex: 1 }}><Text style={T.h3}>{m.name}</Text><Text style={T.small}>{m.field} · {m.languages.join(', ')}</Text></View></View>
            <Text style={T.small}>{m.bio}</Text><Text style={[T.small, { fontSize: 12 }]}>{m.availability}</Text>
            {ask === m.id ? (<><Input value={mq} onChangeText={setMq} placeholder="Your question for the mentor" /><Btn label="Send to my teacher" icon="send" onPress={() => { if (!mq.trim() || detectDistress(mq)) return; const id = `mq${Date.now()}`; patch((d) => { d.mentorQs.push({ id, mentorId: m.id, text: mq.trim(), state: 'waiting', at: Date.now() }); }); enqueue('MENTOR_Q', { id, mentor_id: m.id }); setAsk(null); setMq(''); say('Sent. Your teacher reads it first.'); }} /></>) : <Btn variant="soft" icon="chatbubble" label="Ask a question" onPress={() => setAsk(m.id)} />}
          </Card>))}</>)}

      {alt && <Card onPress={() => push('career', { id: alt.id })} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><IconBadge name={FAMILY_ICON[alt.family]} bg={C.accentSoft} color={C.accent} /><View style={{ flex: 1 }}><Text style={T.small}>A nearby path that uses similar skills</Text><Text style={T.h3}>{alt.name.en}</Text></View><Icon name="chevron-forward" color={C.muted} /></Card>}
      {tryit && <Btn label="Try this job for 2 minutes" icon="hammer" variant="soft" onPress={() => push('tryit', { id: tryit.id })} />}
      <Text style={[T.small, { textAlign: 'center' }]}>{c.verified ? `Source: ${c.source} · verified ${c.last_verified}` : `${c.source}. Not yet verified by our team.`}</Text>
    </Screen>
  );
}
import { partners } from '../data';
const partnerName = (id: string) => partners.find((x: any) => x.id === id)?.name ?? 'Partner';
