import {
  HistoryItem,
  TranslationResult,
  StandardConfig,
  LearnedCarrierDocument,
  IICRCStandard,
  BatchJobItem,
  AppMode,
  MockAuditResult,
} from '../types';

const STORAGE_KEY = 'restore_renew_auditor_history_v2';
const CONFIG_STORAGE_KEY = 'restore_renew_standard_config_v2';
const LEARNED_DOCS_KEY = 'restore_renew_learned_docs_v2';
const BATCH_QUEUE_KEY = 'restore_renew_batch_queue_v1';
const DRAFT_INPUT_KEY = 'restore_renew_draft_input_v1';
const LAST_MODE_KEY = 'restore_renew_last_mode_v1';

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
