// k6: simulated players sign in through the gateway, then keep playing. Run with scripts/load.ps1.
import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import exec from 'k6/execution';

const base = __ENV.BASE_URL || 'http://localhost:8080';
const peak = Number(__ENV.PEAK || 20);
// Seconds a player pauses between actions.
const think = Number(__ENV.THINK || 2);
// How fast players arrive, and how long they all stay.
const ramp = __ENV.RAMP || '30s';
const hold = __ENV.HOLD || '2m';
const profiles = {
  smoke: [{ duration: '20s', target: 2 }],
  load: [{ duration: ramp, target: peak }, { duration: hold, target: peak }, { duration: '10s', target: 0 }],
  stress: [{ duration: '30s', target: peak }, { duration: '30s', target: peak * 2 }, { duration: '30s', target: peak * 4 }, { duration: '30s', target: peak * 8 }, { duration: '10s', target: 0 }],
};

export const options = {
  noCookiesReset: true,
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
  scenarios: { players: { executor: 'ramping-vus', stages: profiles[__ENV.PROFILE || 'smoke'], gracefulRampDown: '5s' } },
  // The limits a release must stay within at expected load.
  thresholds: { 'http_req_failed{kind:play}': ['rate<0.01'], 'http_req_duration{kind:play}': ['p(95)<500'] },
};

const rpc = (id, body) => http.post(`${base}/bff/rpc/${id}`, JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'X-CSRF': '1' }, tags: { kind: 'play', name: id } });

let petId;
function signIn() {
  const page = http.get(`${base}/bff/login`, { tags: { kind: 'signin' } });
  const name = `k${__ENV.RUN || '0'}-${exec.vu.idInTest}`;
  page.submitForm({ fields: { name }, params: { tags: { kind: 'signin' } } });
  const created = rpc('pet_create', { name: 'Load' });
  if (created.status !== 200) fail(`sign-in failed: ${created.status} ${created.body}`);
  petId = created.json('id');
}

export default function () {
  if (!petId) signIn();
  check(rpc('me', {}), { 'screen loads': (r) => r.status === 200 });
  sleep(think);
  check(rpc('pet_care', { petId, action: 'play' }), { 'care accepted': (r) => r.status === 200 });
  sleep(think);
}
