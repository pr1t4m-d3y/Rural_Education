import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useAppStore } from '../state/useAppStore';
import { voiceService } from '../voice/voiceService';

interface StudentHeatmapCell {
  student: string;
  factorisation: number;
  discriminant: number;
  wordProblems: number;
}

const HEATMAP_DATA: StudentHeatmapCell[] = [
  { student: 'Anitha K.', factorisation: 0.95, discriminant: 0.90, wordProblems: 0.85 },
  { student: 'Muthu P.', factorisation: 0.40, discriminant: 0.35, wordProblems: 0.50 },
  { student: 'Kavitha S.', factorisation: 0.75, discriminant: 0.80, wordProblems: 0.70 },
  { student: 'Dinesh R.', factorisation: 0.30, discriminant: 0.45, wordProblems: 0.40 },
  { student: 'Selvi M.', factorisation: 0.90, discriminant: 0.85, wordProblems: 0.95 },
];

export const TeacherClassroomScreen: React.FC = () => {
  const { language } = useAppStore();
  const [activeTab, setActiveTab] = useState<'heatmap' | 'broadcast' | 'talent'>('heatmap');
  const [tallyA, setTallyA] = useState(0);
  const [tallyB, setTallyB] = useState(0);
  const [tallyC, setTallyC] = useState(0);
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  const handleBroadcastAudio = async () => {
    setIsBroadcasting(true);
    await voiceService.speak({
      text: 'வகுப்பறை கேள்வி: x² - 5x + 6 = 0 என்ற சமன்பாட்டின் மூலங்கள் என்ன? விருப்பம் A: 2 மற்றும் 3, விருப்பம் B: -2 மற்றும் -3.',
      language: 'ta',
    });
    setIsBroadcasting(false);
  };

  const getHeatmapColor = (score: number) => {
    if (score >= 0.8) return { bg: '#064E3B', text: '#34D399', pattern: '●' };
    if (score >= 0.6) return { bg: '#451A03', text: '#F59E0B', pattern: '◐' };
    return { bg: '#450A0A', text: '#EF4444', pattern: '○' };
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.badge}>UDISE: 33020100101 • Class 10A</Text>
          <Text style={styles.title}>👨‍🏫 {language === 'ta' ? 'ஆசிரியர் வகுப்பறை கருவி' : 'Teacher Classroom & Diagnostic'}</Text>
        </View>

        {/* Tab Switcher */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'heatmap' && styles.tabBtnActive]}
            onPress={() => setActiveTab('heatmap')}
          >
            <Text style={[styles.tabText, activeTab === 'heatmap' && styles.tabTextActive]}>📊 Heatmap</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'broadcast' && styles.tabBtnActive]}
            onPress={() => setActiveTab('broadcast')}
          >
            <Text style={[styles.tabText, activeTab === 'broadcast' && styles.tabTextActive]}>📢 Group Session</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'talent' && styles.tabBtnActive]}
            onPress={() => setActiveTab('talent')}
          >
            <Text style={[styles.tabText, activeTab === 'talent' && styles.tabTextActive]}>⭐ Talent Spotter</Text>
          </TouchableOpacity>
        </View>

        {/* TAB 1: Diagnostic Heatmap */}
        {activeTab === 'heatmap' && (
          <View>
            {/* Top Misconception Alert */}
            <View style={styles.alertCard}>
              <Text style={styles.alertTitle}>⚠️ Class Diagnostic Alert:</Text>
              <Text style={styles.alertText}>
                40% of students made the "sign error in factorisation" misconception this week. Recommend 5-min group review on negative sign distribution.
              </Text>
            </View>

            {/* Matrix Table */}
            <View style={styles.tableCard}>
              <Text style={styles.tableTitle}>Quadratic Equations Mastery Matrix</Text>
              <Text style={styles.tableLegend}>● High (≥80%)   ◐ Moderate (60-79%)   ○ Needs Support (&lt;60%)</Text>

              <View style={styles.tableHeaderRow}>
                <Text style={[styles.thCell, { flex: 2 }]}>Student</Text>
                <Text style={styles.thCell}>Factor</Text>
                <Text style={styles.thCell}>Discr</Text>
                <Text style={styles.thCell}>Words</Text>
              </View>

              {HEATMAP_DATA.map((row, i) => (
                <View key={i} style={styles.tableRow}>
                  <Text style={[styles.tdStudent, { flex: 2 }]}>{row.student}</Text>
                  
                  {[row.factorisation, row.discriminant, row.wordProblems].map((sc, j) => {
                    const c = getHeatmapColor(sc);
                    return (
                      <View key={j} style={[styles.tdCell, { backgroundColor: c.bg }]}>
                        <Text style={[styles.cellText, { color: c.text }]}>
                          {c.pattern} {Math.round(sc * 100)}%
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 2: Classroom Group Session Mode */}
        {activeTab === 'broadcast' && (
          <View style={styles.broadcastCard}>
            <Text style={styles.cardHeading}>📢 Broadcast Audio Question</Text>
            <Text style={styles.subtext}>
              Turn phone volume to max. Plays audio prompt for the whole classroom.
            </Text>

            <TouchableOpacity
              style={[styles.broadcastBtn, isBroadcasting && { backgroundColor: '#EF4444' }]}
              onPress={handleBroadcastAudio}
              disabled={isBroadcasting}
            >
              <Text style={styles.broadcastBtnText}>
                {isBroadcasting ? '🔊 Broadcasting Audio...' : '▶ Play Question to Classroom'}
              </Text>
            </TouchableOpacity>

            {/* Hand-Raise Formative Check Tally */}
            <Text style={[styles.cardHeading, { marginTop: 24 }]}>✋ Hand-Raise Quick Tally</Text>
            <Text style={styles.subtext}>Tap as students raise hands for each option:</Text>

            <View style={styles.tallyGrid}>
              <TouchableOpacity style={styles.tallyBox} onPress={() => setTallyA(tallyA + 1)}>
                <Text style={styles.tallyOption}>Option A: x = 2, 3</Text>
                <Text style={styles.tallyCount}>{tallyA}</Text>
                <Text style={styles.tallyTap}>+ Tap to add</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.tallyBox} onPress={() => setTallyB(tallyB + 1)}>
                <Text style={styles.tallyOption}>Option B: x = -2, -3</Text>
                <Text style={styles.tallyCount}>{tallyB}</Text>
                <Text style={styles.tallyTap}>+ Tap to add</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.tallyBox} onPress={() => setTallyC(tallyC + 1)}>
                <Text style={styles.tallyOption}>Option C: Not Sure</Text>
                <Text style={styles.tallyCount}>{tallyC}</Text>
                <Text style={styles.tallyTap}>+ Tap to add</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => {
                setTallyA(0);
                setTallyB(0);
                setTallyC(0);
              }}
            >
              <Text style={styles.resetText}>Reset Tally</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 3: Rule-Based Talent Spotter */}
        {activeTab === 'talent' && (
          <View style={{ gap: 12 }}>
            <View style={styles.alertCard}>
              <Text style={styles.alertTitle}>⭐ Rule-Based Talent Flags:</Text>
              <Text style={styles.alertText}>
                No black-box ML. Clear deterministic criteria: Students with &gt;30% mastery growth or &gt;85% Try-It enthusiasm.
              </Text>
            </View>

            <View style={styles.talentCard}>
              <View style={styles.talentTop}>
                <Text style={styles.talentName}>Anitha K.</Text>
                <View style={styles.spotlightPill}>
                  <Text style={styles.spotlightText}>+35% Growth in 14 Days</Text>
                </View>
              </View>
              <Text style={styles.talentReason}>
                Mastered Class 10 Quadratic Equations in 4 days. Completed Electrical Repair Try-It with 100% correct score and 😀 reaction.
              </Text>
              <TouchableOpacity
                style={styles.recommendBtn}
                onPress={() => Alert.alert('Opportunity Sent', 'Recommended NMMS Scholarship & ITI Polytechnic pathway to Anitha.')}
              >
                <Text style={styles.recommendBtnText}>Recommend NMMS Scholarship & ITI ➔</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.talentCard}>
              <View style={styles.talentTop}>
                <Text style={styles.talentName}>Selvi M.</Text>
                <View style={styles.spotlightPill}>
                  <Text style={styles.spotlightText}>Top 5% Problem Solving</Text>
                </View>
              </View>
              <Text style={styles.talentReason}>
                Zero misconception errors on Discriminant & Nature of Roots.
              </Text>
              <TouchableOpacity
                style={styles.recommendBtn}
                onPress={() => Alert.alert('Nominated', 'Nominated Selvi as Peer Tutor for Class 10 Maths.')}
              >
                <Text style={styles.recommendBtnText}>Nominate as Peer Tutor ➔</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19' },
  scroll: { padding: 16 },
  header: { marginBottom: 14 },
  badge: { color: '#10B981', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  title: { fontSize: 22, fontWeight: '800', color: '#F8FAFC', marginTop: 4 },
  tabBar: { flexDirection: 'row', backgroundColor: '#1E293B', borderRadius: 10, padding: 4, marginBottom: 16 },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  tabBtnActive: { backgroundColor: '#0F172A' },
  tabText: { color: '#94A3B8', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#34D399', fontWeight: '800' },
  alertCard: {
    backgroundColor: '#1E1B4B',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  alertTitle: { color: '#C7D2FE', fontWeight: '800', fontSize: 13 },
  alertText: { color: '#E0E7FF', fontSize: 12, marginTop: 4, lineHeight: 18 },
  tableCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tableTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  tableLegend: { fontSize: 11, color: '#94A3B8', marginVertical: 6 },
  tableHeaderRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#334155' },
  thCell: { flex: 1, color: '#94A3B8', fontSize: 11, fontWeight: '700', textAlign: 'center' },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#0F172A' },
  tdStudent: { color: '#F1F5F9', fontSize: 13, fontWeight: '600' },
  tdCell: { flex: 1, paddingVertical: 6, borderRadius: 6, marginHorizontal: 2, alignItems: 'center' },
  cellText: { fontSize: 11, fontWeight: '800' },
  broadcastCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeading: { fontSize: 16, fontWeight: '700', color: '#F8FAFC' },
  subtext: { fontSize: 12, color: '#94A3B8', marginTop: 4 },
  broadcastBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 14,
  },
  broadcastBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  tallyGrid: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tallyBox: {
    flex: 1,
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  tallyOption: { color: '#94A3B8', fontSize: 10, fontWeight: '700', textAlign: 'center' },
  tallyCount: { color: '#34D399', fontSize: 28, fontWeight: '900', marginVertical: 4 },
  tallyTap: { color: '#38BDF8', fontSize: 10, fontWeight: '600' },
  resetBtn: { alignItems: 'center', marginTop: 16 },
  resetText: { color: '#EF4444', fontSize: 13, fontWeight: '600' },
  talentCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  talentTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  talentName: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  spotlightPill: { backgroundColor: '#064E3B', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  spotlightText: { color: '#34D399', fontSize: 11, fontWeight: '800' },
  talentReason: { fontSize: 13, color: '#CBD5E1', marginVertical: 10, lineHeight: 18 },
  recommendBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  recommendBtnText: { color: '#34D399', fontSize: 13, fontWeight: '700' },
});
