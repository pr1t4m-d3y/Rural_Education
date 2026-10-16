// Push-to-talk (PRD F6): record 16 kHz mono AAC, upload to the hub's speech proxy, then constrained matching with read-back.
import { Audio } from 'expo-av';
import { hubFetch } from './hub';
import { translate, langOf } from './voice';
import { useStore } from './store';

let rec: Audio.Recording | null = null;
const OPTS: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  android: { extension: '.m4a', outputFormat: Audio.AndroidOutputFormat.MPEG_4, audioEncoder: Audio.AndroidAudioEncoder.AAC, sampleRate: 16000, numberOfChannels: 1, bitRate: 32000 },
  ios: { extension: '.m4a', outputFormat: Audio.IOSOutputFormat.MPEG4AAC, audioQuality: Audio.IOSAudioQuality.LOW, sampleRate: 16000, numberOfChannels: 1, bitRate: 32000 },
  web: {},
};
export async function startListening(): Promise<'ok' | 'denied' | 'error'> {
  try {
    const p = await Audio.requestPermissionsAsync();
    if (!p.granted) return 'denied';
    await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
    rec = new Audio.Recording();
    await rec.prepareToRecordAsync(OPTS);
    await rec.startAsync();
    return 'ok';
  } catch { rec = null; return 'error'; }
}
export interface Heard { transcript: string; confidence: number; match: { id: string; score: number; confirm: boolean } | null; distress?: boolean; helplines?: any[] }
export async function stopAndHear(options: { id: string; label: string; synonyms?: string[] }[] = []): Promise<Heard | null> {
  if (!rec) return null;
  try {
    await rec.stopAndUnloadAsync();
    const uri = rec.getURI(); rec = null;
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    if (!uri) return null;
    const L = langOf(useStore.getState().lang);
    // Add the options in the student's language so speech in Tamil, Hindi etc. can match English prompt options.
    const opts = L.code === 'en' ? options : await Promise.all(options.map(async (o) => ({ ...o, synonyms: [...(o.synonyms ?? []), (await translate(o.label, L, false)) ?? ''].filter(Boolean) })));
    const fd = new FormData();
    fd.append('audio', { uri, name: 'speech.m4a', type: 'audio/mp4' } as any);
    fd.append('language', L.code);
    fd.append('options', JSON.stringify(opts));
    return await hubFetch<Heard>('/v1/voice/stt', { method: 'POST', body: fd }, 20000);
  } catch { rec = null; return null; }
}
export async function cancelListening() { try { await rec?.stopAndUnloadAsync(); } catch {} rec = null; }
