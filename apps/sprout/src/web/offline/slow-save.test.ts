import { describe, expect, test } from 'vitest';
import { SLOW_SAVE_KEY, slowSaveMs } from './slow-save.ts';

function storageWith(value?: string): Pick<Storage, 'getItem'> {
  return { getItem: (key) => (key === SLOW_SAVE_KEY && value !== undefined ? value : null) };
}

describe('slowSaveMs', () => {
  test('is off when the switch is not set', () => {
    expect(slowSaveMs(storageWith())).toBe(0);
  });

  test('reads the delay a test set', () => {
    expect(slowSaveMs(storageWith('400'))).toBe(400);
  });

  test.each(['fast', '-5', '0', '2.5', '', '5001'])(
    'refuses "%s" with a clear message',
    (value) => {
      expect(() => slowSaveMs(storageWith(value))).toThrow(
        `${SLOW_SAVE_KEY} must be a whole number of milliseconds from 1 to 5000, got "${value}".`,
      );
    },
  );
});
