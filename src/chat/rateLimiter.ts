// Allows a number of actions per key within a sliding time window.
export const createRateLimiter = (limit: number, windowMs: number) => {
  const timestamps = new Map<string, number[]>();

  return (key: string): boolean => {
    const now = Date.now();
    const recent = (timestamps.get(key) ?? []).filter(
      (time) => now - time < windowMs,
    );
    if (recent.length >= limit) {
      timestamps.set(key, recent);
      return false;
    }

    recent.push(now);
    timestamps.set(key, recent);
    return true;
  };
};
