// Production smoke checks: GET only, short-lived internal JWTs, no tokens or
// customer payloads printed. Run from the configured backend directory.
const { db } = require('../config/db');
const jwt = require('jsonwebtoken');
const checks = [];
async function request(role, path, token, expected = [200]) {
  try {
    const response = await fetch(`http://127.0.0.1:5000/api${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(15000)
    });
    const body = await response.json().catch(() => null);
    checks.push({ role, path: path.replace(/\d+/g, ':id'), status: response.status,
      pass: expected.includes(response.status),
      ...(!expected.includes(response.status) ? { message: String(body?.message || 'Unexpected response').slice(0, 200) } : {}) });
    return body;
  } catch (error) { checks.push({ role, path, pass: false, message: error.name }); }
}
(async () => {
  try {
    for (const path of ['/leads', '/files/web/queue', '/users', '/notifications', '/profile']) {
      await request('unauthenticated', path, null, [401]);
    }
    await request('public', '/settings/app-update?build_number=1');
    const [users] = await db.query(`SELECT u.id,u.role_id,r.role_name FROM users u
      JOIN roles r ON r.id=u.role_id WHERE u.status='Active' AND u.is_deleted=0 ORDER BY u.id`);
    const roles = new Set();
    for (const user of users) {
      if (roles.has(user.role_id)) continue;
      roles.add(user.role_id);
      const token = jwt.sign({ id: user.id, role_id: user.role_id }, process.env.JWT_SECRET, { expiresIn: '5m' });
      const run = (path, expected) => request(user.role_name, path, token, expected);
      for (const path of ['/profile', '/notifications', '/notifications/unread-count', '/files/web/metadata', '/files/web/documents']) await run(path);
      const queue = await run('/files/web/queue');
      for (const file of (queue?.files || []).slice(0, 3)) {
        await run(`/files/web/${file.id}/detail`);
        await run(`/files/web/lead/${file.lead_id}`);
      }
      if ([1, 2, 3].includes(user.role_id)) {
        const leads = await run('/leads?limit=10&page=1');
        await run('/leads/followups/directory');
        await run('/leads/check-duplicate?mobile_number=0000000000', [200, 400]);
        await run(`/dashboard/${{ 1: 'admin', 2: 'manager', 3: 'sales' }[user.role_id]}`);
        const list = Array.isArray(leads?.data) ? leads.data : leads?.data?.leads || leads?.leads || [];
        if (list[0]?.id) for (const suffix of ['', '/followups', '/logs', '/status-logs']) await run(`/leads/${list[0].id}${suffix}`);
      }
      if ([1,2].includes(user.role_id)) {
        await run('/leads/reports/closed-leads');
        await run('/users/stats');
      }
      if (user.role_id === 1) for (const path of ['/settings', '/users', '/users/manager-assignments']) await run(path);
      if (user.role_id === 2) await run('/users/team');
      if (user.role_id !== 1) await run('/users', [403]);
    }
    console.log(JSON.stringify({ checks: checks.length, passed: checks.filter(c => c.pass).length,
      failures: checks.filter(c => !c.pass), coverage: checks }, null, 2));
  } finally { await db.end(); }
})().catch(error => { console.error('AUDIT_ERROR', error.code || error.message); process.exitCode = 1; });
