import React, { useRef, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { C, R } from '../theme';
import { Chip, Icon, Input, Notice, Orb, Pill, Press, Sheet, Speak, T, animateLayout } from '../ui';
import { Answer, askVazhi } from '../ask';
import { useStore } from '../store';
import { cancelListening, startListening, stopAndHear } from '../stt';
import { stopSpeech } from '../voice';
import { hubBase } from '../hub';

interface Msg { q: string; a?: Answer; busy?: boolean }
const IDEAS = ['Which scholarship can a girl in Tamil Nadu get for college?', 'How do I become an electrician?', 'What documents do I need for NMMS?', 'Which jobs pay while I learn?', 'How can I start a small business with a loan?'];
const MODE: Record<string, [string, string, string]> = {
  'llm:mlx': ['Open AI model · checked against records', C.plum, C.plumSoft], 'llm:openai-compatible': ['AI · checked against records', C.plum, C.plumSoft],
  extractive: ['From official records', C.primaryDark, C.primarySoft], offline: ['Offline · from records on this phone', C.accentDark, C.accentSoft], refused: ['Could not verify', C.bad, C.badSoft], distress: ['Care message', C.bad, C.badSoft],
};

export function AskSheet() {
  const { askOpen, askSeed, set, push, go, hubOnline } = useStore();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [rec, setRec] = useState<'idle' | 'listening' | 'thinking'>('idle');
  const sc = useRef<ScrollView>(null);
  const send = async (q: string) => {
    if (!q.trim()) return;
    setText(''); animateLayout();
    setMsgs((m) => [...m, { q, busy: true }]);
    const a = await askVazhi(q);
    animateLayout();
    setMsgs((m) => m.map((x, i) => (i === m.length - 1 ? { q, a } : x)));
    setTimeout(() => sc.current?.scrollToEnd({ animated: true }), 100);
  };
  React.useEffect(() => { if (askOpen && askSeed) { send(askSeed); set({ askSeed: '' }); } }, [askOpen, askSeed]);
  const mic = async () => {
    if (rec === 'listening') { setRec('thinking'); const h = await stopAndHear(); setRec('idle'); if (h?.transcript) send(h.transcript); else useStore.getState().say('I could not hear that. Please type, or try again closer to the phone.'); return; }
    const r = await startListening();
    if (r === 'ok') setRec('listening'); else useStore.getState().say(r === 'denied' ? 'Microphone is off. You can type instead.' : 'Could not start the microphone.');
  };
  const open = (id: string) => {
    set({ askOpen: false });
    if (id.startsWith('opp_')) push('opp', { id }); else if (id.startsWith('career_')) push('career', { id }); else go('jobs');
  };
  return (
    <Sheet visible={askOpen} onClose={() => { stopSpeech(); cancelListening(); set({ askOpen: false }); }} title="Ask Vazhi">
      <ScrollView ref={sc} style={{ maxHeight: 440 }} contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        {msgs.length === 0 && (
          <>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: C.plumSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="sparkles" size={26} color={C.plum} /></View>
              <View style={{ flex: 1 }}><Text style={T.h3}>Ask about schemes, careers, exams</Text><Text style={T.small}>Answers come only from verified records and always show the source. If I am not sure, I will say so.</Text></View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{IDEAS.map((i) => <Chip key={i} label={i} onPress={() => send(i)} />)}</View>
          </>
        )}
        {msgs.map((m, i) => (
          <View key={i} style={{ gap: 8 }}>
            <View style={{ alignSelf: 'flex-end', backgroundColor: C.primary, borderRadius: 18, borderBottomRightRadius: 4, padding: 12, maxWidth: '86%' }}><Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>{m.q}</Text></View>
            {m.busy ? <View style={{ alignSelf: 'flex-start', backgroundColor: C.surface, borderRadius: 18, padding: 14 }}><Text style={T.small}>Checking the records…</Text></View> : m.a && (
              <View style={{ alignSelf: 'flex-start', backgroundColor: C.surface, borderRadius: 18, borderBottomLeftRadius: 4, padding: 14, gap: 10, maxWidth: '94%' }}>
                <Pill label={(MODE[m.a.mode] ?? MODE.extractive)[0]} color={(MODE[m.a.mode] ?? MODE.extractive)[1]} bg={(MODE[m.a.mode] ?? MODE.extractive)[2]} icon={m.a.mode === 'refused' ? 'help-circle' : 'shield-checkmark'} />
                <Text style={T.body}>{m.a.answer}</Text>
                {m.a.helplines?.map((h) => <Text key={h.number} style={{ color: C.bad, fontWeight: '800' }}>{h.name}: {h.number}</Text>)}
                {m.a.link && <Text style={{ color: C.info, fontWeight: '700' }} onPress={() => Linking.openURL(m.a!.link!)}>Check the official site</Text>}
                {m.a.citations.length > 0 && <View style={{ gap: 6 }}><Text style={T.label}>SOURCES</Text>{m.a.citations.map((c) => (
                  <Press key={c.id} onPress={() => open(c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.bg, borderRadius: 12, padding: 10 }}>
                    <Icon name={c.kind === 'career' ? 'compass' : c.kind === 'exam' ? 'document-text' : 'ribbon'} size={18} color={C.primary} /><View style={{ flex: 1 }}><Text style={{ fontWeight: '700', color: C.ink, fontSize: 13 }}>{c.title}</Text>{c.last_verified ? <Text style={T.small}>verified {c.last_verified}</Text> : <Text style={T.small}>confirm on the official site</Text>}</View><Icon name="chevron-forward" size={16} color={C.muted} />
                  </Press>))}</View>}
                <Speak text={m.a.answer} id={`ask-${i}`} label="Listen" size={38} />
              </View>
            )}
          </View>
        ))}
        {hubOnline === false && msgs.length === 0 && <Notice icon="cloud-offline" tone="warn" text="The hub is not reachable, so answers come from the records stored on this phone." />}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingTop: 6, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><Input value={text} onChangeText={setText} placeholder={rec === 'listening' ? 'Listening… tap the mic to finish' : 'Type your question'} onSubmitEditing={() => send(text)} returnKeyType="send" /></View>
        <View style={{ marginVertical: -34, marginRight: -28 }}><Orb state={rec} onPress={mic} size={52} /></View>
      </View>
    </Sheet>
  );
}
