import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { useAppStore } from '../state/useAppStore';
import { getUserDb } from '../db/database';
import { voiceService } from '../voice/voiceService';

interface SubMasteryConcept {
  concept_id: string;
  name: string;
  score: number;
  prerequisite: string | null;
}

export const ReviseScreen: React.FC = () => {
  const { language, currentProfile } = useAppStore();
  const [conceptsToReview, setConceptsToReview] = useState<SubMasteryConcept[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeDrill, setActiveDrill] = useState<string | null>(null);

  useEffect(() => {
    loadSubMasteryConcepts();
  }, [currentProfile]);

  const loadSubMasteryConcepts = async () => {
    setLoading(true);
    try {
      if (!currentProfile) {
        setLoading(false);
        return;
      }

      const db = await getUserDb();
      const rows = await db.getAllAsync<any>(
        `SELECT concept_id, score FROM concept_mastery WHERE profile_id = ? AND score < 0.70 ORDER BY score ASC`,
        [currentProfile.id]
      );

      if (rows && rows.length > 0) {
        setConceptsToReview(
          rows.map((r) => ({
            concept_id: r.concept_id,
            name: r.concept_id.replace('quad_', '').replace('_', ' ').toUpperCase(),
            score: r.score,
            prerequisite: 'Basic Algebraic Equations',
          }))
        );
      } else {
        // Sample default revision targets for demonstration
        setConceptsToReview([
          { concept_id: 'quad_middle_term_split', name: 'Middle Term Splitting', score: 0.45, prerequisite: 'Factor Pairs' },
          { concept_id: 'quad_discriminant_roots', name: 'Discriminant & Root Nature', score: 0.60, prerequisite: 'Square Roots' },
        ]);
      }
    } catch {
      // fallback
    } finally {
      setLoading(false);
    }
  };

  const handleStartRevision = (c: SubMasteryConcept) => {
    setActiveDrill(c.concept_id);
    const text =
      language === 'ta'
        ? `${c.name} மீளாய்வு தொடங்குங்கள். உங்கள் வேகம் மற்றும் புரிதலை மேம்படுத்துவோம்.`
        : `Let's review ${c.name}. 10 minutes of focused practice.`;
    voiceService.speak({ text, language });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>🔄 {language === 'ta' ? 'மீள்பார்வை (Revise)' : 'Targeted Revision'}</Text>
          <Text style={styles.subtitle}>
            {language === 'ta'
              ? 'உங்கள் புரிதலை வலுப்படுத்த உதவும் விரைவு 10 நிமிட பயிற்சி (எந்த அழுத்தமும் இன்றி)'
              : 'Focused 10-minute sessions on sub-mastery concepts. No streak pressure.'}
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#10B981" style={{ marginTop: 40 }} />
        ) : conceptsToReview.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🌟</Text>
            <Text style={styles.emptyTitle}>
              {language === 'ta' ? 'அனைத்து பாடங்களிலும் நல்ல தேர்ச்சி!' : 'All caught up! Great mastery.'}
            </Text>
            <Text style={styles.emptySub}>
              {language === 'ta' ? 'புதிய பாடங்களை கற்க தொடங்குங்கள்.' : 'Continue learning new chapters or explore careers.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Text style={styles.sectionTitle}>
              {language === 'ta' ? 'கவனம் செலுத்த வேண்டிய பாடங்கள்' : 'Concepts Needing Attention:'}
            </Text>

            {conceptsToReview.map((item) => (
              <View key={item.concept_id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.conceptName}>{item.name}</Text>
                  <View style={styles.masteryPill}>
                    <Text style={styles.masteryText}>{Math.round(item.score * 100)}% Mastery</Text>
                  </View>
                </View>

                {item.prerequisite && (
                  <Text style={styles.prereqText}>🔗 Prerequisite: {item.prerequisite}</Text>
                )}

                {/* Progress bar */}
                <View style={styles.progressBarTrack}>
                  <View style={[styles.progressBarFill, { width: `${item.score * 100}%` }]} />
                </View>

                <TouchableOpacity
                  style={styles.drillBtn}
                  onPress={() => handleStartRevision(item)}
                >
                  <Text style={styles.drillBtnText}>
                    {language === 'ta' ? '10 நிமிட பயிற்சி தொடங்கு ➔' : 'Start 10-Min Review ➔'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19' },
  scroll: { padding: 16 },
  header: { marginBottom: 18 },
  title: { fontSize: 24, fontWeight: '800', color: '#F8FAFC' },
  subtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4, lineHeight: 18 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#CBD5E1', marginBottom: 4 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  conceptName: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', flex: 1 },
  masteryPill: {
    backgroundColor: '#451A03',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  masteryText: { color: '#F59E0B', fontSize: 11, fontWeight: '800' },
  prereqText: { fontSize: 12, color: '#94A3B8', marginVertical: 6 },
  progressBarTrack: {
    height: 6,
    backgroundColor: '#0F172A',
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 3,
  },
  drillBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  drillBtnText: { color: '#34D399', fontSize: 13, fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyIcon: { fontSize: 44, marginBottom: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  emptySub: { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },
});
