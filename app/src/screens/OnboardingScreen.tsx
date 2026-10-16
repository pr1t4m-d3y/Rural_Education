import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useAppStore, UserProfile } from '../state/useAppStore';
import { voiceService } from '../voice/voiceService';
import { saveSensitiveData, hashPin, setActiveProfileId } from '../storage/cryptoStorage';
import { getUserDb } from '../db/database';
import { ulid } from 'ulid';

const AVATARS = [
  { id: 'lion', label: '🦁 Lion / சிங்கம்' },
  { id: 'elephant', label: '🐘 Elephant / யானை' },
  { id: 'peacock', label: '🦚 Peacock / மயில்' },
  { id: 'deer', label: '🦌 Deer / மான்' },
];

export const OnboardingScreen: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const { language, setLanguage, setCurrentProfile, voiceFirstMode, setVoiceFirstMode } = useAppStore();
  const [existingProfiles, setExistingProfiles] = useState<UserProfile[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('lion');
  const [classLevel, setClassLevel] = useState(10);
  const [pin, setPin] = useState('');

  useEffect(() => {
    loadExistingProfiles();
    playGreeting();
  }, [language]);

  const playGreeting = async () => {
    const greetingText =
      language === 'ta'
        ? 'வணக்கம்! வழிகாட்டி கல்வி தளத்திற்கு உங்களை வரவேற்கிறோம்.'
        : 'Welcome to Vazhi! Your rural education and career guide.';
    await voiceService.speak({ text: greetingText, language, audioKey: 'welcome_greeting' });
  };

  const loadExistingProfiles = async () => {
    try {
      const db = await getUserDb();
      const rows = await db.getAllAsync<any>(
        'SELECT id, name, avatar, class_level, language, has_pin, consent_status, school_udise FROM user_profiles'
      );
      setExistingProfiles(rows as UserProfile[]);
    } catch {
      // fresh or uninitialized
    }
  };

  const handleSelectProfile = async (profile: UserProfile) => {
    if (profile.has_pin) {
      // In production, prompt for PIN entry
    }
    await setActiveProfileId(profile.id);
    setCurrentProfile(profile);
    onComplete();
  };

  const handleCreateProfile = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter your name / உங்கள் பெயரை உள்ளிடவும்');
      return;
    }

    const newId = ulid();
    let pinH = '';
    if (pin.length === 4) {
      pinH = await hashPin(pin);
    }

    try {
      const db = await getUserDb();
      await db.runAsync(
        `INSERT INTO user_profiles (id, name, avatar, class_level, language, has_pin, consent_status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId, name.trim(), selectedAvatar, classLevel, language, pin.length === 4 ? 1 : 0, 'guest', Date.now()]
      );

      if (pinH) {
        await saveSensitiveData(newId, { studentId: newId, pinHash: pinH });
      }

      const created: UserProfile = {
        id: newId,
        name: name.trim(),
        avatar: selectedAvatar,
        class_level: classLevel,
        language: language,
        has_pin: pin.length === 4,
        consent_status: 'guest',
      };

      await setActiveProfileId(newId);
      setCurrentProfile(created);
      onComplete();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not create profile');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.brandTitle}>VAZHI • வழி</Text>
          <Text style={styles.subtitle}>Rural Education & Career Pathways</Text>
        </View>

        {/* Language Selection */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🌐 Language / மொழி</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.langButton, language === 'ta' && styles.langButtonActive]}
              onPress={() => setLanguage('ta')}
            >
              <Text style={[styles.langText, language === 'ta' && styles.langTextActive]}>தமிழ் (Tamil)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langButton, language === 'en' && styles.langButtonActive]}
              onPress={() => setLanguage('en')}
            >
              <Text style={[styles.langText, language === 'en' && styles.langTextActive]}>English</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Shared Device Profile Picker */}
        {!isCreating && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {language === 'ta' ? '👤 மாணவர் கணக்கைத் தேர்வுசெய்க' : '👤 Select Your Profile'}
            </Text>
            {existingProfiles.length === 0 ? (
              <Text style={styles.emptyNote}>
                {language === 'ta' ? 'கணக்குகள் எதுவும் இல்லை. புதியதை உருவாக்கவும்.' : 'No profiles found on this phone.'}
              </Text>
            ) : (
              existingProfiles.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={styles.profileRow}
                  onPress={() => handleSelectProfile(p)}
                >
                  <Text style={styles.profileAvatar}>
                    {p.avatar === 'lion' ? '🦁' : p.avatar === 'elephant' ? '🐘' : p.avatar === 'peacock' ? '🦚' : '🦌'}
                  </Text>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.profileName}>{p.name}</Text>
                    <Text style={styles.profileClass}>Class {p.class_level} • {p.consent_status}</Text>
                  </View>
                  <Text style={styles.arrowIcon}>➔</Text>
                </TouchableOpacity>
              ))
            )}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => setIsCreating(true)}
            >
              <Text style={styles.primaryButtonText}>
                {language === 'ta' ? '+ புதிய மாணவர் சேர்க்க' : '+ Add New Student Profile'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Create Profile Form */}
        {isCreating && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {language === 'ta' ? 'புதிய மாணவர் பதிவு' : 'Create Student Profile'}
            </Text>

            <Text style={styles.inputLabel}>Name / பெயர்</Text>
            <TextInput
              style={styles.textInput}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Anitha K."
              placeholderTextColor="#999"
            />

            <Text style={styles.inputLabel}>Choose Animal Avatar / அடையாளம்</Text>
            <View style={styles.avatarGrid}>
              {AVATARS.map((av) => (
                <TouchableOpacity
                  key={av.id}
                  style={[styles.avatarChip, selectedAvatar === av.id && styles.avatarChipActive]}
                  onPress={() => setSelectedAvatar(av.id)}
                >
                  <Text style={styles.avatarLabel}>{av.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Class / வகுப்பு: {classLevel}</Text>
            <View style={styles.row}>
              {[8, 9, 10, 11, 12].map((lvl) => (
                <TouchableOpacity
                  key={lvl}
                  style={[styles.chip, classLevel === lvl && styles.chipActive]}
                  onPress={() => setClassLevel(lvl)}
                >
                  <Text style={[styles.chipText, classLevel === lvl && styles.chipTextActive]}>{lvl}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.inputLabel}>Optional 4-Digit Lock PIN</Text>
            <TextInput
              style={styles.textInput}
              value={pin}
              onChangeText={setPin}
              placeholder="4 Digits (Optional)"
              keyboardType="numeric"
              maxLength={4}
              secureTextEntry
              placeholderTextColor="#999"
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 1, backgroundColor: '#666' }]}
                onPress={() => setIsCreating(false)}
              >
                <Text style={styles.primaryButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryButton, { flex: 2 }]}
                onPress={handleCreateProfile}
              >
                <Text style={styles.primaryButtonText}>
                  {language === 'ta' ? 'தொடங்குக ➔' : 'Start Vazhi ➔'}
                </Text>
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
  header: { alignItems: 'center', marginVertical: 20 },
  brandTitle: { fontSize: 32, fontWeight: '900', color: '#10B981', letterSpacing: 2 },
  subtitle: { fontSize: 14, color: '#94A3B8', marginTop: 4 },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#F8FAFC', marginBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
  langButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  langButtonActive: { borderColor: '#10B981', backgroundColor: '#064E3B' },
  langText: { fontSize: 15, color: '#94A3B8', fontWeight: '600' },
  langTextActive: { color: '#34D399', fontWeight: '700' },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  profileAvatar: { fontSize: 28 },
  profileName: { fontSize: 16, fontWeight: '700', color: '#F1F5F9' },
  profileClass: { fontSize: 13, color: '#94A3B8', marginTop: 2 },
  arrowIcon: { fontSize: 18, color: '#10B981', fontWeight: 'bold' },
  emptyNote: { color: '#94A3B8', fontSize: 14, fontStyle: 'italic', marginBottom: 14 },
  primaryButton: {
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#CBD5E1', marginTop: 12, marginBottom: 6 },
  textInput: {
    backgroundColor: '#0F172A',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#334155',
    fontSize: 15,
  },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  avatarChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  avatarChipActive: { borderColor: '#10B981', backgroundColor: '#064E3B' },
  avatarLabel: { color: '#F1F5F9', fontSize: 13, fontWeight: '600' },
  chip: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: { borderColor: '#10B981', backgroundColor: '#064E3B' },
  chipText: { color: '#94A3B8', fontWeight: '600' },
  chipTextActive: { color: '#34D399', fontWeight: '700' },
});
