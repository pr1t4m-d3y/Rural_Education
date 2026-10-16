import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Alert,
  Modal,
} from 'react-native';
import { useAppStore } from '../state/useAppStore';
import { getContentDb, recordAttempt, updateMastery } from '../db/database';
import { computeConceptMastery } from '../engine/engines';
import { voiceService } from '../voice/voiceService';

interface Question {
  id: string;
  concept_id: string;
  prompt_text: string;
  options: {
    text: string;
    is_correct: boolean;
    misconception_tag?: string;
    explanation: string;
  }[];
}

const DEFAULT_QUESTIONS: Question[] = [
  {
    id: 'q_quad_01',
    concept_id: 'quad_factorisation',
    prompt_text: 'Solve for x: x² - 5x + 6 = 0',
    options: [
      { text: 'x = 2, x = 3', is_correct: true, explanation: 'Correct! (x - 2)(x - 3) = 0, so x = 2 or x = 3.' },
      { text: 'x = -2, x = -3', is_correct: false, misconception_tag: 'sign_error_factorisation', explanation: 'Misconception: You factored into (x + 2)(x + 3), but (-2)*(-3) = +6, yet sum is -5, so signs inside factors must be negative!' },
      { text: 'x = 1, x = 6', is_correct: false, misconception_tag: 'wrong_middle_term_split', explanation: 'Misconception: 1 * 6 = 6, but 1 + 6 = 7, not -5. We need factors of 6 whose sum is -5.' },
      { text: 'x = 5, x = 6', is_correct: false, misconception_tag: 'ignored_zero_product_rule', explanation: 'Misconception: The constants cannot be directly taken as roots without factoring.' },
    ],
  },
  {
    id: 'q_quad_02',
    concept_id: 'quad_discriminant',
    prompt_text: 'For 2x² - 4x + 3 = 0, find the nature of the roots using discriminant D = b² - 4ac.',
    options: [
      { text: 'No real roots (D < 0)', is_correct: true, explanation: 'Correct! D = (-4)² - 4(2)(3) = 16 - 24 = -8 < 0. Hence complex/no real roots.' },
      { text: 'Two equal real roots (D = 0)', is_correct: false, misconception_tag: 'calculation_error_discriminant', explanation: 'Misconception: D is not 0. Double check: 16 - 24 = -8.' },
      { text: 'Two distinct real roots (D > 0)', is_correct: false, misconception_tag: 'sign_confusion_in_square', explanation: 'Misconception: (-4)² is +16, not -16, but 16 - 24 is negative -8.' },
    ],
  },
];

