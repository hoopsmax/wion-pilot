// The CI smoke load test: 5 virtual users for 30 seconds, with the shared thresholds. Small and
// quick enough for every push, and still fails the build when the journey gets slow or breaks.
import { sleep } from 'k6';
import { createTestUser, loginAndOrderPizza } from './flow.js';
import { thresholds } from './thresholds.js';

export const options = {
  vus: 5,
  duration: '30s',
  thresholds,
};

export function setup() {
  return createTestUser();
}

export default function (user) {
  loginAndOrderPizza(user);
  sleep(1);
}
