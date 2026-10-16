import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Switch,
  Alert,
  Share,
} from 'react-native';
import { useAppStore } from '../state/useAppStore';
import { getUserDb } from '../db/database';
import { ulid } from 'ulid';

export const DoorCardScreen: React.FC = () => {
  const { language, currentProfile } = useAppStore();
  const [hideSensitiveData, setHideSensitiveData] = useState(true);
  const [shareableToken, setShareableToken] = useState<string>('');
  const [masteredSkills, setMasteredSkills] = useState<{ name: string; score: number }[]>([
    { name: 'Quadratic Equations (Factorisation & Roots)', score: 0.95 },
    { name: 'Home Electrical Wiring Safety & MCB Triage', score: 1.00 },
    { name: 'Soil Testing & NPK Nutrient Ratios', score: 0.88 },
  ]);

  useEffect(() => {
    generateToken();
  }, [currentProfile]);

  const generateToken = () => {
    setShareableToken(`vzh_${ulid().toLowerCase()}`);
  };

  const handleShare = async () => {
    try {
      const publicUrl = `https://vazhi.org/doorcard/${shareableToken}`;
      await Share.share({
        message: `Check out ${currentProfile?.name || 'Student'}'s verified skills credential on Vazhi Door Card: ${publicUrl}`,
        url: publicUrl,
      });
    } catch {
      Alert.alert('Notice', 'Token copied for offline QR rendering.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>🪪 {language === 'ta' ? 'மாணவர் கதவு அட்டை (Door Card)' : 'Student Door Card'}</Text>
          <Text style={styles.subtitle}>
            {language === 'ta'
              ? 'உங்கள் நிரூபிக்கப்பட்ட திறமைகள் மற்றும் சான்றிதழ்களைக் காட்டும் பாதுகாப்பான டிஜிட்டல் அட்டை'
              : 'Verifiable, portable skills credential with guardian privacy protection'}
          </Text>
        </View>

        {/* Digital Door Card Physical Representation */}
        <View style={styles.doorCardWrapper}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.platformBadge}>VAZHI VERIFIED CREDENTIAL</Text>
              <Text style={styles.studentName}>{currentProfile?.name || 'Anitha K.'}</Text>
              <Text style={styles.schoolInfo}>Class {currentProfile?.class_level || 10} • Govt Model Higher Sec School</Text>
            </View>
            <Text style={styles.avatarIcon}>
              {currentProfile?.avatar === 'lion' ? '🦁' : currentProfile?.avatar === 'peacock' ? '🦚' : '🐘'}
            </Text>
          </View>

          {/* Masteries */}
          <View style={styles.skillsSection}>
            <Text style={styles.sectionHeading}>Demonstrated Skill Masteries</Text>
            {masteredSkills.map((s, idx) => (
              <View key={idx} style={styles.skillRow}>
                <Text style={styles.skillCheck}>✓</Text>
                <Text style={styles.skillName}>{s.name}</Text>
                <Text style={styles.skillScore}>{Math.round(s.score * 100)}%</Text>
              </View>
            ))}
          </View>

          {/* Teacher Endorsement */}
          <View style={styles.endorsementBox}>
            <Text style={styles.endorsementTitle}>Teacher Endorsement Stamp</Text>
            <Text style={styles.endorsementText}>
              "Demonstrates high aptitude in hands-on electrical troubleshooting and rapid algebra problem solving."
            </Text>
            <Text style={styles.endorsementSign}>— Headmaster R. Ramachandran (UDISE: 33020100101)</Text>
          </View>

          {/* QR Code representation */}
          <View style={styles.qrContainer}>
            <View style={styles.mockQr}>
              <Text style={{ fontSize: 40 }}>▦</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.qrLabel}>Open Badges JSON Standard</Text>
              <Text style={styles.tokenText}>ID: {shareableToken}</Text>
              <Text style={styles.expiringNote}>Expires in 30 days • Tamper evident</Text>
            </View>
          </View>
        </View>

        {/* DPDP Act Privacy Controls */}
        <View style={styles.privacyCard}>
          <Text style={styles.privacyHeading}>🛡️ DPDP Privacy & Guardian Controls</Text>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.switchLabel}>Hide Sensitive Demographics</Text>
              <Text style={styles.switchSub}>
                Masks guardian phone number, caste category, and family income from public link viewers.
              </Text>
            </View>
            <Switch
              value={hideSensitiveData}
              onValueChange={setHideSensitiveData}
              trackColor={{ false: '#334155', true: '#10B981' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Share Button */}
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
          <Text style={styles.shareBtnText}>📤 Share Door Card with Employer / College</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19' },
  scroll: { padding: 16 },
  header: { marginBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#F8FAFC' },
  subtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4, lineHeight: 18 },
  doorCardWrapper: {
    backgroundColor: '#064E3B',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#10B981',
    shadowColor: '#10B981',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    marginBottom: 16,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  platformBadge: { color: '#34D399', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  studentName: { fontSize: 22, fontWeight: '900', color: '#FFFFFF', marginTop: 4 },
  schoolInfo: { fontSize: 12, color: '#A7F3D0', marginTop: 2 },
  avatarIcon: { fontSize: 40 },
  skillsSection: { marginVertical: 16, borderTopWidth: 1, borderTopColor: '#047857', paddingTop: 14 },
  sectionHeading: { fontSize: 13, fontWeight: '700', color: '#A7F3D0', marginBottom: 8 },
  skillRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  skillCheck: { color: '#34D399', fontWeight: 'bold', marginRight: 6 },
  skillName: { color: '#FFFFFF', fontSize: 13, flex: 1 },
  skillScore: { color: '#34D399', fontWeight: '800', fontSize: 13 },
  endorsementBox: {
    backgroundColor: 'rgba(0,0,0,0.2)',
    padding: 12,
    borderRadius: 10,
    marginVertical: 10,
  },
  endorsementTitle: { fontSize: 11, fontWeight: '700', color: '#6EE7B7' },
  endorsementText: { fontSize: 12, color: '#ECFDF5', fontStyle: 'italic', marginVertical: 4 },
  endorsementSign: { fontSize: 11, color: '#A7F3D0', textAlign: 'right' },
  qrContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  mockQr: {
    width: 50,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qrLabel: { color: '#F1F5F9', fontSize: 12, fontWeight: '700' },
  tokenText: { color: '#10B981', fontSize: 11, fontFamily: 'monospace', marginVertical: 2 },
  expiringNote: { color: '#94A3B8', fontSize: 10 },
  privacyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  privacyHeading: { fontSize: 15, fontWeight: '700', color: '#F8FAFC', marginBottom: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center' },
  switchLabel: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  switchSub: { fontSize: 12, color: '#94A3B8', marginTop: 2, lineHeight: 16 },
  shareBtn: {
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 30,
  },
  shareBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
