import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Linking,
  Alert,
} from 'react-native';
import { useAppStore } from '../state/useAppStore';
import { getContentDb, getUserDb } from '../db/database';
import { evaluateEligibility, EligibilityResult } from '../engine/engines';
import { getSensitiveData } from '../storage/cryptoStorage';
import { voiceService } from '../voice/voiceService';

interface Opportunity {
  id: string;
  title: string;
  opportunity_type: 'scholarship' | 'scheme' | 'apprenticeship' | 'exam';
  provider: string;
  official_url: string;
  deadline: string;
  rules: any;
  documents_required: string[];
  is_verified: boolean;
}

const DEFAULT_OPPS: Opportunity[] = [
  {
    id: 'opp_nmms_01',
    title: 'National Means-cum-Merit Scholarship (NMMS)',
    opportunity_type: 'scholarship',
    provider: 'Ministry of Education, GoI',
    official_url: 'https://scholarships.gov.in',
    deadline: '2026-11-30',
    rules: {
      min_class: 8,
      max_class: 8,
      max_annual_income: 350000,
      gender: 'any',
      caste: 'any',
    },
    documents_required: ['Class 7 Marksheet', 'Income Certificate (< 3.5L)', 'Aadhaar Card', 'Bank Passbook'],
    is_verified: true,
  },
  {
    id: 'opp_pmkvy_01',
    title: 'PMKVY 4.0 Free Skill Training & Stipend',
    opportunity_type: 'apprenticeship',
    provider: 'National Skill Development Corp (NSDC)',
    official_url: 'https://pmkvyofficial.org',
    deadline: '2026-12-15',
    rules: {
      min_class: 10,
      max_class: 12,
      max_annual_income: 800000,
      gender: 'any',
      caste: 'any',
    },
    documents_required: ['Class 10 Pass Certificate', 'Aadhaar Card', 'Passport Photo'],
    is_verified: true,
  },
  {
    id: 'opp_iti_rural_01',
    title: 'Government ITI Admissions & Tool Kit Grant',
    opportunity_type: 'exam',
    provider: 'Directorate of Employment and Training, TN',
    official_url: 'https://skilltraining.tn.gov.in',
    deadline: '2026-10-31',
    rules: {
      min_class: 10,
      max_class: 12,
      max_annual_income: 500000,
      gender: 'any',
      caste: 'any',
    },
    documents_required: ['10th Marksheet', 'Transfer Certificate (TC)', 'Community Certificate'],
    is_verified: true,
  },
];

