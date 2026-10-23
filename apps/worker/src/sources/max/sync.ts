import { taipeiDateKey } from "@taiwan-fin-hub/shared";
import type { SyncTrigger } from "../../db";
import type { SyncOutcome } from "../../features/sync/types";
import type { SyncEnv } from "../../features/sync/execution";
import { requireConnectorSettings } from "../../features/sync/config";
import { parsePublicConnectorConfig } from "../../features/sync/connector-state";
import { persistCryptoHoldings } from "../../features/sync/crypto-holdings-write";
import { NeedsUserActionError } from "../../features/sync/errors";
import { decryptJson } from "../../platform/crypto";
import { configEncryptionKey } from "../../platform/config";
import { fetchMaxSnapshot } from "./client";
import {
  MaxCredentialError,
  normalizeMaxHoldings,
  parseMaxConfig,
} from "./protocol";

export async function syncMax(
  env: SyncEnv,
  trigger: SyncTrigger,
): Promise<SyncOutcome> {
  const connectorId = "max";
  const scope = "all";
  const settings = await requireConnectorSettings(env.DB, connectorId);
  const stored = await decryptJson<Record<string, unknown>>(
    settings.encrypted_config,
    configEncryptionKey(env),
  );
  const config = parseMaxConfig({
    ...stored,
    ...parsePublicConnectorConfig(connectorId, settings.public_config),
  });
  if (!config.accessKey || !config.secretKey) {
    throw new NeedsUserActionError("請先填入 MAX Access Key 與 Secret Key。");
  }

  if (trigger !== "manual") {
    // 排程在機房不固定的背景執行，會被交易所依連線地區拒絕；catalog 已標示只支援手動同步。
    throw new NeedsUserActionError(
      "MAX 只支援手動同步，請在資料來源頁按「立即同步」。",
    );
  }

  console.log(`[sync] ${connectorId}/${scope}: starting trigger=${trigger}`);

  const now = new Date();
  let snapshot: Awaited<ReturnType<typeof fetchMaxSnapshot>>;
  try {
    snapshot = await fetchMaxSnapshot({
      accessKey: config.accessKey,
      secretKey: config.secretKey,
      signal: env.syncSignal,
    });
  } catch (error) {
    if (error instanceof MaxCredentialError) {
      throw new NeedsUserActionError(error.message);
    }
    throw error;
  }

  const holdings = normalizeMaxHoldings(snapshot, taipeiDateKey(now));
  if (holdings.unpricedAssets.length > 0) {
    console.warn(
      `[sync] ${connectorId}/${scope}: unpriced assets=${holdings.unpricedAssets.join(",")}`,
    );
  }
  console.log(
    `[sync] ${connectorId}/${scope}: positions=${holdings.positions.length}`,
  );

  const newRecords = await persistCryptoHoldings(env.DB, {
    connectorId,
    title: "MAX ",
    encryptedConfig: settings.encrypted_config,
    settingsUpdatedAt: settings.updated_at,
    holdings,
    now: now.toISOString(),
  });

  return {
    success: true,
    connectorId,
    scope,
    records: holdings.positions.length,
    newRecords,
    cursorUpdated: false,
  };
}
