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
    const res = await fetch(`${base}/${name}?pageSize=50`, { headers });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Fetch ${name} failed: ${res.status} ${res.statusText} ${errText}`);
    }
    const data = await res.json();
    return data;
  }

  const users = await listCollection('users');
  const activeTimers = await listCollection('activeTimers');

  const output = {
    projectId,
    email,
    users,
    activeTimers
  };

  console.log(JSON.stringify(output, null, 2));
}

main().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
