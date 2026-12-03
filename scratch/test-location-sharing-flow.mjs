const BASE_URL = 'http://127.0.0.1:3000';

const NOUSHEEN_ID = '1374e290-383d-4e4f-bab3-642f610e84da';
const AYESHA_ID = 'e81a3d90-7d34-4b52-9c12-78d1f2a34561';
const UNASSIGNED_VICTIM_ID = 'f92b4e01-8e45-5c63-0d23-89e2g3b45672';

async function runLocationTest() {
  console.log('====================================================');
  console.log('🧪 REAL LOCATION SHARING WORKFLOW TEST');
  console.log('====================================================\n');

  // STEP 1: Victim Ayesha Starts Location Sharing
  console.log('--- STEP 1: Victim Ayesha Starts Location Sharing ---');
  const shareId = `loc-share-${Date.now()}`;
  const startPayload = {
    id: shareId,
    victimUserId: AYESHA_ID,
    victimName: 'Ayesha',
    latitude: 28.6139,
    longitude: 77.2090,
    accuracyMeters: 12,
    sharedAt: new Date().toISOString(),
    isActive: true
  };

  const postRes = await fetch(`${BASE_URL}/api/location-shares`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(startPayload)
  });
  const postData = await postRes.json();
  console.log('✓ Started Location Sharing:', {
    id: postData.data.id,
    victimUserId: postData.data.victimUserId,
    latitude: postData.data.latitude,
    longitude: postData.data.longitude,
    isActive: postData.data.isActive
  });

  if (!postData.data.isActive) {
    throw new Error('FAIL: Share should have isActive: true');
  }

  // STEP 2: Counselor Nousheen checks dedicated Location Sharing queue
  console.log('\n--- STEP 2: Counselor Nousheen Queries Location Sharing Queue ---');
  const counselorRes = await fetch(`${BASE_URL}/api/location-shares?counselorId=${encodeURIComponent(NOUSHEEN_ID)}`);
  const counselorData = await counselorRes.json();
  console.log(`Total shares found for Nousheen: ${counselorData.data.length}`);

  const activeShares = counselorData.data.filter(s => s.isActive);
  console.log(`Active shares count (Sidebar Badge): ${activeShares.length}`);

  const ayeshaShare = counselorData.data.find(s => s.id === shareId || s.victimUserId === AYESHA_ID);
  console.log('Ayesha Share in Counselor Queue:', ayeshaShare ? {
    id: ayeshaShare.id,
    victimUserId: ayeshaShare.victimUserId,
    coords: `${ayeshaShare.latitude}, ${ayeshaShare.longitude}`,
    accuracy: `±${ayeshaShare.accuracyMeters || ayeshaShare.accuracy_meters}m`,
    isActive: ayeshaShare.isActive,
    statusDisplay: ayeshaShare.isActive ? '🟢 Active Location Sharing' : '⚪ Location Sharing Stopped'
  } : 'NOT FOUND');

  if (!ayeshaShare || !ayeshaShare.isActive) {
    throw new Error('FAIL: Ayesha active location share missing in counselor queue');
  }
  if (activeShares.length < 1) {
    throw new Error('FAIL: Active share count for badge should be at least 1');
  }

  // STEP 3: Unassigned victim location test
  console.log('\n--- STEP 3: Unassigned Victim Isolation Test ---');
  const unassignedShareId = `loc-unassigned-${Date.now()}`;
  await fetch(`${BASE_URL}/api/location-shares`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: unassignedShareId,
      victimUserId: UNASSIGNED_VICTIM_ID,
      victimName: 'Unassigned Victim',
      latitude: 19.0760,
      longitude: 72.8777,
      accuracyMeters: 20,
      sharedAt: new Date().toISOString(),
      isActive: true
    })
  });

  const counselorRes2 = await fetch(`${BASE_URL}/api/location-shares?counselorId=${encodeURIComponent(NOUSHEEN_ID)}`);
  const counselorData2 = await counselorRes2.json();
  const leakedShare = counselorData2.data.find(s => s.victimUserId === UNASSIGNED_VICTIM_ID || s.id === unassignedShareId);

  console.log('Unassigned victim visible to Nousheen:', Boolean(leakedShare));
  if (leakedShare) {
    throw new Error('FAIL: Unassigned victim location was leaked to unauthorized counselor');
  }
  console.log('✓ Access control verified: Unassigned victim is strictly hidden.');

  // STEP 4: Victim Ayesha Stops Location Sharing
  console.log('\n--- STEP 4: Victim Ayesha Stops Location Sharing ---');
  const actualShareId = postData.data.id;
  const stopRes = await fetch(`${BASE_URL}/api/location-shares/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      victimUserId: AYESHA_ID,
      shareId: actualShareId
    })
  });
  const stopData = await stopRes.json();
  console.log('✓ Stop response:', stopData);

  // STEP 5: Counselor Nousheen checks updated state
  console.log('\n--- STEP 5: Counselor Re-checks Queue (Active Badge Decrement) ---');
  const counselorRes3 = await fetch(`${BASE_URL}/api/location-shares?counselorId=${encodeURIComponent(NOUSHEEN_ID)}`);
  const counselorData3 = await counselorRes3.json();
  const refreshedAyeshaShare = counselorData3.data.find(s => s.id === actualShareId || s.victimUserId === AYESHA_ID);
  const refreshedActiveCount = counselorData3.data.filter(s => s.isActive).length;

  console.log('Refreshed Ayesha Share in Counselor Queue:', {
    id: refreshedAyeshaShare.id,
    isActive: refreshedAyeshaShare.isActive,
    stoppedAt: refreshedAyeshaShare.stoppedAt || refreshedAyeshaShare.stopped_at,
    statusDisplay: refreshedAyeshaShare.isActive ? '🟢 Active Location Sharing' : '⚪ Location Sharing Stopped'
  });
  console.log(`Updated Active shares count (Sidebar Badge): ${refreshedActiveCount}`);

  if (refreshedAyeshaShare.isActive !== false) {
    throw new Error('FAIL: Share should have isActive: false after stop');
  }
  if (!refreshedAyeshaShare.stoppedAt && !refreshedAyeshaShare.stopped_at) {
    throw new Error('FAIL: Share should retain stoppedAt timestamp');
  }

  console.log('\n====================================================');
  console.log('🎉 ALL LOCATION SHARING WORKFLOW TESTS PASSED 100%!');
  console.log('====================================================');
}

runLocationTest().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
