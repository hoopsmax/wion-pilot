# Load testing with k6

Wion-Pilot's load tests use [k6](https://grafana.com/docs/k6/latest/) against **QuickPizza**, Grafana's
practice app, running locally in Docker. Load tests only ever target local practice apps or this
repo's own demo app, never a shared, third-party or production service.

## Run it

Only Docker is needed. `compose.yaml` starts QuickPizza, waits until it answers, and runs k6 in a
container of its own:

```bash
docker compose run --rm k6                                               # smoke.js
docker compose run --rm k6 run /load/quickpizza/ramp-with-thresholds.js  # any other script
docker compose down                                                      # stop and remove QuickPizza
```

Inside Compose, k6 reaches the app by its service name (`http://quickpizza:3333`, set as `BASE_URL`),
so no port is opened on the laptop. With k6 installed, the scripts also run without Compose, against
`http://localhost:3333`:

```bash
docker run -d --name quickpizza -p 3333:3333 ghcr.io/grafana/quickpizza-local:latest
k6 run load/quickpizza/ramp-with-thresholds.js
docker stop quickpizza && docker rm quickpizza
```

| Script | Load | Purpose |
| --- | --- | --- |
| `load/quickpizza/first-test.js` | 1 VU, 10 s | Home page only; first look at the summary |
| `load/quickpizza/login-flow.js` | 5 VUs, 30 s | Log in, then order a pizza with the token; `check()` on both |
| `load/quickpizza/ramp-with-thresholds.js` | 0 → 20 → 0 VUs, 1 m 50 s | Same journey, with thresholds that fail the run |
| `load/quickpizza/smoke.js` | 5 VUs, 30 s | Same journey and thresholds, small enough for CI on every push |

The journey itself lives in `load/quickpizza/flow.js`, and the goals in
`load/quickpizza/thresholds.js`. `setup()` creates one `wion-test-` user per run. QuickPizza has no endpoint to delete a user, so the user stays until the container is removed.

### Thresholds

| Metric | Goal |
| --- | --- |
| `http_req_duration` | p(95) < 500 ms |
| `http_req_duration{name:pizza}` | p(95) < 500 ms |
| `http_req_failed` | rate < 1% |
| `checks` | rate > 99% |

When any goal is missed, k6 exits with code **99**, which fails a CI job. To watch that happen,
tighten the p95 goal: `docker compose run --rm -e P95_MS=50 k6`, or `k6 run -e P95_MS=50 <script>`.

### In CI

The `load` job in `.github/workflows/ci.yml` runs on every push, after lint and unit tests pass, with
the same command as on a laptop: `docker compose run --rm k6`. k6's exit code comes through, so a
missed threshold fails the job. Results stay in the job's log, and k6's usage statistics are off.

The job first used `grafana/setup-k6-action` and `grafana/run-k6-action`, with QuickPizza as a service
container. Compose replaced them so that there is one way to run the test everywhere.

## Measured results

Environment: k6 v2.4.0 and QuickPizza (`quickpizza-local:latest`). Local runs are on an Intel Mac with
Docker Desktop, CI runs on GitHub's `ubuntu-latest`. The load generator and the app always share one
machine, so these numbers describe these setups, not a production server.

| Date | Script | VUs | Requests | RPS | avg | med | p(95) | max | Errors | Checks | Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-06 | first-test | 1 | 10 | 1.0 | 3.61 ms | 1.98 ms | 11.39 ms | 18.6 ms | 0% | n/a | n/a |
| 2026-12-06 | login-flow | 5 | 271 | 8.8 | 65.13 ms | 66.35 ms | 104.06 ms | 111.65 ms | 0% | 540/540 | n/a |
| 2026-12-06 | ramp-with-thresholds | 0 → 20 | 3051 | 27.5 | 64.28 ms | 65.71 ms | 100.85 ms | 176.27 ms | 0% | 6100/6100 | all thresholds passed |
| 2026-12-06 | ramp-with-thresholds, `-e P95_MS=50 -u 10 -d 20s` | 10 | 361 | 17.5 | 66.96 ms | 66.68 ms | 105.35 ms | 124.41 ms | 0% | 720/720 | p95 thresholds failed, exit code 99 |
| 2026-12-06 | smoke (local, before CI) | 5 | 271 | 8.8 | 67.09 ms | 66.88 ms | 105.82 ms | 145.06 ms | 0% | 540/540 | all thresholds passed, exit code 0 |
| 2026-12-06 | smoke (GitHub Actions, `ubuntu-latest`) | 5 | 281 | 9.0 | 50.68 ms | 46.75 ms | 94.39 ms | 102.59 ms | 0% | 560/560 | all thresholds passed, job green |
| 2026-12-06 | smoke (GitHub Actions, throwaway branch with `-e P95_MS=50`) | 5 | n/a | n/a | n/a | n/a | 97.11 ms | n/a | 0% | 100% | p95 thresholds failed, job red, all other jobs green |
| 2026-12-06 | smoke (local, Docker Compose) | 5 | 271 | 8.7 | 64.25 ms | 65.9 ms | 99.59 ms | 114.86 ms | 0% | 540/540 | all thresholds passed, exit code 0 |
| 2026-12-06 | smoke (local, Docker Compose, `-e P95_MS=50`) | 5 | 271 | 8.8 | 64.39 ms | 65.98 ms | 99.83 ms | 110.43 ms | 0% | 540/540 | p95 thresholds failed, exit code 99 |

The pizza endpoint alone, in the 20-VU ramp: avg 61.74 ms, p(95) 105.77 ms.

### Findings

- **No slowdown from 5 to 20 VUs.** p(95) stayed at about 100 ms (104 ms at 5 VUs, 101 ms at 20).
  20 VUs did not reach QuickPizza's limit on this machine; where the limit is was not tested.
- **Login is as slow as ordering a pizza**, about 67 ms against 62 ms on average, and roughly 18 times
  slower than the home page (3.6 ms). Tagging each request by name is what made this visible.
- **The average hides outliers.** In the first test the average (3.61 ms) was almost twice the
  median (1.98 ms), pulled up by a few slow requests (the slowest took 18.6 ms).
- **A run can fail on speed alone.** The forced-fail run had 0% errors and 100% passing checks, yet
  failed with exit code 99 because p(95) missed the 50 ms goal.
- **The environment shifts the numbers a little.** The smoke test averaged 51 ms in its CI run and 64 to
  67 ms on the Mac; p(95) was 94 ms against 100 to 106 ms. These are single runs and the cause was not
  tested, so compare runs from the same environment only.
- **RPS is not VUs.** At the 20-VU plateau the app received about 36 requests per second
  (20 VUs ÷ 1.12 s per iteration × 2 requests); the 27.5 average includes the ramp up and down.
