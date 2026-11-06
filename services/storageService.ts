import {
  HistoryItem,
  TranslationResult,
  StandardConfig,
  LearnedCarrierDocument,
  IICRCStandard,
  BatchJobItem,
  AppMode,
  MockAuditResult,
  HomeownerQuote,
  RoomIntakeItem,
  OfflineSyncItem,
  QuoteLineItem,
  PolicyJurisdiction,
} from '../types';

const STORAGE_KEY = 'restore_renew_auditor_history_v2';
const CONFIG_STORAGE_KEY = 'restore_renew_standard_config_v2';
const LEARNED_DOCS_KEY = 'restore_renew_learned_docs_v2';
const BATCH_QUEUE_KEY = 'restore_renew_batch_queue_v1';
const DRAFT_INPUT_KEY = 'restore_renew_draft_input_v1';
const LAST_MODE_KEY = 'restore_renew_last_mode_v1';
const QUOTES_STORAGE_KEY = 'restore_renew_quotes_v1';
const INTAKES_STORAGE_KEY = 'restore_renew_room_intakes_v1';
const OFFLINE_SYNC_KEY = 'restore_renew_offline_sync_queue_v1';

const DEFAULT_CONFIG: StandardConfig = {
  standard: 'S500',
  policyJurisdiction: 'IN_HO3',
  includeLineItems: true,
  applyRecursiveLearning: true,
  largeTextMode: false,
};

