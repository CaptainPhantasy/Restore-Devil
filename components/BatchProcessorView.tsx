import React, { useState, useEffect, useRef } from 'react';
import {
  BatchJobItem,
  IICRCStandard,
  StandardConfig,
} from '../types';
import {
  getBatchItems,
  saveBatchItems,
  resetSampleBatch,
  saveToHistory,
  getActiveLearnedRules,
} from '../services/storageService';
import {
  translateClinicalNotes,
  runMockAudit,
} from '../services/geminiService';
import { IICRC_STANDARDS_META } from './KnowledgeVaultView';
import ReactMarkdown from 'react-markdown';
import {
  Play,
  Square,
  Plus,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Volume2,
  RotateCcw,
  ShieldAlert,
  ArrowRight,
  Layers,
} from 'lucide-react';

interface BatchProcessorViewProps {
  config: StandardConfig;
  onNavigateDashboard: () => void;
  onNavigateHistory: () => void;
}

const BatchProcessorView: React.FC<BatchProcessorViewProps> = ({
  config,
  onNavigateDashboard,
  onNavigateHistory,
}) => {
  const [items, setItems] = useState<BatchJobItem[]>(() => getBatchItems());
  const [isRunning, setIsRunning] = useState(false);
  const [includeAutoAudit, setIncludeAutoAudit] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // New Room / Claim Form State
  const [newTitle, setNewTitle] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newStandard, setNewStandard] = useState<IICRCStandard>(config.standard);

  // Plain-Language Action Receipt (Promise 2 & 3)
  const [statusReceipt, setStatusReceipt] = useState<{
    title: string;
    detail: string;
    type: 'success' | 'info' | 'warning';
  } | null>(null);

  // Human Decision Confirmation State (Promise 4)
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const stopRequestedRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveBatchItems(items);
  }, [items]);

  const handleAddRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotes.trim()) return;

    const title =
      newTitle.trim() || `Room / Loss Area #${items.length + 1}`;
    const newItem: BatchJobItem = {
      id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomOrClaimTitle: title,
      inputNotes: newNotes.trim(),
      standard: newStandard,
      status: 'PENDING',
      updatedAt: Date.now(),
    };

    setItems(prev => [...prev, newItem]);
    setNewTitle('');
    setNewNotes('');
    setStatusReceipt({
      title: `Added "${title}" to your batch queue.`,
      detail:
        'Next, you can add another room below, or click "Run Batch Queue" to translate all waiting items into IICRC insurance scopes.',
      type: 'info',
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const ext = file.name.split('.').pop()?.toLowerCase();
      const parsedItems: BatchJobItem[] = [];

      if (ext === 'json') {
        const arr = JSON.parse(text);
        if (Array.isArray(arr)) {
          arr.forEach((row, idx) => {
            const notes = row.inputNotes || row.notes || row.input || '';
            if (notes.trim()) {
              parsedItems.push({
                id: `batch-${Date.now()}-${idx}`,
                roomOrClaimTitle:
                  row.roomOrClaimTitle || row.title || `Imported Claim #${idx + 1}`,
                inputNotes: notes.trim(),
                standard: (row.standard as IICRCStandard) || config.standard,
                status: 'PENDING',
                updatedAt: Date.now(),
              });
            }
          });
        }
      } else {
        // CSV or TXT: split by double newline or line-by-line
        const lines = text
          .split(/\r?\n/)
          .map(l => l.trim())
          .filter(Boolean);

        lines.forEach((line, idx) => {
          // Skip CSV header row if detected
          if (
            idx === 0 &&
            line.toLowerCase().includes('notes') &&
            line.toLowerCase().includes('title')
          ) {
            return;
          }
          const parts = line.split(',');
          if (parts.length >= 2) {
            const title = parts[0].replace(/^"|"$/g, '').trim();
            const notes = parts
              .slice(1)
              .join(',')
              .replace(/^"|"$/g, '')
              .trim();
            if (notes) {
              parsedItems.push({
                id: `batch-${Date.now()}-${idx}`,
                roomOrClaimTitle: title || `Imported Line #${idx + 1}`,
                inputNotes: notes,
                standard: config.standard,
                status: 'PENDING',
                updatedAt: Date.now(),
              });
            }
          } else {
            parsedItems.push({
              id: `batch-${Date.now()}-${idx}`,
              roomOrClaimTitle: `${file.name} — Area #${idx + 1}`,
              inputNotes: line,
              standard: config.standard,
              status: 'PENDING',
              updatedAt: Date.now(),
            });
          }
        });
      }

      if (parsedItems.length > 0) {
        setItems(prev => [...prev, ...parsedItems]);
        setStatusReceipt({
          title: `Imported ${parsedItems.length} room/claim items from "${file.name}".`,
          detail:
            'Every imported item is saved in your queue. Next, you can review their IICRC standards below or click "Run Batch Queue" to process them.',
          type: 'success',
        });
      }
    } catch {
      setStatusReceipt({
        title: `Could not read "${file.name}".`,
        detail:
          'What went wrong: The file format was not recognized as plain text, CSV, or JSON. How to fix it: Save your file as a .csv or .txt file with one room per line. What you can do right now: Paste your room notes into the "Add Room or Claim" box below.',
        type: 'warning',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const processSingleItem = async (item: BatchJobItem): Promise<BatchJobItem> => {
    setItems(prev =>
      prev.map(it =>
        it.id === item.id
          ? { ...it, status: 'TRANSLATING', error: undefined, updatedAt: Date.now() }
          : it
      )
    );

    try {
      const itemConfig: StandardConfig = {
        ...config,
        standard: item.standard,
      };
      const learnedRules = config.applyRecursiveLearning
        ? getActiveLearnedRules(item.standard)
        : [];

      const translation = await translateClinicalNotes(
        `[Room / Area: ${item.roomOrClaimTitle}]\n${item.inputNotes}`,
        undefined,
        undefined,
        undefined,
        itemConfig,
        learnedRules
      );

      let auditResult = undefined;
      if (includeAutoAudit) {
        setItems(prev =>
          prev.map(it =>
            it.id === item.id
              ? {
                  ...it,
                  status: 'AUDITING',
                  resultText: translation.text,
                  updatedAt: Date.now(),
                }
              : it
          )
        );
        auditResult = await runMockAudit(
          translation.text,
          itemConfig,
          learnedRules
        );
      }

      const completedItem: BatchJobItem = {
        ...item,
        status: 'COMPLETED',
        resultText: translation.text,
        auditResult,
        error: undefined,
        updatedAt: Date.now(),
      };

      setItems(prev =>
        prev.map(it => (it.id === item.id ? completedItem : it))
      );
      setExpandedId(prev => prev ?? item.id);

      // Save to persistent Claim History so Compliance Dashboard updates immediately
      saveToHistory(
        `[${item.roomOrClaimTitle}] ${item.inputNotes}`,
        {
          text: translation.text,
          standardUsed: item.standard,
          mockAudit: auditResult,
        },
        [
          `ANSI/IICRC ${item.standard}`,
          config.policyJurisdiction === 'IN_HO3' ? 'Indiana HO-3' : config.policyJurisdiction,
          'Batch Processed',
        ],
        item.standard
      );

      return completedItem;
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Connection to the AI compliance server timed out.';
      const failedItem: BatchJobItem = {
        ...item,
        status: 'FAILED',
        error: {
          whatWentWrong: `We could not finish translating "${item.roomOrClaimTitle}" (${errMsg}).`,
          howToFix:
            'Check that your internet connection is online and that your notes contain at least one sentence describing the damage.',
          whatYouCanDoNow:
            'Click the "Retry This Room" button on this card, or continue with the rest of your batch.',
        },
        updatedAt: Date.now(),
      };
      setItems(prev => prev.map(it => (it.id === item.id ? failedItem : it)));
      return failedItem;
    }
  };

  const handleRunBatch = async () => {
    const pendingOrFailed = items.filter(
      it => it.status === 'PENDING' || it.status === 'FAILED'
    );
    if (pendingOrFailed.length === 0) return;

    setIsRunning(true);
    stopRequestedRef.current = false;
    setStatusReceipt({
      title: `Started processing ${pendingOrFailed.length} room/claim scope(s).`,
      detail:
        'What happens without you: Each item is translated and saved to your Claim History one by one. You can pause anytime.',
      type: 'info',
    });

    let completedCount = 0;
    let failedCount = 0;

    for (const item of pendingOrFailed) {
      if (stopRequestedRef.current) break;
      const res = await processSingleItem(item);
      if (res.status === 'COMPLETED') completedCount++;
      else failedCount++;
    }

    setIsRunning(false);
    setStatusReceipt({
      title: stopRequestedRef.current
        ? `Batch paused after completing ${completedCount} item(s).`
        : `Batch complete: ${completedCount} scope(s) translated and saved${
            failedCount > 0 ? `, ${failedCount} need attention` : ''
          }.`,
      detail:
        'What you can do next: Expand any card below to inspect or listen to the IICRC narrative, click "Export Batch CSV", or open the Compliance Dashboard to review overall audit readiness.',
      type: failedCount > 0 ? 'warning' : 'success',
    });
  };

  const handleStopBatch = () => {
    stopRequestedRef.current = true;
  };

  const handleDeleteItem = (id: string, title: string) => {
    setItems(prev => prev.filter(it => it.id !== id));
    setStatusReceipt({
      title: `Removed "${title}" from the batch queue.`,
      detail:
        'Next, you can add a new room, load the sample 3-room batch, or run the remaining items.',
      type: 'info',
    });
  };

  const handleConfirmClearQueue = () => {
    setItems([]);
    setConfirmClearAll(false);
    setStatusReceipt({
      title: 'Cleared all items from the batch queue.',
      detail:
        'Your past completed claims in Claim History were not deleted. Next, you can click "Load 3-Room Sample Batch" or add your own rooms below.',
      type: 'info',
    });
  };

  const handleLoadSampleBatch = () => {
    const sample = resetSampleBatch();
    setItems(sample);
    setStatusReceipt({
      title: 'Loaded 3-Room Residential Loss Sample Batch.',
      detail:
        'Includes a Kitchen S500 Water Loss, a Basement S520 Mold Remediation, and a South Roof Storm Intrusion. Next, click "Run Batch Queue" to translate all 3 rooms.',
      type: 'info',
    });
  };

  const handleExportBatchCsv = () => {
    if (items.length === 0) return;
    const headers = [
      'Room / Claim Title',
      'IICRC Standard',
      'Status',
      'Desk Audit Risk',
      'Original Field Notes',
      'IICRC Compliant Narrative',
      'Missing Criteria Flagged',
    ];
    const rows = items.map(it => {
      const risk = it.auditResult?.riskScore || 'NOT_AUDITED';
      const missing = (it.auditResult?.missingCriteria || []).join('; ');
      const esc = (s: string) => `"${(s || '').replace(/"/g, '""')}"`;
      return [
        esc(it.roomOrClaimTitle),
        it.standard,
        it.status,
        risk,
        esc(it.inputNotes),
        esc(it.resultText || ''),
        esc(missing),
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `restore_renew_batch_scopes_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setStatusReceipt({
      title: `Downloaded CSV report containing ${items.length} batch item(s).`,
      detail:
        'You can open this file in Excel, Google Sheets, or attach it to your Xactimate claim file.',
      type: 'success',
    });
  };

  const handleSpeak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[*#_`-]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const pendingCount = items.filter(
    it => it.status === 'PENDING' || it.status === 'FAILED'
  ).length;
  const completedCount = items.filter(it => it.status === 'COMPLETED').length;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header & Plain-Language Explanation (Promise 1, 5, 8) */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2.5 text-slate-900">
              <Layers className="w-5 h-5 text-amber-600 shrink-0" />
              <h2 className="text-xl font-bold tracking-tight">
                Multi-Room &amp; Multi-Claim Batch Processor
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Use this screen when a property has damage in multiple rooms or when you have several claims to translate at once. Each room can use its own ANSI/IICRC standard (such as S500 for a wet kitchen and S520 for basement mold).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRunning}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <Upload className="w-4 h-4 text-slate-500" />
              <span>Import CSV / TXT</span>
            </button>

            <button
              type="button"
              onClick={handleExportBatchCsv}
              disabled={items.length === 0}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>Export Batch CSV</span>
            </button>

            {isRunning ? (
              <button
                type="button"
                onClick={handleStopBatch}
                className="px-5 py-2.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors flex items-center gap-2 whitespace-nowrap"
              >
                <Square className="w-4 h-4" />
                <span>Pause Batch</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRunBatch}
                disabled={pendingCount === 0}
                className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-2 whitespace-nowrap disabled:bg-slate-200 disabled:text-slate-400"
              >
                <Play className="w-4 h-4 text-amber-400" />
                <span>
                  Run Batch Queue ({pendingCount} Waiting)
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Batch Controls & Progress Strip (Promise 5: Tells you what happens without you) */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            <span>
              Total Rooms/Claims: <strong className="text-slate-900">{items.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Completed: <strong className="text-emerald-700">{completedCount}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Waiting: <strong className="text-amber-700">{pendingCount}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
              <input
                type="checkbox"
                checked={includeAutoAudit}
                onChange={e => setIncludeAutoAudit(e.target.checked)}
                disabled={isRunning}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>
                Automatically run Carrier Desk Adjuster Audit on every translated room
              </span>
            </label>

            <button
              type="button"
              onClick={handleLoadSampleBatch}
              disabled={isRunning}
              className="text-amber-700 hover:text-amber-900 font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset 3-Room Sample Batch</span>
            </button>

            {items.length > 0 && !confirmClearAll && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                disabled={isRunning}
                className="text-slate-500 hover:text-red-600 font-medium whitespace-nowrap"
              >
                Clear Queue
              </button>
            )}
          </div>
        </div>

        {/* Human-Owned Decision Confirmation (Promise 4) */}
        {confirmClearAll && (
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-amber-950">
              <strong>Your Decision Required:</strong> Clearing the batch queue removes all {items.length} room cards from this screen. Only you can decide to clear your workspace. (Already-completed claims in your Claim History will remain safe.)
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="px-3 py-1.5 rounded bg-white border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Keep Queue
              </button>
              <button
                type="button"
                onClick={handleConfirmClearQueue}
                className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                Yes, Clear Batch Queue
              </button>
            </div>
          </div>
        )}

        {/* Plain-Language Action Receipt & Next Steps Map (Promises 2 & 3) */}
        {statusReceipt && (
          <div
            className={`p-4 rounded-lg border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
              statusReceipt.type === 'success'
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                : statusReceipt.type === 'warning'
                ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <div className="space-y-1">
              <div className="text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>{statusReceipt.title}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {statusReceipt.detail}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 flex items-center gap-1 whitespace-nowrap"
              >
                <span>Open Compliance Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onNavigateHistory}
                className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                View Claim History
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Room / Claim to Batch Form */}
      <form
        onSubmit={handleAddRoom}
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Add a Room or Claim to This Batch
            </h3>
            <p className="text-xs text-slate-500">
              Write what happened in plain words. We will translate it into the IICRC standard you pick on the right.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Room Name or Claim Identifier
            </label>
            <input
              type="text"
              placeholder="e.g., Master Bedroom Ceiling — Wind & Rain Intrusion (15x14x9)"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Governing ANSI/IICRC Standard
            </label>
            <select
              value={newStandard}
              onChange={e => setNewStandard(e.target.value as IICRCStandard)}
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {IICRC_STANDARDS_META.map(std => (
                <option key={std.id} value={std.id}>
                  {std.code} — {std.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Technician Field Notes (Include cause of loss, % WME moisture reading vs. dry standard, and equipment needed)
          </label>
          <textarea
            rows={3}
            placeholder="Example: Washing machine drain hose slipped out on 2nd floor laundry. Water soaked drywall and leaked through ceiling into 1st floor foyer (41% WME vs 10% dry standard). Need 1 LGR dehumidifier and 4 air movers."
            value={newNotes}
            onChange={e => setNewNotes(e.target.value)}
            className="w-full p-3.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newNotes.trim() || isRunning}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>Add Room to Batch Queue</span>
          </button>
        </div>
      </form>

      {/* Batch Queue Items List */}
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Your Batch Queue is Empty
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              You can add a room using the form above, import a CSV/TXT file, or load our 3-room residential loss example batch to see how multi-room IICRC processing works.
            </p>
            <button
              type="button"
              onClick={handleLoadSampleBatch}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Load 3-Room Sample Batch
            </button>
          </div>
        ) : (
          items.map((item, idx) => {
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden transition-colors"
              >
                <div className="p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    {/* Unboxed Metadata Line (Zero-Pill Discipline) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <select
                        value={item.standard}
                        disabled={isRunning}
                        onChange={e => {
                          const newStd = e.target.value as IICRCStandard;
                          setItems(prev =>
                            prev.map(it =>
                              it.id === item.id
                                ? { ...it, standard: newStd, status: 'PENDING' }
                                : it
                            )
                          );
                        }}
                        className="font-mono font-semibold text-amber-800 bg-transparent border-b border-amber-300 focus:outline-none cursor-pointer"
                        aria-label={`Select IICRC standard for ${item.roomOrClaimTitle}`}
                      >
                        {IICRC_STANDARDS_META.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.code} ({s.title})
                          </option>
                        ))}
                      </select>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono font-semibold ${
                          item.status === 'COMPLETED'
                            ? 'text-emerald-700'
                            : item.status === 'FAILED'
                            ? 'text-red-700'
                            : item.status === 'TRANSLATING' || item.status === 'AUDITING'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {item.status === 'PENDING' && 'WAITING TO RUN'}
                        {item.status === 'TRANSLATING' && 'TRANSLATING TO IICRC...'}
                        {item.status === 'AUDITING' && 'RUNNING DESK AUDIT...'}
                        {item.status === 'COMPLETED' && 'SCOPE COMPLETED'}
                        {item.status === 'FAILED' && 'NEEDS ATTENTION'}
                      </span>

                      {item.auditResult && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-mono font-semibold ${
                              item.auditResult.riskScore === 'LOW'
                                ? 'text-emerald-700'
                                : item.auditResult.riskScore === 'MEDIUM'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }`}
                          >
                            DENIAL RISK: {item.auditResult.riskScore}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-900">
                      {item.roomOrClaimTitle}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.inputNotes}
                    </p>
                  </div>

                  {/* Item Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {(item.status === 'TRANSLATING' || item.status === 'AUDITING') && (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-600 mr-2" />
                    )}

                    {item.status !== 'TRANSLATING' && item.status !== 'AUDITING' && (
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => processSingleItem(item)}
                        className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap disabled:opacity-50"
                      >
                        {item.status === 'COMPLETED'
                          ? 'Re-Run Room'
                          : item.status === 'FAILED'
                          ? 'Retry This Room'
                          : 'Translate Room Now'}
                      </button>
                    )}

                    {item.resultText && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : item.id)
                        }
                        className="px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>{isExpanded ? 'Hide Scope' : 'Inspect Scope'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() =>
                        handleDeleteItem(item.id, item.roomOrClaimTitle)
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors disabled:opacity-40"
                      title="Remove room from batch"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 3-Part Teaching Error Box (Promise 6: When it fails, it teaches) */}
                {item.error && (
                  <div className="px-5 py-4 bg-red-50 border-t border-red-200 text-xs text-red-900 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>1. What went wrong: {item.error.whatWentWrong}</span>
                    </div>
                    <p>
                      <strong>2. How to fix it:</strong> {item.error.howToFix}
                    </p>
                    <p>
                      <strong>3. What you can do right now:</strong>{' '}
                      {item.error.whatYouCanDoNow}
                    </p>
                  </div>
                )}

                {/* Expanded Proof & Inspection Drawer (Promise 11 & 13) */}
                {isExpanded && item.resultText && (
                  <div className="border-t border-slate-200 bg-slate-50 p-6 space-y-5">
                    {item.auditResult && (
                      <div
                        className={`p-4 rounded-lg border ${
                          item.auditResult.riskScore === 'LOW'
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : item.auditResult.riskScore === 'MEDIUM'
                            ? 'bg-amber-50/70 border-amber-200'
                            : 'bg-red-50/70 border-red-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-mono font-bold mb-1">
                          <ShieldAlert className="w-4 h-4" />
                          <span>
                            CARRIER DESK AUDIT ({item.auditResult.riskScore} DENIAL RISK)
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 leading-relaxed mb-2">
                          {item.auditResult.auditorFeedback}
                        </p>
                        {item.auditResult.missingCriteria.length > 0 && (
                          <div className="text-xs text-slate-700">
                            <strong>Missing Measurements to Add:</strong>{' '}
                            {item.auditResult.missingCriteria.join(' · ')}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-bold text-slate-800">
                        Generated ANSI/IICRC {item.standard} Insurance Scope Narrative
                      </h4>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSpeak(item.id, item.resultText!)}
                          className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-amber-600" />
                          <span>
                            {speakingId === item.id ? 'Stop Reading' : 'Read Aloud'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(item.resultText!);
                            setCopiedId(item.id);
                            setTimeout(() => setCopiedId(null), 2000);
                          }}
                          className="px-3 py-1.5 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Copied Scope</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Scope</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="bg-white p-6 rounded-lg border border-slate-200 prose prose-sm max-w-none">
                      <ReactMarkdown>{item.resultText}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default BatchProcessorView;