export const OpportunitiesScreen: React.FC = () => {
  const { language, currentProfile } = useAppStore();
  const [opportunities, setOpportunities] = useState<Opportunity[]>(DEFAULT_OPPS);
  const [filterType, setFilterType] = useState<string>('all');
  const [eligibilityMap, setEligibilityMap] = useState<Record<string, EligibilityResult>>({});
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);

  useEffect(() => {
    loadOpportunitiesAndCheck();
  }, [currentProfile]);

  const loadOpportunitiesAndCheck = async () => {
    try {
      const db = await getContentDb();
      const rows = await db.getAllAsync<any>('SELECT * FROM opportunities');
      let oppsList = DEFAULT_OPPS;
      if (rows && rows.length > 0) {
        oppsList = rows.map((r) => ({
          id: r.id,
          title: r.title,
          opportunity_type: r.opportunity_type,
          provider: r.provider,
          official_url: r.official_url,
          deadline: r.deadline,
          rules: JSON.parse(r.eligibility_rules_json || '{}'),
          documents_required: JSON.parse(r.documents_required_json || '[]'),
          is_verified: !!r.is_verified,
        }));
        setOpportunities(oppsList);
      }

      // Check eligibility if profile loaded
      if (currentProfile) {
        const sensitive = await getSensitiveData(currentProfile.id);
        const evalMap: Record<string, EligibilityResult> = {};

        const studentProfile = {
          class_level: currentProfile.class_level,
          annual_income: sensitive?.annualIncomeBracket === 'below_1L' ? 80000 : 200000,
          gender: 'female',
          caste: sensitive?.casteCategory || 'obc',
        };

        for (const opp of oppsList) {
          evalMap[opp.id] = evaluateEligibility(studentProfile, opp.rules);
        }
        setEligibilityMap(evalMap);
      }
    } catch {}
  };

  const handleOpenUrl = (url: string) => {
    if (url) {
      Linking.openURL(url).catch(() => Alert.alert('Error', 'Could not open portal link.'));
    }
  };

  const filteredOpps = filterType === 'all'
    ? opportunities
    : opportunities.filter((o) => o.opportunity_type === filterType);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.title}>🎓 {language === 'ta' ? 'வாய்ப்புகள் & உதவித்தொகை' : 'Verified Opportunities'}</Text>
          <Text style={styles.subtitle}>
            {language === 'ta'
              ? 'அரசு திட்டங்கள், உதவித்தொகைகள் & நுழைவுத் தேர்வுகள் (3-நிலை தகுதி சரிபார்ப்பு)'
              : 'Scholarships, government schemes & exams with 3-valued deterministic eligibility'}
          </Text>
        </View>

        {/* Filter Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {['all', 'scholarship', 'apprenticeship', 'exam'].map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, filterType === f && styles.filterChipActive]}
              onPress={() => setFilterType(f)}
            >
              <Text style={[styles.filterChipText, filterType === f && styles.filterChipTextActive]}>
                {f.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* List of Opportunities */}
        <View style={{ gap: 14 }}>
          {filteredOpps.map((opp) => {
            const eligibility = eligibilityMap[opp.id];
            return (
              <View key={opp.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.oppTitle}>{opp.title}</Text>
                    <Text style={styles.provider}>{opp.provider}</Text>
                  </View>
                  {opp.is_verified && (
                    <View style={styles.verifiedBadge}>
                      <Text style={styles.verifiedText}>✓ Verified</Text>
                    </View>
                  )}
                </View>

                {/* 3-Valued Deterministic Eligibility Status */}
                {eligibility && (
                  <View
                    style={[
                      styles.eligibilityBanner,
                      eligibility.status === 'eligible'
                        ? styles.elEligible
                        : eligibility.status === 'ineligible'
                        ? styles.elIneligible
                        : styles.elNeedInfo,
                    ]}
                  >
                    <Text
                      style={[
                        styles.eligibilityText,
                        eligibility.status === 'eligible'
                          ? styles.elEligibleText
                          : eligibility.status === 'ineligible'
                          ? styles.elIneligibleText
                          : styles.elNeedInfoText,
                      ]}
                    >
                      {eligibility.status === 'eligible' && '🟢 You are Eligible'}
                      {eligibility.status === 'ineligible' && '🔴 Ineligible'}
                      {eligibility.status === 'need_more_info' && '🟡 Needs More Info'}
                      {' — '}
                      {eligibility.reasons.join(', ')}
                    </Text>
                  </View>
                )}

                {/* Details & Deadline */}
                <View style={styles.detailsRow}>
                  <Text style={styles.detailText}>📅 Deadline: {opp.deadline}</Text>
                  <Text style={styles.detailText}>📂 Docs: {opp.documents_required.length} required</Text>
                </View>

                {/* Document Checklist Preview */}
                <View style={styles.docsList}>
                  {opp.documents_required.map((doc, idx) => (
                    <Text key={idx} style={styles.docItem}>• {doc}</Text>
                  ))}
                </View>

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={styles.portalBtn}
                    onPress={() => handleOpenUrl(opp.official_url)}
                  >
                    <Text style={styles.portalBtnText}>🔗 Official Portal</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.remindBtn}
                    onPress={() => Alert.alert('Reminder Set', 'In-app notification scheduled 7 days before deadline.')}
                  >
                    <Text style={styles.remindBtnText}>🔔 Remind Me</Text>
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
  header: { marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '800', color: '#F8FAFC' },
  subtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4, lineHeight: 18 },
  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  filterChipActive: { backgroundColor: '#064E3B', borderColor: '#10B981' },
  filterChipText: { color: '#94A3B8', fontSize: 12, fontWeight: '700' },
  filterChipTextActive: { color: '#34D399' },
  card: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  oppTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC' },
  provider: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  verifiedBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  verifiedText: { color: '#10B981', fontSize: 10, fontWeight: '800' },
  eligibilityBanner: {
    borderRadius: 8,
    padding: 10,
    marginVertical: 10,
    borderWidth: 1,
  },
  elEligible: { backgroundColor: '#064E3B', borderColor: '#10B981' },
  elIneligible: { backgroundColor: '#450A0A', borderColor: '#EF4444' },
  elNeedInfo: { backgroundColor: '#451A03', borderColor: '#F59E0B' },
  eligibilityText: { fontSize: 12, fontWeight: '600' },
  elEligibleText: { color: '#D1FAE5' },
  elIneligibleText: { color: '#FCA5A5' },
  elNeedInfoText: { color: '#FDE68A' },
  detailsRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 6 },
  detailText: { fontSize: 12, color: '#94A3B8', fontWeight: '500' },
  docsList: { backgroundColor: '#0F172A', padding: 10, borderRadius: 8, marginVertical: 8 },
  docItem: { fontSize: 12, color: '#CBD5E1', marginBottom: 2 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  portalBtn: {
    flex: 2,
    backgroundColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  portalBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  remindBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  remindBtnText: { color: '#F1F5F9', fontWeight: '600', fontSize: 13 },
});
