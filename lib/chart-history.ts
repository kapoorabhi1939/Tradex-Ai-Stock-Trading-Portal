export interface ClosingObservation {
  date: string;
  close: number;
}
export function historyWithAverage<T extends ClosingObservation>(
  bars: T[],
  window = 20,
) {
  return bars.map((bar, index) => ({
    ...bar,
    sma:
      index + 1 < window
        ? null
        : bars
            .slice(index + 1 - window, index + 1)
            .reduce((sum, b) => sum + b.close, 0) / window,
  }));
}
