import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

// Interface for sensitive student profile fields protected under DPDP Act
export interface SensitiveStudentData {
  studentId: string;
  guardianPhone?: string;
  guardianName?: string;
  annualIncomeBracket?: 'below_1L' | '1L_2.5L' | '2.5L_8L' | 'above_8L';
  casteCategory?: 'general' | 'obc' | 'sc' | 'st' | 'minority';
  disabilityStatus?: boolean;
  schoolUdise?: string;
  pinHash?: string;
}

const SENSITIVE_PREFIX = 'vazhi_sec_profile_';
const ACTIVE_PROFILE_KEY = 'vazhi_active_profile_id';
const DEVICE_SALT_KEY = 'vazhi_device_salt';

// Generates or retrieves a device-unique salt for deterministic key derivation
export async function getDeviceSalt(): Promise<string> {
  let salt = await SecureStore.getItemAsync(DEVICE_SALT_KEY);
  if (!salt) {
    const randomBytes = await Crypto.getRandomBytesAsync(16);
    salt = Array.from(randomBytes).map(b => b.toString(16).padStart(2, '0')).join('');
    await SecureStore.setItemAsync(DEVICE_SALT_KEY, salt);
  }
  return salt;
}

// Store sensitive profile data securely in Hardware Keystore / SecureStore
export async function saveSensitiveData(studentId: string, data: SensitiveStudentData): Promise<void> {
  const jsonStr = JSON.stringify(data);
  await SecureStore.setItemAsync(`${SENSITIVE_PREFIX}${studentId}`, jsonStr, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

// Retrieve sensitive profile data
export async function getSensitiveData(studentId: string): Promise<SensitiveStudentData | null> {
  const jsonStr = await SecureStore.getItemAsync(`${SENSITIVE_PREFIX}${studentId}`);
  if (!jsonStr) return null;
  try {
    return JSON.parse(jsonStr) as SensitiveStudentData;
  } catch {
    return null;
  }
}

// Set active profile ID in session
export async function setActiveProfileId(profileId: string): Promise<void> {
  await SecureStore.setItemAsync(ACTIVE_PROFILE_KEY, profileId);
}

// Get active profile ID
export async function getActiveProfileId(): Promise<string | null> {
  return await SecureStore.getItemAsync(ACTIVE_PROFILE_KEY);
}

// Hash 4-digit PIN with SHA-256 and salt
export async function hashPin(pin: string): Promise<string> {
  const salt = await getDeviceSalt();
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`
  );
  return digest;
}

// Verify 4-digit PIN against stored hash
export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  const inputHash = await hashPin(pin);
  return inputHash === storedHash;
}
