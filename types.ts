export enum AppMode {
  TRANSLATOR = 'TRANSLATOR',
  BATCH = 'BATCH',
  DASHBOARD = 'DASHBOARD',
  KNOWLEDGE_VAULT = 'KNOWLEDGE_VAULT',
  HISTORY = 'HISTORY',
  CHAT = 'CHAT',
  LIVE = 'LIVE',
  DOCUMENTATION = 'DOCUMENTATION'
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
  howToFix: string;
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