// First k6 test: one virtual user opens the QuickPizza home page for 10 seconds.
// Only ever point this at the local practice app (see Day 2), never a shared or production site.
import http from 'k6/http';
import { sleep } from 'k6';

export const options = {
  vus: 1,
  duration: '10s',
};

export default function () {
  http.get('http://localhost:3333/');
  // A real user pauses between pages; without this, one VU fires requests as fast as it can.
  sleep(1);
}
