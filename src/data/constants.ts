import type {
  Official,
  PetitionCategory,
  PetitionStatus,
  Priority,
} from '../types/petition';

export const OVERDUE_THRESHOLD_DAYS = 7;

export const STATUS_ORDER: PetitionStatus[] = [
  'Received',
  'Allocated',
  'Under Enquiry',
  'Action Taken',
  'Disposed',
];

export const NEXT_STATUS_MAP: Record<PetitionStatus, PetitionStatus | null> = {
  Received: 'Allocated',
  Allocated: 'Under Enquiry',
  'Under Enquiry': 'Action Taken',
  'Action Taken': 'Disposed',
  Disposed: null,
};

export const STATUS_ACTION_LABEL: Record<PetitionStatus, string> = {
  Received: 'Mark Allocated',
  Allocated: 'Mark Under Enquiry',
  'Under Enquiry': 'Mark Action Taken',
  'Action Taken': 'Mark Disposed',
  Disposed: 'Completed',
};

export const STATUS_BADGE_STYLES: Record<
  PetitionStatus,
  { bg: string; text: string; border: string; chartColor: string }
> = {
  Received: {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    chartColor: '#64748b',
  },
  Allocated: {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    chartColor: '#2563eb',
  },
  'Under Enquiry': {
    bg: 'bg-violet-50',
    text: 'text-violet-700',
    border: 'border-violet-200',
    chartColor: '#7c3aed',
  },
  'Action Taken': {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    chartColor: '#d97706',
  },
  Disposed: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    chartColor: '#10b981',
  },
};

export const PUBLIC_STAGE_DESCRIPTIONS: Record<PetitionStatus, string> = {
  Received:
    'Your petition has been received and logged at the Sub-Collector Office inward counter, Padmanabhapuram.',
  Allocated:
    'Your petition has been assigned to the concerned revenue or field official for verification.',
  'Under Enquiry':
    'Field verification and record review are currently in progress with the assigned department.',
  'Action Taken':
    'Preliminary action or field intervention has been initiated. Final review is underway.',
  Disposed:
    'This petition has been officially resolved and closed. Please contact the Sub-Collector Office for copy requests.',
};

export const VILLAGE_TALUK_MAP: Record<string, string> = {
  Thuckalay: 'Kalkulam Taluk',
  Kalkulam: 'Kalkulam Taluk',
  Vilavancode: 'Vilavancode Taluk',
  Thiruvattar: 'Thiruvattar Taluk',
  Killiyoor: 'Killiyoor Taluk',
  Munchirai: 'Vilavancode Taluk',
  Kulasekharam: 'Thiruvattar Taluk',
  Eraniel: 'Kalkulam Taluk',
  Colachel: 'Kalkulam Taluk',
  Marthandam: 'Vilavancode Taluk',
  Karungal: 'Killiyoor Taluk',
  Padmanabhapuram: 'Kalkulam Taluk',
};

export const VILLAGES = Object.keys(VILLAGE_TALUK_MAP);

export const CATEGORIES: PetitionCategory[] = [
  'Land Patta',
  'Drinking Water',
  'Road Repair',
  'Ration Card',
  'Streetlight',
  'Encroachment',
  'Welfare Pension',
  'Drainage',
];

export const OFFICIALS: Official[] = [
  {
    id: 'off-tahsildar-klk',
    name: 'R. Srinivasan',
    designation: 'Tahsildar',
    jurisdiction: 'Kalkulam Taluk',
    shortLabel: 'Tahsildar Kalkulam',
  },
  {
    id: 'off-ri-thk',
    name: 'S. Murugesan',
    designation: 'Revenue Inspector',
    jurisdiction: 'Thuckalay Firka',
    shortLabel: 'RI Thuckalay',
  },
  {
    id: 'off-ri-vlv',
    name: 'K. Bhavani',
    designation: 'Revenue Inspector',
    jurisdiction: 'Vilavancode Firka',
    shortLabel: 'RI Vilavancode',
  },
  {
    id: 'off-vao-trv',
    name: 'P. Subramanian',
    designation: 'Village Admin. Officer',
    jurisdiction: 'Thiruvattar',
    shortLabel: 'VAO Thiruvattar',
  },
  {
    id: 'off-surveyor-ern',
    name: 'M. Selvamani',
    designation: 'Taluk Surveyor',
    jurisdiction: 'Eraniel & Colachel',
    shortLabel: 'Surveyor Eraniel',
  },
  {
    id: 'off-ae-roads',
    name: 'A. Aravind',
    designation: 'Asst. Engineer',
    jurisdiction: 'Rural Roads & Water',
    shortLabel: 'AE Rural Works',
  },
];

export interface DemoExtractionTemplate {
  label: string;
  fileName: string;
  petitionerName: string;
  phone: string;
  village: string;
  category: PetitionCategory;
  subject: string;
  priority: Priority;
  assignedOfficialId: string;
}

export const AI_EXTRACTION_TEMPLATES: DemoExtractionTemplate[] = [
  {
    label: 'Joint Patta Subdivision Scan',
    fileName: 'PETITION_2026_DEC_0419.jpg',
    petitionerName: 'K. Murugesan',
    phone: '+91 94432 87610',
    village: 'Thuckalay',
    category: 'Land Patta',
    subject:
      'Request for issuance of joint patta and subdivision survey for Survey No. 248/3B, Thuckalay Village.',
    priority: 'Urgent',
    assignedOfficialId: 'off-tahsildar-klk',
  },
  {
    label: 'Drinking Water Pipeline Request',
    fileName: 'PETITION_2026_DEC_0420.jpg',
    petitionerName: 'T. Rani Ammal',
    phone: '+91 98421 55409',
    village: 'Colachel',
    category: 'Drinking Water',
    subject:
      'Irregular drinking water supply and damaged street valve near Ward 7 coastal lane, Colachel.',
    priority: 'Urgent',
    assignedOfficialId: 'off-ae-roads',
  },
  {
    label: 'Old Age Pension Appeal',
    fileName: 'PETITION_2026_DEC_0421.jpg',
    petitionerName: 'N. Velayudham',
    phone: '+91 94860 12934',
    village: 'Munchirai',
    category: 'Welfare Pension',
    subject:
      'Delayed disbursement of Indira Gandhi National Old Age Pension for the last three months in Munchirai.',
    priority: 'Normal',
    assignedOfficialId: 'off-ri-vlv',
  },
  {
    label: 'Encroachment Clearance Letter',
    fileName: 'PETITION_2026_DEC_0422.jpg',
    petitionerName: 'S. Pushparaj',
    phone: '+91 97894 30118',
    village: 'Kulasekharam',
    category: 'Encroachment',
    subject:
      'Unauthorized temporary shed obstructing irrigation channel access path near Kulasekharam bus stand.',
    priority: 'Urgent',
    assignedOfficialId: 'off-vao-trv',
  },
];

export function getOfficialById(id: string): Official | undefined {
  return OFFICIALS.find((o) => o.id === id);
}