const SEED_EXAMPLES: HistoryItem[] = [
  {
    id: 'seed-1',
    timestamp: Date.now() - 86400000,
    standard: 'S500',
    tags: ['ANSI/IICRC S500', 'Indiana HO-3', 'Category 2 Water'],
    input:
      'Dishwasher supply line braided hose burst in kitchen overnight. Water ran across oak hardwood floors into the hallway and soaked the drywall baseboards about 6 inches up. Subfloor feels spongy and moisture meter reads 38% WME (unaffected dry standard is 11% WME). Homeowner shut off main valve at 6am. Need 4 air movers, 1 LGR dehumidifier, and 2-foot flood cut on affected drywall.',
    result: {
      standardUsed: 'S500',
      mockAudit: {
        riskScore: 'LOW',
        auditorFeedback:
          'Strong S500 compliance: includes both affected (38% WME) and unaffected dry standard (11% WME) readings, establishes sudden and accidental peril, and justifies 24-inch flood cuts.',
        missingCriteria: [],
      },
      text: `**Recommended Scope & Line-Item Codes:**
- **WTR EXT** — Water Extraction from Hard Surface Floor (Category 2)
- **WTR GRD** — Apply Plant-Based Antimicrobial Agent to Affected Subfloor & Framing
- **WTR DRY** — Air Mover (Axial/Centrifugal) — 4 Units for 4 Days per ANSI/IICRC S500 Psychrometric Calculation
- **WTR DHM** — Dehumidifier (LGR 110–159 PPD) — 1 Unit for 4 Days
- **WTR WALL** — Tear Out Wet Drywall up to 2 ft (Flood Cut) & Bag for Disposal

**IICRC S500-Compliant Insurance Narrative:**
On-site inspection confirmed a sudden and accidental discharge of water originating from a ruptured pressurized dishwasher supply line within the residential kitchen. Per **ANSI/IICRC S500 Standard for Professional Water Damage Restoration**, the intrusion is classified as **Category 2 (Gray Water)** due to contact with detergent residues, subflooring adhesives, and migration through finished flooring assemblies, and **Class 2 Evaporation Load** affecting porous gypsum wallboard (up to 6 inches vertical wicking) and semi-porous oak hardwood and OSB subflooring.

Quantitative moisture evaluation utilizing a calibrated pin-type and non-invasive capacitance meter recorded **38% Wood Moisture Equivalent (WME)** within the subfloor assembly (unaffected dry standard: 11% WME), accompanied by structural deflection ("sponginess") and delamination risk. To prevent secondary hygroscopic damage and microbial amplification (transition to Category 3 / Condition 3 fungal growth within 48–72 hours), non-restorable gypsum wallboard required a controlled 24-inch flood cut to expose damp sill plates and wall cavities for targeted airflow. High-velocity air movers (4 units) and 1 Low Grain Refrigerant (LGR) dehumidifier were deployed in accordance with S500 Section 12 psychrometric drying ratios to rapidly reduce specific humidity (GPP) and achieve Equilibrium Moisture Content (EMC).

**IICRC & Policy Compliance Checklist:**
- [x] Sudden and accidental peril established (HO-3 Special Form coverage trigger)
- [x] Water Contamination Category (Category 2) and Evaporation Class (Class 2) explicitly documented per ANSI/IICRC S500
- [x] Quantitative moisture readings (38% WME vs. 11% baseline) cited to justify destructive flood cuts and LGR placement
- [x] Secondary damage mitigation documented per policyholder "Duties After Loss" clause

**Missing/Required Information:**
None.`,
    },
  },
  {
    id: 'seed-2',
    timestamp: Date.now() - 172800000,
    standard: 'S520',
    tags: ['ANSI/IICRC S520', 'Indiana HO-3', 'Condition 3 Mold'],
    input:
      'Found heavy black and green mold growing behind master bathroom vanity and up the exterior wall drywall after a concealed shower valve leak. Musty odor throughout bedroom. About 35 sq ft of visible growth. Need 6-mil poly containment with zipper, negative air scrubber with HEPA filter vented outside, remove vanity and drywall, wire brush and HEPA vacuum studs.',
    result: {
      standardUsed: 'S520',
      mockAudit: {
        riskScore: 'MEDIUM',
        auditorFeedback:
          'Containment and Condition 3 protocols are properly cited under S520, but the carrier adjuster may request exact wall stud moisture content (% WME) to verify that the underlying water source has been corrected.',
        missingCriteria: [
          'Record pin-meter % WME of exposed master bath wall studs to prove active leak is repaired prior to encapsulation',
          'Specify exact cubic footage of containment chamber to justify negative air machine CFM rating',
        ],
      },
      text: `**Recommended Scope & Line-Item Codes:**
- **HMR BARR** — Containment Barrier: 6-Mil Polyethylene Sheeting with Tension Poles & Heavy-Duty Zipper Entry
- **HMR NAF** — Negative Air Fan / Air Scrubber (HEPA 99.97% @ 0.3 Microns) Configured for Negative Pressure Differential
- **HMR DMO** — Controlled Demolition & Double-Bagging of Condition 3 Gypsum Board (35 SF + 24" Margin)
- **HMR CLN** — Abrasive Wire Brushing, Damp Wiping & HEPA Vacuuming of Exposed Dimensional Lumber Framing
- **HMR PPE** — Personal Protective Equipment (Full-Face Respirator P100 & Tyvek Suits)

**IICRC S520-Compliant Insurance Narrative:**
Inspection of the master bathroom assembly revealed active fungal colonization encompassing approximately 35 contiguous square feet along the vanity rear cavity and exterior gypsum wallboard resulting from moisture intrusion. Per **ANSI/IICRC S520 Standard for Professional Mold Remediation**, the affected area is classified as **Condition 3 (Actual Fungal Growth)** with visible hyphae, spore structures, and volatile microbial organic compounds (MVOCs) migrating into the adjacent sleeping quarters.

In strict adherence to **ANSI/IICRC S520 engineering controls**, source containment utilizing 6-mil fire-retardant polyethylene sheeting and a continuous negative pressure differential (minimum -0.02 inches w.g. verified via manometer) using a HEPA-filtered Air Filtration Device (AFD) is mandatory prior to physical disturbance to prevent cross-contamination of Condition 1/2 living spaces. Because porous gypsum board with Condition 3 colonization cannot be physically restored, controlled removal extending 24 inches beyond visible colonization was performed, with all debris sealed in 6-mil disposal bags prior to exiting containment. Exposed semi-porous wood framing studs were mechanically abraded via wire brushing, treated with an EPA-registered antimicrobial solution, and HEPA-vacuumed to achieve **Condition 1 (Normal Fungal Ecology)** prior to Post-Remediation Verification (PRV).

**IICRC & Policy Compliance Checklist:**
- [x] Fungal ecology status classified as Condition 3 per ANSI/IICRC S520
- [x] Negative pressure HEPA containment justified to prevent spore aerosolization into unaffected rooms
- [x] Porous material removal (drywall) vs. semi-porous structural cleaning (studs) differentiated per S520 Section 12
- [x] Post-Remediation Verification (PRV) readiness established

**Missing/Required Information:**
- Pin-meter % WME reading on exposed framing studs.`,
    },
  },
  {
    id: 'seed-3',
    timestamp: Date.now() - 259200000,
    standard: 'S700',
    tags: ['ANSI/IICRC S700', 'Indiana HO-3', 'Protein Smoke'],
    input:
      'Grease fire on kitchen stove damaged range hood, upper cabinets, and left sticky yellow-brown protein smoke residue on ceiling and walls throughout first floor. Strong pungent acrid smell. Need degreasing chemical sponge and wet clean on all surfaces, seal charred cabinet framing with shellac odor barrier, and run hydroxyl generator for 3 days.',
    result: {
      standardUsed: 'S700',
      mockAudit: {
        riskScore: 'LOW',
        auditorFeedback:
          'Clear differentiation between standard soot and lipid/protein pyrolysis film under S700 justifies two-stage chemical sponge + alkaline wet cleaning and shellac encapsulation.',
        missingCriteria: [],
      },
      text: `**Recommended Scope & Line-Item Codes:**
- **CLN SPNG** — Dry Chemical Sponge Pre-Cleaning of Soot & Smoke Film on Ceilings/Walls
- **CLN HVY** — Heavy Degreasing Wet Clean of Protein/Lipid Pyrolysis Residue
- **PNT BSHL** — Seal Structural Framing & Sub-Surfaces with Pigmented Shellac Vapor/Odor Barrier
- **CLN HYD** — Hydroxyl Generator Odor Counteractant Deployment (3 Days Continuous Operation)

**IICRC S700-Compliant Insurance Narrative:**
Field evaluation following a residential kitchen cooking fire identified widespread deposition of lipid and proteinaceous pyrolysis residues across the kitchen cabinetry, ceiling plane, and contiguous first-floor wall surfaces. Per **ANSI/IICRC S700 Standard for Professional Fire and Smoke Damage Restoration**, protein and grease fire residues produce a tenacious, low-visibility yellow-brown film that bonds chemically to painted and finished substrates and emits persistent malodorous volatile organic compounds.

Standard dust wiping is insufficient for lipid-bound smoke particulates. Per **ANSI/IICRC S700 principles of soot removal**, dry chemical vulcanized rubber sponging followed by alkaline surfactant degreasing agitation is required to break the surface tension of the protein film prior to repainting. Thermally impacted cabinetry framing requires encapsulation with a high-solids pigmented shellac vapor sealant to lock in residual char odors. Furthermore, continuous deployment of a commercial hydroxyl radical generator for 72 hours is necessary to oxidize gas-phase odor molecules penetrated into porous structural cavities safely within an occupied structure.

**IICRC & Policy Compliance Checklist:**
- [x] Smoke residue type identified (Protein/Lipid Pyrolysis) per ANSI/IICRC S700
- [x] Multi-stage cleaning protocol (dry chemical sponge + alkaline wet clean) justified prior to coating
- [x] Vapor encapsulation (shellac) and gaseous oxidation (hydroxyl) justified to prevent odor bleed-through

**Missing/Required Information:**
None.`,
    },
  },
];

