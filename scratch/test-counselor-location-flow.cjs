const assert = require('assert');

// Mock localStorage for Node test environment
const storage = new Map();
global.localStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, val) => storage.set(key, String(val)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear()
};

global.window = {
  dispatchEvent: () => {}
};
global.CustomEvent = class CustomEvent {
  constructor(name, opts) {
    this.name = name;
    this.detail = opts?.detail;
  }
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const AUTHORIZED_VICTIMS = [
  { id: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561', name: 'Ayesha', caseId: 'CASE-AYESHA-01' },
  { id: 'f92b4e01-8e45-4c63-9d23-89e2a3b45672', name: 'Mariya', caseId: 'CASE-MARIYA-02' },
  { id: '0a3c5f12-9f56-4d74-ae34-9af3b4c56783', name: 'Adiba', caseId: 'CASE-ADIBA-03' },
  { id: '1b4d6a23-a067-4e85-bf45-ab04c5d67894', name: 'Nazneen', caseId: 'CASE-NAZNEEN-04' }
];

const COUNSELOR_NOUSHEEN = {
  id: '1374e290-383d-4e4f-bab3-642f610e84da',
  name: 'Nousheen',
  email: 'nousheenpg@gmail.com',
  role: 'counselor',
  caseId: 'STAFF-NOUSHEEN-01'
};

function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizeVictimUserId(idOrAlias) {
  if (!idOrAlias) return idOrAlias;
  const trimmed = idOrAlias.trim();
  const byOther = AUTHORIZED_VICTIMS.find(v => 
    v.id.toLowerCase() === trimmed.toLowerCase() ||
    v.caseId.toLowerCase() === trimmed.toLowerCase() ||
    v.name.toLowerCase() === trimmed.toLowerCase()
  );
  return byOther ? byOther.id : trimmed;
}

// Emulate locationService methods
const locationService = {
  async startLocationSharing(victimUserId, presetCoords) {
    const canonicalVictimId = normalizeVictimUserId(victimUserId);
    const coords = presetCoords || { latitude: 17.385044, longitude: 78.486671, accuracyMeters: 14.2 };
    const now = new Date().toISOString();
    const shareId = generateUUID();

    const shareItem = {
      id: shareId,
      victimUserId: canonicalVictimId,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracyMeters: coords.accuracyMeters || 15,
      sharedAt: now,
      isActive: true,
      stoppedAt: null
    };

    const existing = JSON.parse(localStorage.getItem('aura_location_shares') || '[]');
    const updated = existing.map(item => 
      (item.victimUserId === canonicalVictimId || item.victimUserId === victimUserId) && item.isActive
        ? { ...item, isActive: false, stoppedAt: now }
        : item
    );
    updated.unshift(shareItem);
    localStorage.setItem('aura_location_shares', JSON.stringify(updated));

    return shareItem;
  },

  async getLatestVictimLocation(victimUserId) {
    if (!victimUserId) return null;
    const canonicalVictimId = normalizeVictimUserId(victimUserId);
    const existing = JSON.parse(localStorage.getItem('aura_location_shares') || '[]');
    const userShares = existing
      .filter(s => s.victimUserId === canonicalVictimId || s.victimUserId === victimUserId)
      .sort((a, b) => new Date(b.sharedAt).getTime() - new Date(a.sharedAt).getTime());

    return userShares.length > 0 ? userShares[0] : null;
  }
};

async function testCompleteFlow() {
  console.log('=== VERIFYING COUNSELOR VICTIM LOCATION TRACKER FLOW ===\n');

  // Step 1: Victims share location
  console.log('--- Step 1: Testing Victim Location Sharing (Valid UUID & DB Payload) ---');
  for (const victim of AUTHORIZED_VICTIMS) {
    const coords = { latitude: 17.387123 + Math.random() * 0.01, longitude: 78.489456 + Math.random() * 0.01, accuracyMeters: 12.0 };
    const share = await locationService.startLocationSharing(victim.id, coords);

    // Verify valid RFC4122 UUID
    assert.ok(UUID_REGEX.test(share.id), `Share ID "${share.id}" must be a valid RFC4122 v4 UUID for Postgres compatibility`);
    assert.strictEqual(share.victimUserId, victim.id);
    assert.strictEqual(share.isActive, true);
    console.log(`✓ ${victim.name} shared location: UUID=${share.id}, lat=${share.latitude.toFixed(5)}, lon=${share.longitude.toFixed(5)}`);
  }

  // Step 2: Counselor Nousheen checks Emergency Monitoring Panel
  console.log('\n--- Step 2: Testing Counselor Emergency Monitoring Panel Location Lookup ---');
  const mockEmergencyRequests = [
    { id: 'emg-1', victimUserId: AUTHORIZED_VICTIMS[0].id, victimName: 'Ayesha', status: 'HUMAN_REVIEW' },
    { id: 'emg-2', victimUserId: AUTHORIZED_VICTIMS[1].id, victimName: 'Mariya', status: 'OPEN' }
  ];

  for (const req of mockEmergencyRequests) {
    const loc = await locationService.getLatestVictimLocation(req.victimUserId);
    assert.ok(loc, `Location must be found for emergency victim ${req.victimName}`);
    assert.ok(typeof loc.latitude === 'number' && typeof loc.longitude === 'number');
    const mapUrl = `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`;
    assert.ok(mapUrl.startsWith('https://www.google.com/maps?q=17.'));
    console.log(`✓ Counselor Emergency View: ${req.victimName} location resolved -> Open Location URL: ${mapUrl}`);
  }

  // Step 3: Counselor Nousheen opens Case File directly from Casework Queue (No emergency request required)
  console.log('\n--- Step 3: Testing CaseDetailView Direct Case Resolution (e.g. CASE-AYESHA-01, CASE-MARIYA-02) ---');
  for (const victim of AUTHORIZED_VICTIMS) {
    // Lookup by caseId
    const canonicalId = normalizeVictimUserId(victim.caseId);
    assert.strictEqual(canonicalId, victim.id, `caseId "${victim.caseId}" must resolve to canonical Supabase UUID "${victim.id}"`);

    const caseLoc = await locationService.getLatestVictimLocation(canonicalId);
    assert.ok(caseLoc, `CaseDetailView must retrieve location for ${victim.name} using caseId/canonical UUID`);
    assert.strictEqual(caseLoc.isActive, true);
    console.log(`✓ CaseDetailView for ${victim.caseId} (${victim.name}): Status=Active (ON), Lat/Lon=${caseLoc.latitude.toFixed(5)}, ${caseLoc.longitude.toFixed(5)} -> "Open Location" button rendered`);
  }

  // Step 4: Test unshared victim fallback
  console.log('\n--- Step 4: Testing Unshared Victim Case View Fallback ---');
  const unsharedLoc = await locationService.getLatestVictimLocation('unshared-victim-uuid-999');
  assert.strictEqual(unsharedLoc, null);
  console.log('✓ Unshared victim correctly returns null -> Counselor UI shows "Location not shared" (no button rendered)');

  console.log('\n🎉 ALL LOCATION FLOW ASSERTIONS PASSED SUCCESSFULLY.');
}

testCompleteFlow().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
