import React, { useState, useEffect, useRef } from 'react';
import {
  translateClinicalNotes,
  runMockAudit,
  fetchDMEGuidelines,
} from '../services/geminiService';
import {
  saveToHistory,
  updateHistoryItemAudit,
  getActiveLearnedRules,
  getDraftInput,
  saveDraftInput,
} from '../services/storageService';
import {
  TranslationResult,
  MockAuditResult,
  ImageAttachment,
  StandardConfig,
  IICRCStandard,
  PolicyJurisdiction,
  StructuredError,
} from '../types';
import { IICRC_STANDARDS_META } from './KnowledgeVaultView';
import ReactMarkdown from 'react-markdown';
import {
  ArrowRight,
  FileText,
  CheckCircle,
  AlertCircle,
  Loader2,
  Link as LinkIcon,
  Lightbulb,
  X,
  Mic,
  MicOff,
  Camera,
  ShieldAlert,
  MapPin,
  BookOpen,
  Sliders,
  Copy,
  Check,
  BookMarked,
  Volume2,
  VolumeX,
  DollarSign,
  Swords,
} from 'lucide-react';

const RESTORATION_HINTS: Array<{
  keywords: string[];
  standard: IICRCStandard;
  label: string;
  hint: string;
}> = [
  {
    keywords: ['water', 'leak', 'burst', 'subfloor', 'dehumidifier', 'lgr', 'flood', 'wet', 'wme'],
    standard: 'S500',
    label: 'ANSI/IICRC S500 Water Intrusion',
    hint: 'Specify Contamination Category (Cat 1 Sanitary, Cat 2 Gray, Cat 3 Black), Evaporation Class (Class 1–4), and both Affected % WME and Unaffected Dry Standard % WME to prevent equipment day reductions.',
  },
  {
    keywords: ['mold', 'fungal', 'spores', 'musty', 'containment', 'hepa', 'hyphae', 'black growth'],
    standard: 'S520',
    label: 'ANSI/IICRC S520 Mold Remediation',
    hint: 'Classify as Condition 3 (active fungal growth) and mandate 6-mil negative pressure (-0.02" w.g.) containment with HEPA 99.97% Air Filtration Devices prior to disturbing porous materials.',
  },
  {
    keywords: ['fire', 'smoke', 'soot', 'char', 'protein', 'grease', 'odor', 'hydroxyl', 'ozone'],
    standard: 'S700',
    label: 'ANSI/IICRC S700 Fire & Smoke Damage',
    hint: 'Identify smoke residue profile (Protein/Lipid, Wet Smoke, or Dry Smoke) and justify dry chemical sponging, alkaline surfactant cleaning, and pigmented shellac vapor encapsulation.',
  },
  {
    keywords: ['storm', 'wind', 'hail', 'roof', 'tarp', 'tree', 'shingle', 'board-up', 'ice dam'],
    standard: 'S540_STORM',
    label: 'Storm & Wind Intrusion Mitigation',
    hint: 'Document the sudden wind-created opening or impact peril to trigger HO-3 Special Form coverage and cite emergency tarping/board-up under Policyholder "Duties After Loss".',
  },
];

const GUIDELINE_TRIGGERS: Record<string, string> = {
  dehumidifier: 'ANSI/IICRC S500 LGR Dehumidifier & Psychrometric Drying Justification',
  subfloor: 'ANSI/IICRC S500 Class 2/4 Subfloor & Hardwood Moisture Mitigation',
  drywall: 'ANSI/IICRC S500 24-Inch Drywall Flood Cut & Cavity Drying Criteria',
  mold: 'ANSI/IICRC S520 Condition 3 Mold Containment & Porous Material Removal',
  containment: 'ANSI/IICRC S520 6-Mil Negative Pressure Containment & HEPA Scrubbing',
  smoke: 'ANSI/IICRC S700 Soot Decontamination & Shellac Vapor Sealing',
  tarp: 'Homeowner HO-3 Emergency Roof Tarping & Storm Intrusion Mitigation',
  sewage: 'ANSI/IICRC S500 Category 3 Black Water & Antimicrobial Decontamination',
};

