import { z } from "zod";
import {
  assetExchangeRateCurrencies,
  DEFAULT_EXCHANGE_CURRENCIES,
} from "@taiwan-fin-hub/shared";
import {
  claimRateRefresh,
  completeRateRefresh,
  getRateRefreshState,
  listAssetCurrencyAmounts,
  listExchangeRates,
  upsertExchangeRates,
} from "./repository";

export const EXCHANGE_RATE_API_URL = "https://open.er-api.com/v6/latest/TWD";

const PROVIDER_TIMEOUT_MS = 10_000;

const providerResponseSchema = z.object({
  result: z.literal("success"),
  base_code: z.literal("TWD"),
  time_last_update_unix: z.number().int().positive(),
  rates: z.record(z.string(), z.number().finite()),
});

export class ExchangeRateProviderError extends Error {
  constructor(message = "Exchange rate provider is unavailable.") {
    super(message);
    this.name = "ExchangeRateProviderError";
  }
}

export function getExchangeRates(db: D1Database) {
  return listExchangeRates(db);
}

export async function getExchangeRateCurrencies(db: D1Database) {
  return assetExchangeRateCurrencies(await listAssetCurrencyAmounts(db));
}

export async function refreshExchangeRates(
  db: D1Database,
  fetcher: typeof fetch = fetch,
) {
  const provider = await fetchProviderRates(fetcher);
  const currencies = await getExchangeRateCurrencies(db);
  const rates = currencies.flatMap((currency) => {
    const providerRate = provider.rates[currency];
    if (
      providerRate == null &&
      !DEFAULT_EXCHANGE_CURRENCIES.includes(currency)
    ) {
      return [];
    }
    if (typeof providerRate !== "number" || !Number.isFinite(providerRate)) {
      throw new ExchangeRateProviderError(
        `Exchange rate provider did not return ${currency}.`,
      );
    }
    if (providerRate <= 0) {
      throw new ExchangeRateProviderError(
        `Exchange rate provider returned an invalid ${currency} rate.`,
      );
    }
    return [{ currency, rate: 1 / providerRate }];
  });

  await upsertExchangeRates(
    db,
    rates,
    new Date(provider.timeLastUpdateUnix * 1000).toISOString(),
  );
  return listExchangeRates(db);
}

async function fetchProviderRates(fetcher: typeof fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROVIDER_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetcher(EXCHANGE_RATE_API_URL, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
    } catch {
      throw new ExchangeRateProviderError();
    }

    if (!response.ok) {
      throw new ExchangeRateProviderError(
        `Exchange rate provider returned HTTP ${response.status}.`,
      );
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new ExchangeRateProviderError(
        "Exchange rate provider returned invalid JSON.",
      );
    }

    const parsed = providerResponseSchema.safeParse(payload);
    if (!parsed.success) {
      throw new ExchangeRateProviderError(
        "Exchange rate provider returned an invalid response.",
      );
    }

    return {
      rates: parsed.data.rates,
      timeLastUpdateUnix: parsed.data.time_last_update_unix,
    };
  } finally {
    clearTimeout(timeout);
  }
}

// Taipei 05:30, ahead of the default morning sync. Persist the next deadline
// separately from the provider timestamp, which can be unchanged for a day.
function nextDailyRefresh(now: number) {
  const day = 86_400_000;
  const offset = (5.5 - 8) * 3_600_000;
  return new Date(
    (Math.floor((now - offset) / day) + 1) * day + offset,
  ).toISOString();
}

export async function refreshDueExchangeRates(
  db: D1Database,
  scheduledTime: number,
  fetcher: typeof fetch = fetch,
) {
  try {
    const now = new Date(scheduledTime).toISOString();
    const state = await getRateRefreshState(db);
    if (state && scheduledTime - Date.parse(state.attemptedAt) < 600_000)
      return;
    const currencies = await getExchangeRateCurrencies(db);
    if (state?.nextDailyAt && state.nextDailyAt > now) {
      const known = new Set([
        ...(await listExchangeRates(db)).map((row) => row.currency),
        ...state.unavailable.split(","),
      ]);
      if (currencies.every((currency) => known.has(currency))) return;
    }
    if (!(await claimRateRefresh(db, now, state?.attemptedAt))) return;
    const rows = await refreshExchangeRates(db, fetcher);
    const available = new Set(rows.map((row) => row.currency));
    await completeRateRefresh(
      db,
      now,
      nextDailyRefresh(scheduledTime),
      currencies.filter((currency) => !available.has(currency)),
    );
  } catch (error) {
    console.warn(
      "[exchange-rates] automatic refresh failed",
      error instanceof ExchangeRateProviderError ? "provider" : "storage",
    );
  }
}
