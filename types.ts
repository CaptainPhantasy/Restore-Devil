export enum AppMode {
  TRANSLATOR = 'TRANSLATOR',
  SITE_INTAKE = 'SITE_INTAKE',
  ROOM_SCANNER = 'ROOM_SCANNER',
  EMERGENCY_QUOTE = 'EMERGENCY_QUOTE',
  DEVILS_ADVOCATE = 'DEVILS_ADVOCATE',
  BATCH = 'BATCH',
  DASHBOARD = 'DASHBOARD',
  KNOWLEDGE_VAULT = 'KNOWLEDGE_VAULT',
  HISTORY = 'HISTORY',
  CHAT = 'CHAT',
  LIVE = 'LIVE',
  DOCUMENTATION = 'DOCUMENTATION',
}

export interface RoomScanSnapshot {
  snapshotId: string;
  capturedAt: string;
  mimeType: string;
  resolution: string;
  linkedCoordinateLabels: string[];
  dataUrl: string;
}

export interface RoomScanData {
  application: string;
  engine: 'webxr' | 'fallback';
  timestamp: string;
  isClosedPolygon: boolean;
  pointsCount: number;
  measurements: {
    unit: 'feet' | 'meters';
    areaSqFt: number;
    areaSqM: number;
    perimeterFeet: number;
    perimeterMeters: number;
    estimatedDimensions: {
      lengthFt: number;
      widthFt: number;
      standardCeilingHeightFt: number;
    };
  };
  wallSegments: Array<{
    wallNumber: number;
    from: string;
    to: string;
    lengthMeters: number;
    lengthFeet: number;
  }>;
  spatialCoordinates: Array<{
    index: number;
    label: string;
    x?: number;
    y?: number;
    z?: number;
    pixelX?: number;
    pixelY?: number;
    linkedSnapshotId?: string;
  }>;
  visualDocumentation?: {
    hasSnapshot: boolean;
    primarySnapshotId?: string;
    capturedAt?: string;
    mimeType?: string;
    linkedCoordinateLabels?: string[];
    snapshotDataUrl?: string;
    snapshots?: RoomScanSnapshot[];
  };
}

export type IICRCStandard = 'S500' | 'S520' | 'S700' | 'S540_STORM' | 'MULTI_AUTO';

export type PolicyJurisdiction = 'IN_HO3' | 'ISO_HO3' | 'COMMERCIAL';

export interface StandardConfig {
  standard: IICRCStandard;
  policyJurisdiction: PolicyJurisdiction;
  includeLineItems: boolean;
  applyRecursiveLearning: boolean;
  largeTextMode?: boolean;
}

export interface StructuredError {
  whatWentWrong: string;
  howToFix?: string;
  howToFixIt?: string;
  whatYouCanDoNow: string;
}

export interface BatchJobItem {
  id: string;
  roomOrClaimTitle: string;
  inputNotes: string;
  standard: IICRCStandard;
  status: 'PENDING' | 'TRANSLATING' | 'AUDITING' | 'COMPLETED' | 'FAILED';
  resultText?: string;
  auditResult?: MockAuditResult;
  error?: StructuredError;
  updatedAt: number;
}

export interface LearnedCarrierDocument {
  id: string;
  timestamp: number;
  fileName: string;
  fileType: string;
  outcome: 'ACCEPTANCE' | 'REJECTION';
  carrierName: string;
  standardApplied: IICRCStandard;
  extractedRules: string[];
  summary: string;
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface MockAuditResult {
  riskScore: 'LOW' | 'MEDIUM' | 'HIGH';
  auditorFeedback: string;
  missingCriteria: string[];
}

export interface TranslationResult {
  text: string;
  groundingChunks?: GroundingChunk[];
  mockAudit?: MockAuditResult;
  standardUsed?: IICRCStandard;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  isThinking?: boolean;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  input: string;
  result: TranslationResult;
  tags?: string[];
  standard?: IICRCStandard;
}

export interface ImageAttachment {
  data: string; // Base64 string
  mimeType: string;
  previewUrl: string;
  fileName?: string;
}

// --- New High-ROI Features Types ---

export interface QuoteLineItem {
  id: string;
  code: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  carrierCategory: string;
  approvalRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  defenseNote: string;
}

export interface HomeownerQuote {
  id: string;
  claimTitle: string;
  customerName: string;
  propertyAddress: string;
  phone?: string;
  email?: string;
  deductibleAmount: number;
  totalEstimateLow: number;
  totalEstimateHigh: number;
  recommendedTotal: number;
  estimatedCarrierPortion: number;
  estimatedHomeownerPortion: number;
  plainEnglishSummary: string;
  emergencyUrgencyNotice: string;
  lineItems: QuoteLineItem[];
  standard: IICRCStandard;
  jurisdiction: PolicyJurisdiction;
  approvalProbability: number; // 0-100%
  carrierApprovalFeedback: string;
  vulnerableItems: string[];
  contractorNotes: string;
  isSigned: boolean;
  signatureDataUrl?: string;
  signerName?: string;
  signedAt?: number;
  createdAt: number;
  syncStatus: 'SYNCED' | 'PENDING' | 'LOCAL_ONLY';
}

export interface DevilsAdvocateObjection {
  id: string;
  adjusterQuestion: string;
  carrierPerspective: string;
  contractorRebuttal: string;
  standardCitation: string;
  dangerLevel: 'CRITICAL' | 'MODERATE' | 'LOW';
}

export interface DevilsAdvocatePlaybook {
  quoteId?: string;
  claimTitle: string;
  carrierLikelihoodScore: number;
  summaryOfVulnerabilities: string;
  objections: DevilsAdvocateObjection[];
  recommendedVerbatimScript: string;
}

export interface RoomIntakeItem {
  id: string;
  roomName: string;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  measuredSqFt?: number;
  perimeterLf?: number;
  spatialScanData?: RoomScanData;
  category: '1' | '2' | '3';
  evaporationClass: '1' | '2' | '3' | '4';
  affectedMaterials: string[];
  affectedWme: number;
  dryStandardWme: number;
  notes: string;
  photo?: ImageAttachment;
  aiIdentifiedDamage?: string;
  recommendedDehumUnits: number;
  recommendedAirMovers: number;
}


export interface OfflineSyncItem {
  id: string;
  type: 'TRANSLATION' | 'QUOTE' | 'AUDIT' | 'INTAKE' | 'PLAYBOOK';
  title: string;
  payload: any;
  queuedAt: number;
  status: 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';
  lastError?: string;
}

export interface CarrierApprovalScore {
  probabilityScore: number; // 0 - 100
  verdict: 'HIGHLY_LIKELY' | 'MODERATE_SCRUTINY' | 'HIGH_DENIAL_RISK';
  keyRiskFactors: string[];
  recommendedDefenses: string[];
  optimizedNarrativeSnippet?: string;
}