const QUICK_TEMPLATES: Array<{
  label: string;
  standard: IICRCStandard;
  text: string;
}> = [
  {
    label: 'S500 Water Loss (Cat 2)',
    standard: 'S500',
    text: 'Dishwasher supply line braided hose burst in kitchen overnight. Water ran across oak hardwood floors into the hallway and soaked the drywall baseboards about 6 inches up. Subfloor feels spongy and moisture meter reads 38% WME (unaffected hallway dry standard is 11% WME). Indoor temp 72F, 68% RH (80 GPP). Need 4 axial air movers, 1 LGR dehumidifier, and 2-foot flood cut on affected drywall.',
  },
  {
    label: 'S520 Mold Remediation (Cond 3)',
    standard: 'S520',
    text: 'Found heavy dark fungal colonization behind master bathroom vanity and up the exterior wall drywall after a concealed shower valve leak. Musty MVOC odor throughout master suite. Approximately 35 sq ft of visible growth on drywall and sill plate. Need 6-mil poly containment chamber with zipper, HEPA negative air scrubber vented out window, remove vanity and drywall 2 feet past visible growth, wire-brush and HEPA-vacuum exposed wall studs.',
  },
  {
    label: 'S700 Fire & Protein Smoke',
    standard: 'S700',
    text: 'Kitchen range grease fire charred upper cabinets and deposited sticky yellowish-brown protein smoke film across kitchen ceiling, dining room walls, and HVAC return grille. Pungent acrid odor throughout 1st floor. Need dry chemical sponge pre-clean, alkaline degreasing wet wash on all ceilings/walls, pigmented shellac odor sealer on cabinet framing, and 1 hydroxyl generator running for 3 days.',
  },
  {
    label: 'Storm Roof Intrusion (IN HO-3)',
    standard: 'S540_STORM',
    text: 'Severe thunderstorm wind gust tore off 45 sq ft of architectural shingles on south roof slope, allowing wind-driven rain to saturate attic blown-in cellulose insulation and collapse living room ceiling drywall. Need emergency heavy-duty UV roof tarp secured with furring strips, extraction of wet ceiling debris and insulation, antimicrobial treatment of attic rafters, and 1 LGR dehumidifier with 3 air movers.',
  },
];

interface TranslatorViewProps {
  initialInput?: string;
  config?: StandardConfig;
  onUpdateConfig?: (newConfig: StandardConfig) => void;
  onOpenVault?: () => void;
  onOpenBatch?: () => void;
  onOpenDashboard?: () => void;
  onOpenQuote?: (notes?: string) => void;
  onOpenDevilsAdvocate?: (scopeText?: string) => void;
}

