// Day 5: ramp from 0 to 20 virtual users, and fail the run when the performance goals are missed.
import { sleep } from 'k6';
import { createTestUser, loginAndOrderPizza } from './flow.js';

// The p95 goal in milliseconds. `k6 run -e P95_MS=50 ...` tightens it, e.g. to watch a threshold fail.
const P95_MS = __ENV.P95_MS || '500';

export const options = {
  // A gradual ramp shows where things start to slow down, and avoids a cold-start spike.
  stages: [
    { duration: '30s', target: 20 }, // ramp up
    { duration: '1m', target: 20 }, // hold
    { duration: '20s', target: 0 }, // ramp down
  ],
  // Any threshold that is missed makes k6 exit with a non-zero code, which fails a CI job.
  thresholds: {
    http_req_duration: [`p(95)<${P95_MS}`],
    http_req_failed: ['rate<0.01'],
    // The pizza endpoint does the real work, so it gets its own goal too.
    'http_req_duration{name:pizza}': [`p(95)<${P95_MS}`],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  return createTestUser();
}

export default function (user) {
  loginAndOrderPizza(user);
  sleep(1);
}