const SEED_LEARNED_DOCS: LearnedCarrierDocument[] = [
  {
    id: 'learned-seed-1',
    timestamp: Date.now() - 300000000,
    fileName: 'StateFarm_IN_Claim_Approval_WaterMitigation.pdf',
    fileType: 'PDF',
    outcome: 'ACCEPTANCE',
    carrierName: 'State Farm (Indiana Region)',
    standardApplied: 'S500',
    summary:
      'Full approval of 4-day LGR dehumidification, axial air movers, and 2-foot drywall flood cuts when backed by baseline vs. affected WME moisture readings and S500 psychrometric references.',
    extractedRules: [
      'Always state both the affected material Moisture Content (% WME) AND the unaffected Dry Standard baseline (e.g., 10-12% WME) to prevent adjuster reductions on drying days.',
      'Cite ANSI/IICRC S500 Section 12 psychrometric calculations when justifying LGR dehumidifier and air mover counts per chamber.',
      'Explicitly link destructive flood cuts (24-inch drywall removal) to wet insulation or sill plate saturation to prevent line-item rejection.',
    ],
  },
  {
    id: 'learned-seed-2',
    timestamp: Date.now() - 200000000,
    fileName: 'Carrier_Denial_Letter_MoldContainment_Audit.txt',
    fileType: 'TXT',
    outcome: 'REJECTION',
    carrierName: 'Midwest Mutual Property Insurance',
    standardApplied: 'S520',
    summary:
      'Partial denial of HEPA Air Filtration Device (AFD) and 6-mil containment barrier due to technician notes calling it "precautionary dust control" instead of S520 Condition 3 spore containment.',
    extractedRules: [
      'NEVER describe 6-mil polyethylene barriers or HEPA air scrubbers as "dust control" or "precautionary"; always mandate them under ANSI/IICRC S520 Condition 3 negative pressure engineering controls to prevent aerosolized cross-contamination.',
      'Specify that antimicrobial application is performed AFTER physical wire-brushing and HEPA vacuuming of framing, as carriers reject "spray-only" remediation under S520.',
    ],
  },
];

