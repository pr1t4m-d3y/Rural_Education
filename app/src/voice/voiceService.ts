import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import axios from 'axios';

export interface TTSOptions {
  text: string;
  language: string; // 'ta' | 'en' | etc.
  audioKey?: string; // Pre-generated pack audio key if available
  backendUrl?: string;
}

export interface STTResult {
  transcript: string;
  confidence: number;
  isFuzzyMatched?: boolean;
}

class VoiceService {
  private sound: Audio.Sound | null = null;
  private recording: Audio.Recording | null = null;
  private isRecording = false;

  constructor() {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    }).catch(() => {});
  }

  // Tiered TTS Output:
  // Layer 1: Check pre-packaged / downloaded local Opus audio
  // Layer 2: Online voice proxy (/v1/voice/tts)
  // Layer 3: Visual highlight fallback
  public async speak(options: TTSOptions): Promise<boolean> {
    try {
      await this.stopSound();

      // Layer 1: Local pack audio
      if (options.audioKey) {
        const localPath = `${FileSystem.documentDirectory}content/audio/${options.language}/${options.audioKey}.opus`;
        const fileInfo = await FileSystem.getInfoAsync(localPath);
        if (fileInfo.exists) {
          const { sound } = await Audio.Sound.createAsync({ uri: localPath });
          this.sound = sound;
          await sound.playAsync();
          return true;
        }
      }

      // Layer 2: Online Voice Proxy
      const backendUrl = options.backendUrl || 'http://localhost:8000';
      try {
        const response = await axios.post(
          `${backendUrl}/v1/voice/tts`,
          {
            text: options.text,
            language: options.language,
            voice_gender: 'female',
          },
          { timeout: 5000 }
        );

        if (response.data && response.data.audio_base64) {
          const tempUri = `${FileSystem.cacheDirectory}tts_temp_${Date.now()}.opus`;
          await FileSystem.writeAsStringAsync(tempUri, response.data.audio_base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const { sound } = await Audio.Sound.createAsync({ uri: tempUri });
          this.sound = sound;
          await sound.playAsync();
          return true;
        }
      } catch {
        // Online proxy failed or offline
      }

      // Layer 3: Fallback (visual indicator or silent pass)
      return false;
    } catch {
      return false;
    }
  }

  public async stopSound(): Promise<void> {
    if (this.sound) {
      try {
        await this.sound.stopAsync();
        await this.sound.unloadAsync();
      } catch {}
      this.sound = null;
    }
  }

  // Tiered Voice Input (STT)
  public async startRecording(): Promise<boolean> {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) return false;

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.LOW_QUALITY // Opus / AAC low bitrate for rural 2G/3G
      );
      this.recording = recording;
      this.isRecording = true;
      return true;
    } catch {
      return false;
    }
  }

  public async stopRecordingAndTranscribe(
    language: string,
    expectedKeywords: string[] = [],
    backendUrl: string = 'http://localhost:8000'
  ): Promise<STTResult | null> {
    if (!this.recording || !this.isRecording) return null;

    try {
      this.isRecording = false;
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      this.recording = null;

      if (!uri) return null;

      // Read audio as base64
      const base64Audio = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Send to voice proxy
      try {
        const response = await axios.post(
          `${backendUrl}/v1/voice/stt`,
          {
            audio_base64: base64Audio,
            language: language,
          },
          { timeout: 7000 }
        );

        const transcript = response.data?.transcript || '';
        
        // Constrained synonym fuzzy-matching if expected keywords provided
        if (expectedKeywords.length > 0 && transcript) {
          const lower = transcript.toLowerCase();
          for (const kw of expectedKeywords) {
            if (lower.includes(kw.toLowerCase())) {
              return { transcript: kw, confidence: 0.95, isFuzzyMatched: true };
            }
          }
        }

        return {
          transcript: transcript,
          confidence: response.data?.confidence || 0.85,
        };
      } catch {
        // Offline or proxy unreachable
        return null;
      }
    } catch {
      return null;
    }
  }

  public isCurrentlyRecording(): boolean {
    return this.isRecording;
  }
}

export const voiceService = new VoiceService();
