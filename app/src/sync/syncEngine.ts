import * as Network from 'expo-network';
import axios from 'axios';
import { getUserDb, getPendingSyncItems, markSyncItemSuccess, markSyncItemFailed, logSyncOperation } from '../db/database';

export interface SyncConfig {
  baseUrl: string;
  authToken?: string;
  autoSyncIntervalMs?: number;
}

class SyncEngine {
  private config: SyncConfig = {
    baseUrl: 'http://localhost:8000',
    autoSyncIntervalMs: 30000,
  };
  private isSyncing = false;
  private intervalTimer: NodeJS.Timeout | null = null;

  public setConfig(config: Partial<SyncConfig>) {
    this.config = { ...this.config, ...config };
  }

  public async isOnline(): Promise<boolean> {
    try {
      const net = await Network.getNetworkStateAsync();
      return !!(net.isConnected && net.isInternetReachable !== false);
    } catch {
      return false;
    }
  }

  // Push pending mutations from local outbox to backend API
  public async pushPendingMutations(): Promise<{ synced: number; failed: number }> {
    if (this.isSyncing) return { synced: 0, failed: 0 };
    const online = await this.isOnline();
    if (!online) return { synced: 0, failed: 0 };

    this.isSyncing = true;
    let synced = 0;
    let failed = 0;

    try {
      const pendingItems = await getPendingSyncItems();
      if (pendingItems.length === 0) {
        this.isSyncing = false;
        return { synced: 0, failed: 0 };
      }

      for (const item of pendingItems) {
        try {
          const payload = JSON.parse(item.payload_json);
          const response = await axios.post(
            `${this.config.baseUrl}/v1/sync/push`,
            {
              event_type: item.table_name,
              data: payload,
              local_id: item.record_id,
            },
            {
              headers: {
                Authorization: this.config.authToken ? `Bearer ${this.config.authToken}` : undefined,
                'X-Idempotency-Key': `sync_${item.id}_${item.attempt_count}`,
              },
              timeout: 10000,
            }
          );

          if (response.status >= 200 && response.status < 300) {
            await markSyncItemSuccess(item.id);
            await logSyncOperation(item.table_name, 'PUSH', 'SUCCESS', `Synced record ${item.record_id}`);
            synced++;
          } else {
            await markSyncItemFailed(item.id, `HTTP ${response.status}`);
            failed++;
          }
        } catch (err: any) {
          const errMsg = err?.response?.data?.detail || err?.message || 'Sync error';
          await markSyncItemFailed(item.id, errMsg);
          await logSyncOperation(item.table_name, 'PUSH', 'FAILURE', errMsg);
          failed++;
        }
      }
    } finally {
      this.isSyncing = false;
    }

    return { synced, failed };
  }

  // Pull latest updates from backend
  public async pullServerUpdates(lastSyncTimestamp: number): Promise<any> {
    const online = await this.isOnline();
    if (!online) return null;

    try {
      const response = await axios.get(`${this.config.baseUrl}/v1/sync/pull`, {
        params: { since: lastSyncTimestamp },
        headers: {
          Authorization: this.config.authToken ? `Bearer ${this.config.authToken}` : undefined,
        },
        timeout: 15000,
      });

      if (response.data) {
        await logSyncOperation('pull', 'PULL', 'SUCCESS', 'Pulled server delta updates');
        return response.data;
      }
      return null;
    } catch (err: any) {
      await logSyncOperation('pull', 'PULL', 'FAILURE', err?.message || 'Failed to pull');
      return null;
    }
  }

  // Background sync orchestration
  public startPeriodicSync(onSyncComplete?: (synced: number, failed: number) => void) {
    if (this.intervalTimer) clearInterval(this.intervalTimer);
    this.intervalTimer = setInterval(async () => {
      const res = await this.pushPendingMutations();
      if (res.synced > 0 || res.failed > 0) {
        onSyncComplete?.(res.synced, res.failed);
      }
    }, this.config.autoSyncIntervalMs);
  }

  public stopPeriodicSync() {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
  }
}

export const syncEngine = new SyncEngine();
