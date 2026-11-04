import React, { useState } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Clock,
  Trash2,
  Layers,
  ArrowRight,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { OfflineSyncItem } from '../types';
import {
  getSyncQueue,
  removeSyncItem,
  clearCompletedSyncItems,
  updateSyncItem,
  saveToHistory,
} from '../services/storageService';
import { translateClinicalNotes, runMockAudit } from '../services/geminiService';

interface OfflineSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  isOnline: boolean;
  onSimulateOfflineToggle?: () => void;
  isSimulatedOffline?: boolean;
}

export const OfflineSyncModal: React.FC<OfflineSyncModalProps> = ({
  isOpen,
  onClose,
  isOnline,
  onSimulateOfflineToggle,
  isSimulatedOffline,
}) => {
  const [queue, setQueue] = useState<OfflineSyncItem[]>(() => getSyncQueue());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const refreshQueue = () => {
    setQueue(getSyncQueue());
  };

  const handleSyncAll = async () => {
    if (!isOnline || isSimulatedOffline) {
      setSyncFeedback('Cannot sync while offline. Reconnect or disable offline simulation.');
      return;
    }

    const pending = queue.filter(item => item.status === 'PENDING' || item.status === 'FAILED');
    if (pending.length === 0) {
      setSyncFeedback('All offline items are already synced with the cloud.');
      return;
    }

    setIsSyncing(true);
    setSyncFeedback(null);
    let successCount = 0;

    for (const item of pending) {
      updateSyncItem(item.id, { status: 'SYNCING' });
      refreshQueue();

      try {
        if (item.type === 'TRANSLATION') {
          const res = await translateClinicalNotes(
            item.payload.input,
            item.payload.image,
            item.payload.evvMetadata,
            undefined,
            item.payload.standardConfig,
            item.payload.learnedRules
          );
          saveToHistory(
            item.payload.input,
            res,
            [`ANSI/IICRC ${item.payload.standardConfig?.standard || 'S500'}`, 'Synced from Offline'],
            item.payload.standardConfig?.standard
          );
        } else if (item.type === 'AUDIT') {
          await runMockAudit(
            item.payload.clinicalNote,
            item.payload.standardConfig,
            item.payload.learnedRules
          );
        }

        updateSyncItem(item.id, { status: 'SYNCED', lastError: undefined });
        successCount++;
      } catch (err: any) {
        updateSyncItem(item.id, {
          status: 'FAILED',
          lastError: err?.message || 'Sync failed due to server error',
        });
      }
      refreshQueue();
    }

    setIsSyncing(false);
    setSyncFeedback(`Sync complete: ${successCount} of ${pending.length} pending items successfully processed.`);
  };

  const handleDeleteItem = (id: string) => {
    removeSyncItem(id);
    refreshQueue();
  };

  const handleClearCompleted = () => {
    clearCompletedSyncItems();
    refreshQueue();
  };

  const pendingCount = queue.filter(q => q.status === 'PENDING').length;
  const syncedCount = queue.filter(q => q.status === 'SYNCED').length;
  const failedCount = queue.filter(q => q.status === 'FAILED').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg ${
                isOnline && !isSimulatedOffline ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {isOnline && !isSimulatedOffline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white leading-tight">Offline Sync &amp; Local Storage Vault</h2>
                <span
                  className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                    isOnline && !isSimulatedOffline
                      ? 'bg-emerald-500/30 text-emerald-300'
                      : 'bg-amber-500/30 text-amber-300'
                  }`}
                >
                  {isOnline && !isSimulatedOffline ? 'ONLINE' : isSimulatedOffline ? 'SIMULATED OFFLINE' : 'OFFLINE'}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Full on-site quoting, equipment math, and signatures work 100% offline without cell service.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Status Metrics Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pending Sync</div>
              <div className="text-xl font-bold font-mono text-amber-700 mt-1">{pendingCount}</div>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Synced to Cloud</div>
              <div className="text-xl font-bold font-mono text-emerald-700 mt-1">{syncedCount}</div>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Failed / Retries</div>
              <div className="text-xl font-bold font-mono text-red-700 mt-1">{failedCount}</div>
            </div>
          </div>

          {/* Sync Feedback Message */}
          {syncFeedback && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{syncFeedback}</span>
            </div>
          )}

          {/* Offline Engine Guarantee Banner */}
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950 space-y-1">
              <div className="font-bold">Offline Emergency Guarantee (Douglas&apos;s Oath 9 &amp; 10):</div>
              <p className="text-emerald-900 leading-relaxed">
                When working in basements, rural properties, or storm disaster zones with zero cellular signal, you can still
                collect room damage, calculate psychrometric equipment, generate instant homeowner quotes, and collect
                signatures. Everything saves safely to device memory and synchronizes with AI carrier validation once signal restores.
              </p>
            </div>
          </div>

          {/* Simulated Offline Mode Tester */}
          {onSimulateOfflineToggle && (
            <div className="flex items-center justify-between p-3.5 bg-slate-100 rounded-xl text-xs text-slate-700">
              <div>
                <span className="font-bold text-slate-900">Simulate Offline Field Mode</span>
                <p className="text-[11px] text-slate-500">Test how on-site quoting and data intake work without network connection.</p>
              </div>
              <button
                type="button"
                onClick={onSimulateOfflineToggle}
                className={`px-3 py-1.5 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap ${
                  isSimulatedOffline
                    ? 'bg-amber-600 text-white hover:bg-amber-700'
                    : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {isSimulatedOffline ? 'Disable Simulation' : 'Simulate Offline'}
              </button>
            </div>
          )}

          {/* Queue List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>Local Queue Items ({queue.length})</span>
              </h3>
              {syncedCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearCompleted}
                  className="text-xs text-slate-500 hover:text-slate-900 transition-colors"
                >
                  Clear Synced
                </button>
              )}
            </div>

            {queue.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                <Check className="w-6 h-6 text-emerald-500 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-slate-700">Sync Queue is Empty</p>
                <p className="text-slate-400 mt-1">All local claims and quotes are synchronized.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {queue.map(item => (
                  <div
                    key={item.id}
                    className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 truncate">{item.title}</span>
                        <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded uppercase">
                          {item.type}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5 font-mono">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{new Date(item.queuedAt).toLocaleTimeString()}</span>
                        {item.lastError && <span className="text-red-600 truncate">{item.lastError}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.status === 'SYNCED' ? (
                        <span className="flex items-center gap-1 text-emerald-600 font-semibold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Synced</span>
                        </span>
                      ) : item.status === 'SYNCING' ? (
                        <span className="flex items-center gap-1 text-blue-600 font-semibold text-[11px]">
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Syncing</span>
                        </span>
                      ) : item.status === 'FAILED' ? (
                        <span className="flex items-center gap-1 text-red-600 font-semibold text-[11px]">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Failed</span>
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold text-[11px]">Queued</span>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id)}
                        className="text-slate-400 hover:text-red-600 p-1 transition-colors"
                        title="Remove from local queue"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            {isOnline && !isSimulatedOffline ? (
              <span className="text-emerald-700 font-medium">Internet Connection Active</span>
            ) : (
              <span className="text-amber-700 font-medium">Working Offline · Local Mode Active</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-white transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleSyncAll}
              disabled={isSyncing || (!isOnline || isSimulatedOffline) || pendingCount === 0}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                isSyncing || (!isOnline || isSimulatedOffline) || pendingCount === 0
                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-amber-400' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Pending Claims Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
