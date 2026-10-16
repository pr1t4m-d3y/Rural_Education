import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { C } from '../theme';
import { Btn, Card, Chip, Icon, IconBadge, Input, Notice, Pill, Screen, Section, Speak, T } from '../ui';
import { ageOf, isMinor, useData, useProfile, useSens, useStore } from '../store';
import { DOC_LABEL, OPP_ICON, exams, listings as bundled, mentors, opportunities, partners } from '../data';
import { Attrs, evaluateEligibility } from '../engine';
import { BADGE, stale, useAttrs } from '../elig';
import { daysLeft } from './Home';
import { speak } from '../voice';
import { hubPost } from '../hub';

const STATES = ['TN', 'AP', 'KA', 'KL', 'MH', 'UP', 'GJ', 'RJ', 'WB', 'OR', 'MP'];
const INCOME = [{ l: 'Under ₹1 lakh', v: 100000 }, { l: '₹1–2.5 lakh', v: 250000 }, { l: '₹2.5–3.5 lakh', v: 350000 }, { l: 'Above ₹3.5 lakh', v: 900000 }];
const CATS = ['General', 'OBC', 'SC', 'ST'];
const WHY = 'To check some schemes we need your state, your family income and your category. These stay on this phone, locked. Please ask your guardian if you are not sure. You can skip anything.';
const HOWTO: Record<string, string> = {
  income_certificate: 'Usually from the Tahsildar or e-Sevai centre. Often free or a small fee. Bring ration card and an income declaration.',
  caste_certificate: 'Usually from the Tahsildar or e-Sevai centre with your parent\'s community certificate.',
  community_certificate: 'Usually from the Tahsildar or e-Sevai centre with your parent\'s community certificate.',
  bank_passbook: 'A zero-balance savings account can be opened at any bank branch. Ask for the student or basic savings account.',
  aadhaar: 'Check your Aadhaar is linked to your bank account. Visit a bank branch or Aadhaar centre if not.',
  marksheet: 'Ask your school office for an attested copy.', school_certificate: 'Ask your headmaster for the bonafide or school certificate.',
};

