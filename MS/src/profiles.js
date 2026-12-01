import { calculateProfile } from './calendar.js';

const prefix = 'sajuon.profile.v1.';
const idPattern = /^[0-9a-f]{32}$/;

export function newProfileId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function loadOwnProfile() {
  try {
    const entry = JSON.parse(localStorage.getItem(prefix + 'self'));
    if (entry) {
      calculateProfile(entry.birth);
      return entry.birth;
    }
  } catch {
    // The configured default remains available if storage is blocked or invalid.
  }
  return null;
}

export function loadProfiles() {
  const profiles = new Map();
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (!idPattern.test(id)) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key));
        if (typeof entry?.name !== 'string' || !entry.name.trim() || entry.name.length > 30) continue;
        calculateProfile(entry.birth);
        profiles.set(id, { ...entry, stored: true });
      } catch {
        // Skip invalid entries so valid profiles remain accessible.
      }
    }
  } catch {
    // Browsers may disable storage for local files or private windows.
  }
  return profiles;
}

export function storeProfile(id, entry) {
  try {
    localStorage.setItem(prefix + id, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}

export function removeProfile(id) {
  try {
    localStorage.removeItem(prefix + id);
    return true;
  } catch {
    return false;
  }
}
