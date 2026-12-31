import { syncAllDraftsToServer, getAllDraftsFromIndexedDB } from './utils/offlineStorage';

export interface SyncNotification {
  syncedCount: number;
  syncedPosts: any[];
}

type SyncCallback = (notification: SyncNotification) => void;
const syncListeners: Set<SyncCallback> = new Set();

export function onDraftsSynced(cb: SyncCallback): () => void {
  syncListeners.add(cb);
  return () => syncListeners.delete(cb);
}

function notifySyncListeners(data: SyncNotification) {
  syncListeners.forEach((listener) => {
    try {
      listener(data);
    } catch (e) {
      console.error('Error in sync listener:', e);
    }
  });
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    console.log('[PWA] Service workers are not supported in this browser.');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/service-worker.js', {
      scope: '/',
    });

    console.log('[PWA] Service Worker registered successfully with scope:', registration.scope);

    // Listen for incoming messages from Service Worker
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (!event.data) return;

      if (event.data.type === 'DRAFTS_SYNCED_SUCCESS') {
        const payload: SyncNotification = event.data.payload;
        console.log('[PWA] Received DRAFTS_SYNCED_SUCCESS from SW:', payload);
        notifySyncListeners(payload);
        window.dispatchEvent(new CustomEvent('worldlink-drafts-synced', { detail: payload }));
      }

      if (event.data.type === 'DRAFT_SAVED_OFFLINE') {
        console.log('[PWA] Received DRAFT_SAVED_OFFLINE from SW:', event.data.payload);
        window.dispatchEvent(new CustomEvent('worldlink-draft-saved', { detail: event.data.payload }));
      }

      if (event.data.type === 'TRIGGER_CLIENT_SYNC') {
        syncAllDraftsToServer()
          .then((result) => {
            if (result.syncedCount > 0) {
              notifySyncListeners(result);
              window.dispatchEvent(new CustomEvent('worldlink-drafts-synced', { detail: result }));
            }
          })
          .catch((e) => console.warn('[PWA] Client sync trigger failed:', e));
      }
    });

    // Handle online connectivity restoration
    const handleOnline = async () => {
      console.log('[PWA] Network connectivity restored! Triggering background sync...');

      // Trigger via Background Sync API if supported, or postMessage
      if ('sync' in registration) {
        try {
          // @ts-ignore
          await registration.sync.register('sync-drafts');
        } catch (syncRegErr) {
          if (navigator.serviceWorker.controller) {
            navigator.serviceWorker.controller.postMessage({ type: 'SYNC_DRAFTS' });
          }
        }
      } else if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'SYNC_DRAFTS' });
      }

      // Also trigger client-side sync as a reliable guarantee if SW is inactive
      try {
        const result = await syncAllDraftsToServer();
        if (result.syncedCount > 0) {
          notifySyncListeners(result);
          window.dispatchEvent(new CustomEvent('worldlink-drafts-synced', { detail: result }));
        }
      } catch (syncErr) {
        console.warn('[PWA] Client sync attempt:', syncErr);
      }
    };

    window.addEventListener('online', handleOnline);

    // Check on startup if online and pending drafts exist
    if (navigator.onLine) {
      setTimeout(async () => {
        const pending = await getAllDraftsFromIndexedDB();
        if (pending.length > 0) {
          handleOnline();
        }
      }, 2000);
    }

    return registration;
  } catch (error) {
    console.warn('[PWA] Service Worker registration failed:', error);
    return null;
  }
}

export async function requestBackgroundSync(tag: string = 'sync-drafts'): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    if ('sync' in registration) {
      // @ts-ignore
      await registration.sync.register(tag);
      console.log(`[PWA] Background sync registered with tag: '${tag}'`);
      return;
    }
  } catch (err) {
    console.warn('[PWA] Background sync register failed, falling back:', err);
  }

  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'SYNC_DRAFTS' });
  }
}

export async function triggerManualSync(): Promise<{ syncedCount: number; syncedPosts: any[] }> {
  await requestBackgroundSync('sync-drafts');
  return await syncAllDraftsToServer();
}

export function updateServiceWorkerBandwidthMode(bandwidthMode: string) {
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SET_BANDWIDTH_MODE',
      payload: { bandwidthMode },
    });
  }
}
