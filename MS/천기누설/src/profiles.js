const legacyKeyPattern = /^sajuon\.profile\.v1\.(self|[0-9a-f]{32})$/;

export function newProfileId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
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