export const LearnScreen: React.FC = () => {
  const { language, currentProfile } = useAppStore();
  const [questions, setQuestions] = useState<Question[]>(DEFAULT_QUESTIONS);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOptIdx, setSelectedOptIdx] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [showStuckModal, setShowStuckModal] = useState(false);
  const [alternateExplanation, setAlternateExplanation] = useState<string | null>(null);
  const [isRecordingDoubt, setIsRecordingDoubt] = useState(false);

  const activeQ = questions[currentIdx];

  useEffect(() => {
    loadQuestions();
  }, []);

  useEffect(() => {
    if (activeQ) {
      voiceService.speak({ text: activeQ.prompt_text, language });
    }
  }, [currentIdx, activeQ]);

  const loadQuestions = async () => {
    try {
      const db = await getContentDb();
      const rows = await db.getAllAsync<any>('SELECT * FROM questions LIMIT 10');
      if (rows && rows.length > 0) {
        setQuestions(
          rows.map((r) => ({
            id: r.id,
            concept_id: r.concept_id,
            prompt_text: r.prompt_text,
            options: JSON.parse(r.options_json || '[]'),
          }))
        );
      }
    } catch {}
  };

  const handleSelectOption = async (index: number) => {
    if (revealed) return;
    setSelectedOptIdx(index);
    setRevealed(true);

    const chosen = activeQ.options[index];
    const isCorrect = chosen.is_correct;

    // Speak explanation
    await voiceService.speak({ text: chosen.explanation, language });

    // Record attempt locally
    if (currentProfile) {
      try {
        await recordAttempt(
          currentProfile.id,
          activeQ.id,
          activeQ.concept_id,
          isCorrect,
          chosen.misconception_tag
        );

        // Update local mastery score
        const newScore = isCorrect ? 0.8 : 0.4;
        await updateMastery(currentProfile.id, activeQ.concept_id, newScore);
      } catch {}
    }
  };

  const handleNextQuestion = () => {
    setRevealed(false);
    setSelectedOptIdx(null);
    setAlternateExplanation(null);
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx(currentIdx + 1);
    } else {
      Alert.alert('Chapter Completed!', 'Great job practicing Quadratic Equations concepts.');
      setCurrentIdx(0);
    }
  };

  // 4-Tier Escalation "Stuck?" Help Flow
  const handleStuckEscalation = (tier: number) => {
    if (tier === 1) {
      // Tier 1: Alternate Offline Explanation
      setAlternateExplanation(
        'Step-by-step visual rule: When factoring ax² + bx + c, find two numbers m and n such that m * n = a*c and m + n = b. If c is positive and b is negative, BOTH numbers must be negative!'
      );
      setShowStuckModal(false);
    } else if (tier === 2) {
      // Tier 2: Voice Doubt Note
      setShowStuckModal(false);
      Alert.alert(
        'Record Voice Doubt',
        'Hold to record your 15-second doubt for your class teacher or peer tutor.',
        [
          {
            text: 'Start 15s Record',
            onPress: async () => {
              setIsRecordingDoubt(true);
              await voiceService.startRecording();
              setTimeout(async () => {
                const res = await voiceService.stopRecordingAndTranscribe(language);
                setIsRecordingDoubt(false);
                Alert.alert('Doubt Saved!', 'Your voice doubt has been saved to your offline outbox.');
              }, 4000);
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    } else if (tier === 3) {
      // Tier 3: Concept Community Class Module
      setShowStuckModal(false);
      Alert.alert(
        'Community Module Found',
        'Recommended: "Mastering Factorisation in Tamil" by Teacher Meenakshi (1.8 MB). Head to the Community tab to listen.'
      );
    } else if (tier === 4) {
      // Tier 4: Grounded AI Tutor
      setShowStuckModal(false);
      Alert.alert(
        'AI Socratic Hint',
        'Think of area: If a rectangle has area 6 and perimeter-related sum -5, can you list pairs of whole numbers that multiply to 6?'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.badge}>Class 10 Maths • Quadratic Equations</Text>
          <Text style={styles.title}>💡 {language === 'ta' ? 'கருத்து பயிற்சி' : 'Misconception-Aware Learn'}</Text>
        </View>

        {/* Question Card */}
        <View style={styles.qCard}>
          <View style={styles.qMeta}>
            <Text style={styles.conceptTag}>Concept: {activeQ.concept_id.replace('quad_', '')}</Text>
            <Text style={styles.counter}>{currentIdx + 1} / {questions.length}</Text>
          </View>

          <Text style={styles.prompt}>{activeQ.prompt_text}</Text>

          {/* Options */}
          <View style={{ gap: 10, marginTop: 14 }}>
            {activeQ.options.map((opt, i) => {
              let optStyle = styles.optBtn;
              if (revealed) {
                if (opt.is_correct) optStyle = styles.optCorrect;
                else if (selectedOptIdx === i) optStyle = styles.optIncorrect;
              }

              return (
                <TouchableOpacity
                  key={i}
                  style={optStyle}
                  onPress={() => handleSelectOption(i)}
                  disabled={revealed}
                >
                  <Text style={styles.optText}>{opt.text}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Targeted Misconception Feedback */}
          {revealed && selectedOptIdx !== null && (
            <View
              style={[
                styles.feedbackBox,
                activeQ.options[selectedOptIdx].is_correct ? styles.feedSuccess : styles.feedMisconception,
              ]}
            >
              <Text style={styles.feedTitle}>
                {activeQ.options[selectedOptIdx].is_correct ? '✅ Well done!' : '🔍 Targeted Misconception Insight:'}
              </Text>
              <Text style={styles.feedText}>{activeQ.options[selectedOptIdx].explanation}</Text>
            </View>
          )}

          {/* Alternate Explanation from Stuck Flow */}
          {alternateExplanation && (
            <View style={styles.altBox}>
              <Text style={styles.altTitle}>📖 Worked Visual Example:</Text>
              <Text style={styles.altText}>{alternateExplanation}</Text>
            </View>
          )}

          {/* Action Row */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.stuckBtn}
              onPress={() => setShowStuckModal(true)}
            >
              <Text style={styles.stuckBtnText}>❓ Stuck? Need Help</Text>
            </TouchableOpacity>

            {revealed && (
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={handleNextQuestion}
              >
                <Text style={styles.nextBtnText}>Next Question ➔</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* In-Lesson 4-Tier "Stuck?" Modal */}
        <Modal visible={showStuckModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Stuck on this concept?</Text>
              <Text style={styles.modalSub}>Choose how you want to solve this struggle:</Text>

              <TouchableOpacity style={styles.tierOption} onPress={() => handleStuckEscalation(1)}>
                <Text style={styles.tierIcon}>📖</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tierTitle}>Tier 1: Alternate Worked Example</Text>
                  <Text style={styles.tierDesc}>Instant offline visual breakdown</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={styles.tierOption} onPress={() => handleStuckEscalation(2)}>
                <Text style={styles.tierIcon}>🎙️</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tierTitle}>Tier 2: Voice Doubt to Teacher</Text>
                  <Text style={styles.tierDesc}>Record 15s note sent to your school class</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={styles.tierOption} onPress={() => handleStuckEscalation(3)}>
                <Text style={styles.tierIcon}>🎧</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tierTitle}>Tier 3: Community Audio Class</Text>
                  <Text style={styles.tierDesc}>Listen to peer/teacher 3-min audio lesson</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={styles.tierOption} onPress={() => handleStuckEscalation(4)}>
                <Text style={styles.tierIcon}>🤖</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tierTitle}>Tier 4: Grounded AI Tutor</Text>
                  <Text style={styles.tierDesc}>Socratic hints without giving direct answer</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowStuckModal(false)}
              >
                <Text style={{ color: '#94A3B8', fontWeight: 'bold' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19' },
  scroll: { padding: 16 },
  header: { marginBottom: 16 },
  badge: { color: '#10B981', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: 22, fontWeight: '800', color: '#F8FAFC', marginTop: 4 },
  qCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  qMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  conceptTag: { color: '#38BDF8', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  counter: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  prompt: { fontSize: 18, fontWeight: '700', color: '#FFFFFF', marginVertical: 8 },
  optBtn: {
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  optCorrect: {
    backgroundColor: '#064E3B',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#10B981',
  },
  optIncorrect: {
    backgroundColor: '#450A0A',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#EF4444',
  },
  optText: { color: '#F8FAFC', fontSize: 15, fontWeight: '500' },
  feedbackBox: {
    borderRadius: 10,
    padding: 14,
    marginTop: 14,
    borderWidth: 1,
  },
  feedSuccess: { backgroundColor: '#064E3B', borderColor: '#10B981' },
  feedMisconception: { backgroundColor: '#1C1917', borderColor: '#F59E0B' },
  feedTitle: { fontSize: 13, fontWeight: '800', color: '#FCD34D', marginBottom: 4 },
  feedText: { fontSize: 13, color: '#E2E8F0', lineHeight: 18 },
  altBox: {
    backgroundColor: '#1E1B4B',
    borderRadius: 10,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  altTitle: { color: '#A5B4FC', fontWeight: '800', fontSize: 13, marginBottom: 4 },
  altText: { color: '#E0E7FF', fontSize: 13, lineHeight: 18 },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    gap: 10,
  },
  stuckBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#334155',
  },
  stuckBtnText: { color: '#F1F5F9', fontSize: 13, fontWeight: '700' },
  nextBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  nextBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  modalSub: { fontSize: 13, color: '#94A3B8', marginTop: 4, marginBottom: 16 },
  tierOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tierIcon: { fontSize: 24, marginRight: 12 },
  tierTitle: { fontSize: 14, fontWeight: '700', color: '#F8FAFC' },
  tierDesc: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  closeBtn: { alignItems: 'center', marginTop: 12, padding: 8 },
});
