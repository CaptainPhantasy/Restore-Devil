import React, { useState, useRef } from 'react';
import {
  StandardConfig,
  IICRCStandard,
  PolicyJurisdiction,
  LearnedCarrierDocument,
} from '../types';
import {
  getLearnedDocuments,
  saveLearnedDocument,
  deleteLearnedDocument,
} from '../services/storageService';
import { analyzeCarrierDocument } from '../services/geminiService';
import {
  Sliders,
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Loader2,
  Droplets,
  ShieldAlert,
  Flame,
  CloudLightning,
  Layers,
  Plus,
  BookMarked,
} from 'lucide-react';

interface KnowledgeVaultViewProps {
  config: StandardConfig;
  onUpdateConfig: (newConfig: StandardConfig) => void;
}

export const IICRC_STANDARDS_META: Array<{
  id: IICRCStandard;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'S500',
    code: 'ANSI/IICRC S500',
    title: 'Water Damage Restoration',
    subtitle: 'Categories 1–3 · Classes 1–4 · Psychrometrics',
    description:
      'Enforces water contamination categorization (Cat 1 Sanitary, Cat 2 Gray, Cat 3 Black), evaporation load classes, WME % moisture baselines, GPP specific humidity, and LGR/air mover ratios.',
    icon: Droplets,
  },
  {
    id: 'S520',
    code: 'ANSI/IICRC S520',
    title: 'Professional Mold Remediation',
    subtitle: 'Conditions 1–3 · HEPA Containment · PRV',
    description:
      'Enforces fungal ecology Condition 1/2/3 definitions, 6-mil negative pressure (-0.02" w.g.) source containment, HEPA 99.97% AFD air scrubbing, porous removal vs. semi-porous wire-brushing.',
    icon: ShieldAlert,
  },
  {
    id: 'S700',
    code: 'ANSI/IICRC S700',
    title: 'Fire & Smoke Restoration',
    subtitle: 'Wet/Dry/Protein Soot · Vapor Encapsulation',
    description:
      'Enforces pyrolysis residue profiling (protein, synthetic, wet/dry smoke), dry chemical sponging, alkaline surfactant degreasing, shellac char sealing, and hydroxyl/ozone deodorization.',
    icon: Flame,
  },
  {
    id: 'S540_STORM',
    code: 'IICRC S500 / Storm',
    title: 'Storm, Wind & Intrusion',
    subtitle: 'Sudden Peril · Roof Tarping · Board-Up',
    description:
      'Focuses on sudden wind-created openings, hail/tree impact stabilization, emergency tarping/board-up, and homeowner policy "Duties After Loss" mitigation protection.',
    icon: CloudLightning,
  },
  {
    id: 'MULTI_AUTO',
    code: 'Multi-Standard Auto',
    title: 'Combined Peril Synthesis',
    subtitle: 'S500 + S520 + S700 + Storm',
    description:
      'Automatically detects overlapping perils (such as a storm roof leak resulting in Category 3 water intrusion and Condition 3 microbial amplification) and applies all relevant standards.',
    icon: Layers,
  },
];

export const JURISDICTION_META: Array<{
  id: PolicyJurisdiction;
  label: string;
  detail: string;
}> = [
  {
    id: 'IN_HO3',
    label: 'Indiana Homeowner Policy (HO-3 / IC 27-4-1.5)',
    detail: 'Aligns with Indiana Unfair Claim Settlement Practices Act & Special Form Duties After Loss',
  },
  {
    id: 'ISO_HO3',
    label: 'National ISO HO-3 Special Form',
    detail: 'Standard US residential sudden & accidental direct physical loss terminology',
  },
  {
    id: 'COMMERCIAL',
    label: 'Commercial Property (ISO CP 00 10)',
    detail: 'Commercial building, tenant improvements, and business continuity mitigation standards',
  },
];

