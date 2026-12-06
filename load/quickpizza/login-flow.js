// Day 4: 5 virtual users repeat the login + pizza journey for 30 seconds.
import { sleep } from 'k6';
import { createTestUser, loginAndOrderPizza } from './flow.js';

export const options = {
  vus: 5,
  duration: '30s',
};

// Runs once, before any VU starts; what it returns is passed to every iteration.
export function setup() {
  return createTestUser();
}

export default function (user) {
  loginAndOrderPizza(user);
  sleep(1);
}
