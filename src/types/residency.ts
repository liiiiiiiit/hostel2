export type ResidencyLanguage = 'fa' | 'en' | 'ru' | 'hy';
export type ResidencyTranslation = Record<ResidencyLanguage, string>;

export const residencyIntakeStatuses = ['noPermit', 'validPermit', 'expiredPermit', 'unsurePermit'] as const;
export type ResidencyIntakeStatus = typeof residencyIntakeStatuses[number];
export type ResidencyIntake = {
  fullName?: string;
  nationality?: string;
  currentCountry?: string;
  permitStatus?: ResidencyIntakeStatus;
  deadline?: string;
  contactPhone?: string;
};

export const residencyWorkflow = {
  draft: ['submitted', 'withdrawn'],
  submitted: ['review', 'withdrawn', 'cancelled'],
  review: ['consultation', 'information', 'documents', 'quotation', 'preparation', 'hold', 'cancelled', 'withdrawn'],
  consultation: ['review', 'information', 'documents', 'quotation', 'hold', 'cancelled', 'withdrawn'],
  information: ['review', 'documents', 'hold', 'cancelled', 'withdrawn'],
  documents: ['document_review', 'hold', 'cancelled', 'withdrawn'],
  document_review: ['documents', 'quotation', 'preparation', 'hold', 'cancelled', 'withdrawn'],
  quotation: ['payment', 'preparation', 'hold', 'cancelled', 'withdrawn'],
  payment: ['preparation', 'hold', 'cancelled', 'withdrawn'],
  preparation: ['ready', 'completed', 'documents', 'hold', 'cancelled', 'withdrawn'],
  ready: ['authority', 'preparation', 'hold', 'cancelled', 'withdrawn'],
  authority: ['additional', 'outcome', 'hold'],
  additional: ['authority', 'outcome', 'hold'],
  outcome: ['completed', 'hold'],
  hold: ['review', 'cancelled', 'withdrawn'],
  completed: ['archived'],
  withdrawn: ['archived'],
  cancelled: ['archived'],
  archived: [],
} as const;
export type ResidencyStatus = keyof typeof residencyWorkflow;

export interface ResidencySource {
  url: string;
  authority: string;
  reference: string;
  effectiveDate: string;
  verifiedOn: string;
  nextReview: string;
  conditions: ResidencyTranslation;
  summary: ResidencyTranslation;
}

export interface ResidencyRequirement {
  key: string;
  title: ResidencyTranslation;
  instructions: ResidencyTranslation;
  required: boolean;
}

export interface ResidencyService {
  id: string;
  slug: string;
  version: number;
  status: 'draft' | 'published' | 'hidden' | 'archived';
  category: ResidencyTranslation;
  title: ResidencyTranslation;
  description: ResidencyTranslation;
  details: ResidencyTranslation;
  eligibility: ResidencyTranslation;
  process: ResidencyTranslation;
  faq: ResidencyTranslation;
  terms: ResidencyTranslation;
  duration: ResidencyTranslation;
  extraCosts: ResidencyTranslation;
  cover: string;
  featured: boolean;
  priority: number;
  priceMode: 'fixed' | 'starting' | 'quote' | 'free' | 'consultation';
  fee: number | null;
  governmentEstimate: number | null;
  consultation: boolean;
  sources: ResidencySource[];
  checklist: ResidencyRequirement[];
}

export const residencyFlagDefaults = {
  publicPages: false, applications: false, specialists: false, documents: false,
  scheduling: false, finance: false, email: false,
};
export type ResidencyFlags = typeof residencyFlagDefaults;


export interface AssessmentField {
  key: string;
  label: ResidencyTranslation;
  options: {key:string;label:ResidencyTranslation}[];
  required: boolean;
  visibleWhen: {field:string;option:string}|null;
}
