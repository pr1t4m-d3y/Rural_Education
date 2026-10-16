import { create } from 'zustand';

export interface UserProfile {
  id: string;
  name: string;
  avatar: string; // 'lion' | 'elephant' | 'peacock' | 'deer'
  class_level: number;
  language: string;
  has_pin: boolean;
  consent_status: 'none' | 'guest' | 'pending' | 'verified';
  school_udise?: string;
}

interface AppState {
  currentProfile: UserProfile | null;
  language: string;
  voiceFirstMode: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  activeCareerId: string | null;

  setCurrentProfile: (profile: UserProfile | null) => void;
  setLanguage: (lang: string) => void;
  setVoiceFirstMode: (enabled: boolean) => void;
  setIsOnline: (online: boolean) => void;
  setPendingSyncCount: (count: number) => void;
  setActiveCareerId: (id: string | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  currentProfile: null,
  language: 'ta', // Default Tamil demo
  voiceFirstMode: true,
  isOnline: false,
  pendingSyncCount: 0,
  activeCareerId: null,

  setCurrentProfile: (profile) => set({ currentProfile: profile }),
  setLanguage: (language) => set({ language }),
  setVoiceFirstMode: (voiceFirstMode) => set({ voiceFirstMode }),
  setIsOnline: (isOnline) => set({ isOnline }),
  setPendingSyncCount: (pendingSyncCount) => set({ pendingSyncCount }),
  setActiveCareerId: (activeCareerId) => set({ activeCareerId }),
}));
