/**
 * A switch for tests only: how long a save waits before its change is queued on this device.
 *
 * Pressing Save first turns the button into "Saving…" and then, a few milliseconds later, writes
 * the change to the outbox. A test step that moved on as soon as "Save" was gone once went on
 * before the change was queued, which failed about once in 150 runs. Slowing the save down makes
 * such a step fail on every run (see the conflict feature). Nothing in normal use sets it.
 */
export const SLOW_SAVE_KEY = 'sprout-test-slow-save-ms';

const LONGEST_MS = 5_000;

/** The delay in milliseconds: 0 when the switch is not set; a wrong value fails loudly. */
export function slowSaveMs(storage: Pick<Storage, 'getItem'>): number {
  const value = storage.getItem(SLOW_SAVE_KEY);
  if (value === null) return 0;
  const ms = Number(value);
  if (!/^\d+$/.test(value) || ms < 1 || ms > LONGEST_MS) {
    throw new Error(
      `${SLOW_SAVE_KEY} must be a whole number of milliseconds from 1 to ${String(LONGEST_MS)}, got "${value}".`,
    );
  }
  return ms;
}

/** Waits before a save when a test has slowed saving down on this device; otherwise at once. */
export async function waitIfSavingIsSlow(storage: Pick<Storage, 'getItem'>): Promise<void> {
  const ms = slowSaveMs(storage);
  if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
}
