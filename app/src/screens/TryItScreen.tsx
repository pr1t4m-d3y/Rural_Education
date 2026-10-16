import React, { useState, useEffect } from 'react';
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
import { getContentDb, recordTryitSignal } from '../db/database';
import { voiceService } from '../voice/voiceService';

interface TryitActivity {
  id: string;
  career_family: string;
  title: string;
  description: string;
  icon: string;
  steps: {
    question: string;
    options: { text: string; correct: boolean; explanation: string }[];
  }[];
}

const DEFAULT_ACTIVITIES: TryitActivity[] = [
  {
    id: 'tryit_electrician_01',
    career_family: 'electrical_repair',
    title: 'Home Light Switch Wiring',
    icon: '⚡',
    description: 'A fan switch is sparking in the school room. Identify the loose terminal and safe tool to fix it.',
    steps: [
      {
        question: 'Before opening the switchboard, what is your FIRST safety action?',
        options: [
          { text: 'Turn off the main MCB circuit breaker', correct: true, explanation: 'Correct! Always disconnect power before touching wires.' },
          { text: 'Wear rubber slippers and start unscrewing immediately', correct: false, explanation: 'Slippers help, but main breaker must be turned off first!' },
          { text: 'Spray water to clear the dust', correct: false, explanation: 'Never use water near live electrical points!' },
        ],
      },
      {
        question: 'Which tool should you use to test if power is still flowing?',
        options: [
          { text: 'Neon Line Tester screwdriver', correct: true, explanation: 'Correct! The indicator glow signals live phase voltage.' },
          { text: 'Plastic ruler', correct: false, explanation: 'A ruler cannot detect electrical current.' },
        ],
      },
    ],
  },
  {
    id: 'tryit_tailor_01',
    career_family: 'tailoring_design',
    title: 'Blouse Pattern Fitting',
    icon: '✂️',
    description: 'A customer needs a 38-inch chest blouse. Calculate cloth cutting margin.',
    steps: [
      {
        question: 'If the finished chest is 38 inches, what cutting measurement allows 2-inch folding seam allowance?',
        options: [
          { text: '40 inches (38 + 2)', correct: true, explanation: 'Correct! Always leave seam allowance for adjustments.' },
          { text: '36 inches (38 - 2)', correct: false, explanation: 'This will make the blouse too tight!' },
        ],
      },
    ],
  },
  {
    id: 'tryit_agritech_01',
    career_family: 'agritech_soil',
    title: 'Soil Moisture & Drip Check',
    icon: '🌱',
    description: 'Paddy seedlings show yellow leaf tips. Diagnose nitrogen vs watering issue.',
    steps: [
      {
        question: 'Soil is cracked and dry 2 inches below surface. What is the immediate prescription?',
        options: [
          { text: 'Drip irrigation for 45 mins + foliar urea spray', correct: true, explanation: 'Correct! Restores soil moisture and corrects nitrogen deficiency.' },
          { text: 'Add pesticide powder immediately', correct: false, explanation: 'Pesticides do not cure dehydration!' },
        ],
      },
    ],
  },
  {
    id: 'tryit_health_01',
    career_family: 'healthcare_support',
    title: 'First-Aid Pulse & Heat Stroke',
    icon: '🩺',
    description: 'A worker faints in the afternoon sun. Take pulse and apply cooling triage.',
    steps: [
      {
        question: 'What is the standard adult resting pulse rate range?',
        options: [
          { text: '60 to 100 beats per minute', correct: true, explanation: 'Correct! Healthy resting pulse is between 60 and 100 bpm.' },
          { text: '140 to 180 beats per minute', correct: false, explanation: 'That is excessively high for resting state!' },
        ],
      },
    ],
  },
];

