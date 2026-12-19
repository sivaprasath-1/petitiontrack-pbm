export type PetitionStatus =
  | 'Received'
  | 'Allocated'
  | 'Under Enquiry'
  | 'Action Taken'
  | 'Disposed';

export type PetitionCategory =
  | 'Land Patta'
  | 'Drinking Water'
  | 'Road Repair'
  | 'Ration Card'
  | 'Streetlight'
  | 'Encroachment'
  | 'Welfare Pension'
  | 'Drainage';

export type Priority = 'Normal' | 'Urgent';

export type RoleView =
  | 'sub-collector'
  | 'clerk'
  | 'official'
  | 'public';

export type StaffRole = 'sub_collector' | 'clerk' | 'official';

export interface StaffUser {
  uid: string;
  name: string;
  email: string;
  role: StaffRole;
  designation: string;
  active: boolean;
}

export interface PublicPetition {
  petitionNumber: string;
  village: string;
  category: PetitionCategory;
  status: PetitionStatus;
  updatedAt: string;
}

export interface Official {
  id: string;
  name: string;
  designation: string;
  jurisdiction: string;
  shortLabel: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string; // ISO string
  action: 'Registered' | 'Allocated' | 'Status Updated' | 'Re-allocated';
  status: PetitionStatus;
  actor: string;
  actorRole: string;
  remarks: string;
  proofPhotoUrl?: string;
  isPublic?: boolean;
}

export interface Petition {
  id: string; // Format: PBM-2026-XXXX
  petitionNumber?: string;
  petitionerName: string;
  phone?: string;
  village: string;
  taluk: string;
  category: PetitionCategory;
  subject: string;
  priority: Priority;
  status: PetitionStatus;
  assignedOfficialId: string;
  assignedToUid?: string;
  assignedToName?: string;
  createdByUid?: string;
  documentUrl?: string;
  documentName?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  disposedAt?: string; // ISO string
  auditTrail: AuditEntry[];
}

export interface CreatePetitionInput {
  petitionerName: string;
  phone?: string;
  village: string;
  category: PetitionCategory;
  subject: string;
  priority: Priority;
  assignedOfficialId: string;
  documentUrl?: string;
  documentName?: string;
  actorUid?: string;
  actorName?: string;
  actorRole?: StaffRole;
}

export interface UpdateStatusInput {
  petitionId: string;
  newStatus: PetitionStatus;
  actor: string;
  actorRole: string;
  remarks: string;
  proofPhotoUrl?: string;
  actorUid: string;
}

export interface ReallocateInput {
  petitionId: string;
  newOfficialId: string;
  actor: string;
  remarks?: string;
  actorUid: string;
}