const TranslatorView: React.FC<TranslatorViewProps> = ({
  initialInput = '',
  config: propConfig,
  onUpdateConfig: propOnUpdateConfig,
  onOpenVault,
  onOpenBatch,
  onOpenDashboard,
  onOpenQuote,
  onOpenDevilsAdvocate,
}) => {
  const [localConfig, setLocalConfig] = useState<StandardConfig>({
    standard: 'S500',
    policyJurisdiction: 'IN_HO3',
    includeLineItems: true,
    applyRecursiveLearning: true,
  });
  const config = propConfig || localConfig;
  const onUpdateConfig = propOnUpdateConfig || setLocalConfig;

  // Promise 9 & 10: Restore unsaved draft automatically so work waits for you
  const [input, setInput] = useState<string>(() => initialInput || getDraftInput());
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [lastSavedHistoryId, setLastSavedHistoryId] = useState<string | null>(null);
  const [teachingError, setTeachingError] = useState<StructuredError | null>(null);
  const [actionReceipt, setActionReceipt] = useState<{
    summary: string;
    nextChoices: string[];
  } | null>(null);
  const [activeHint, setActiveHint] = useState<{ label: string; hint: string } | null>(null);
  const [loadingStep, setLoadingStep] = useState(0);
  const [showAssistantBanner, setShowAssistantBanner] = useState(
    () => !initialInput && !getDraftInput()
  );
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Live IICRC Guide State
  const [guideKeyword, setGuideKeyword] = useState<string | null>(null);
  const [guidelines, setGuidelines] = useState<string[]>([]);
  const [loadingGuide, setLoadingGuide] = useState(false);
  const guidelineCache = useRef<Record<string, string[]>>({});

  // Image Attachment State
  const [image, setImage] = useState<ImageAttachment | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Audit State
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<MockAuditResult | null>(null);

  // Voice Dictation State
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // S500 Equipment Calculator State
  const [showCalc, setShowCalc] = useState(false);
  const [roomLength, setRoomLength] = useState(16);
  const [roomWidth, setRoomWidth] = useState(14);
  const [roomHeight, setRoomHeight] = useState(8);
  const [waterClass, setWaterClass] = useState<'1' | '2' | '3' | '4'>('2');

  // On-Site Geo-Verification State
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const activeLearnedRules = getActiveLearnedRules(config.standard);

  // Persist draft automatically (Promise 9 & 10)
  useEffect(() => {
    saveDraftInput(input);
  }, [input]);

  const calculateS500Equipment = () => {
    const areaSqFt = roomLength * roomWidth;
    const volumeCuFt = areaSqFt * roomHeight;
    const perimeterLf = 2 * (roomLength + roomWidth);

    // ANSI/IICRC S500 LGR Dehumidifier division factors (CuFt per PPD)
    const lgrFactor =
      waterClass === '1' ? 100 : waterClass === '2' ? 50 : waterClass === '3' ? 40 : 60;
    const requiredPpd = Math.ceil(volumeCuFt / lgrFactor);
    const lgrUnits = Math.max(1, Math.ceil(requiredPpd / 110)); // Standard 110 PPD LGR unit

    // ANSI/IICRC S500 Air Mover calculation: 1 for chamber + 1 per 50-70 sq ft wet floor + 1 per 10-15 LF wall
    const floorDivisor = waterClass === '1' ? 70 : 50;
    const airMovers = Math.max(
      2,
      1 + Math.ceil(areaSqFt / floorDivisor) + Math.floor(perimeterLf / 14)
    );

    return { areaSqFt, volumeCuFt, perimeterLf, requiredPpd, lgrUnits, airMovers };
  };

  const handleInsertCalcToNotes = () => {
    const calc = calculateS500Equipment();
    const snippet = `\n[ANSI/IICRC S500 Psychrometric Chamber Calc: ${roomLength}'x${roomWidth}'x${roomHeight}' (${calc.areaSqFt} SF / ${calc.volumeCuFt} CF), Class ${waterClass} Evaporation Load -> Requires ${calc.requiredPpd} PPD (${calc.lgrUnits} LGR Dehumidifier unit(s) @ 110 PPD) and ${calc.airMovers} Axial Air Movers.]`;
    setInput(prev => (prev ? `${prev.trim()} ${snippet}` : snippet.trim()));
    setShowAssistantBanner(false);
    setShowCalc(false);
    setActionReceipt({
      summary: `Inserted ANSI/IICRC S500 psychrometric formula (${calc.lgrUnits} LGR dehumidifier and ${calc.airMovers} air movers for ${calc.volumeCuFt} cubic feet) into your field notes.`,
      nextChoices: [
        'Click "Translate to IICRC Scope" to generate your formal narrative.',
        'Add moisture meter % WME readings if you have them.',
      ],
    });
  };

  const handleApplyAuditFixes = () => {
    if (!auditResult || auditResult.missingCriteria.length === 0) return;
    const additions = `\n\n[Additional Field Verification Data Addressing Adjuster Audit:\n- ${auditResult.missingCriteria.join('\n- ')}]`;
    setInput(prev => `${prev.trim()}${additions}`);
    setActionReceipt({
      summary: `Appended ${auditResult.missingCriteria.length} missing adjuster criteria directly into your field notes box.`,
      nextChoices: [
        'Fill in the exact numbers or details for those appended points in the text box above.',
        'Click "Translate to IICRC Scope" again to produce an updated, lower-risk scope.',
      ],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrintScope = () => {
    window.print();
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !result?.text) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = result.text.replace(/[#*_`~>-]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 0.98;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (initialInput) {
      setInput(initialInput);
      setShowAssistantBanner(false);
    }
  }, [initialInput]);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        pos => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {},
        { enableHighAccuracy: true }
      );
    }

    if (
      typeof window !== 'undefined' &&
      ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)
    ) {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
          setInput(
            prev =>
              prev + (prev.length > 0 && !prev.endsWith(' ') ? ' ' : '') + finalTranscript
          );
        }
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      setTeachingError({
        whatWentWrong: 'Your current web browser does not support built-in voice dictation.',
        howToFixIt: 'You can type or paste your field notes directly into the box, or open this application in Google Chrome, Microsoft Edge, or Safari.',
        whatYouCanDoNow: 'Click one of the "Load Field Scenario" buttons above to test with a pre-filled restoration loss, or type your notes directly.',
      });
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setTeachingError(null);
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = loadEvent => {
        const dataUrl = loadEvent.target?.result as string;
        const matches = dataUrl.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
          setImage({
            mimeType: matches[1],
            data: matches[2],
            previewUrl: dataUrl,
            fileName: file.name,
          });
          setShowAssistantBanner(false);
          setActionReceipt({
            summary: `Attached job-site photo "${file.name}". Its visual moisture or damage evidence will be included when you translate.`,
            nextChoices: [
              'Add any room dimensions or moisture readings in the text box.',
              'Click "Translate to IICRC Scope" to analyze both the photo and your notes.',
            ],
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingStep(prev => (prev + 1) % 3);
    }, 2000);
    return () => clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    const lowerInput = input.toLowerCase();

    const foundHint = RESTORATION_HINTS.find(d =>
      d.keywords.some(k => lowerInput.includes(k))
    );
    if (foundHint) {
      setActiveHint({ label: foundHint.label, hint: foundHint.hint });
    } else {
      setActiveHint(null);
    }

    if (input.length > 5 && showAssistantBanner) {
      setShowAssistantBanner(false);
    }

    const checkKeywords = async () => {
      const match = Object.keys(GUIDELINE_TRIGGERS).find(key =>
        lowerInput.includes(key)
      );

      if (match) {
        const formalName = GUIDELINE_TRIGGERS[match];
        const cacheKey = `${config.standard}:${formalName}`;

        if (guideKeyword !== formalName) {
          setGuideKeyword(formalName);

          if (guidelineCache.current[cacheKey]) {
            setGuidelines(guidelineCache.current[cacheKey]);
          } else {
            setLoadingGuide(true);
            try {
              const points = await fetchDMEGuidelines(
                formalName,
                `ANSI/IICRC ${config.standard}`
              );
              guidelineCache.current[cacheKey] = points;
              setGuidelines(points);
            } catch {
              // ignore
            } finally {
              setLoadingGuide(false);
            }
          }
        }
      }
    };

    const timer = setTimeout(checkKeywords, 1500);
    return () => clearTimeout(timer);
  }, [input, guideKeyword, showAssistantBanner, config.standard]);

  const handleTranslate = async () => {
    if (!input.trim() && !image) return;
    setLoading(true);
    setTeachingError(null);
    setResult(null);
    setAuditResult(null);
    setActionReceipt(null);
    setShowAssistantBanner(false);

    const duration = (Date.now() - startTimeRef.current) / 60000;

    // Promise 12: Only pass GPS coordinates if genuinely granted by the user's browser
    const evv = location
      ? {
          latitude: location.lat,
          longitude: location.lng,
          timestamp: new Date().toLocaleString(),
          duration,
        }
      : undefined;

    try {
      const rulesToApply = config.applyRecursiveLearning ? activeLearnedRules : [];
      const data = await translateClinicalNotes(
        input,
        image || undefined,
        evv,
        (streamedText, groundingChunks) => {
          if (streamedText) {
            setResult({
              text: streamedText,
              groundingChunks,
              standardUsed: config.standard,
            });
          }
        },
        config,
        rulesToApply
      );
      setResult(data);

      const tags = [
        `ANSI/IICRC ${config.standard}`,
        config.policyJurisdiction === 'IN_HO3' ? 'Indiana HO-3' : config.policyJurisdiction,
        ...(activeHint ? [activeHint.label] : []),
      ];
      const savedItem = saveToHistory(input, data, tags, config.standard);
      setLastSavedHistoryId(savedItem?.id || null);

      setActionReceipt({
        summary: `Translated your field notes into an ANSI/IICRC ${config.standard} carrier-compliant scope and saved a copy to your Claim History.`,
        nextChoices: [
          'Click "Run Adjuster Desk Audit" on the dark bar below to check for carrier denial risks before submitting.',
          'Click "Copy Scope" or "Print / PDF" to attach this narrative to Xactimate or your claim packet.',
          'Click "Read Scope Aloud" to listen to the narrative hands-free.',
        ],
      });
    } catch {
      setTeachingError({
        whatWentWrong:
          'The ANSI/IICRC translation service could not complete your scope narrative right now.',
        howToFixIt:
          'Verify your internet connection is active and ensure your field notes describe the source of damage, affected materials, and mitigation actions.',
        whatYouCanDoNow:
          'Your typed field notes are safely kept in the box above. Click "Translate to IICRC Scope" to retry, or open Claim History to view past scopes.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleMockAudit = async () => {
    if (!result?.text) return;
    setIsAuditing(true);
    setTeachingError(null);
    try {
      const rulesToApply = config.applyRecursiveLearning ? activeLearnedRules : [];
      const audit = await runMockAudit(result.text, config, rulesToApply);
      setAuditResult(audit);
      if (lastSavedHistoryId) {
        updateHistoryItemAudit(lastSavedHistoryId, audit);
      }
      setActionReceipt({
        summary: `Completed the simulated Carrier Desk Adjuster Audit. Your scope received a ${audit.riskScore} denial/reduction risk rating with ${audit.missingCriteria.length} flagged item(s), and your Compliance Dashboard has been updated.`,
        nextChoices:
          audit.missingCriteria.length > 0
            ? [
                'Click "Append Missing Criteria to Field Notes" inside the audit box to add the missing items to your notes.',
                'Open the Compliance Dashboard to compare this claim against your overall portfolio.',
              ]
            : [
                'Your scope passed with zero missing criteria. Copy or print the scope for carrier submission.',
              ],
      });
    } catch {
      setTeachingError({
        whatWentWrong: 'The simulated Carrier Desk Adjuster Audit encountered an interruption.',
        howToFixIt: 'Your translated scope below is still intact and has not been altered.',
        whatYouCanDoNow: 'Click "Run Adjuster Desk Audit" again to retry the audit.',
      });
    } finally {
      setIsAuditing(false);
    }
  };

  const handleCopyOutput = () => {
    if (!result?.text) return;
    navigator.clipboard.writeText(result.text);
    setCopiedOutput(true);
    setTimeout(() => setCopiedOutput(false), 2000);
  };

  const handleClear = () => {
    setInput('');
    saveDraftInput('');
    setImage(null);
    setResult(null);
    setAuditResult(null);
    setLastSavedHistoryId(null);
    setTeachingError(null);
    setActionReceipt({
      summary: 'Cleared the current field notes and scope workspace. Your previously translated claims remain safe in Claim History.',
      nextChoices: [
        'Click any "Load Field Scenario" button above to load an example loss.',
        'Type or dictate new field observations into the box below.',
      ],
    });
    setGuideKeyword(null);
    setGuidelines([]);
    setShowAssistantBanner(true);
    startTimeRef.current = Date.now();
  };

  const loadTemplate = (template: { text: string; standard: IICRCStandard; label?: string }) => {
    setInput(template.text);
    onUpdateConfig({ ...config, standard: template.standard });
    setImage(null);
    setResult(null);
    setAuditResult(null);
    setLastSavedHistoryId(null);
    setTeachingError(null);
    setShowAssistantBanner(false);
    setActionReceipt({
      summary: `Loaded the "${template.label || template.standard}" field scenario and switched the active standard to ANSI/IICRC ${template.standard}.`,
      nextChoices: [
        'Click the dark "Translate to IICRC Scope" button below the text box to generate the carrier narrative.',
        'Or edit the loaded notes first to match your specific room measurements.',
      ],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    startTimeRef.current = Date.now();
  };

  const getLoadingText = () => {
    switch (loadingStep) {
      case 0:
        return image
          ? 'Analyzing job-site photo & field notes...'
          : `Applying ANSI/IICRC ${config.standard} terminology...`;
      case 1:
        return location
          ? 'Including verified GPS telemetry & policy triggers...'
          : 'Cross-referencing homeowner policy criteria...';
      case 2:
        return 'Synthesizing Xactimate codes & narrative...';
      default:
        return 'Validating carrier compliance...';
    }
  };

  return (
    <div
      className={`mx-auto transition-all duration-500 ${
        guideKeyword ? 'max-w-7xl' : 'max-w-5xl'
      } space-y-6`}
    >
      {/* Promise 1: Plain-Language Orientation Bar for First-Time & Busy Users */}
      <div className="bg-white rounded-xl border border-slate-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-700 leading-relaxed">
          <strong className="text-slate-900">How this screen works:</strong> Describe what happened at the property in plain words (or load an example below), choose your restoration standard, and click{' '}
          <strong className="text-slate-900">Translate to IICRC Scope</strong>. Your typed notes save automatically as you work.
        </p>
        <div className="flex items-center gap-3 shrink-0">
          {onOpenBatch && (
            <button
              type="button"
              onClick={onOpenBatch}
              className="text-xs font-semibold text-amber-800 hover:text-amber-950 underline underline-offset-2 whitespace-nowrap"
            >
              Need multiple rooms? Open Batch Processor
            </button>
          )}
        </div>
      </div>

      {/* IICRC Standard & Policy Configuration Toggle Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-xs font-bold text-slate-900">
              IICRC Restoration Standard Selector
            </span>
            <span className="text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500">
              Choose the type of damage so the software cites the right industry rulebook
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenVault}
              className="text-xs font-medium text-amber-700 hover:text-amber-900 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">
                {activeLearnedRules.length} Carrier Rules Active
              </span>
            </button>
          </div>
        </div>

        {/* Segmented IICRC Standard Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 p-1 bg-slate-100 rounded-lg">
          {IICRC_STANDARDS_META.map(std => {
            const Icon = std.icon;
            const active = config.standard === std.id;
            return (
              <button
                key={std.id}
                type="button"
                onClick={() => onUpdateConfig({ ...config, standard: std.id })}
                className={`px-3 py-2 rounded-md text-left transition-all flex items-center gap-2 ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-amber-400' : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold whitespace-nowrap truncate">
                    {std.code}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {std.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Secondary Policy & Output Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500 font-medium">Policy Framework:</span>
            {(
              [
                { id: 'IN_HO3', label: 'Indiana HO-3 (IC 27-4-1.5)' },
                { id: 'ISO_HO3', label: 'National ISO HO-3' },
                { id: 'COMMERCIAL', label: 'Commercial CP 00 10' },
              ] as Array<{ id: PolicyJurisdiction; label: string }>
            ).map(jur => (
              <button
                key={jur.id}
                type="button"
                onClick={() =>
                  onUpdateConfig({ ...config, policyJurisdiction: jur.id })
                }
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  config.policyJurisdiction === jur.id
                    ? 'bg-amber-100/80 text-amber-900 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {jur.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
              <input
                type="checkbox"
                checked={config.includeLineItems}
                onChange={e =>
                  onUpdateConfig({ ...config, includeLineItems: e.target.checked })
                }
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Include Xactimate Codes</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
              <input
                type="checkbox"
                checked={config.applyRecursiveLearning}
                onChange={e =>
                  onUpdateConfig({
                    ...config,
                    applyRecursiveLearning: e.target.checked,
                  })
                }
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              <span>Recursive Carrier Rules</span>
            </label>
          </div>
        </div>
      </div>

      {/* Quick Loss Scenarios & S500 Psychrometric Calculator Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <span className="text-xs font-semibold text-slate-500 mr-1 shrink-0">
            Load Field Scenario:
          </span>
          {QUICK_TEMPLATES.map((t, i) => (
            <button
              key={i}
              type="button"
              onClick={() => loadTemplate(t)}
              className="whitespace-nowrap shrink-0 px-3 py-1.5 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCalc(!showCalc)}
          className="px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          {showCalc ? 'Hide S500 Equipment Calculator' : 'S500 Equipment Calculator'}
        </button>
      </div>

      {/* Collapsible ANSI/IICRC S500 Psychrometric Equipment Calculator */}
      {showCalc && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ANSI/IICRC S500 Section 12 Equipment Sizing Calculator
              </h3>
              <p className="text-xs text-slate-500">
                Enter your room measurements in feet below. The calculator works out the exact dehumidifier and fan counts required by S500 so an adjuster cannot arbitrarily cut your equipment days.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Room Length (ft)
              </label>
              <input
                type="number"
                min={4}
                max={200}
                value={roomLength}
                onChange={e => setRoomLength(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Room Width (ft)
              </label>
              <input
                type="number"
                min={4}
                max={200}
                value={roomWidth}
                onChange={e => setRoomWidth(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ceiling Height (ft)
              </label>
              <input
                type="number"
                min={6}
                max={30}
                value={roomHeight}
                onChange={e => setRoomHeight(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                S500 Evaporation Class
              </label>
              <select
                value={waterClass}
                onChange={e => setWaterClass(e.target.value as '1' | '2' | '3' | '4')}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="1">Class 1 (&lt;5% Porous)</option>
                <option value="2">Class 2 (5%–40% Porous)</option>
                <option value="3">Class 3 (&gt;40% / Ceiling)</option>
                <option value="4">Class 4 (Bound Water / Hardwood)</option>
              </select>
            </div>
          </div>

          {(() => {
            const calc = calculateS500Equipment();
            return (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 bg-slate-50 p-3.5 rounded-lg">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-slate-700">
                  <span>
                    Area: <strong>{calc.areaSqFt} SF</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Volume: <strong>{calc.volumeCuFt} CF</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    LGR Required: <strong>{calc.requiredPpd} PPD ({calc.lgrUnits} Unit)</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Air Movers: <strong>{calc.airMovers} Units</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleInsertCalcToNotes}
                  className="px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Insert S500 Formula into Field Notes
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {/* Promise 2 & 3: Plain-Language Receipt ("What Happened" & "What You Can Do Next") */}
      {actionReceipt && (
        <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl p-4 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="text-xs font-bold text-emerald-950">
                What just happened: {actionReceipt.summary}
              </span>
            </div>
            <div className="pl-6">
              <p className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider mb-1">
                What you can do next:
              </p>
              <ul className="list-disc list-inside text-xs text-emerald-900 space-y-0.5">
                {actionReceipt.nextChoices.map((choice, idx) => (
                  <li key={idx}>{choice}</li>
                ))}
              </ul>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActionReceipt(null)}
            className="text-emerald-700 hover:text-emerald-950 p-1"
            title="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Promise 6: 3-Part Teaching Error Banner */}
      {teachingError && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-red-900 font-bold text-sm">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
              <span>We hit a snag — here is how to fix it</span>
            </div>
            <button
              type="button"
              onClick={() => setTeachingError(null)}
              className="text-red-700 hover:text-red-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            <div className="bg-white p-3 rounded-lg border border-red-100">
              <div className="font-bold text-red-900 mb-1">1. What went wrong</div>
              <p className="text-slate-700 leading-relaxed">{teachingError.whatWentWrong}</p>
            </div>
            <div className="bg-white p-3 rounded-lg border border-red-100">
              <div className="font-bold text-amber-900 mb-1">2. How to fix it</div>
              <p className="text-slate-700 leading-relaxed">{teachingError.howToFixIt}</p>
            </div>
            <div className="bg-white p-3 rounded-lg border border-red-100">
              <div className="font-bold text-emerald-900 mb-1">3. What you can do right now</div>
              <p className="text-slate-700 leading-relaxed">{teachingError.whatYouCanDoNow}</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Main Input & Output Column */}
        <div className="flex-1 space-y-6 min-w-0">
          {/* Field Note Input Panel */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden relative">
            <div className="bg-slate-50 px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-slate-800">
                <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="font-semibold text-sm">
                  Technician Field Notes &amp; Moisture / Scope Observations
                </span>
                {input.trim() && (
                  <span className="text-[11px] font-mono text-emerald-700">
                    · Auto-saved
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                {location ? (
                  <span className="flex items-center gap-1 text-emerald-700 font-mono">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>GPS Telemetry Verified</span>
                  </span>
                ) : (
                  <span
                    className="flex items-center gap-1 text-slate-400 font-mono"
                    title="Promise 12: We never invent or assume coordinates when location access is off."
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>GPS Off (No Fake Coordinates Used)</span>
                  </span>
                )}
                {(input || image) && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear Notes</span>
                  </button>
                )}
              </div>
            </div>

            <div className="relative">
              {/* Zero-Friction Demo Starter */}
              {showAssistantBanner && !input && !image && (
                <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none p-6">
                  <div
                    onClick={() => loadTemplate(QUICK_TEMPLATES[0])}
                    className="bg-slate-50/95 border border-slate-200 rounded-xl p-5 max-w-md w-full pointer-events-auto cursor-pointer hover:border-amber-500 transition-colors"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 rounded-lg overflow-hidden bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <img
                          src="/assets/aistudio/IMG_0828_813c32c0.jpeg"
                          alt="Restore & Renew Emblem"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain scale-125"
                        />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm mb-1">
                          New here? Try a Real Water Loss Example
                        </h3>
                        <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                          Click this card to load a complete kitchen dishwasher burst scenario, or start typing your own property observations anywhere in this box.
                        </p>
                        <div className="flex items-center text-xs font-semibold text-amber-700">
                          <span>Load S500 Water Loss Scenario</span>
                          <ArrowRight className="w-3.5 h-3.5 ml-1" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <textarea
                className="w-full h-52 p-6 text-slate-800 placeholder-slate-400 focus:outline-none text-base leading-relaxed resize-y bg-transparent relative z-0"
                placeholder={
                  showAssistantBanner
                    ? ''
                    : 'Enter source of loss, affected rooms/materials, % WME moisture readings vs. dry standard, GPP, and equipment deployed...'
                }
                value={input}
                onChange={e => setInput(e.target.value)}
                onFocus={() => setShowAssistantBanner(false)}
                onBlur={() => {
                  if (!input && !image) setShowAssistantBanner(true);
                }}
              />

              {/* Action Buttons: Job-Site Photo & Voice Dictation */}
              <div className="absolute bottom-4 right-4 flex gap-2 z-20">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    image
                      ? 'bg-amber-50 text-amber-700 border-amber-300'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                  }`}
                  title="Attach Job-Site Damage or Moisture Meter Photo"
                >
                  <Camera className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={toggleListening}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    isListening
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                  }`}
                  title={isListening ? 'Stop Voice Dictation' : 'Start Field Voice Dictation'}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Attached Job-Site Photo Preview */}
            {image && (
              <div className="px-6 pb-4 flex items-center gap-3">
                <div className="relative">
                  <img
                    src={image.previewUrl}
                    alt="Job-site field evidence"
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 object-cover rounded-lg border border-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="absolute -top-2 -right-2 bg-white rounded-full p-0.5 border border-slate-300 text-slate-600 hover:text-red-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Job-Site Photo Attached:
                  </span>{' '}
                  Visual damage and moisture indicators will be cited in the insurance narrative.
                </div>
              </div>
            )}

            {/* Real-Time IICRC Documentation Hint */}
            {activeHint && (
              <div className="bg-amber-50/70 border-t border-amber-200/80 px-6 py-3 flex items-start gap-3">
                <Lightbulb className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-900 mb-0.5">
                    {activeHint.label} Helpful Tip
                  </p>
                  <p className="text-xs text-amber-800 leading-relaxed">{activeHint.hint}</p>
                </div>
              </div>
            )}

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Target Output: <strong className="text-slate-800">ANSI/IICRC {config.standard}</strong>
                <span aria-hidden="true"> · </span>
                <span>{config.policyJurisdiction === 'IN_HO3' ? 'Indiana HO-3' : config.policyJurisdiction}</span>
                <span aria-hidden="true"> · </span>
                <span>You decide when to submit to a carrier</span>
              </div>

              <button
                type="button"
                onClick={handleTranslate}
                disabled={loading || (!input.trim() && !image)}
                className={`flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                  loading || (!input.trim() && !image)
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                    <span>{getLoadingText()}</span>
                  </>
                ) : (
                  <>
                    <span>Translate to IICRC {config.standard} Scope</span>
                    <ArrowRight className="w-4 h-4 text-amber-400" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Translated IICRC Scope Result */}
          {result && (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-900 px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="w-5 h-5 text-amber-400 shrink-0" />
                  <span className="font-bold text-sm">
                    ANSI/IICRC {result.standardUsed || config.standard} Carrier-Compliant Scope
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSpeech}
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5 text-amber-400" />
                        <span>Stop Reading</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Read Scope Aloud</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintScope}
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
                  >
                    <span>Print / PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyOutput}
                    className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 border border-slate-700 transition-colors whitespace-nowrap"
                  >
                    {copiedOutput ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied Scope</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Scope</span>
                      </>
                    )}
                  </button>

                  {onOpenQuote && (
                    <button
                      type="button"
                      onClick={() => onOpenQuote(input)}
                      className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>On-Site Quote</span>
                    </button>
                  )}

                  {onOpenDevilsAdvocate && result?.text && (
                    <button
                      type="button"
                      onClick={() => onOpenDevilsAdvocate(result.text)}
                      className="flex items-center gap-1.5 bg-red-700 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <Swords className="w-3.5 h-3.5 text-amber-400" />
                      <span>Devil&apos;s Advocate</span>
                    </button>
                  )}

                  {!auditResult && !isAuditing && (
                    <button
                      type="button"
                      onClick={handleMockAudit}
                      className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>Run Adjuster Desk Audit</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Carrier Desk Adjuster Audit Box */}
              {(isAuditing || auditResult) && (
                <div className="border-b border-slate-200">
                  {isAuditing ? (
                    <div className="p-6 bg-slate-50 flex items-center justify-center gap-3 text-slate-600 text-sm">
                      <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
                      <span className="font-medium">
                        Simulating Carrier Desk Adjuster &amp; TPA Scope Audit...
                      </span>
                    </div>
                  ) : auditResult ? (
                    <div
                      className={`p-6 border-b ${
                        auditResult.riskScore === 'HIGH'
                          ? 'bg-red-50/70 border-red-200'
                          : auditResult.riskScore === 'MEDIUM'
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-emerald-50/70 border-emerald-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <ShieldAlert
                            className={`w-4 h-4 ${
                              auditResult.riskScore === 'HIGH'
                                ? 'text-red-700'
                                : auditResult.riskScore === 'MEDIUM'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          />
                          <span className="font-bold text-slate-900">
                            CARRIER CLAIM DENIAL / REDUCTION RISK:
                          </span>
                          <span
                            className={`font-bold ${
                              auditResult.riskScore === 'HIGH'
                                ? 'text-red-800'
                                : auditResult.riskScore === 'MEDIUM'
                                ? 'text-amber-800'
                                : 'text-emerald-800'
                            }`}
                          >
                            {auditResult.riskScore}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {onOpenDashboard && (
                            <button
                              type="button"
                              onClick={onOpenDashboard}
                              className="px-3 py-1 bg-white border border-slate-300 text-slate-800 rounded text-xs font-semibold hover:bg-slate-50 transition-colors"
                            >
                              View in Compliance Dashboard
                            </button>
                          )}
                          {auditResult.missingCriteria.length > 0 && (
                            <button
                              type="button"
                              onClick={handleApplyAuditFixes}
                              className="px-3 py-1 bg-slate-900 text-white rounded text-xs font-semibold hover:bg-slate-800 transition-colors"
                            >
                              Append Missing Criteria to Field Notes
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-slate-800 font-medium text-sm mb-3 leading-relaxed">
                        &ldquo;{auditResult.auditorFeedback}&rdquo;
                      </p>
                      {auditResult.missingCriteria.length > 0 && (
                        <div className="bg-white p-4 rounded-lg border border-slate-200">
                          <p className="text-xs font-bold text-slate-700 mb-1.5">
                            Required Additions to Prevent Carrier Scope Reduction:
                          </p>
                          <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                            {auditResult.missingCriteria.map((c, i) => (
                              <li key={i}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              <div className="p-6 md:p-8 prose prose-slate max-w-none prose-headings:font-bold prose-h2:text-lg prose-p:text-slate-700 prose-li:text-slate-700">
                <ReactMarkdown>{result.text}</ReactMarkdown>
              </div>

              {/* Citations/Grounding */}
              {result.groundingChunks && result.groundingChunks.length > 0 && (
                <div className="bg-slate-50 px-6 py-4 border-t border-slate-200">
                  <p className="text-xs font-semibold text-slate-600 mb-2">
                    Verified Industry &amp; Policy Reference Sources
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {result.groundingChunks.map(
                      (chunk, idx) =>
                        chunk.web && (
                          <a
                            key={idx}
                            href={chunk.web.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 text-amber-800 hover:text-amber-950 underline underline-offset-2"
                          >
                            <LinkIcon className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[240px]">{chunk.web.title}</span>
                          </a>
                        )
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live IICRC Field Checklist Sidebar */}
        {guideKeyword && (
          <div className="w-full lg:w-80 shrink-0">
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden lg:sticky lg:top-24">
              <div className="bg-slate-900 px-4 py-3 flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-400" />
                  <span className="font-bold text-xs">
                    ANSI/IICRC {config.standard} Field Guide
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideKeyword(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 min-h-[200px] max-h-[60vh] overflow-y-auto space-y-3">
                <div>
                  <span className="text-[11px] font-mono text-amber-700">
                    Scope Requirement
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug mt-0.5">
                    {guideKeyword}
                  </h3>
                </div>

                {loadingGuide ? (
                  <div className="flex flex-col items-center justify-center py-8 text-slate-500 space-y-2">
                    <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
                    <span className="text-xs">Loading IICRC criteria...</span>
                  </div>
                ) : guidelines.length > 0 ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500">
                      Mandatory carrier approval criteria:
                    </p>
                    {guidelines.map((point, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-slate-700">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <p className="leading-relaxed">{point}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-slate-400 text-xs">
                    <p>No specific checklist items found.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TranslatorView;