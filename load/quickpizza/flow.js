// The QuickPizza user journey shared by the k6 scripts in this folder.
// Only for the local practice app, never a shared or production site.
import http from 'k6/http';
import { check } from 'k6';

// compose.yaml sets this, because there QuickPizza is reached by its service name.
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3333';
const JSON_HEADERS = { 'Content-Type': 'application/json' };

// Each run makes its own user, so it never depends on data that may or may not be in the app.
export function createTestUser() {
  const user = { username: `wion-test-${Date.now()}`, password: 'wion-test-password' };
  const res = http.post(`${BASE_URL}/api/users`, JSON.stringify(user), { headers: JSON_HEADERS });
  if (res.status !== 201) {
    throw new Error(`Could not create the test user: HTTP ${res.status} ${res.body}`);
  }
  return user;
}

// One journey: log in, then order a pizza with the token. Each request is tagged by name, so
// thresholds and the summary can show each endpoint on its own.
export function loginAndOrderPizza(user) {
  const login = http.post(`${BASE_URL}/api/users/token/login`, JSON.stringify(user), {
    headers: JSON_HEADERS,
    tags: { name: 'login' },
  });
  check(login, {
    'login: status is 200': (r) => r.status === 200,
    'login: response has a token': (r) => Boolean(r.json('token')),
  });

  const pizza = http.post(
    `${BASE_URL}/api/pizza`,
    JSON.stringify({ maxCaloriesPerSlice: 1000, mustBeVegetarian: false }),
    {
      headers: { ...JSON_HEADERS, Authorization: `token ${login.json('token')}` },
      tags: { name: 'pizza' },
    },
  );
  check(pizza, {
    'pizza: status is 200': (r) => r.status === 200,
    'pizza: has a name': (r) => Boolean(r.json('pizza.name')),
  });
}