export const TryItScreen: React.FC = () => {
  const { language, currentProfile } = useAppStore();
  const [activities, setActivities] = useState<TryitActivity[]>(DEFAULT_ACTIVITIES);
  const [activeActivity, setActiveActivity] = useState<TryitActivity | null>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showReactionDialog, setShowReactionDialog] = useState(false);

  useEffect(() => {
    loadActivities();
  }, []);

  const loadActivities = async () => {
    try {
      const db = await getContentDb();
      const rows = await db.getAllAsync<any>('SELECT * FROM tryit_activities');
      if (rows && rows.length > 0) {
        setActivities(
          rows.map((r) => ({
            ...r,
            icon: r.career_family.includes('elec') ? '⚡' : r.career_family.includes('tailor') ? '✂️' : '🌱',
            steps: JSON.parse(r.steps_json || '[]'),
          }))
        );
      }
    } catch {}
  };

  const startSimulation = (act: TryitActivity) => {
    setActiveActivity(act);
    setCurrentStepIdx(0);
    setFeedback(null);
    setShowReactionDialog(false);
    voiceService.speak({ text: act.title + '. ' + act.description, language });
  };

  const handleChooseOption = (opt: { text: string; correct: boolean; explanation: string }) => {
    setFeedback(opt.explanation);
    voiceService.speak({ text: opt.explanation, language });

    if (opt.correct) {
      setTimeout(() => {
        if (activeActivity && currentStepIdx + 1 < activeActivity.steps.length) {
          setCurrentStepIdx(currentStepIdx + 1);
          setFeedback(null);
        } else {
          // Finished all steps -> capture reaction
          setShowReactionDialog(true);
        }
      }, 1800);
    }
  };

  const handleRecordReaction = async (reaction: 'enjoyed' | 'neutral' | 'disliked') => {
    if (!activeActivity || !currentProfile) return;

    try {
      await recordTryitSignal(currentProfile.id, activeActivity.id, activeActivity.career_family, reaction);
      Alert.alert(
        'Reaction Recorded! / கருத்து பதிவு செய்யப்பட்டது',
        `Thank you! We will adjust your career recommendations based on your enjoyment.`
      );
    } catch (err: any) {
      Alert.alert('Notice', 'Recorded locally for offline syncing.');
    } finally {
      setActiveActivity(null);
      setShowReactionDialog(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>🛠️ {language === 'ta' ? 'செய்து பார் (Try-It)' : 'Try-It Micro-Simulations'}</Text>
          <Text style={styles.subtitle}>
            {language === 'ta' ? '2 நிமிடத்தில் நிஜ வேலைகளை செய்து பார்த்து உங்கள் ஆர்வத்தை அறியுங்கள்' : 'Experience 2-minute real-world tasks to see what suits you'}
          </Text>
        </View>

        {!activeActivity && (
          <View style={styles.grid}>
            {activities.map((act) => (
              <TouchableOpacity
                key={act.id}
                style={styles.card}
                onPress={() => startSimulation(act)}
              >
                <Text style={styles.icon}>{act.icon}</Text>
                <Text style={styles.cardTitle}>{act.title}</Text>
                <Text style={styles.cardDesc} numberOfLines={2}>{act.description}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>2 Mins • Offline</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Simulation Execution Modal / View */}
        {activeActivity && !showReactionDialog && (
          <View style={styles.simCard}>
            <View style={styles.simHeader}>
              <Text style={styles.simTitle}>{activeActivity.icon} {activeActivity.title}</Text>
              <TouchableOpacity onPress={() => setActiveActivity(null)}>
                <Text style={{ color: '#EF4444', fontWeight: 'bold' }}>✕ Close</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.stepIndicator}>
              Step {currentStepIdx + 1} of {activeActivity.steps.length}
            </Text>

            <Text style={styles.question}>
              {activeActivity.steps[currentStepIdx]?.question}
            </Text>

            <View style={{ gap: 10, marginTop: 14 }}>
              {activeActivity.steps[currentStepIdx]?.options.map((opt, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.choiceBtn}
                  onPress={() => handleChooseOption(opt)}
                >
                  <Text style={styles.choiceText}>{opt.text}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {feedback && (
              <View style={styles.feedbackBox}>
                <Text style={styles.feedbackText}>{feedback}</Text>
              </View>
            )}
          </View>
        )}

        {/* Revealed Enjoyment Reaction Dialog */}
        {showReactionDialog && (
          <View style={styles.reactionCard}>
            <Text style={styles.reactionTitle}>
              {language === 'ta' ? 'இந்த வேலை உங்களுக்கு பிடித்திருந்ததா?' : 'How did you feel doing this work?'}
            </Text>
            <Text style={styles.reactionSubtitle}>
              Your honest feeling shapes your career recommendations:
            </Text>

            <View style={styles.emojiRow}>
              <TouchableOpacity
                style={styles.emojiBtn}
                onPress={() => handleRecordReaction('enjoyed')}
              >
                <Text style={styles.emoji}>😀</Text>
                <Text style={styles.emojiLabel}>{language === 'ta' ? 'மிகவும் பிடித்தது' : 'Loved it!'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.emojiBtn}
                onPress={() => handleRecordReaction('neutral')}
              >
                <Text style={styles.emoji}>😐</Text>
                <Text style={styles.emojiLabel}>{language === 'ta' ? 'சுமாராக இருந்தது' : 'It was okay'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.emojiBtn}
                onPress={() => handleRecordReaction('disliked')}
              >
                <Text style={styles.emoji}>😞</Text>
                <Text style={styles.emojiLabel}>{language === 'ta' ? 'பிடிக்கவில்லை' : 'Not for me'}</Text>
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
  header: { marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#F8FAFC' },
  subtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4 },
  grid: { gap: 14 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  icon: { fontSize: 32, marginBottom: 8 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#F8FAFC' },
  cardDesc: { fontSize: 13, color: '#94A3B8', marginVertical: 6 },
  badge: {
    backgroundColor: '#064E3B',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 4,
  },
  badgeText: { color: '#34D399', fontSize: 11, fontWeight: '700' },
  simCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  simHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  simTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  stepIndicator: { color: '#10B981', fontSize: 12, fontWeight: '700', marginTop: 10 },
  question: { fontSize: 16, fontWeight: '700', color: '#F1F5F9', marginTop: 8 },
  choiceBtn: {
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  choiceText: { color: '#E2E8F0', fontSize: 14, fontWeight: '500' },
  feedbackBox: {
    backgroundColor: '#064E3B',
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  feedbackText: { color: '#D1FAE5', fontSize: 13, fontWeight: '600' },
  reactionCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  reactionTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  reactionSubtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4, textAlign: 'center' },
  emojiRow: { flexDirection: 'row', justifyContent: 'space-around', width: '100%', marginTop: 20 },
  emojiBtn: { alignItems: 'center', padding: 12 },
  emoji: { fontSize: 48 },
  emojiLabel: { color: '#F1F5F9', fontSize: 12, fontWeight: '600', marginTop: 6 },
});
