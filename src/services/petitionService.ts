import {
  OVERDUE_THRESHOLD_DAYS,
  VILLAGE_TALUK_MAP,
  getOfficialById,
} from '../data/constants';
import { createSeedPetitions } from '../data/seedData';
import type {
  CreatePetitionInput,
  Petition,
  PetitionRepository,
  ReallocateInput,
  UpdateStatusInput,
} from '../types/petition';

const STORAGE_KEY = 'petitiontrack_pbm_petitions_v1';

function generateAuditId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export function getNextPetitionId(petitions: Petition[]): string {
  const year = new Date().getFullYear();
  const maxNum = petitions.reduce((max, p) => {
    const match = p.id.match(/PBM-\d{4}-(\d+)/);
    if (!match) return max;
    const n = parseInt(match[1], 10);
    return Number.isNaN(n) ? max : Math.max(max, n);
  }, 400);
  return `PBM-${year}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function computeDaysPending(petition: Petition): number {
  const start = new Date(petition.createdAt).getTime();
  const end =
    petition.status === 'Disposed' && petition.disposedAt
      ? new Date(petition.disposedAt).getTime()
      : Date.now();
  const diffDays = Math.floor((end - start) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function isOverdue(petition: Petition): boolean {
  if (petition.status === 'Disposed') return false;
  return computeDaysPending(petition) > OVERDUE_THRESHOLD_DAYS;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function safeSaveToStorage(petitions: Petition[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(petitions));
  } catch {
    // Graceful fallback if base64 uploaded photos exceed localStorage quota (~5MB)
    const stripped = petitions.map((p) => ({
      ...p,
      documentUrl:
        p.documentUrl && p.documentUrl.length > 120000 ? undefined : p.documentUrl,
      auditTrail: p.auditTrail.map((a) => ({
        ...a,
        proofPhotoUrl:
          a.proofPhotoUrl && a.proofPhotoUrl.length > 120000
            ? undefined
            : a.proofPhotoUrl,
      })),
    }));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // If storage is completely full, keep working in memory without crashing
    }
  }
}

export function createLocalStorageRepository(): PetitionRepository {
  const read = (): Petition[] => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Petition[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Re-seed if corrupted
    }
    const seeded = createSeedPetitions();
    safeSaveToStorage(seeded);
    return seeded;
  };

  return {
    getAll: read,

    saveAll(petitions: Petition[]) {
      safeSaveToStorage(petitions);
    },

    create(input: CreatePetitionInput): Petition {
      const current = read();
      const now = new Date().toISOString();
      const newId = getNextPetitionId(current);
      const official = getOfficialById(input.assignedOfficialId);
      const taluk = VILLAGE_TALUK_MAP[input.village] || 'Kalkulam Taluk';

      const newPetition: Petition = {
        id: newId,
        petitionerName: input.petitionerName.trim(),
        phone: input.phone?.trim() || undefined,
        village: input.village,
        taluk,
        category: input.category,
        subject: input.subject.trim(),
        priority: input.priority,
        status: 'Allocated',
        assignedOfficialId: input.assignedOfficialId,
        documentUrl: input.documentUrl,
        documentName: input.documentName,
        createdAt: now,
        updatedAt: now,
        auditTrail: [
          {
            id: generateAuditId('aud-reg'),
            timestamp: now,
            action: 'Registered',
            status: 'Received',
            actor: 'Office Clerk Desk',
            actorRole: 'Office Clerk',
            remarks: input.documentName
              ? `Digitised from uploaded document (${input.documentName}).`
              : 'Registered at Sub-Collector Office inward desk.',
            isPublic: true,
          },
          {
            id: generateAuditId('aud-alc'),
            timestamp: now,
            action: 'Allocated',
            status: 'Allocated',
            actor: 'Office Clerk Desk',
            actorRole: 'Office Clerk',
            remarks: `Allocated to ${official ? `${official.name} (${official.designation})` : 'assigned official'} for enquiry.`,
            isPublic: true,
          },
        ],
      };

      const next = [newPetition, ...current];
      safeSaveToStorage(next);
      return newPetition;
    },

    updateStatus(input: UpdateStatusInput): Petition {
      const current = read();
      const now = new Date().toISOString();
      let updated: Petition | null = null;

      const next = current.map((p) => {
        if (p.id !== input.petitionId) return p;
        const entry = {
          id: generateAuditId('aud-upd'),
          timestamp: now,
          action: 'Status Updated' as const,
          status: input.newStatus,
          actor: input.actor,
          actorRole: input.actorRole,
          remarks:
            input.remarks.trim() ||
            `Status updated to ${input.newStatus}.`,
          proofPhotoUrl: input.proofPhotoUrl,
          isPublic: input.newStatus === 'Disposed',
        };
        updated = {
          ...p,
          status: input.newStatus,
          updatedAt: now,
          disposedAt: input.newStatus === 'Disposed' ? now : p.disposedAt,
          auditTrail: [...p.auditTrail, entry],
        };
        return updated;
      });

      if (!updated) {
        throw new Error(`Petition ${input.petitionId} not found.`);
      }
      safeSaveToStorage(next);
      return updated;
    },

    reallocate(input: ReallocateInput): Petition {
      const current = read();
      const now = new Date().toISOString();
      const newOfficial = getOfficialById(input.newOfficialId);
      let updated: Petition | null = null;

      const next = current.map((p) => {
        if (p.id !== input.petitionId) return p;
        const prevOfficial = getOfficialById(p.assignedOfficialId);
        const entry = {
          id: generateAuditId('aud-rel'),
          timestamp: now,
          action: 'Re-allocated' as const,
          status: p.status,
          actor: input.actor,
          actorRole: 'Sub-Collector',
          remarks:
            input.remarks?.trim() ||
            `Re-allocated from ${prevOfficial?.name || 'previous official'} to ${newOfficial?.name || 'new official'} (${newOfficial?.shortLabel || ''}).`,
          isPublic: false,
        };
        updated = {
          ...p,
          assignedOfficialId: input.newOfficialId,
          updatedAt: now,
          auditTrail: [...p.auditTrail, entry],
        };
        return updated;
      });

      if (!updated) {
        throw new Error(`Petition ${input.petitionId} not found.`);
      }
      safeSaveToStorage(next);
      return updated;
    },

    resetSeed(): Petition[] {
      const seeded = createSeedPetitions();
      safeSaveToStorage(seeded);
      return seeded;
    },
  };
}

// Default repository instance — swap this single export to connect Firebase Firestore later.
export const petitionService: PetitionRepository = createLocalStorageRepository();

export function exportPetitionsCsv(petitions: Petition[]): void {
  const headers = [
    'Petition ID',
    'Petitioner Name',
    'Phone',
    'Village',
    'Taluk',
    'Category',
    'Priority',
    'Assigned Official',
    'Status',
    'Days Pending',
    'Overdue (>7 Days)',
    'Created Date',
    'Last Updated',
    'Subject',
  ];

  const escapeCsv = (val: string | number | undefined): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = petitions.map((p) => {
    const official = getOfficialById(p.assignedOfficialId);
    return [
      p.id,
      p.petitionerName,
      p.phone ?? '',
      p.village,
      p.taluk,
      p.category,
      p.priority,
      official ? `${official.name} (${official.shortLabel})` : p.assignedOfficialId,
      p.status,
      computeDaysPending(p),
      isOverdue(p) ? 'Yes' : 'No',
      formatShortDate(p.createdAt),
      formatShortDate(p.updatedAt),
      p.subject,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `PetitionTrack_PBM_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downscales uploaded images on client side before saving as data URL so
 * localStorage stays responsive and never overflows on large phone camera photos.
 */
export function readImageAsDataUrl(file: File, maxDim = 960): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(event.target?.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(String(event.target?.result));
      img.src = String(event.target?.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
