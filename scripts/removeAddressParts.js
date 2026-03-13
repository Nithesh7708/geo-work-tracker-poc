const fs = require('fs');
const path = require('path');

async function main() {
  const gsPath = path.join(__dirname, '..', 'android', 'app', 'google-services.json');
  const raw = fs.readFileSync(gsPath, 'utf8');
  const gs = JSON.parse(raw);

  const projectId = gs.project_info && gs.project_info.project_id;
  const apiKey = gs.client && gs.client[0] && gs.client[0].api_key && gs.client[0].api_key[0] && gs.client[0].api_key[0].current_key;

  if (!projectId || !apiKey) {
    throw new Error('Missing projectId or apiKey in google-services.json');
  }

  const email = process.env.FIREBASE_EMAIL || 'admin@timerapp.demo';
  const password = process.env.FIREBASE_PASSWORD || 'Timer@1234';

  const authRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}` , {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });

  if (!authRes.ok) {
    const errText = await authRes.text();
    throw new Error(`Auth failed: ${authRes.status} ${authRes.statusText} ${errText}`);
  }

  const authData = await authRes.json();
  const idToken = authData.idToken;

  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const headers = { Authorization: `Bearer ${idToken}` };

  async function listCollection(name) {
    const res = await fetch(`${base}/${name}?pageSize=200`, { headers });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Fetch ${name} failed: ${res.status} ${res.statusText} ${errText}`);
    }
    const data = await res.json();
    return data.documents || [];
  }

  function normalizeFields(fields, mapKey) {
    const out = {};
    const mapFields = {};

    Object.entries(fields || {}).forEach(([key, value]) => {
      if (key === mapKey && value && value.mapValue && value.mapValue.fields) {
        Object.assign(mapFields, value.mapValue.fields);
        return;
      }
      if (key.startsWith(`${mapKey}.`)) {
        const sub = key.slice(mapKey.length + 1);
        mapFields[sub] = value;
        return;
      }
      out[key] = value;
    });

    delete mapFields.village;
    delete mapFields.district;
    delete mapFields.state;
    delete mapFields.postcode;

    if (Object.keys(mapFields).length > 0) {
      out[mapKey] = { mapValue: { fields: mapFields } };
    }

    return out;
  }

  async function patchDoc(name, fields) {
    const res = await fetch(`${base}/${name}`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Patch ${name} failed: ${res.status} ${res.statusText} ${errText}`);
    }
    return res.json();
  }

  async function cleanupCollection(colName, mapKey) {
    const docs = await listCollection(colName);
    let updated = 0;
    for (const doc of docs) {
      const name = doc.name.replace(`projects/${projectId}/databases/(default)/documents/`, '');
      const fields = doc.fields || {};
      const newFields = normalizeFields(fields, mapKey);

      const changed = JSON.stringify(fields) !== JSON.stringify(newFields);
      if (!changed) continue;

      await patchDoc(name, newFields);
      updated += 1;
    }
    return updated;
  }

  const usersUpdated = await cleanupCollection('users', 'lastLocation');
  const activeUpdated = await cleanupCollection('activeTimers', 'location');

  console.log(
    JSON.stringify(
      { projectId, usersUpdated, activeTimersUpdated: activeUpdated },
      null,
      2,
    ),
  );
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