const SEED_BATCH_ITEMS: BatchJobItem[] = [
  {
    id: 'batch-seed-1',
    roomOrClaimTitle: 'Room 1: Kitchen Supply Line Burst (16x14x8)',
    inputNotes:
      'Braided ice maker line ruptured behind refrigerator. Standing water extracted from ceramic tile, water wicked 8 inches up drywall behind base cabinets. Sill plate at 36% WME vs 11% dry standard. Need 1 LGR dehumidifier, 3 axial air movers, detach toe-kicks and drill weep holes.',
    standard: 'S500',
    status: 'PENDING',
    updatedAt: Date.now() - 3600000,
  },
  {
    id: 'batch-seed-2',
    roomOrClaimTitle: 'Room 2: Basement Utility Room Mold (12x10x8)',
    inputNotes:
      'Visible Condition 3 dark fungal growth across 28 sq ft of lower drywall behind water heater. Musty odor present. Need 6-mil poly containment chamber with zipper, 1 HEPA negative air scrubber, remove drywall 24 inches beyond visible growth, wire-brush and HEPA-vacuum studs.',
    standard: 'S520',
    status: 'PENDING',
    updatedAt: Date.now() - 3500000,
  },
  {
    id: 'batch-seed-3',
    roomOrClaimTitle: 'Room 3: South Roof Slope Storm Intrusion (20x18x9)',
    inputNotes:
      'High wind gust tore off 30 sq ft of shingles over master bedroom. Rain saturated R-38 attic fiberglass insulation and stained ceiling drywall (42% WME). Need emergency UV roof tarp secured with furring strips, ceiling drywall & wet insulation removal, 1 LGR dehumidifier and 4 air movers.',
    standard: 'S540_STORM',
    status: 'PENDING',
    updatedAt: Date.now() - 3400000,
  },
];

export const getStandardConfig = (): StandardConfig => {
  try {
    const stored = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(DEFAULT_CONFIG));
      return DEFAULT_CONFIG;
    }
    return { ...DEFAULT_CONFIG, ...JSON.parse(stored) };
  } catch {
    return DEFAULT_CONFIG;
  }
};

export const saveStandardConfig = (config: StandardConfig): StandardConfig => {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  return config;
};

export const getDraftInput = (): string => {
  try {
    return localStorage.getItem(DRAFT_INPUT_KEY) || '';
  } catch {
    return '';
  }
};

export const saveDraftInput = (text: string): void => {
  try {
    localStorage.setItem(DRAFT_INPUT_KEY, text);
  } catch {
    // ignore storage quota errors
  }
};

export const getLastMode = (): AppMode => {
  try {
    const val = localStorage.getItem(LAST_MODE_KEY) as AppMode | null;
    if (val && Object.values(AppMode).includes(val)) {
      return val;
    }
    return AppMode.TRANSLATOR;
  } catch {
    return AppMode.TRANSLATOR;
  }
};

export const saveLastMode = (mode: AppMode): void => {
  try {
    localStorage.setItem(LAST_MODE_KEY, mode);
  } catch {
    // ignore
  }
};

export const getBatchItems = (): BatchJobItem[] => {
  try {
    const stored = localStorage.getItem(BATCH_QUEUE_KEY);
    if (!stored) {
      localStorage.setItem(BATCH_QUEUE_KEY, JSON.stringify(SEED_BATCH_ITEMS));
      return SEED_BATCH_ITEMS;
    }
    return JSON.parse(stored);
  } catch {
    return SEED_BATCH_ITEMS;
  }
};

export const saveBatchItems = (items: BatchJobItem[]): BatchJobItem[] => {
  try {
    localStorage.setItem(BATCH_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
  return items;
};

export const resetSampleBatch = (): BatchJobItem[] => {
  localStorage.setItem(BATCH_QUEUE_KEY, JSON.stringify(SEED_BATCH_ITEMS));
  return SEED_BATCH_ITEMS;
};

export const getLearnedDocuments = (): LearnedCarrierDocument[] => {
  try {
    const stored = localStorage.getItem(LEARNED_DOCS_KEY);
    if (!stored) {
      localStorage.setItem(LEARNED_DOCS_KEY, JSON.stringify(SEED_LEARNED_DOCS));
      return SEED_LEARNED_DOCS;
    }
    return JSON.parse(stored);
  } catch {
    return SEED_LEARNED_DOCS;
  }
};

export const saveLearnedDocument = (
  doc: Omit<LearnedCarrierDocument, 'id' | 'timestamp'>
): LearnedCarrierDocument => {
  const current = getLearnedDocuments();
  const newDoc: LearnedCarrierDocument = {
    ...doc,
    id: `doc-${Date.now()}`,
    timestamp: Date.now(),
  };
  const updated = [newDoc, ...current];
  localStorage.setItem(LEARNED_DOCS_KEY, JSON.stringify(updated));
  return newDoc;
};

export const deleteLearnedDocument = (id: string): LearnedCarrierDocument[] => {
  const current = getLearnedDocuments();
  const updated = current.filter(item => item.id !== id);
  localStorage.setItem(LEARNED_DOCS_KEY, JSON.stringify(updated));
  return updated;
};

export const getActiveLearnedRules = (standard?: IICRCStandard): string[] => {
  const docs = getLearnedDocuments();
  const relevant =
    standard && standard !== 'MULTI_AUTO'
      ? docs.filter(
          d => d.standardApplied === standard || d.standardApplied === 'MULTI_AUTO'
        )
      : docs;
  return relevant.flatMap(d =>
    d.extractedRules.map(
      rule => `[${d.outcome} - ${d.carrierName} (${d.standardApplied})]: ${rule}`
    )
  );
};

export const getHistory = (): HistoryItem[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_EXAMPLES));
      return SEED_EXAMPLES;
    }
    return JSON.parse(stored);
  } catch {
    return SEED_EXAMPLES;
  }
};

