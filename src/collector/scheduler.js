import { syncAll } from './index.js';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

/**
 * Starts a periodic background knowledge base sync (default every 6 hours)
 * without overlapping concurrent runs.
 */
export function startAutoSyncScheduler({
  getCurrentKb,
  onSynced,
  intervalMs = SIX_HOURS_MS
}) {
  let running = false;

  const trigger = async () => {
    if (running) return;
    running = true;
    try {
      const freshKb = await syncAll();
      if (onSynced) onSynced(freshKb);
      console.log(
        `[AutoSync] Synced ${freshKb.youtube.syncedChannels}/${freshKb.youtube.totalChannels} YT channels (${freshKb.youtube.totalVideosCollected} videos).`
      );
    } catch (err) {
      console.warn('[AutoSync] Failed:', err.message);
    } finally {
      running = false;
    }
  };

  // Run shortly after startup if KB has not been synced yet
  const initialKb = getCurrentKb?.();
  if (!initialKb?.lastSyncedAt) {
    setTimeout(trigger, 2000).unref();
  }

  const timer = setInterval(trigger, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
