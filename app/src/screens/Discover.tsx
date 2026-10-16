import React, { useEffect, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { C } from '../theme';
import { Bar, Btn, Card, Chip, Icon, IconBadge, Input, Notice, Pill, Screen, Section, Speak, T } from '../ui';
import { useData, useProfile, useStore, ageOf } from '../store';
import { careerById, careers, pathways, FAMILY_ICON, tryits } from '../data';
import { HELPLINES, Signals, detectDistress, rankCareers, threeSignals } from '../engine';
import { speak, stopSpeech } from '../voice';
import { PROMPTS } from './../talk';
import { guardianText } from '../texts';

const NEAREST: [RegExp, string, string][] = [
  [/doctor|nurse|medic/i, 'career_004', 'Doctor needs MBBS after the NEET exam, which takes many years and is costly. A healthcare support path starts sooner.'],
  [/engineer|technic/i, 'career_003', 'Engineering needs a diploma or degree. An electrician path with an ITI starts sooner.'],
  [/teach|tutor/i, 'career_006', ''], [/police|collector|ias|government/i, 'career_008', ''], [/farm|agri/i, 'career_001', ''],
  [/tailor|fashion|design/i, 'career_002', ''], [/shop|business|trade/i, 'career_005', ''], [/computer|software|coder/i, 'career_007', ''],
];

export function Discover() {
  const data = useData();
  const p = useProfile()!;
  const { patch, voiceFirst } = useStore();
  const [review, setReview] = useState(false);
  const talk = data.talk ?? { step: 0, picks: {}, other: '' };
  const [other, setOther] = useState('');
  const [help, setHelp] = useState(false);
  const step = Math.min(talk.step, PROMPTS.length - 1);
  const q = PROMPTS[step];
  const inTalk = !data.signals || review;

  useEffect(() => {
    if (inTalk && !review && voiceFirst) speak(q.q, `q${step}`);
    return () => stopSpeech();
  }, [step, inTalk, review]);

  if (!inTalk) return <Results onEdit={() => setReview(true)} />;
  if (talk.step >= PROMPTS.length) return <Review onDone={() => setReview(false)} />;

  const save = (fn: (t: NonNullable<typeof data.talk>) => void) => patch((d) => { const t = d.talk ?? { step: 0, picks: {}, other: '' }; fn(t); d.talk = t; });
  const sel = talk.picks[q.key] ?? [];
  const toggle = (i: number) => save((t) => { t.picks[q.key] = q.multi ? (sel.includes(i) ? sel.filter((x) => x !== i) : sel.length < 3 || q.key === 'helpers' ? [...sel, i] : sel) : [i]; });
  const next = () => {
    if (step === 0 && other.trim()) {
      if (detectDistress(other)) { setHelp(true); return; } // never stored (PRD F8)
      save((t) => { t.other = other.trim(); });
    }
    save((t) => { t.step = step + 1; });
  };

  return (
    <Screen title="Talk to Vazhi" subtitle={`Question ${step + 1} of ${PROMPTS.length}`} hero
      onBack={step > 0 ? () => save((t) => { t.step = step - 1; }) : undefined}
      footer={<Btn label={step === PROMPTS.length - 1 ? 'See what I understood' : 'Next'} icon="arrow-forward" disabled={!sel.length && !(step === 0 && other.trim())} onPress={next} />}>
      <Bar value={((step + 1) / PROMPTS.length) * 100} color={C.accent} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}><Text style={T.h2}>{q.q}</Text><Text style={T.small}>{q.hint}</Text></View>
        <Speak text={q.q} id={`q${step}`} />
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {q.opts.map((o, i) => {
          const on = sel.includes(i);
          return (
            <Card key={o.label} onPress={() => toggle(i)} style={{ width: '47.5%', alignItems: 'center', gap: 10, paddingVertical: 18, borderWidth: 2, borderColor: on ? C.primary : 'transparent', backgroundColor: on ? C.primarySoft : C.surface }}>
              <IconBadge name={o.icon} bg={on ? C.primary : C.primarySoft} color={on ? '#fff' : C.primary} size={54} />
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

function Review({ onDone }: { onDone: () => void }) {
  const data = useData();
  const { patch } = useStore();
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
      footer={<Btn label="Yes, show my careers" icon="checkmark" onPress={() => { patch((d) => { d.signals = sig; d.talk = { step: PROMPTS.length, picks: t.picks, other: t.other }; }); onDone(); }} />}>
      {rows.map(([a, b], i) => (
        <Card key={a} onPress={() => patch((d) => { d.talk!.step = [0, 1, 3, 4, 5, 6][i]; })} style={{ gap: 6 }}>
          <Text style={T.small}>{a}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(b.length ? b : ['Not sure']).map((x) => <Pill key={x} label={x} />)}</View>
        </Card>
      ))}
      {!!t.other && <Card><Text style={T.small}>You also said</Text><Text style={T.h3}>{t.other}</Text></Card>}
    </Screen>
  );
}

function Results({ onEdit }: { onEdit: () => void }) {
  const data = useData();
  const p = useProfile()!;
  const { push, patch } = useStore();
  const [extra, setExtra] = useState(false);
  const sig = data.signals!;
  const tr = Object.fromEntries(Object.entries(data.tryit).map(([k, v]) => [k, v.reaction]));
  let ranked = rankCareers(careers, sig, tr);
  const sparse = sig.interests.length < 2 && sig.skills.length < 1;
  if (extra) ranked = rankCareers(careers.filter((c) => !ranked.some((r) => r.career.id === c.id)), { ...sig, interests: [], aspiration: [] }, tr).slice(0, 3);
  const named = sig.freeText.map((t) => NEAREST.find(([re]) => re.test(t))).filter(Boolean) as typeof NEAREST;
  const sign = threeSignals(sig, data.attempts);
  return (
    <Screen title="Careers for you" subtitle={extra ? 'More ideas to explore' : 'Based on your answers and try-its'} hero>
      {sparse && <Notice icon="information-circle" text="Low confidence: we know little so far. Treat these as ideas to explore, and try a job below." />}
      {Object.keys(data.tryit).length === 0 && (
        <Card tint={C.plumSoft} onPress={() => push('tryits')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <IconBadge name="hammer" bg="#fff" color={C.plum} />
          <View style={{ flex: 1 }}><Text style={T.h3}>Try a job for 2 minutes</Text><Text style={T.small}>What you enjoy counts more than what you say.</Text></View>
          <Icon name="chevron-forward" color={C.plum} />
        </Card>
      )}
      {named.map(([re, id, msg], i) => (
        <Notice key={i} icon="sparkles" tone="good" text={`You mentioned "${sig.freeText[0]}". ${msg || 'Here is the closest path we have.'} We will add more careers soon.`}>
          <Btn variant="soft" label={careerById(id)!.name.en} onPress={() => push('career', { id })} />
        </Notice>
      ))}
      {ranked.map((r, i) => (
        <Card key={r.career.id} onPress={() => push('career', { id: r.career.id })} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconBadge name={FAMILY_ICON[r.career.family] ?? 'briefcase'} size={52} />
            <View style={{ flex: 1 }}>
              <Text style={T.h3}>{i + 1}. {r.career.name.en}</Text>
              <Text style={T.small}>{r.career.earn_block?.income_range?.split(' (')[0]}</Text>
            </View>
            <Icon name="chevron-forward" color={C.muted} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {r.why ? <Pill label={r.why} icon="sparkles" bg={C.accentSoft} color="#92600A" /> : null}
            <Pill label={`Earn in ~${r.career.time_to_income} yr`} icon="time" />
            {r.career.has_stipend && <Pill label="Stipend" bg={C.goodSoft} color={C.good} />}
          </View>
          {r.reasons.map((x) => <Text key={x} style={T.small}>• {x}</Text>)}
          <Text style={[T.small, { color: C.ink }]}>{r.career.note}</Text>
          <Bar value={Math.round(r.score * 100)} />
        </Card>
      ))}
      <Card style={{ gap: 8 }}>
        <Text style={T.h3}>Your three signals</Text>
        <Text style={T.small}>Kept separate on purpose. Never one score.</Text>
        <Text style={T.body}>Interest: {sign.interest.slice(0, 3).join(', ') || '—'}</Text>
        <Text style={T.body}>Readiness: {sign.readiness.conceptsPracticed} concept(s) practised, can study {sign.readiness.canStudyYears} years</Text>
        <Text style={T.body}>Support needed: {sign.support.join(', ') || 'none noted'}</Text>
      </Card>
      {!extra ? <Btn label="None of these" variant="ghost" icon="close" onPress={() => setExtra(true)} /> : <Btn label="Back to my matches" variant="ghost" onPress={() => setExtra(false)} />}
      <Btn label="Change my answers" variant="ghost" icon="create" onPress={() => { patch((d) => { d.talk!.step = PROMPTS.length; }); onEdit(); }} />
    </Screen>
  );
}

export function CareerDetail({ params }: { params?: any }) {
  const c = careerById(params.id)!;
  const p = useProfile()!;
  const { back, push, say } = useStore();
  const [full, setFull] = useState(false);
  const routes = pathways.filter((x) => x.career_id === c.id);
  const e = c.earn_block ?? {};
  const tryit = tryits.find((t) => t.career_family === c.family);
  const alt = careerById(c.alt);
  const guardian = guardianText(c);
  return (
    <Screen title={c.name.en} onBack={() => { stopSpeech(); back(); }} hero right={<Speak text={`${c.name.en}. ${c.work}`} id="career" />}
      footer={<Btn label="Play for my guardian" icon="people" onPress={() => { speak(guardian, 'guardian'); say('Playing the guardian card. Hand the phone to your family.'); }} />}>
      <Card style={{ gap: 8 }}><Text style={T.h2}>The work</Text><Text style={T.body}>{c.work}</Text><Text style={[T.body, { fontWeight: '700' }]}>{c.note}</Text></Card>
      <Card style={{ gap: 12 }}>
        <Text style={T.h2}>Earn block</Text>
        {[
          ['time', 'First income in', `${e.years_to_first_income ?? c.time_to_income} year(s)`],
          ['cash', 'Typical income', e.income_range ?? '—'],
          ['wallet', 'Training cost', e.cost_of_training ?? '—'],
          ['gift', 'Stipend while learning', e.stipend_available ? `Yes (${(e.stipend_schemes ?? []).join(', ')})` : 'No'],
          ['person', 'Own business', e.self_employment ? 'Possible' : 'Rare'],
          ['construct', 'Skills needed', c.skills_needed.map((x: string) => x.replace(/_/g, ' ')).join(', ')],
        ].map(([i, l, v]) => (
          <View key={l} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <IconBadge name={i} size={36} /><View style={{ flex: 1 }}><Text style={T.small}>{l}</Text><Text style={T.body}>{v}</Text></View>
          </View>
        ))}
        {p.birthYear <= new Date().getFullYear() - 18 && p.role !== 'teacher' && <Btn variant="soft" icon="mic" label="Teach what you know" onPress={() => push('builder')} />}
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
                  <Text style={[T.small, { color: C.primaryDark, fontWeight: '700' }]}>{s.duration_months ? `${s.duration_months} months · ` : ''}{s.cost_inr ? `₹${s.cost_inr}` : 'Free'}</Text>
                  {s.links?.[0] && <Text style={{ color: C.info, fontWeight: '700', marginTop: 2 }} onPress={() => Linking.openURL(s.links[0])}>Official website</Text>}
                </View>
              </View>
            ))}
            {r.steps.length > 3 && <Btn variant="ghost" label={full ? 'Show next 3 steps' : 'See full path'} onPress={() => setFull(!full)} />}
          </Card>
        );
      })}
      {!routes.length && <Card><Text style={T.small}>A step-by-step route for this career is coming soon. Ask your teacher about the nearest training centre.</Text></Card>}
      {alt && <Card onPress={() => push('career', { id: alt.id })} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><IconBadge name={FAMILY_ICON[alt.family]} bg={C.accentSoft} color={C.accent} /><View style={{ flex: 1 }}><Text style={T.small}>A nearby path that uses similar skills</Text><Text style={T.h3}>{alt.name.en}</Text></View><Icon name="chevron-forward" color={C.muted} /></Card>}
      {tryit && <Btn label="Try this job for 2 minutes" icon="hammer" variant="soft" onPress={() => push('tryit', { id: tryit.id })} />}
      <Text style={[T.small, { textAlign: 'center' }]}>Source: {c.source} · verified {c.last_verified}</Text>
    </Screen>
  );
}
