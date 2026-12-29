export type ActiveTab = 'overview' | 'transcribe' | 'collate' | 'verify' | 'archive';

export interface CodicologyProfile {
  scriptType: string;
  scriptDetails: string;
  inkAnalysis: string;
  supportType: string;
  paperCondition: string;
  layoutAndLines: string;
  illuminationAndFrames: string;
  marginaliaFeatures: string;
  catchwordsAndMarks: string;
  estimatedEra: string;
}

export interface UncertainReading {
  location: string;
  reading: string;
  reason: string;
}

export interface TranscriptionResult {
  transcription: string;
  marginaliaTranscription: string;
  rubricationNotes: string;
  scriptConfidenceNote: string;
  codicology: CodicologyProfile;
  paleographicObservations: string[];
  uncertainReadings: UncertainReading[];
}

export interface WitnessInput {
  id: string;
  label: string;
  description: string;
  text: string;
}

export type VariantCategory =
  | 'زيادة'
  | 'نقص'
  | 'تصحيف'
  | 'تحريف'
  | 'تقديم وتأخير'
  | 'بدل'
  | 'ضبط وإعراب';

export type VariantSeverity = 'جوهري' | 'لفظي' | 'شكلي';

export interface WitnessReading {
  witnessLabel: string;
  reading: string;
}

export interface TextVariant {
  index: number;
  location: string;
  category: VariantCategory;
  severity: VariantSeverity;
  baseReading: string;
  witnessReadings: WitnessReading[];
  recommendedReading: string;
  reasoning: string;
  apparatusLine: string;
}

export interface WitnessEvaluation {
  witnessLabel: string;
  assessment: string;
  notablePatterns: string;
}

export interface CollationResult {
  summary: string;
  reconstructedText: string;
  editorialPrinciplesApplied: string[];
  witnessEvaluations: WitnessEvaluation[];
  variants: TextVariant[];
}

export interface GroundedSource {
  url: string;
  title: string;
}

export interface VerifiedEntity {
  index: number;
  term: string;
  vocalization: string;
  category: string;
  datesOrRegion: string;
  definition: string;
  primarySources: string[];
  footnoteDraft: string;
  verificationNote?: string;
}

export interface VerificationResult {
  structured: boolean;
  overview: string;
  entities: VerifiedEntity[];
  compiledFootnotes: string;
  rawMarkdown: string;
  sources: GroundedSource[];
}

export interface ArchiveEntry {
  id: string;
  type: 'transcribe' | 'collate' | 'verify';
  title: string;
  subtitle: string;
  createdAt: string;
  payload: TranscriptionResult | CollationResult | VerificationResult;
  meta?: Record<string, string>;
}
