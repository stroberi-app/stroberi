export const shouldShowOnboarding = ({
  storedCompleted,
  transactionCount,
}: {
  storedCompleted: unknown;
  transactionCount: number;
}): boolean => {
  if (storedCompleted === 'true') {
    return false;
  }
  return transactionCount === 0;
};
