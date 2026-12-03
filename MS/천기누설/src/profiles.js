import { calculateProfile } from './calendar.js';

const ownKey = 'sajuon.own-profile.v2';
const legacyKeyPattern = /^sajuon\.profile\.v1\.(self|[0-9a-f]{32})$/;

export function newProfileId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function loadOwnProfile() {
  try {
    const birth = JSON.parse(localStorage.getItem(ownKey));
    if (!birth) return null;
    calculateProfile(birth);
    return birth;
  } catch {
    return null;
  }
}

export function saveOwnProfile({ year, month, day, hour, minute, gender, calendar, leap }) {
  try {
    localStorage.setItem(ownKey, JSON.stringify({ year, month, day, hour, minute, gender, calendar, leap }));
    return true;
  } catch {
    return false;
  }
}

export function clearOwnProfile() {
  try {
    localStorage.removeItem(ownKey);
    return true;
  } catch {
    return false;
  }
}

function legacyKeys(storage) {
  return Object.keys(storage).filter((key) => legacyKeyPattern.test(key));
}

export function hasLegacyProfiles() {
  try {
    return legacyKeys(localStorage).length > 0;
  } catch {
    return false;
  }
}

export function clearLegacyProfiles() {
  try {
    const storage = localStorage;
    for (const key of legacyKeys(storage)) storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
