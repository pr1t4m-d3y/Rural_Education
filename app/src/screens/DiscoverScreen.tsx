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
import { getContentDb, getUserDb } from '../db/database';
import { scoreCareers, CareerScore } from '../engine/engines';
import { voiceService } from '../voice/voiceService';

const PROMPT_STEPS = [
  {
    key: 'interests',
    titleEn: 'What kind of work excites you?',
    titleTa: 'உங்களுக்கு எந்த வகையான வேலை பிடிக்கும்?',
    options: [
      { id: 'hands_on', labelEn: 'Building & Fixing things', labelTa: 'பொருட்கள் உருவாக்குவது / பழுதுபார்ப்பது' },
      { id: 'farming_crops', labelEn: 'Agriculture & Nature', labelTa: 'விவசாயம் & இயற்கை' },
      { id: 'helping_people', labelEn: 'Healthcare & Caring', labelTa: 'மருத்துவம் & மக்கள் சேவை' },
      { id: 'computers', labelEn: 'Computers & Phones', labelTa: 'கணினி & தொழில்நுட்பம்' },
    ],
  },
  {
    key: 'timeline',
    titleEn: 'When do you need to start earning?',
    titleTa: 'நீங்கள் எப்போது சம்பாதிக்க தொடங்க வேண்டும்?',
    options: [
      { id: 'immediate', labelEn: 'Within 1-2 years (Urgent)', labelTa: '1-2 ஆண்டுகளுக்குள் (அவசரம்)' },
      { id: 'after_12', labelEn: 'After Class 12 / ITI', labelTa: '12-ஆம் வகுப்பு அல்லது ITI-க்கு பின்' },
      { id: 'after_degree', labelEn: 'After 3-4 year Degree', labelTa: 'கல்லூரி பட்டம் பெற்ற பின்' },
    ],
  },
  {
    key: 'mobility',
    titleEn: 'Work Location Preference',
    titleTa: 'பணிபுரிய விரும்பும் இடம்',
    options: [
      { id: 'own_village', labelEn: 'In my village / nearby town', labelTa: 'சொந்த கிராமம் / அருகில்' },
      { id: 'district_city', labelEn: 'District Headquarter / City', labelTa: 'மாவட்ட நகரம்' },
      { id: 'anywhere', labelEn: 'Anywhere in State / Country', labelTa: 'எங்கு வேண்டுமானாலும்' },
    ],
  },
];

