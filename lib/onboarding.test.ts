import { shouldShowOnboarding } from './onboarding';

describe('shouldShowOnboarding', () => {
  it('shows onboarding only on a fresh install with zero transactions', () => {
    expect(shouldShowOnboarding({ storedCompleted: null, transactionCount: 0 })).toBe(
      true
    );
    expect(shouldShowOnboarding({ storedCompleted: 'false', transactionCount: 0 })).toBe(
      true
    );
  });

  it('never interrupts returning or existing users', () => {
    expect(shouldShowOnboarding({ storedCompleted: 'true', transactionCount: 0 })).toBe(
      false
    );
    expect(shouldShowOnboarding({ storedCompleted: null, transactionCount: 1 })).toBe(
      false
    );
    expect(shouldShowOnboarding({ storedCompleted: 'false', transactionCount: 42 })).toBe(
      false
    );
  });
});
