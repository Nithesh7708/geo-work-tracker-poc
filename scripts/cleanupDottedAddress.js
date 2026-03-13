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

  function mergeMapFields(target, source) {
    const out = { ...(target || {}) };
    Object.entries(source || {}).forEach(([k, v]) => {
      out[k] = v;
    });
    return out;
  }

  function buildNestedFields(fields) {
    const newFields = {};
    const lastLocationFields = {};
    const locationFields = {};

    Object.entries(fields || {}).forEach(([key, value]) => {
      if (key.startsWith('lastLocation.')) {
        const sub = key.slice('lastLocation.'.length);
        lastLocationFields[sub] = value;
        return;
      }
      if (key.startsWith('location.')) {
        const sub = key.slice('location.'.length);
        locationFields[sub] = value;
        return;
      }
      if (key === 'lastLocation' && value && value.mapValue && value.mapValue.fields) {
        Object.assign(lastLocationFields, mergeMapFields(lastLocationFields, value.mapValue.fields));
        return;
      }
      if (key === 'location' && value && value.mapValue && value.mapValue.fields) {
        Object.assign(locationFields, mergeMapFields(locationFields, value.mapValue.fields));
        return;
      }
      newFields[key] = value;
    });

    if (lastLocationFields.address) delete lastLocationFields.address;
    if (locationFields.address) delete locationFields.address;

    if (Object.keys(lastLocationFields).length > 0) {
      newFields.lastLocation = { mapValue: { fields: lastLocationFields } };
    }
    if (Object.keys(locationFields).length > 0) {
      newFields.location = { mapValue: { fields: locationFields } };
    }

    return newFields;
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

  async function cleanupCollection(colName) {
    const docs = await listCollection(colName);
    let updated = 0;
    for (const doc of docs) {
      const name = doc.name.replace(`projects/${projectId}/databases/(default)/documents/`, '');
      const fields = doc.fields || {};
      const newFields = buildNestedFields(fields);

      const beforeKeys = Object.keys(fields);
      const afterKeys = Object.keys(newFields);
      const changed = JSON.stringify(beforeKeys.sort()) !== JSON.stringify(afterKeys.sort()) ||
        JSON.stringify(fields) !== JSON.stringify(newFields);

      if (!changed) continue;
      await patchDoc(name, newFields);
      updated += 1;
    }
    return updated;
  }

  const usersUpdated = await cleanupCollection('users');
  const activeUpdated = await cleanupCollection('activeTimers');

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
