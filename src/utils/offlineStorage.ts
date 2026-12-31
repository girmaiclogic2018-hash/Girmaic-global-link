export interface PostDraft {
  id: string;
  content: string;
  mediaType: 'none' | 'image' | 'video' | 'poll';
  mediaUrl?: string;
  mediaAlt?: string;
  tags: string[];
  originalLanguage: string;
  pollData?: {
    question: string;
    options: Array<{ id: string; text: string; votes: number }>;
    totalVotes: number;
  };
  createdAt: string;
  syncAttempts?: number;
}

const DB_NAME = 'worldlink-offline-db';
const DB_VERSION = 1;
const DRAFTS_STORE = 'drafts';

export function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB is not supported in this environment'));
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
        db.createObjectStore(DRAFTS_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveDraftToIndexedDB(draft: PostDraft): Promise<void> {
  try {
    const db = await openOfflineDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, 'readwrite');
      const store = tx.objectStore(DRAFTS_STORE);
      const putReq = store.put(draft);

      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
      tx.oncomplete = () => db.close();
    });
  } catch (e) {
    console.warn('Failed to save draft to IndexedDB, falling back to localStorage:', e);
    if (typeof localStorage !== 'undefined') {
      const existing = getDraftsFromLocalStorage();
      const updated = [draft, ...existing.filter((d) => d.id !== draft.id)];
      localStorage.setItem('worldlink_offline_drafts', JSON.stringify(updated));
    }
  }
}

export async function getAllDraftsFromIndexedDB(): Promise<PostDraft[]> {
  try {
    const db = await openOfflineDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, 'readonly');
      const store = tx.objectStore(DRAFTS_STORE);
      const getAllReq = store.getAll();

      getAllReq.onsuccess = () => {
        const rawItems = getAllReq.result || [];
        // Filter out non-draft settings and ensure required draft properties exist
        const drafts: PostDraft[] = rawItems.filter(
          (item: any) =>
            item &&
            item.id &&
            !String(item.id).startsWith('setting-') &&
            typeof item.content === 'string'
        );
        resolve(drafts);
      };
      getAllReq.onerror = () => reject(getAllReq.error);
      tx.oncomplete = () => db.close();
    });
  } catch (e) {
    return typeof localStorage !== 'undefined' ? getDraftsFromLocalStorage() : [];
  }
}

export async function deleteDraftFromIndexedDB(id: string): Promise<void> {
  try {
    const db = await openOfflineDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DRAFTS_STORE, 'readwrite');
      const store = tx.objectStore(DRAFTS_STORE);
      const delReq = store.delete(id);

      delReq.onsuccess = () => resolve();
      delReq.onerror = () => reject(delReq.error);
      tx.oncomplete = () => db.close();
    });
  } catch (e) {
    if (typeof localStorage !== 'undefined') {
      const existing = getDraftsFromLocalStorage();
      localStorage.setItem('worldlink_offline_drafts', JSON.stringify(existing.filter((d) => d.id !== id)));
    }
  }
}

function getDraftsFromLocalStorage(): PostDraft[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const data = localStorage.getItem('worldlink_offline_drafts');
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

// In-memory auth token getter so session tokens are never stored in localStorage/sessionStorage
let syncAuthTokenGetter: (() => string | null) | null = null;

export function setSyncAuthTokenGetter(getter: () => string | null) {
  syncAuthTokenGetter = getter;
}

let activeSyncPromise: Promise<{ syncedCount: number; syncedPosts: any[] }> | null = null;

export function syncAllDraftsToServer(): Promise<{ syncedCount: number; syncedPosts: any[] }> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { syncedCount: 0, syncedPosts: [] };
    }

    const token = syncAuthTokenGetter ? syncAuthTokenGetter() : null;
    if (!token) {
      return { syncedCount: 0, syncedPosts: [] };
    }

    const drafts = await getAllDraftsFromIndexedDB();
    if (drafts.length === 0) {
      return { syncedCount: 0, syncedPosts: [] };
    }

    const syncedPosts: any[] = [];
    let syncedCount = 0;

    for (const draft of drafts) {
      try {
        const res = await fetch('/api/feed', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            content: draft.content,
            mediaType: draft.mediaType,
            mediaUrl: draft.mediaUrl,
            mediaAlt: draft.mediaAlt,
            tags: draft.tags,
            originalLanguage: draft.originalLanguage,
            pollData: draft.pollData,
          }),
        });

        if (res.status === 401) {
          break;
        }

        if (res.ok) {
          const data = await res.json();
          if (data.post) {
            syncedPosts.push(data.post);
          }
          await deleteDraftFromIndexedDB(draft.id);
          syncedCount++;
        }
      } catch (err) {
        console.warn(`Could not sync draft ${draft.id}:`, err);
        if (typeof navigator !== 'undefined' && !navigator.onLine) break;
      }
    }

    return { syncedCount, syncedPosts };
  })().finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise;
}
