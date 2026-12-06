// Performance goals shared by the QuickPizza scripts. Missing any one of them makes k6 exit with
// code 99, which fails a CI job.

// The p95 goal in milliseconds. `k6 run -e P95_MS=50 ...` tightens it, e.g. to watch a threshold fail.
const P95_MS = __ENV.P95_MS || '500';

export const thresholds = {
  http_req_duration: [`p(95)<${P95_MS}`],
  http_req_failed: ['rate<0.01'],
  // The pizza endpoint does the real work, so it gets its own goal too.
  'http_req_duration{name:pizza}': [`p(95)<${P95_MS}`],
  checks: ['rate>0.99'],
};
