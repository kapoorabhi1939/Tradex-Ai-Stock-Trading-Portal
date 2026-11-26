import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { syntheticCandles } from "../lib/algo-preview/data";
import { backtest, accountAt, performance } from "../lib/algo-preview/engine";
import { DEFAULT_CONFIG } from "../lib/algo-preview/types";
import {
  DEFAULT_PYTHON,
  parsePythonInput,
  type PythonResult,
} from "../lib/python-lab/contracts";

for (const symbol of ["AAPL", "TSLA", "NVDA"] as const) {
  for (const strategy of ["sma", "ema"] as const) {
    for (const variant of [0, 1]) {
      test(`Python/TypeScript parity ${symbol} ${strategy} configuration ${variant}`, () => {
        const candles = syntheticCandles(symbol);
        const config = {
          ...DEFAULT_CONFIG,
          symbol,
          strategy,
          ...(variant
            ? {
                capital: 5000,
                fee: 4.5,
                slippageBps: 12,
                sizePercent: 55,
                shortPeriod: 6,
                longPeriod: 20,
              }
            : {}),
        };
        const python = spawnSync(
          path.resolve(
            ".venv",
            process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
          ),
          ["-I", "-B", path.resolve("python/runner.py")],
          {
            input: JSON.stringify({
              candles,
              config: {
                ...DEFAULT_PYTHON,
                ...config,
                start: candles[0].time,
                end: candles.at(-1)!.time,
              },
            }),
            encoding: "utf8",
            timeout: 15000,
            maxBuffer: 2_000_000,
            env: {
              NODE_ENV: process.env.NODE_ENV,
              PATH: process.env.PATH,
              SYSTEMROOT: process.env.SYSTEMROOT,
              OPENBLAS_NUM_THREADS: "1",
            },
          },
        );
        assert.equal(
          python.status,
          0,
          python.error?.name ?? "Python runner did not complete",
        );
        const result = JSON.parse(python.stdout) as PythonResult;
        const typescript = backtest(config, candles);
        assert.equal(
          result.metrics.finalEquity,
          accountAt(typescript, candles.at(-1)!.close).equity,
        );
        assert.equal(result.metrics.fees, typescript.fees);
        assert.equal(
          result.metrics.closedTrades,
          performance(typescript).completed,
        );
        assert.deepEqual(result.equity, typescript.equity);
        assert.deepEqual(
          result.orders,
          typescript.orders
            .filter((order) => order.status !== "queued")
            .map((order) => {
              const row = { ...order };
              if (row.realizedPnl === undefined) delete row.realizedPnl;
              return row;
            }),
        );
      });
    }
  }
}
test("Python UI settings reject code injection and unsupported strategy fields", () => {
  assert.throws(() =>
    parsePythonInput({
      source: "fixture",
      config: { ...DEFAULT_PYTHON, code: "exec()" },
    }),
  );
  assert.throws(() =>
    parsePythonInput({
      source: "live",
      config: { ...DEFAULT_PYTHON, symbol: "../../runner.py" },
    }),
  );
  assert.throws(() =>
    parsePythonInput({
      source: "live",
      config: { ...DEFAULT_PYTHON, fee: -1 },
    }),
  );
  assert.equal(
    parsePythonInput({ source: "saved", config: DEFAULT_PYTHON }).config
      .strategy,
    "sma",
  );
});
