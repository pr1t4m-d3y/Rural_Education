import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { C } from '../theme';
import { Bar, Btn, Card, Icon, T } from '../ui';
import { useStore } from '../store';
import { installPack, removePack, speakables } from '../packs';
import { langOf } from '../voice';

/** Voice pack for the chosen language: download once online, then audio works offline (PRD F1/F7). */
export function PackCard() {
  const { lang, packs, say } = useStore();
  const [pct, setPct] = useState<number | null>(null);
  const L = langOf(lang);
  if (lang === 'en') return <Text style={T.small}>English audio is built in and works offline.</Text>;
  const have = packs.includes(lang) || (lang === 'ta' && false);
  const start = async () => {
    setPct(0);
    const ok = await installPack(lang, (d, t) => setPct(Math.round((d / t) * 100)));
    setPct(null);
    say(ok ? `${L.english} voice pack is ready. It works offline now.` : 'Could not finish the download. You can keep using English audio and try again later.');
  };
  return (
    <Card tint={have ? C.goodSoft : C.accentSoft} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={have ? 'checkmark-circle' : 'cloud-download'} size={26} color={have ? C.good : '#92600A'} />
        <View style={{ flex: 1 }}>
          <Text style={T.h3}>{L.english} voice pack</Text>
          <Text style={T.small}>{have ? 'Installed. Audio works offline.' : `${speakables().length} lines · about ${Math.max(1, Math.round(speakables().length / 40))} MB of data. Until installed, English plays.`}</Text>
        </View>
      </View>
      {pct !== null && <Bar value={pct} color={C.accent} />}
      {pct === null && (have ? <Btn variant="ghost" label="Remove pack" icon="trash" onPress={() => removePack(lang)} /> : <Btn label="Download pack" icon="download" onPress={start} />)}
    </Card>
  );
}
