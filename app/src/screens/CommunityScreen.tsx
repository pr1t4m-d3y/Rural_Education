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

interface CommunityModule {
  id: string;
  title: string;
  author: string;
  role: 'Teacher' | 'Peer Tutor';
  concept: string;
  language: string;
  size_mb: number;
  duration_mins: number;
  price_inr: number;
  has_sponsor_seats: boolean;
  rating: number;
}

const SAMPLE_MODULES: CommunityModule[] = [
  {
    id: 'mod_001',
    title: 'Factorisation Shortcuts & Middle Term Trick',
    author: 'Meenakshi Sundaram (Govt High School)',
    role: 'Teacher',
    concept: 'Quadratic Equations',
    language: 'Tamil',
    size_mb: 1.8,
    duration_mins: 4,
    price_inr: 0,
    has_sponsor_seats: true,
    rating: 4.9,
  },
  {
    id: 'mod_002',
    title: 'Electrician Switch Board Wiring Safety 101',
    author: 'Karthik R. (ITI Electrician)',
    role: 'Peer Tutor',
    concept: 'Home Electricals',
    language: 'Tamil',
    size_mb: 2.3,
    duration_mins: 5,
    price_inr: 20,
    has_sponsor_seats: true,
    rating: 4.8,
  },
  {
    id: 'mod_003',
    title: 'How to Crack NMMS Scholarship Exam in 30 Days',
    author: 'Senthil Kumar (Block Resource Teacher)',
    role: 'Teacher',
    concept: 'Exam Strategy',
    language: 'Tamil',
    size_mb: 3.1,
    duration_mins: 7,
    price_inr: 0,
    has_sponsor_seats: false,
    rating: 5.0,
  },
];

export const CommunityScreen: React.FC = () => {
  const { language } = useAppStore();
  const [downloadedIds, setDownloadedIds] = useState<string[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);

  const handlePreviewAudio = async (mod: CommunityModule) => {
    if (playingId === mod.id) {
      await voiceService.stopSound();
      setPlayingId(null);
      return;
    }
    setPlayingId(mod.id);
    const previewText = `Playing 30 second preview for ${mod.title} by ${mod.author}.`;
    await voiceService.speak({ text: previewText, language });
    setTimeout(() => setPlayingId(null), 5000);
  };

  const handleDownload = (mod: CommunityModule) => {
    Alert.alert(
      'Download Lesson Audio',
      `This will download ${mod.size_mb} MB of compressed audio for offline listening. Proceed on mobile data?`,
      [
        {
          text: 'Download',
          onPress: () => {
            setDownloadedIds([...downloadedIds, mod.id]);
            Alert.alert('Downloaded', `${mod.title} is now available offline!`);
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const handleClaimSponsorSeat = (mod: CommunityModule) => {
    Alert.alert(
      'NGO Sponsor Seat Claimed!',
      `Thanks to our partner CSR Fund, this module has been unlocked for you at ₹0 with full peer doubt access.`
    );
    setDownloadedIds([...downloadedIds, mod.id]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>👥 {language === 'ta' ? 'சமூக வகுப்புகள்' : 'Community Classes'}</Text>
          <Text style={styles.subtitle}>
            {language === 'ta'
              ? 'கிராமிய ஆசிரியர்கள் மற்றும் சக மாணவர்களால் உருவாக்கப்பட்ட ஆடியோ பாடங்கள்'
              : 'Audio-first micro-lessons by verified teachers and peer tutors'}
          </Text>
        </View>

        <View style={{ gap: 14 }}>
          {SAMPLE_MODULES.map((mod) => {
            const isDownloaded = downloadedIds.includes(mod.id);
            const isPlaying = playingId === mod.id;

            return (
              <View key={mod.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modTitle}>{mod.title}</Text>
                    <Text style={styles.author}>
                      {mod.author} • <Text style={styles.roleTag}>{mod.role}</Text>
                    </Text>
                  </View>
                  <View style={styles.pricePill}>
                    <Text style={styles.priceText}>
                      {mod.price_inr === 0 ? 'FREE' : `₹${mod.price_inr}`}
                    </Text>
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>⏱️ {mod.duration_mins} mins</Text>
                  <Text style={styles.metaText}>📦 {mod.size_mb} MB</Text>
                  <Text style={styles.metaText}>⭐ {mod.rating}</Text>
                </View>

                {/* Sponsor Seat Notice */}
                {mod.price_inr > 0 && mod.has_sponsor_seats && (
                  <View style={styles.sponsorBanner}>
                    <Text style={styles.sponsorText}>
                      🎁 NGO Sponsored Seats Available (100% Free for Eligible Students)
                    </Text>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.previewBtn, isPlaying && styles.previewBtnActive]}
                    onPress={() => handlePreviewAudio(mod)}
                  >
                    <Text style={styles.previewText}>{isPlaying ? '⏹ Stop' : '▶ 30s Sample'}</Text>
                  </TouchableOpacity>

                  {mod.price_inr > 0 && mod.has_sponsor_seats && !isDownloaded && (
                    <TouchableOpacity
                      style={styles.sponsorBtn}
                      onPress={() => handleClaimSponsorSeat(mod)}
                    >
                      <Text style={styles.sponsorBtnText}>Claim Seat</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.downloadBtn, isDownloaded && styles.downloadBtnActive]}
                    onPress={() => handleDownload(mod)}
                    disabled={isDownloaded}
                  >
                    <Text style={styles.downloadText}>
                      {isDownloaded ? '✓ Offline Ready' : `⬇ Download (${mod.size_mb}MB)`}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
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
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  modTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC' },
  author: { fontSize: 12, color: '#94A3B8', marginTop: 3 },
  roleTag: { color: '#38BDF8', fontWeight: '700' },
  pricePill: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  priceText: { color: '#34D399', fontSize: 11, fontWeight: '800' },
  metaRow: { flexDirection: 'row', gap: 14, marginVertical: 10 },
  metaText: { fontSize: 12, color: '#94A3B8', fontWeight: '500' },
  sponsorBanner: {
    backgroundColor: '#1E1B4B',
    padding: 8,
    borderRadius: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#6366F1',
  },
  sponsorText: { fontSize: 11, color: '#C7D2FE', fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  previewBtn: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  previewBtnActive: { borderColor: '#EF4444' },
  previewText: { color: '#F1F5F9', fontSize: 12, fontWeight: '700' },
  sponsorBtn: {
    backgroundColor: '#4F46E5',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  sponsorBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  downloadBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  downloadBtnActive: { backgroundColor: '#334155' },
  downloadText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