const KnowledgeVaultView: React.FC<KnowledgeVaultViewProps> = ({ config, onUpdateConfig }) => {
  const [docs, setDocs] = useState<LearnedCarrierDocument[]>(() => getLearnedDocuments());
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [outcomeHint, setOutcomeHint] = useState<'AUTO' | 'ACCEPTANCE' | 'REJECTION'>('AUTO');
  const [manualText, setManualText] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleStandardChange = (standard: IICRCStandard) => {
    onUpdateConfig({ ...config, standard });
  };

  const handleJurisdictionChange = (policyJurisdiction: PolicyJurisdiction) => {
    onUpdateConfig({ ...config, policyJurisdiction });
  };

  const extractReadableTextFromBinary = async (file: File): Promise<string> => {
    const buffer = await file.arrayBuffer();
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const raw = decoder.decode(buffer);
    // Clean XML tags (for DOCX) or non-printable binary sequences
    const cleaned = raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned.slice(0, 25000);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      const mimeType = file.type || 'application/octet-stream';
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      let base64Data: string | undefined;
      let textContent: string | undefined;

      if (mimeType === 'application/pdf' || mimeType.startsWith('image/')) {
        base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = reader.result as string;
            const commaIdx = res.indexOf(',');
            resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
          };
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsDataURL(file);
        });
      } else if (
        ['txt', 'md', 'csv', 'json', 'xml', 'html', 'log'].includes(ext) ||
        mimeType.startsWith('text/')
      ) {
        textContent = await file.text();
      } else {
        // DOCX, RTF, or other document formats: extract readable text strings
        textContent = await extractReadableTextFromBinary(file);
      }

      const analyzed = await analyzeCarrierDocument({
        fileName: file.name,
        mimeType,
        base64Data,
        textContent,
        outcomeHint,
      });

      const saved = saveLearnedDocument({
        fileName: file.name,
        fileType: ext.toUpperCase() || mimeType,
        outcome: analyzed.outcome,
        carrierName: analyzed.carrierName,
        standardApplied: analyzed.standardApplied,
        summary: analyzed.summary,
        extractedRules: analyzed.extractedRules,
      });

      setDocs(prev => [saved, ...prev]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Failed to process carrier document. Please verify the file and try again.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      const docName = manualTitle.trim() || `Carrier_Determination_${new Date().toISOString().slice(0, 10)}.txt`;
      const analyzed = await analyzeCarrierDocument({
        fileName: docName,
        mimeType: 'text/plain',
        textContent: manualText,
        outcomeHint,
      });

      const saved = saveLearnedDocument({
        fileName: docName,
        fileType: 'TEXT',
        outcome: analyzed.outcome,
        carrierName: analyzed.carrierName,
        standardApplied: analyzed.standardApplied,
        summary: analyzed.summary,
        extractedRules: analyzed.extractedRules,
      });

      setDocs(prev => [saved, ...prev]);
      setManualText('');
      setManualTitle('');
      setShowManualForm(false);
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : 'Failed to extract rules from carrier determination text.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDoc = (id: string) => {
    const updated = deleteLearnedDocument(id);
    setDocs(updated);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-in fade-in duration-300">
      {/* Section 1: IICRC Standard & Policy Configuration */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <Sliders className="w-5 h-5 text-amber-600" />
              <h2 className="text-xl font-bold tracking-tight">
                IICRC Standard &amp; Homeowner Policy Configuration
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              Select the governing ANSI/IICRC restoration standard and homeowner insurance jurisdiction used to translate field notes and audit claims.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums shrink-0">
            Active Standard: <strong className="text-slate-900">ANSI/IICRC {config.standard}</strong>
          </div>
        </div>

        {/* IICRC Standard Selector Cards */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-3">
            1. Primary ANSI/IICRC Restoration Standard
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {IICRC_STANDARDS_META.map(item => {
              const Icon = item.icon;
              const isSelected = config.standard === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleStandardChange(item.id)}
                  className={`text-left p-4 rounded-lg border transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`text-xs font-mono font-semibold ${
                          isSelected ? 'text-amber-400' : 'text-amber-700'
                        }`}
                      >
                        {item.code}
                      </span>
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-amber-400' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <h3 className="font-bold text-sm mb-1">{item.title}</h3>
                    <p
                      className={`text-xs leading-relaxed ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {item.description}
                    </p>
                  </div>
                  <div
                    className={`mt-3 pt-2 border-t text-[11px] font-mono ${
                      isSelected
                        ? 'border-slate-800 text-slate-400'
                        : 'border-slate-100 text-slate-500'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Policy Jurisdiction & Output Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              2. Homeowner Insurance Policy &amp; Statutory Framework
            </label>
            <div className="space-y-2">
              {JURISDICTION_META.map(jur => {
                const active = config.policyJurisdiction === jur.id;
                return (
                  <button
                    key={jur.id}
                    type="button"
                    onClick={() => handleJurisdictionChange(jur.id)}
                    className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                      active
                        ? 'bg-amber-50/70 border-amber-600 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{jur.label}</span>
                      <span className="text-xs font-mono text-amber-700">
                        {active ? 'Selected' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{jur.detail}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              3. Scope Output &amp; Recursive Learning Controls
            </label>

            <div className="p-4 rounded-lg border border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Include Xactimate / Symbility Line-Item Codes
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically prepends recommended industry estimating line-item codes (e.g., WTR EXT, WTR DHM, HMR BARR, CLN SPNG) with quantities and durations.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.includeLineItems}
                onClick={() =>
                  onUpdateConfig({ ...config, includeLineItems: !config.includeLineItems })
                }
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors shrink-0 ${
                  config.includeLineItems
                    ? 'bg-slate-900 text-amber-400'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {config.includeLineItems ? 'ENABLED' : 'DISABLED'}
              </button>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 flex items-start justify-between gap-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  Enforce Recursive Carrier Learning Rules
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Injects extracted rules from your uploaded insurance acceptance and rejection documents into every translation and desk audit.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.applyRecursiveLearning}
                onClick={() =>
                  onUpdateConfig({
                    ...config,
                    applyRecursiveLearning: !config.applyRecursiveLearning,
                  })
                }
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors shrink-0 ${
                  config.applyRecursiveLearning
                    ? 'bg-slate-900 text-amber-400'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {config.applyRecursiveLearning ? 'ACTIVE' : 'PAUSED'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Recursive Learning Document Upload Vault */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <BookMarked className="w-5 h-5 text-amber-600" />
              <h2 className="text-xl font-bold tracking-tight">
                Recursive Carrier Learning Vault (Acceptances &amp; Rejections)
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              Upload insurance carrier approval letters, denial letters, or redlined Xactimate scopes (PDF, TXT, DOCX, MD, CSV, Images). The engine extracts carrier-specific rules and recursively improves future translations.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowManualForm(!showManualForm)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Paste Adjuster Note</span>
            </button>
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center gap-2 whitespace-nowrap disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Analyzing Document...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-amber-400" />
                  <span>Upload Carrier Document</span>
                </>
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.doc,.docx,.md,.csv,.json,image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* Outcome Hint Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-900">Document Classification Hint:</span>{' '}
            Specify whether the next uploaded file is an approved scope or a carrier denial, or let the AI auto-detect.
          </div>
          <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-md">
            {(['AUTO', 'ACCEPTANCE', 'REJECTION'] as const).map(mode => (
              <button
                key={mode}
                type="button"
                onClick={() => setOutcomeHint(mode)}
                className={`px-3 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  outcomeHint === mode
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'AUTO'
                  ? 'Auto-Detect'
                  : mode === 'ACCEPTANCE'
                  ? 'Carrier Acceptance'
                  : 'Carrier Rejection'}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Manual Paste Form */}
        {showManualForm && (
          <form
            onSubmit={handleManualSubmit}
            className="p-5 rounded-lg border border-slate-200 bg-slate-50 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Paste Adjuster Determination / Redline Note
              </h3>
              <button
                type="button"
                onClick={() => setShowManualForm(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
            <input
              type="text"
              placeholder="Document Title or Carrier Name (e.g., Liberty Mutual S500Dehumidifier Denial)"
              value={manualTitle}
              onChange={e => setManualTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <textarea
              rows={4}
              placeholder="Paste the exact text from the insurance adjuster's email, denial letter, or approved scope notes..."
              value={manualText}
              onChange={e => setManualText(e.target.value)}
              className="w-full p-3.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isUploading || !manualText.trim()}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50"
              >
                {isUploading ? 'Extracting Rules...' : 'Extract & Save Compliance Rules'}
              </button>
            </div>
          </form>
        )}

        {uploadError && (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        {/* Learned Documents List */}
        <div className="space-y-4">
          {docs.map(doc => (
            <div
              key={doc.id}
              className="p-5 rounded-lg border border-slate-200 bg-white space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`font-semibold flex items-center gap-1 ${
                        doc.outcome === 'ACCEPTANCE' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {doc.outcome === 'ACCEPTANCE' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {doc.outcome === 'ACCEPTANCE'
                        ? 'CARRIER ACCEPTANCE PATTERN'
                        : 'CARRIER REJECTION SAFEGUARD'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-slate-700">ANSI/IICRC {doc.standardApplied}</span>
                    <span aria-hidden="true">·</span>
                    <span>{doc.carrierName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(doc.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <h3 className="font-bold text-slate-900 text-sm">{doc.fileName}</h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteDoc(doc.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                  title="Remove learned document"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">{doc.summary}</p>

              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200/80 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-700">
                  Extracted Recursive Auditing Rules:
                </div>
                <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                  {doc.extractedRules.map((rule, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {rule}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default KnowledgeVaultView;
