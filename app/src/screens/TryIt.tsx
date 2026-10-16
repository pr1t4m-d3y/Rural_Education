import React, { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { C, R } from '../theme';
import { Bar, Btn, Card, Confetti, Icon, IconBadge, Pill, Screen, Speak, T, tap } from '../ui';
import { useData, useStore } from '../store';
import { FAMILY_ICON, tryits } from '../data';
import { Reaction } from '../engine';
import { speak, stopSpeech } from '../voice';

const EMOJI: Record<Reaction, string> = { POSITIVE: '😀', NEUTRAL: '😐', NEGATIVE: '😞' };

export function TryItList() {
  const data = useData();
  const { back, push } = useStore();
  return (
    <Screen title="Try a job" subtitle="2-minute activities. No wrong answers for your future." onBack={back} hero>
      {tryits.map((t) => {
        const done = data.tryit[t.career_family];
        return (
          <Card key={t.id} onPress={() => push('tryit', { id: t.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <IconBadge name={FAMILY_ICON[t.career_family] ?? 'briefcase'} size={56} bg={C.plumSoft} color={C.plum} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={T.h3}>{t.title}</Text>
              <Text style={T.small} numberOfLines={2}>{t.description}</Text>
              {done && <Pill label={`${EMOJI[done.reaction]}  Score ${done.score}%`} bg={C.goodSoft} color={C.good} />}
            </View>
            <Icon name="play-circle" size={30} color={C.primary} />
          </Card>
        );
      })}
    </Screen>
  );
}

export function TryItPlay({ params }: { params?: any }) {
  const act = tryits.find((t) => t.id === params.id)!;
  const { back, saveTryit, voiceFirst } = useStore();
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [num, setNum] = useState('');
  const [order, setOrder] = useState<number[]>([]);
  const [hint, setHint] = useState(false);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  const [retried, setRetried] = useState(false);
  const task = act.tasks[i];

  useEffect(() => { if (!done && voiceFirst) speak(task.prompt, `t${i}`); return () => stopSpeech(); }, [i, done]);

  const check = () => {
    let ok = false;
    if (task.type === 'select') ok = picked === task.correct;
    if (task.type === 'calculate') ok = Number(num) === Number(task.answer);
    if (task.type === 'order') ok = order.length === task.items.length && order.every((v, k) => v === task.correct_order[k]);
    setChecked(ok); tap(ok ? 'good' : 'bad');
    if (ok) setScore((s) => s + 1);
  };
  const next = () => {
    if (i + 1 >= act.tasks.length) return setDone(true);
    setRetried(false); setI(i + 1); setPicked(null); setNum(''); setOrder([]); setHint(false); setChecked(null);
  };
  const ready = task.type === 'select' ? picked !== null : task.type === 'calculate' ? num !== '' : order.length === task.items.length;
  const pct = Math.round((score / act.tasks.length) * 100);

  if (done) {
    return (
      <Screen title="Nicely done!" onBack={back} hero>
        <Confetti fire={pct >= 67 ? 1 : 0} />
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 56 }}>{pct >= 67 ? '🌟' : '👍'}</Text>
          <Text style={T.h1}>{score} / {act.tasks.length}</Text>
          <Text style={T.small}>How did that feel?</Text>
          <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
            {(['POSITIVE', 'NEUTRAL', 'NEGATIVE'] as Reaction[]).map((r) => (
              <Card key={r} style={{ paddingVertical: 14, paddingHorizontal: 18 }} onPress={() => { saveTryit(act.career_family, r, pct); back(); }}>
                <Text style={{ fontSize: 40 }}>{EMOJI[r]}</Text>
              </Card>
            ))}
          </View>
          <Text style={[T.small, { textAlign: 'center' }]}>Your reaction helps match careers to you.</Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={act.title} subtitle={`Step ${i + 1} of ${act.tasks.length}`} onBack={back} hero>
      <Bar value={((i + (checked !== null ? 1 : 0)) / act.tasks.length) * 100} color={C.accent} />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={[T.h3, { flex: 1 }]}>{task.prompt}</Text>
        <Speak text={task.prompt} id={`t${i}`} />
      </Card>
      {task.type === 'select' && task.options.map((o: string, k: number) => (
        <Card key={o} onPress={() => checked === null && setPicked(k)} style={{ borderWidth: 2, borderColor: checked !== null ? (k === task.correct ? C.good : picked === k ? C.bad : 'transparent') : picked === k ? C.primary : 'transparent' }}>
          <Text style={T.body}>{o}</Text>
        </Card>
      ))}
      {task.type === 'calculate' && (
        <>
          <TextInput value={num} onChangeText={setNum} keyboardType="numeric" editable={checked === null} placeholder="Type your answer" placeholderTextColor={C.muted}
            style={{ minHeight: 60, borderRadius: R.md, borderWidth: 2, borderColor: C.line, backgroundColor: C.surface, paddingHorizontal: 18, fontSize: 22, fontWeight: '800', color: C.ink }} />
          {task.hint && (hint ? <Pill label={`Hint: ${task.hint}`} bg={C.accentSoft} color="#92600A" /> : <Btn variant="ghost" label="Show hint" icon="bulb" onPress={() => setHint(true)} />)}
        </>
      )}
      {task.type === 'order' && (
        <>
          <Text style={T.small}>Tap the steps in the right order.</Text>
          {task.items.map((it: string, k: number) => {
            const pos = order.indexOf(k);
            return (
              <Card key={it} onPress={() => checked === null && setOrder(pos >= 0 ? order.filter((x) => x !== k) : [...order, k])} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: pos >= 0 ? C.primary : 'transparent' }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: pos >= 0 ? C.primary : C.line, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '800' }}>{pos >= 0 ? pos + 1 : ''}</Text>
                </View>
                <Text style={[T.body, { flex: 1 }]}>{it}</Text>
              </Card>
            );
          })}
        </>
      )}
      {checked !== null && (
        <Card tint={checked ? C.goodSoft : C.badSoft} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name={checked ? 'checkmark-circle' : 'close-circle'} color={checked ? C.good : C.bad} size={28} />
          <Text style={[T.h3, { flex: 1 }]}>{checked ? 'Correct!' : `Here is a tip: ${task.hint ?? 'read it once more and think about what each choice means.'}`}</Text>
        </Card>
      )}
      {checked === null ? <Btn label="Check" disabled={!ready} onPress={check} /> : <>{checked === false && !retried && <Btn variant="soft" icon="refresh" label="Try again" onPress={() => { setRetried(true); setChecked(null); setPicked(null); setNum(''); setOrder([]); }} />}<Btn label={i + 1 >= act.tasks.length ? 'Finish' : 'Next'} icon="arrow-forward" onPress={next} /></>}
    </Screen>
  );
}
