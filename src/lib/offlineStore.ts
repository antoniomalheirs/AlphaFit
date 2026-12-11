// src/lib/offlineStore.ts
// Barrel re-export dos módulos offline organizados por domínio em src/lib/offline/

export * from './offline/types';
export {
    getOfflineDB,
    isOfflineStorageAvailable,
    ensureCryptoRestored,
    tryAcquireOfflineDataSyncLock,
    releaseOfflineDataSyncLock,
    isOfflineDataSyncLocked,
    getSyncStatus,
    clearAllOfflineData,
    clearOfflineData,
} from './offline/db';
export * from './offline/clientsSync';
export * from './offline/tasksSync';
export * from './offline/feedbackSync';
export * from './offline/userAndGamificationSync';
export * from './offline/mutationQueue';
export { clearDexieCrypto } from './offline/types';