export const DiscoverScreen: React.FC<{ onSelectCareer: (careerId: string) => void }> = ({ onSelectCareer }) => {
  const { language, currentProfile, setActiveCareerId } = useAppStore();
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [rankedCareers, setRankedCareers] = useState<CareerScore[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCareerDetail, setSelectedCareerDetail] = useState<any | null>(null);

  useEffect(() => {
    // Speak current question
    if (stepIndex < PROMPT_STEPS.length) {
      const q = PROMPT_STEPS[stepIndex];
      const text = language === 'ta' ? q.titleTa : q.titleEn;
      voiceService.speak({ text, language });
    }
  }, [stepIndex, language]);

  const handleSelectOption = async (optionId: string) => {
    const currentQ = PROMPT_STEPS[stepIndex];
    const newAnswers = { ...answers, [currentQ.key]: optionId };
    setAnswers(newAnswers);

    if (stepIndex + 1 < PROMPT_STEPS.length) {
      setStepIndex(stepIndex + 1);
    } else {
      await computeRecommendations(newAnswers);
    }
  };

  const computeRecommendations = async (profileAnswers: Record<string, string>) => {
    setIsLoading(true);
    try {
      const cDb = await getContentDb();
      const rawCareers = await cDb.getAllAsync<any>('SELECT * FROM careers');
      const allCareers = rawCareers.map((c) => ({
        ...c,
        tags: c.tags ? JSON.parse(c.tags) : [],
        required_skills: c.required_skills ? JSON.parse(c.required_skills) : [],
      }));

      // Map answers to scoring profile
      const userProfile = {
        interests: [profileAnswers.interests || 'hands_on'],
        skills: ['basic_math', 'problem_solving'],
        constraints: {
          max_years_to_earn: profileAnswers.timeline === 'immediate' ? 2 : 4,
          mobility: profileAnswers.mobility || 'own_village',
        },
        aspirations: ['stable_income'],
      };

      const ranked = scoreCareers(allCareers, userProfile, []);
      setRankedCareers(ranked);
    } catch {
      // fallback
    } finally {
      setIsLoading(false);
      setStepIndex(PROMPT_STEPS.length); // Wizard finished
    }
  };

  const handleViewDetail = async (c: CareerScore) => {
    setSelectedCareerDetail(c);
    setActiveCareerId(c.career.id);
    const earnText =
      language === 'ta'
        ? `${c.career.title_ta}. முதல் வருமானம்: ${c.career.years_to_first_income} ஆண்டுகள்.`
        : `${c.career.title_en}. Years to first income: ${c.career.years_to_first_income} years.`;
    await voiceService.speak({ text: earnText, language });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>🧭 {language === 'ta' ? 'தொழில் வழிகாட்டி' : 'Career Discovery'}</Text>
          <Text style={styles.subtitle}>
            {language === 'ta' ? 'உங்கள் திறமைக்கு ஏற்ற சிறந்த பாதையைக் கண்டறியுங்கள்' : 'Find realistic career paths tailored to your needs'}
          </Text>
        </View>

        {/* Wizard Prompts */}
        {stepIndex < PROMPT_STEPS.length && (
          <View style={styles.wizardCard}>
            <Text style={styles.stepCounter}>
              Step {stepIndex + 1} of {PROMPT_STEPS.length}
            </Text>
            <Text style={styles.questionTitle}>
              {language === 'ta' ? PROMPT_STEPS[stepIndex].titleTa : PROMPT_STEPS[stepIndex].titleEn}
            </Text>

            <View style={styles.optionsList}>
              {PROMPT_STEPS[stepIndex].options.map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={styles.optionBtn}
                  onPress={() => handleSelectOption(opt.id)}
                >
                  <Text style={styles.optionText}>
                    {language === 'ta' ? opt.labelTa : opt.labelEn}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {isLoading && <ActivityIndicator size="large" color="#10B981" style={{ marginVertical: 30 }} />}

        {/* Results & Diversity Re-ranking */}
        {stepIndex >= PROMPT_STEPS.length && !isLoading && (
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={styles.sectionHeading}>
                {language === 'ta' ? 'உங்களுக்கான பரிந்துரைகள்' : 'Recommended Career Pathways'}
              </Text>
              <TouchableOpacity onPress={() => setStepIndex(0)}>
                <Text style={{ color: '#10B981', fontWeight: '600' }}>{language === 'ta' ? 'மறு ஆய்வு' : 'Retake'}</Text>
              </TouchableOpacity>
            </View>

            {rankedCareers.map((item, idx) => {
              const c = item.career;
              return (
                <TouchableOpacity
                  key={c.id}
                  style={styles.careerCard}
                  onPress={() => handleViewDetail(item)}
                >
                  <View style={styles.careerHeader}>
                    <Text style={styles.careerTitle}>
                      {language === 'ta' && c.title_ta ? c.title_ta : c.title_en}
                    </Text>
                    <View style={styles.matchBadge}>
                      <Text style={styles.matchScore}>{Math.round(item.score * 100)}% Match</Text>
                    </View>
                  </View>

                  {/* Diversity / Slot Tag */}
                  {item.diversitySlot && (
                    <View style={styles.slotTag}>
                      <Text style={styles.slotTagText}>⭐ {item.diversitySlot.toUpperCase()}</Text>
                    </View>
                  )}

                  {/* Earn Block Breakdown */}
                  <View style={styles.earnBlock}>
                    <View style={styles.earnItem}>
                      <Text style={styles.earnLabel}>{language === 'ta' ? 'முதல் வருமானம்' : 'First Income'}</Text>
                      <Text style={styles.earnVal}>{c.years_to_first_income} yrs</Text>
                    </View>
                    <View style={styles.earnItem}>
                      <Text style={styles.earnLabel}>{language === 'ta' ? 'பயிற்சி உதவித்தொகை' : 'Stipend'}</Text>
                      <Text style={styles.earnVal}>{c.has_stipend ? '₹8k - 12k/mo' : 'No'}</Text>
                    </View>
                    <View style={styles.earnItem}>
                      <Text style={styles.earnLabel}>{language === 'ta' ? 'வகை' : 'Type'}</Text>
                      <Text style={styles.earnVal}>{c.is_vocational ? 'Vocational' : 'Academic'}</Text>
                    </View>
                  </View>

                  <Text style={styles.actionPrompt}>
                    {language === 'ta' ? 'முழு விபரம் & கல்வி வழியைப் பார்க்க ➔' : 'View Actionable Pathway ➔'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Selected Career Detail Modal / Section */}
        {selectedCareerDetail && (
          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>
              {language === 'ta' && selectedCareerDetail.career.title_ta
                ? selectedCareerDetail.career.title_ta
                : selectedCareerDetail.career.title_en}
            </Text>
            <Text style={styles.detailDesc}>
              {language === 'ta' && selectedCareerDetail.career.description_ta
                ? selectedCareerDetail.career.description_ta
                : selectedCareerDetail.career.description_en}
            </Text>

            <TouchableOpacity
              style={styles.pathwayBtn}
              onPress={() => onSelectCareer(selectedCareerDetail.career.id)}
            >
              <Text style={styles.pathwayBtnText}>
                {language === 'ta' ? 'படிப்பு பாதையைத் தொடங்கு ➔' : 'Start Learning Pathway ➔'}
              </Text>
            </TouchableOpacity>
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
  subtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4 },
  wizardCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  stepCounter: { color: '#10B981', fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  questionTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF', marginVertical: 14 },
  optionsList: { gap: 10 },
  optionBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    padding: 16,
    borderRadius: 12,
  },
  optionText: { color: '#F1F5F9', fontSize: 15, fontWeight: '600' },
  sectionHeading: { fontSize: 18, fontWeight: '700', color: '#F8FAFC' },
  careerCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  careerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  careerTitle: { fontSize: 17, fontWeight: '700', color: '#F8FAFC', flex: 1 },
  matchBadge: { backgroundColor: '#064E3B', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  matchScore: { color: '#34D399', fontSize: 12, fontWeight: '800' },
  slotTag: {
    backgroundColor: '#1E1B4B',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 6,
  },
  slotTagText: { color: '#818CF8', fontSize: 11, fontWeight: '700' },
  earnBlock: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderRadius: 10,
    padding: 12,
    marginVertical: 12,
    justifyContent: 'space-around',
  },
  earnItem: { alignItems: 'center' },
  earnLabel: { fontSize: 11, color: '#94A3B8' },
  earnVal: { fontSize: 13, fontWeight: '700', color: '#F1F5F9', marginTop: 2 },
  actionPrompt: { fontSize: 13, color: '#10B981', fontWeight: '700' },
  detailCard: {
    backgroundColor: '#064E3B',
    borderRadius: 14,
    padding: 16,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  detailTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  detailDesc: { fontSize: 14, color: '#D1FAE5', marginVertical: 8 },
  pathwayBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  pathwayBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