export function Jobs() {
  const attrs = useAttrs();
  const p = useProfile()!;
  const data = useData();
  const { push, patch, setSensitive, voiceFirst, listings: hub, say, enqueue, hubOnline } = useStore();
  const [tab, setTab] = useState<'opps' | 'exams' | 'work' | 'mentors'>('opps');
  const [form, setForm] = useState(false);
  const [mq, setMq] = useState<{ id: string; text: string } | null>(null);
  const e = data.eligibility;
  const sens = useSens();
  const age = ageOf(p);
  const setE = (k: keyof Attrs, v: any) => patch((d) => { d.eligibility = { ...d.eligibility, [k]: d.eligibility[k] === v ? undefined : v }; });
  const setS = (k: 'income' | 'category', v: any) => setSensitive(k, sens[k] === v ? undefined : v);
  const order = ['POTENTIALLY_ELIGIBLE', 'NEED_MORE_INFO', 'NOT_ELIGIBLE'];
  const rows = opportunities.map((o) => ({ o, r: evaluateEligibility(o.eligibility_rules, attrs), d: daysLeft(o.deadline) }))
    .sort((a, b) => ((b.d !== null && b.d < 0 ? -1 : 0) - (a.d !== null && a.d < 0 ? -1 : 0)) || order.indexOf(a.r.result) - order.indexOf(b.r.result));
  const all = hub.length ? hub : bundled;
  const work = all.filter((l: any) => age >= l.min_age && (!l.max_age || age <= l.max_age));
  const hidden = all.length - work.length;
  const interested = (l: any) => {
    if (isMinor(p) && p.consent !== 'verified') return say('Your guardian must agree first. Ask your teacher to record the guardian form.');
    patch((d) => { if (!d.interested.includes(l.id)) d.interested.push(l.id); }); enqueue('LISTING_INTEREST', { listing_id: l.id });
    say(l.apply_method === 'teacher' ? 'Noted. Your teacher will help you apply.' : 'Noted. The organisation sees only a count, never your name.');
  };
  return (
    <Screen title="Opportunities" subtitle={`${opportunities.length} schemes, ${exams.length} exams, ${work.length} open listings`} hero>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Schemes" icon="gift" on={tab === 'opps'} onPress={() => setTab('opps')} />
        <Chip label="Exams" icon="document-text" on={tab === 'exams'} onPress={() => setTab('exams')} />
        <Chip label="Work & training" icon="briefcase" on={tab === 'work'} onPress={() => setTab('work')} />
        <Chip label="Mentors" icon="chatbubbles" on={tab === 'mentors'} onPress={() => setTab('mentors')} />
      </View>

      {tab === 'opps' && (
        <>
          <Card tint={C.infoSoft} onPress={() => { setForm(!form); if (!form && voiceFirst) speak(WHY, 'why'); }} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="shield-checkmark" bg="#fff" color={C.info} />
              <View style={{ flex: 1 }}><Text style={T.h3}>Check my eligibility</Text><Text style={T.small}>Answers stay on this phone.</Text></View>
              <Icon name={form ? 'chevron-up' : 'chevron-down'} color={C.info} />
            </View>
            {form && (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Text style={[T.small, { flex: 1 }]}>{WHY}</Text><Speak text={WHY} id="why" /></View>
                <Notice icon="people" tone="warn" text="Ask your guardian for family income and category. Skip what you do not know." />
                <Text style={T.small}>Your state</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{STATES.map((s) => <Chip key={s} label={s} on={e.state === s} onPress={() => setE('state', s)} />)}</View>
                <Text style={T.small}>Family income per year (locked on this phone)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{INCOME.map((i) => <Chip key={i.l} label={i.l} on={sens.income === i.v} onPress={() => setS('income', i.v)} />)}<Chip label="Not sure" on={sens.income === undefined} onPress={() => setSensitive('income', undefined)} /></View>
                <Text style={T.small}>Category (locked on this phone)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CATS.map((c) => <Chip key={c} label={c} on={sens.category === c} onPress={() => setS('category', c)} />)}<Chip label="Not sure" on={sens.category === undefined} onPress={() => setSensitive('category', undefined)} /></View>
                <Text style={T.small}>Gender (only used where a scheme is for girls or boys)</Text>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{['female', 'male'].map((g) => <Chip key={g} label={g[0].toUpperCase() + g.slice(1)} on={e.gender === g} onPress={() => setE('gender', g)} />)}</View>
              </View>
            )}
          </Card>
          {rows.map(({ o, r, d }) => {
            const b = BADGE[r.result]; const closed = d !== null && d < 0;
            return (
              <Card key={o.id} onPress={() => push('opp', { id: o.id })} style={{ gap: 10, opacity: closed ? 0.55 : 1 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <IconBadge name={OPP_ICON[o.type] ?? 'gift'} />
                  <View style={{ flex: 1 }}><Text style={T.h3}>{o.title.en}</Text><Text style={T.small} numberOfLines={2}>{o.benefit}</Text></View>
                  <Icon name="chevron-forward" color={C.muted} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Pill label={b.t} icon={b.i} bg={b.bg} color={b.c} />
                  {d !== null && <Pill label={closed ? 'Closed' : d <= 30 ? `${d} days left` : `Deadline ${o.deadline}`} icon="alarm" bg={!closed && d <= 30 ? C.badSoft : C.bg} color={!closed && d <= 30 ? C.bad : C.muted} />}
                  {o.applies_when && <Pill label={o.applies_when} bg={C.infoSoft} color={C.info} />}
                  {o.confidence === 'draft' ? <Pill label="Confirm on official site" icon="warning" bg={C.accentSoft} color={C.accentDark} /> : stale(o.last_verified_at) && <Pill label={`Check again · verified ${o.last_verified_at}`} bg={C.accentSoft} color={C.accentDark} icon="warning" />}
                </View>
              </Card>
            );
          })}
        </>
      )}

      {tab === 'exams' && exams.map((x) => {
        const c = x.eligible_criteria ?? {};
        const r = evaluateEligibility({ min_class: c.min_class, max_class: c.max_class, max_income_inr: c.parent_annual_income_max }, attrs);
        const mine = p.classLevel >= (c.min_class ?? 0) && p.classLevel <= (c.max_class ?? 99);
        return (
          <Card key={x.id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><IconBadge name="document-text" bg={C.plumSoft} color={C.plum} /><Text style={[T.h3, { flex: 1 }]}>{x.name}</Text><Speak text={`${x.name}. Class ${x.target_class}. Exam month ${x.exam_month}. ${x.scholarship_amount}`} id={x.id} size={40} /></View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Pill label={mine ? `You can sit this in Class ${x.target_class}` : `Class ${x.target_class}`} bg={mine ? C.goodSoft : C.bg} color={mine ? C.good : C.muted} />
              <Pill label={`Exam: ${x.exam_month}`} icon="calendar" /><Pill label={BADGE[r.result].t} bg={BADGE[r.result].bg} color={BADGE[r.result].c} />
              {!x.verified && <Pill label="Dates change yearly" bg={C.accentSoft} color={C.accentDark} />}
            </View>
            <Text style={T.body}>{x.scholarship_amount}</Text><Text style={T.small}>{x.conducting_body}</Text>
            <Btn label="Official website" variant="soft" icon="open" onPress={() => Linking.openURL(x.official_url)} />
          </Card>
        );
      })}

      {tab === 'work' && (
        <>
          <Notice icon={hubOnline ? 'cloud-done' : 'cloud-offline'} tone={hubOnline ? 'good' : 'info'} text={hubOnline ? 'Live from the Vazhi Hub: partner listings after admin approval.' : 'Showing listings saved on this phone. They refresh when you are online.'} />
          {work.map((l: any) => (
            <Card key={l.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><IconBadge name={l.type === 'mentoring' ? 'chatbubbles' : l.type === 'exposure_visit' ? 'bus' : l.type === 'coaching' ? 'school' : 'briefcase'} bg={C.infoSoft} color={C.info} /><View style={{ flex: 1 }}><Text style={T.h3}>{l.title}</Text><Text style={T.small}>{l.org_name ?? partners.find((x: any) => x.id === l.org_id)?.name} · {l.district}</Text></View></View>
              <Text style={T.small}>{l.description}</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><Pill label={l.type.replace('_', ' ')} /><Pill label={l.stipend ? `₹${l.stipend}/month` : 'Free'} bg={C.goodSoft} color={C.good} /><Pill label={`Age ${l.min_age}+ · ${l.education}`} bg={C.bg} color={C.muted} />{String(l.source ?? '').includes('Demo') && <Pill label="Demo listing" bg={C.bg} color={C.muted} />}</View>
              <Btn variant={data.interested.includes(l.id) ? 'soft' : 'primary'} icon={data.interested.includes(l.id) ? 'checkmark' : 'hand-left'} label={data.interested.includes(l.id) ? 'Noted' : l.apply_method === 'teacher' ? 'Ask my teacher to help me apply' : "I'm interested"} onPress={() => interested(l)} />
            </Card>
          ))}
          {hidden > 0 && <Text style={[T.small, { textAlign: 'center' }]}>{hidden} listing(s) are hidden because of your age. Job and internship listings follow the legal minimum age.</Text>}
        </>
      )}

      {tab === 'mentors' && (
        <>
          <Notice icon="shield-checkmark" text="Safe by design: no private chat between an adult and a student. Your teacher reads each question, then the mentor answers in the group." />
          {mentors.map((m: any) => (
            <Card key={m.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.plumSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="person" size={24} color={C.plum} /></View><View style={{ flex: 1 }}><Text style={T.h3}>{m.name}</Text><Text style={T.small}>{m.field} · {m.languages.join(', ')}</Text></View><Speak text={`${m.name}. ${m.field}. ${m.bio}`} id={m.id} size={38} /></View>
              <Text style={T.body}>{m.bio}</Text><Text style={T.small}>{m.availability}</Text>
              {mq?.id === m.id ? (<><Input value={mq!.text} onChangeText={(t) => setMq({ id: m.id, text: t })} placeholder="Your question" /><Btn label="Send to my teacher" icon="send" onPress={() => { if (!mq!.text.trim()) return; const id = `mq${Date.now()}`; patch((d) => { d.mentorQs.push({ id, mentorId: m.id, text: mq!.text.trim(), state: 'waiting', at: Date.now() }); }); enqueue('MENTOR_Q', { id, mentor_id: m.id }); setMq(null); say('Sent. Your teacher reads it first.'); }} /></>) : <Btn variant="soft" icon="chatbubble" label="Ask a question" onPress={() => setMq({ id: m.id, text: '' })} />}
            </Card>
          ))}
          {data.mentorQs.length > 0 && <Section title="My questions" />}
          {data.mentorQs.map((q) => <Card key={q.id} flat style={{ gap: 4 }}><Text style={T.body}>{q.text}</Text><Pill label={q.state === 'waiting' ? 'Waiting for your teacher' : 'Approved. Answer comes in the group session'} bg={q.state === 'waiting' ? C.accentSoft : C.goodSoft} color={q.state === 'waiting' ? C.accentDark : C.good} /></Card>)}
        </>
      )}
    </Screen>
  );
}

const NEEDS: Record<string, string> = { class: 'your class', state: 'your state', income: 'family income', category: 'category', gender: 'gender', marks: 'marks', age: 'age' };

export function OppDetail({ params }: { params?: any }) {
  const o = opportunities.find((x) => x.id === params.id)!;
  const attrs = useAttrs();
  const data = useData();
  const { back, patch, enqueue } = useStore();
  const [why, setWhy] = useState<string | null>(null);
  const r = evaluateEligibility(o.eligibility_rules, attrs);
  const b = BADGE[r.result];
  const st = data.checklist[o.id] ?? { done: [], status: 'none' as const };
  const d = daysLeft(o.deadline);
  const upd = (fn: (s: typeof st) => void) => patch((x) => { const c = JSON.parse(JSON.stringify(st)); fn(c); x.checklist[o.id] = c; x.outbox.push({ id: `${Date.now()}-${o.id}-${Math.random().toString(36).slice(2, 5)}`, type: 'SAVE_CHECKLIST', payload: { opportunity_id: o.id, ...c }, at: Date.now() }); });
  const summary = `${o.title.en}. ${b.t}. ${d !== null ? `The deadline is ${o.deadline}.` : ''} You need ${o.documents.length} documents: ${o.documents.map(DOC_LABEL).join(', ')}.`;
  const missing = r.missing.map((m) => NEEDS[m]).join(', ');
  const explain = async () => {
    setWhy('Thinking…');
    try { const j = await hubPost<any>('/v1/ai/explain', { type: 'eligibility', record_id: o.id, result: { status: r.result, missing: r.missing, failed: r.failed } }, 20000); setWhy(j.text); }
    catch { setWhy(`${o.benefit ?? ''} ${o.summary ?? ''} ${r.failed.length ? 'You do not match: ' + r.failed.join(', ') + '.' : r.missing.length ? 'We need: ' + missing + '.' : 'Nothing you told us rules you out.'}`); }
  };
  return (
    <Screen title={o.title.en} onBack={back} hero right={<Speak text={summary} id="opp" />} footer={<Btn label="Open official portal" icon="open" onPress={() => Linking.openURL(o.apply_url)} />}>
      <Card tint={b.bg} style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name={b.i} size={28} color={b.c} /><Text style={[T.h2, { color: b.c, flex: 1 }]}>{b.t}</Text></View>
        {r.failed.map((f) => <Text key={f} style={T.body}>• {f}</Text>)}
        {r.missing.length > 0 && <Text style={T.body}>We need: {missing}. Add it in Opportunities → Check my eligibility.</Text>}
        {o.applies_when && <Text style={T.body}>{o.applies_when}.</Text>}
        <Text style={T.small}>This is a guide, not a promise. The official site decides.</Text>
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={T.body}>{o.benefit}</Text>
        {why ? <Notice icon="sparkles" tone="info" text={why} /> : <Btn variant="soft" icon="sparkles" label="Explain in simple words" onPress={explain} />}
      </Card>
      {o.confidence === 'draft' ? <Notice icon="warning" tone="warn" text="This record was written from official pages but has not been checked by a person yet. Please confirm the rules on the official site before you apply." /> : stale(o.last_verified_at) && <Notice icon="warning" tone="warn" text={`Check again: last verified ${o.last_verified_at}.`} />}
      {o.documents.length > 0 && (
        <Card style={{ gap: 10 }}>
          <Text style={T.h2}>Documents checklist</Text>
          {o.documents.map((k: string) => {
            const on = st.done.includes(k);
            return (
              <Card key={k} flat onPress={() => upd((s) => { s.done = on ? s.done.filter((x) => x !== k) : [...s.done, k]; })} style={{ gap: 4, padding: 12, backgroundColor: on ? C.goodSoft : C.bg }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}><Icon name={on ? 'checkbox' : 'square-outline'} color={on ? C.good : C.muted} size={26} /><Text style={[T.body, { flex: 1, textDecorationLine: on ? 'line-through' : 'none' }]}>{DOC_LABEL(k)}</Text></View>
                {!on && HOWTO[k] && <Text style={[T.small, { marginLeft: 38 }]}>{HOWTO[k]}</Text>}
              </Card>
            );
          })}
          <Text style={T.small}>{st.done.length} of {o.documents.length} ready</Text>
          <Btn variant="soft" icon="people" label="Share with my guardian (audio)" onPress={() => speak(`Hello. ${summary} Please help prepare the documents.`, 'guardian-opp')} />
        </Card>
      )}
      <Card style={{ gap: 10 }}>
        <Text style={T.h3}>My application</Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{([['none', 'Not started'], ['planning', 'Preparing'], ['applied', 'I applied']] as const).map(([k, l]) => <Chip key={k} label={l} on={st.status === k} onPress={() => upd((s) => { s.status = k; if (k === 'applied') s.appliedAt = Date.now(); })} />)}</View>
        {st.status === 'applied' && st.appliedAt && <Text style={T.small}>You told us you applied on {new Date(st.appliedAt).toDateString()}. We never check or promise results.</Text>}
        {(d === null || d >= 0) && <Chip label={st.remind ? 'Reminder on' : 'Remind me'} icon="alarm" on={!!st.remind} onPress={() => upd((s) => { s.remind = !s.remind; })} />}
        <Text style={T.small}>If the portal is slow, save your checklist and try later. We never ask for portal passwords.</Text>
      </Card>
      <Text style={[T.small, { textAlign: 'center' }]}>{o.last_verified_at ? `Last verified ${o.last_verified_at} · ` : ''}{o.source_url.replace(/^https?:\/\//, '').split('/')[0]}</Text>
    </Screen>
  );
}