export const saveToHistory = (
  input: string,
  result: TranslationResult,
  tags: string[] = [],
  standard?: IICRCStandard
): HistoryItem => {
  const current = getHistory();

  const newItem: HistoryItem = {
    id: Date.now().toString() + '-' + Math.random().toString(36).slice(2, 6),
    timestamp: Date.now(),
    input,
    result,
    tags,
    standard,
  };
  const updated = [newItem, ...current];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return newItem;
};

export const updateHistoryItemAudit = (
  historyId: string,
  mockAudit: MockAuditResult
): HistoryItem[] => {
  const current = getHistory();
  const updated = current.map(item =>
    item.id === historyId
      ? { ...item, result: { ...item.result, mockAudit } }
      : item
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const clearHistory = () => {
  localStorage.removeItem(STORAGE_KEY);
};

export const deleteHistoryItem = (id: string) => {
  const current = getHistory();
  const updated = current.filter(item => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

// ==========================================
// 1. On-Site Emergency Quotes & Authorizations
// ==========================================

const SEED_QUOTES: HomeownerQuote[] = [
  {
    id: 'quote-seed-1',
    claimTitle: 'Master Bathroom & Hallway Category 2 Water Mitigation',
    customerName: 'Eleanor Vance',
    propertyAddress: '4822 Meridian St, Indianapolis, IN 46208',
    phone: '(317) 555-0192',
    email: 'evance@example.com',
    deductibleAmount: 1000,
    totalEstimateLow: 3200,
    totalEstimateHigh: 4100,
    recommendedTotal: 3680,
    estimatedCarrierPortion: 2680,
    estimatedHomeownerPortion: 1000,
    plainEnglishSummary:
      'Emergency mitigation to stop active wicking, extract contaminated water from the master bath and subfloor, prevent mold growth, and dry structural wood studs using specialized low-grain dehumidifiers and high-velocity air movers.',
    emergencyUrgencyNotice:
      'Per ANSI/IICRC S500 Section 10, standing Category 2 water amplifies into hazardous Category 3 black water and Condition 3 fungal contamination within 48 to 72 hours. Immediate drying is legally required under your policy "Duties After Loss" clause.',
    standard: 'S500',
    jurisdiction: 'IN_HO3',
    approvalProbability: 94,
    carrierApprovalFeedback:
      'High likelihood of carrier approval: Line items align with standard Xactimate unit pricing and Indiana Code IC 27-4-1.5 duty-to-mitigate provisions. Pin-meter WME readings are properly cited.',
    vulnerableItems: [
      'Day 4 Dehumidifier: Ensure daily dry log shows relative humidity still above 50 GPP.',
    ],
    contractorNotes:
      'Customer informed that rebuild of vanities and vinyl plank flooring will be scoped separately under dwelling structural coverage.',
    isSigned: true,
    signerName: 'Eleanor Vance',
    signedAt: Date.now() - 43200000,
    createdAt: Date.now() - 43200000,
    syncStatus: 'SYNCED',
    lineItems: [
      {
        id: 'li-1',
        code: 'WTR EXT',
        description: 'Emergency Water Extraction from Hard Surface / Subfloor',
        quantity: 280,
        unit: 'SF',
        unitPrice: 0.85,
        total: 238,
        carrierCategory: 'Extraction',
        approvalRisk: 'LOW',
        defenseNote: 'Direct extraction prevents deep penetration into joist cavities.',
      },
      {
        id: 'li-2',
        code: 'WTR DHM',
        description: 'LGR Dehumidifier (110-159 PPD) - 4 Days',
        quantity: 4,
        unit: 'Days',
        unitPrice: 145.0,
        total: 580,
        carrierCategory: 'Dehumidification',
        approvalRisk: 'LOW',
        defenseNote: 'S500 Section 12 sizing based on 2,240 CF drying chamber.',
      },
      {
        id: 'li-3',
        code: 'WTR DRY',
        description: 'Axial Air Mover - High Velocity (4 units, 4 days)',
        quantity: 16,
        unit: 'Unit-Days',
        unitPrice: 38.5,
        total: 616,
        carrierCategory: 'Air Movement',
        approvalRisk: 'LOW',
        defenseNote: 'Calculated at 1 unit per 70 sq ft of wet surface.',
      },
      {
        id: 'li-4',
        code: 'WTR WALL',
        description: '24" Controlled Flood Cut on Gypsum Board (Drywall Tear Out)',
        quantity: 42,
        unit: 'LF',
        unitPrice: 14.8,
        total: 621.6,
        carrierCategory: 'Demolition',
        approvalRisk: 'LOW',
        defenseNote: 'Required to extract wet cellulose insulation and dry sill plates.',
      },
      {
        id: 'li-5',
        code: 'WTR GRD',
        description: 'EPA-Registered Antimicrobial Spray Application',
        quantity: 280,
        unit: 'SF',
        unitPrice: 0.55,
        total: 154,
        carrierCategory: 'Decontamination',
        approvalRisk: 'LOW',
        defenseNote: 'Justified under Category 2 water hygiene protocol.',
      },
      {
        id: 'li-6',
        code: 'WTR EQUIP',
        description: 'Equipment Setup, Takedown & Daily Monitoring Psychrometric Log',
        quantity: 4,
        unit: 'Trips',
        unitPrice: 95.0,
        total: 380,
        carrierCategory: 'Supervision & EVV',
        approvalRisk: 'LOW',
        defenseNote: 'Mandated to record GPP, WME and ambient psychrometric differential.',
      },
      {
        id: 'li-7',
        code: 'WTR BARR',
        description: 'Containment Barrier Poly Sheeting (Negative Air Seal)',
        quantity: 1,
        unit: 'EA',
        unitPrice: 185.0,
        total: 185,
        carrierCategory: 'Containment',
        approvalRisk: 'LOW',
        defenseNote: 'Isolates master bath to concentrate dehumidification efficiency.',
      },
    ],
  },
];

export const getQuotes = (): HomeownerQuote[] => {
  try {
    const stored = localStorage.getItem(QUOTES_STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(QUOTES_STORAGE_KEY, JSON.stringify(SEED_QUOTES));
      return SEED_QUOTES;
    }
    return JSON.parse(stored);
  } catch {
    return SEED_QUOTES;
  }
};

export const saveQuote = (quote: HomeownerQuote): HomeownerQuote => {
  const current = getQuotes();
  const existingIdx = current.findIndex(q => q.id === quote.id);
  let updated: HomeownerQuote[];

  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = quote;
  } else {
    updated = [quote, ...current];
  }

  localStorage.setItem(QUOTES_STORAGE_KEY, JSON.stringify(updated));
  return quote;
};

export const getQuoteById = (id: string): HomeownerQuote | undefined => {
  return getQuotes().find(q => q.id === id);
};

export const deleteQuote = (id: string): HomeownerQuote[] => {
  const current = getQuotes();
  const updated = current.filter(q => q.id !== id);
  localStorage.setItem(QUOTES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const updateQuoteSignature = (
  quoteId: string,
  signatureDataUrl: string,
  signerName: string
): HomeownerQuote | undefined => {
  const quote = getQuoteById(quoteId);
  if (!quote) return undefined;

  const updated: HomeownerQuote = {
    ...quote,
    isSigned: true,
    signatureDataUrl,
    signerName,
    signedAt: Date.now(),
  };

  saveQuote(updated);
  return updated;
};

/**
 * Client-Side Offline Quote Calculator:
 * Runs 100% offline with zero network latency, allowing instant on-site quoting.
 */
export const calculateOfflineQuote = (params: {
  claimTitle: string;
  customerName: string;
  propertyAddress: string;
  phone?: string;
  deductibleAmount: number;
  standard: IICRCStandard;
  jurisdiction: PolicyJurisdiction;
  rooms: Array<{
    name: string;
    lengthFt: number;
    widthFt: number;
    heightFt: number;
    category: '1' | '2' | '3';
    evaporationClass: '1' | '2' | '3' | '4';
    floodCutLf?: number;
    daysNeeded?: number;
  }>;
}): HomeownerQuote => {
  const days = params.rooms[0]?.daysNeeded || 3;
  let totalSqFt = 0;
  let totalCuFt = 0;
  let totalFloodCutLf = 0;

  params.rooms.forEach(r => {
    const sqFt = r.lengthFt * r.widthFt;
    totalSqFt += sqFt;
    totalCuFt += sqFt * r.heightFt;
    totalFloodCutLf += r.floodCutLf || (r.lengthFt + r.widthFt) * 0.8;
  });

  totalSqFt = Math.max(120, totalSqFt);
  totalCuFt = Math.max(960, totalCuFt);

  // Psychrometric equipment requirements
  const requiredLgrUnits = Math.max(1, Math.ceil(totalCuFt / (50 * 110)));
  const requiredAirMovers = Math.max(2, Math.ceil(totalSqFt / 55) + 1);

  const lineItems: QuoteLineItem[] = [
    {
      id: 'li-ext',
      code: 'WTR EXT',
      description: 'Emergency Water Extraction & Standing Fluid Evacuation',
      quantity: totalSqFt,
      unit: 'SF',
      unitPrice: 0.88,
      total: Math.round(totalSqFt * 0.88 * 100) / 100,
      carrierCategory: 'Extraction',
      approvalRisk: 'LOW',
      defenseNote: 'Mitigates deep structural moisture migration into subflooring.',
    },
    {
      id: 'li-dhm',
      code: 'WTR DHM',
      description: `LGR Dehumidifier (110-159 PPD) - ${requiredLgrUnits} Unit(s) for ${days} Days`,
      quantity: requiredLgrUnits * days,
      unit: 'Unit-Days',
      unitPrice: 148.0,
      total: Math.round(requiredLgrUnits * days * 148.0 * 100) / 100,
      carrierCategory: 'Dehumidification',
      approvalRisk: 'LOW',
      defenseNote: `S500 Section 12 psychrometric formula based on ${totalCuFt} CF drying chamber.`,
    },
    {
      id: 'li-dry',
      code: 'WTR DRY',
      description: `Axial Air Mover - High Velocity (${requiredAirMovers} Units for ${days} Days)`,
      quantity: requiredAirMovers * days,
      unit: 'Unit-Days',
      unitPrice: 39.5,
      total: Math.round(requiredAirMovers * days * 39.5 * 100) / 100,
      carrierCategory: 'Air Movement',
      approvalRisk: 'LOW',
      defenseNote: `Calculated at 1 per 50-70 SF to sustain boundary layer evaporation.`,
    },
  ];

  if (totalFloodCutLf > 0) {
    lineItems.push({
      id: 'li-wall',
      code: 'WTR WALL',
      description: 'Controlled Flood Cut on Gypsum Board (Drywall & Insulation Removal)',
      quantity: Math.round(totalFloodCutLf),
      unit: 'LF',
      unitPrice: 15.25,
      total: Math.round(totalFloodCutLf * 15.25 * 100) / 100,
      carrierCategory: 'Demolition',
      approvalRisk: 'LOW',
      defenseNote: 'Necessary to access and dry saturated bottom wall plates.',
    });
  }

  lineItems.push({
    id: 'li-grd',
    code: 'WTR GRD',
    description: 'EPA-Registered Plant-Based Antimicrobial Decontamination Wash',
    quantity: totalSqFt,
    unit: 'SF',
    unitPrice: 0.58,
    total: Math.round(totalSqFt * 0.58 * 100) / 100,
    carrierCategory: 'Decontamination',
    approvalRisk: 'LOW',
    defenseNote: 'Suppresses microbial colonization per S500 / S520 guidelines.',
  });

  lineItems.push({
    id: 'li-mon',
    code: 'WTR MON',
    description: 'Equipment Setup, Takedown & Daily Psychrometric Monitoring Visit',
    quantity: days,
    unit: 'Visits',
    unitPrice: 98.0,
    total: Math.round(days * 98.0 * 100) / 100,
    carrierCategory: 'Supervision & EVV',
    approvalRisk: 'LOW',
    defenseNote: 'Records daily temperature, relative humidity, GPP and WME drying targets.',
  });

  const sum = lineItems.reduce((acc, curr) => acc + curr.total, 0);
  const recommendedTotal = Math.round(sum);
  const totalEstimateLow = Math.round(recommendedTotal * 0.92);
  const totalEstimateHigh = Math.round(recommendedTotal * 1.12);
  const deductible = params.deductibleAmount || 1000;
  const estimatedCarrierPortion = Math.max(0, recommendedTotal - deductible);
  const estimatedHomeownerPortion = Math.min(recommendedTotal, deductible);

  return {
    id: `quote-${Date.now()}`,
    claimTitle: params.claimTitle || 'On-Site Emergency Mitigation Quote',
    customerName: params.customerName || 'Property Owner',
    propertyAddress: params.propertyAddress || 'On-Site Property Inspection',
    phone: params.phone,
    deductibleAmount: deductible,
    totalEstimateLow,
    totalEstimateHigh,
    recommendedTotal,
    estimatedCarrierPortion,
    estimatedHomeownerPortion,
    plainEnglishSummary: `Emergency mitigation services designed to rapidly remove moisture, stop water migration, prevent toxic mold colonization, and stabilize your home structure using specialized drying equipment.`,
    emergencyUrgencyNotice: `According to standard homeowner insurance policies (Indiana IC 27-4-1.5 & ISO HO-3), policyholders have an explicit duty to immediately mitigate property damage. Delaying mitigation risks secondary mold damage that is often excluded under insurance caps.`,
    lineItems,
    standard: params.standard,
    jurisdiction: params.jurisdiction,
    approvalProbability: 92,
    carrierApprovalFeedback: `All line items align with standard Xactimate restoration pricing and ANSI/IICRC S500/S520 guidelines with low adjuster denial risk.`,
    vulnerableItems: [],
    contractorNotes: 'Offline estimate computed at point of emergency service.',
    isSigned: false,
    createdAt: Date.now(),
    syncStatus: 'LOCAL_ONLY',
  };
};

// ==========================================
// 2. Room-by-Room Damage Intake
// ==========================================

const SEED_INTAKES: RoomIntakeItem[] = [
  {
    id: 'intake-1',
    roomName: 'Kitchen & Pantry',
    lengthFt: 18,
    widthFt: 14,
    heightFt: 9,
    category: '2',
    evaporationClass: '2',
    affectedMaterials: ['Oak Hardwood Flooring', 'Gypsum Drywall Base', 'Cabinet Toe Kicks'],
    affectedWme: 38.5,
    dryStandardWme: 11.0,
    notes: 'Burst supply line behind dishwasher. Spongy subfloor, baseboard swelling.',
    recommendedDehumUnits: 1,
    recommendedAirMovers: 4,
  },
  {
    id: 'intake-2',
    roomName: 'Main Floor Hallway',
    lengthFt: 16,
    widthFt: 6,
    heightFt: 8,
    category: '2',
    evaporationClass: '2',
    affectedMaterials: ['Baseboards', 'Drywall Cavity', 'Underlayment'],
    affectedWme: 29.2,
    dryStandardWme: 10.8,
    notes: 'Water tracked down hallway. Needs 2 air movers and wall cavity injection drying.',
    recommendedDehumUnits: 0,
    recommendedAirMovers: 2,
  },
];

export const getRoomIntakes = (): RoomIntakeItem[] => {
  try {
    const stored = localStorage.getItem(INTAKES_STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(INTAKES_STORAGE_KEY, JSON.stringify(SEED_INTAKES));
      return SEED_INTAKES;
    }
    return JSON.parse(stored);
  } catch {
    return SEED_INTAKES;
  }
};

export const saveRoomIntake = (intake: RoomIntakeItem): RoomIntakeItem[] => {
  const current = getRoomIntakes();
  const existingIdx = current.findIndex(i => i.id === intake.id);
  let updated: RoomIntakeItem[];

  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = intake;
  } else {
    updated = [intake, ...current];
  }

  localStorage.setItem(INTAKES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const deleteRoomIntake = (id: string): RoomIntakeItem[] => {
  const current = getRoomIntakes();
  const updated = current.filter(i => i.id !== id);
  localStorage.setItem(INTAKES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

const ACTIVE_INTAKE_ROOM_ID_KEY = 'restore_renew_active_intake_room_id_v1';

export const getActiveIntakeRoomId = (): string => {
  try {
    const stored = localStorage.getItem(ACTIVE_INTAKE_ROOM_ID_KEY);
    if (stored) return stored;
    const rooms = getRoomIntakes();
    return rooms[0]?.id || '';
  } catch {
    return '';
  }
};

export const saveActiveIntakeRoomId = (id: string): void => {
  try {
    localStorage.setItem(ACTIVE_INTAKE_ROOM_ID_KEY, id);
  } catch {
    // ignore storage errors
  }
};

export const clearRoomIntakes = () => {
  localStorage.removeItem(INTAKES_STORAGE_KEY);
  localStorage.removeItem(ACTIVE_INTAKE_ROOM_ID_KEY);
};

// ==========================================
// 3. Offline Sync Queue & State Management
// ==========================================

export const getSyncQueue = (): OfflineSyncItem[] => {
  try {
    const stored = localStorage.getItem(OFFLINE_SYNC_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch {
    return [];
  }
};

export const queueSyncItem = (item: Omit<OfflineSyncItem, 'id' | 'queuedAt' | 'status'>): OfflineSyncItem => {
  const current = getSyncQueue();
  const newItem: OfflineSyncItem = {
    ...item,
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    queuedAt: Date.now(),
    status: 'PENDING',
  };
  const updated = [...current, newItem];
  localStorage.setItem(OFFLINE_SYNC_KEY, JSON.stringify(updated));
  return newItem;
};

export const updateSyncItem = (id: string, updates: Partial<OfflineSyncItem>): OfflineSyncItem[] => {
  const current = getSyncQueue();
  const updated = current.map(item => (item.id === id ? { ...item, ...updates } : item));
  localStorage.setItem(OFFLINE_SYNC_KEY, JSON.stringify(updated));
  return updated;
};

export const removeSyncItem = (id: string): OfflineSyncItem[] => {
  const current = getSyncQueue();
  const updated = current.filter(item => item.id !== id);
  localStorage.setItem(OFFLINE_SYNC_KEY, JSON.stringify(updated));
  return updated;
};

export const clearCompletedSyncItems = (): OfflineSyncItem[] => {
  const current = getSyncQueue();
  const updated = current.filter(item => item.status !== 'SYNCED');
  localStorage.setItem(OFFLINE_SYNC_KEY, JSON.stringify(updated));
  return updated;
};

