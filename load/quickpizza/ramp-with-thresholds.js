// Day 5: ramp from 0 to 20 virtual users, and fail the run when the performance goals are missed.
import { sleep } from 'k6';
import { createTestUser, loginAndOrderPizza } from './flow.js';
import { thresholds } from './thresholds.js';

export const options = {
  // A gradual ramp shows where things start to slow down, and avoids a cold-start spike.
  stages: [
    { duration: '30s', target: 20 }, // ramp up
    { duration: '1m', target: 20 }, // hold
    { duration: '20s', target: 0 }, // ramp down
  ],
  thresholds,
};

export function setup() {
  return createTestUser();
}

export default function (user) {
  loginAndOrderPizza(user);
  sleep(1);
}
