import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import {
  OVERDUE_THRESHOLD_DAYS,
  VILLAGE_TALUK_MAP,
  getOfficialById,
} from '../data/constants';
import { createSeedPetitions } from '../data/seedData';
import { db, storage } from '../lib/firebase';
import type {
  CreatePetitionInput,
  Official,
  Petition,
  PetitionStatus,
  PublicPetition,
  ReallocateInput,
  StaffUser,
  UpdateStatusInput,
} from '../types/petition';

const PETITION_COUNTER = 'petitions_2026';
const MAX_IMAGE_BYTES = 500 * 1024;

function isoDate(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  return new Date().toISOString();
}

function normalizePetition(id: string, data: DocumentData, auditTrail: Petition['auditTrail']): Petition {
  return {
    ...data,
    id,
    petitionNumber: id,
    assignedOfficialId: data.assignedToUid || data.assignedOfficialId,
    taluk: data.taluk || VILLAGE_TALUK_MAP[data.village] || 'Kalkulam Taluk',
    createdAt: isoDate(data.createdAt),
    updatedAt: isoDate(data.updatedAt),
    disposedAt: data.disposedAt ? isoDate(data.disposedAt) : undefined,
    auditTrail,
  } as Petition;
}

async function uploadImage(dataUrl: string | undefined, folder: string): Promise<string | undefined> {
  if (!dataUrl) return undefined;
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) {
    throw new Error('Only compressed JPEG images can be uploaded.');
  }
  const blob = await (await fetch(dataUrl)).blob();
  if (blob.size > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds the 500 KB upload limit.');
  }
  const filename = `${crypto.randomUUID()}.jpg`;
  const imageRef = ref(storage, `${folder}/${filename}`);
  await uploadBytes(imageRef, blob, { contentType: 'image/jpeg' });
  return getDownloadURL(imageRef);
}

async function readAuditTrail(petitionId: string): Promise<Petition['auditTrail']> {
  const logs = await getDocs(collection(db, 'petitions', petitionId, 'audit_logs'));
  return logs.docs
    .map((log) => {
      const data = log.data();
      return {
        id: log.id,
        timestamp: isoDate(data.timestamp),
        action: data.action as Petition['auditTrail'][number]['action'],
        status: data.newStatus as PetitionStatus,
        actor: String(data.actorName || 'Staff'),
        actorRole: String(data.actorRole || ''),
        remarks: String(data.remark || ''),
        proofPhotoUrl: typeof data.proofUrl === 'string' ? data.proofUrl : undefined,
        isPublic: data.newStatus === 'Disposed',
      };
    })
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

export function subscribePetitions(
  user: Pick<StaffUser, 'uid' | 'role'>,
  onChange: (petitions: Petition[]) => void,
  onError: (error: Error) => void
): () => void {
  const petitionsQuery = user.role === 'official'
    ? query(collection(db, 'petitions'), where('assignedToUid', '==', user.uid))
    : query(collection(db, 'petitions'));
  return onSnapshot(
    petitionsQuery,
    (snapshot) => {
      void Promise.all(snapshot.docs.map(async (petitionDoc) => {
        const auditTrail = await readAuditTrail(petitionDoc.id);
        return normalizePetition(petitionDoc.id, petitionDoc.data(), auditTrail);
      }))
        .then((petitions) => {
          petitions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          onChange(petitions);
        })
        .catch(onError);
    },
    onError
  );
}

export function subscribePublicPetition(
  petitionNumber: string,
  onChange: (petition: PublicPetition | null) => void,
  onError: (error: Error) => void
): () => void {
  if (!/^PBM-2026-\d{4,}$/.test(petitionNumber)) {
    onChange(null);
    return () => undefined;
  }
  return onSnapshot(
    doc(db, 'public_tracker', petitionNumber),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange(null);
        return;
      }
      const data = snapshot.data();
      onChange({
        petitionNumber: String(data.petitionNumber || snapshot.id),
        village: String(data.village || ''),
        category: data.category as PublicPetition['category'],
        status: data.status as PetitionStatus,
        updatedAt: isoDate(data.updatedAt),
      });
    },
    onError
  );
}

export function subscribeOfficials(
  onChange: (officials: Official[]) => void,
  onError: (error: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'users'), where('role', '==', 'official'), where('active', '==', true)),
    (snapshot) => onChange(snapshot.docs.map((staffDoc) => {
      const data = staffDoc.data();
      const designation = String(data.designation || 'Field Official');
      return {
        id: staffDoc.id,
        name: String(data.name || data.email || staffDoc.id),
        designation,
        jurisdiction: designation,
        shortLabel: designation,
      };
    })),
    onError
  );
}

export function getNextPetitionId(petitions: Petition[]): string {
  const maxNum = petitions.reduce((max, petition) => {
    const match = petition.id.match(/PBM-2026-(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 400);
  return `PBM-2026-${String(maxNum + 1).padStart(4, '0')}`;
}

export function computeDaysPending(petition: Petition): number {
  const start = new Date(petition.createdAt).getTime();
  const end =
    petition.status === 'Disposed' && petition.disposedAt
      ? new Date(petition.disposedAt).getTime()
      : Date.now();
  return Math.max(0, Math.floor((end - start) / (1000 * 60 * 60 * 24)));
}

export function isOverdue(petition: Petition): boolean {
  return petition.status !== 'Disposed' && computeDaysPending(petition) > OVERDUE_THRESHOLD_DAYS;
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export async function createPetition(input: CreatePetitionInput): Promise<string> {
  if (!input.actorUid) throw new Error('An authenticated staff identity is required.');
  const documentUrl = await uploadImage(input.documentUrl, 'petition-scans');
  const counterRef = doc(db, 'counters', PETITION_COUNTER);
  const petitionCollection = collection(db, 'petitions');
  const petitionNumber = await runTransaction(db, async (transaction) => {
    const counter = await transaction.get(counterRef);
    const assignedUser = await transaction.get(doc(db, 'users', input.assignedOfficialId));
    const lastNumber = counter.exists() ? Number(counter.data().lastNumber) : 400;
    if (!Number.isSafeInteger(lastNumber) || lastNumber < 400) {
      throw new Error('The petition counter is invalid. Please contact the system administrator.');
    }
    const nextNumber = lastNumber + 1;
    const id = `PBM-2026-${String(nextNumber).padStart(4, '0')}`;
    const petitionRef = doc(petitionCollection, id);
    if ((await transaction.get(petitionRef)).exists()) {
      throw new Error(`Petition number ${id} already exists. Please reconcile the counter before creating another petition.`);
    }
    const auditCollection = collection(petitionRef, 'audit_logs');
    const registeredAuditRef = doc(auditCollection);
    const allocatedAuditRef = doc(auditCollection);
    const publicRef = doc(db, 'public_tracker', id);
    const official = getOfficialById(input.assignedOfficialId);
    const assignedToName = String(assignedUser.data()?.name || official?.name || input.assignedOfficialId);
    const now = serverTimestamp();

    transaction.set(counterRef, { lastNumber: nextNumber });
    transaction.set(petitionRef, {
      petitionNumber: id,
      id,
      petitionerName: input.petitionerName.trim(),
      phone: input.phone?.trim() || '',
      village: input.village,
      taluk: VILLAGE_TALUK_MAP[input.village] || 'Kalkulam Taluk',
      category: input.category,
      subject: input.subject.trim(),
      priority: input.priority,
      status: 'Allocated',
      assignedToUid: input.assignedOfficialId,
      assignedToName,
      assignedOfficialId: input.assignedOfficialId,
      documentUrl: documentUrl || '',
      documentName: input.documentName || '',
      createdByUid: input.actorUid,
      createdAt: now,
      updatedAt: now,
    });
    transaction.set(registeredAuditRef, {
      action: 'Registered',
      actorUid: input.actorUid,
      actorName: input.actorName || 'Office Staff',
      actorRole: input.actorRole || 'clerk',
      oldStatus: null,
      newStatus: 'Received',
      remark: input.documentName
        ? `Digitised from uploaded document (${input.documentName}).`
        : 'Registered at Sub-Collector Office inward desk.',
      proofUrl: null,
      timestamp: now,
    });
    transaction.set(allocatedAuditRef, {
      action: 'Allocated',
      actorUid: input.actorUid,
      actorName: input.actorName || 'Office Staff',
      actorRole: input.actorRole || 'clerk',
      oldStatus: 'Received',
      newStatus: 'Allocated',
      remark: `Allocated to ${assignedToName} for enquiry.`,
      proofUrl: null,
      timestamp: now,
    });
    transaction.set(publicRef, {
      petitionNumber: id,
      village: input.village,
      category: input.category,
      status: 'Allocated',
      updatedAt: now,
    });
    return id;
  });
  return petitionNumber;
}

export async function updatePetitionStatus(input: UpdateStatusInput): Promise<void> {
  const proofUrl = await uploadImage(input.proofPhotoUrl, 'proof-photos');
  const petitionRef = doc(db, 'petitions', input.petitionId);
  const publicRef = doc(db, 'public_tracker', input.petitionId);
  const auditRef = doc(collection(petitionRef, 'audit_logs'));

  await runTransaction(db, async (transaction) => {
    const petition = await transaction.get(petitionRef);
    if (!petition.exists()) throw new Error(`Petition ${input.petitionId} not found.`);
    const oldStatus = petition.data().status as PetitionStatus;
    const now = serverTimestamp();
    transaction.update(petitionRef, {
      status: input.newStatus,
      updatedAt: now,
      ...(input.newStatus === 'Disposed' ? { disposedAt: now } : {}),
    });
    transaction.set(auditRef, {
      action: 'Status Updated',
      actorUid: input.actorUid,
      actorName: input.actor,
      actorRole: input.actorRole,
      oldStatus,
      newStatus: input.newStatus,
      remark: input.remarks.trim() || `Status updated to ${input.newStatus}.`,
      proofUrl: proofUrl || null,
      timestamp: now,
    });
    transaction.set(publicRef, {
      petitionNumber: input.petitionId,
      village: petition.data().village,
      category: petition.data().category,
      status: input.newStatus,
      updatedAt: now,
    });
  });
}

export async function reallocatePetition(input: ReallocateInput): Promise<void> {
  const petitionRef = doc(db, 'petitions', input.petitionId);
  const auditRef = doc(collection(petitionRef, 'audit_logs'));
  await runTransaction(db, async (transaction) => {
    const petition = await transaction.get(petitionRef);
    if (!petition.exists()) throw new Error(`Petition ${input.petitionId} not found.`);
    const assignedUser = await transaction.get(doc(db, 'users', input.newOfficialId));
    const record = petition.data();
    const official = getOfficialById(input.newOfficialId);
    const assignedToName = String(assignedUser.data()?.name || official?.name || input.newOfficialId);
    const now = serverTimestamp();
    transaction.update(petitionRef, {
      assignedToUid: input.newOfficialId,
      assignedToName,
      assignedOfficialId: input.newOfficialId,
      updatedAt: now,
    });
    transaction.set(auditRef, {
      action: 'Re-allocated',
      actorUid: input.actorUid,
      actorName: input.actor,
      actorRole: 'sub_collector',
      oldStatus: record.status,
      newStatus: record.status,
      remark: input.remarks?.trim() || `Re-allocated to ${assignedToName}.`,
      proofUrl: null,
      timestamp: now,
    });
  });
}

export async function seedSampleData(actorUid: string, actorName: string): Promise<void> {
  if (!actorUid) throw new Error('An authenticated staff identity is required.');
  const seeds = createSeedPetitions();
  const currentPetitions = await getDocs(collection(db, 'petitions'));
  if (!currentPetitions.empty) {
    throw new Error('Sample data can only be seeded when the petitions collection is empty.');
  }
  const officialsSnapshot = await getDocs(query(
    collection(db, 'users'),
    where('role', '==', 'official'),
    where('active', '==', true)
  ));
  if (officialsSnapshot.empty) {
    throw new Error('Create at least one active official staff account before seeding sample petitions.');
  }
  const officialUidsByName = new Map(
    officialsSnapshot.docs.map((officialDoc) => [
      String(officialDoc.data().name || ''),
      officialDoc.id,
    ])
  );
  const counterRef = doc(db, 'counters', PETITION_COUNTER);
  await runTransaction(db, async (transaction) => {
    const counter = await transaction.get(counterRef);
    if (counter.exists() && Number(counter.data().lastNumber) > 400) {
      throw new Error('Petitions were created while sample data was being prepared.');
    }
    const seedDocs = await Promise.all(seeds.map((petition) =>
      transaction.get(doc(db, 'petitions', petition.id))
    ));
    if (seedDocs.some((petition) => petition.exists())) {
      throw new Error('Sample data can only be seeded when the petitions collection is empty.');
    }
    transaction.set(counterRef, { lastNumber: 418 });

    for (const petition of seeds) {
      const petitionRef = doc(db, 'petitions', petition.id);
      const publicRef = doc(db, 'public_tracker', petition.id);
      const configuredOfficial = getOfficialById(petition.assignedOfficialId);
      const officialIndex = Number(petition.id.slice(-2)) % officialsSnapshot.docs.length;
      const assignedToUid = (configuredOfficial && officialUidsByName.get(configuredOfficial.name))
        || officialsSnapshot.docs[officialIndex].id;
      const assignedToName = String(
        officialsSnapshot.docs.find((officialDoc) => officialDoc.id === assignedToUid)?.data().name
        || configuredOfficial?.name
        || petition.assignedOfficialId
      );
      transaction.set(petitionRef, {
        petitionNumber: petition.id,
        id: petition.id,
        petitionerName: petition.petitionerName,
        phone: petition.phone || '',
        village: petition.village,
        taluk: petition.taluk,
        category: petition.category,
        subject: petition.subject,
        priority: petition.priority,
        status: petition.status,
        assignedToUid,
        assignedToName,
        assignedOfficialId: assignedToUid,
        documentUrl: petition.documentUrl || '',
        documentName: petition.documentName || '',
        createdByUid: actorUid,
        createdAt: new Date(petition.createdAt),
        updatedAt: new Date(petition.updatedAt),
        ...(petition.disposedAt ? { disposedAt: new Date(petition.disposedAt) } : {}),
      });
      transaction.set(publicRef, {
        petitionNumber: petition.id,
        village: petition.village,
        category: petition.category,
        status: petition.status,
        updatedAt: new Date(petition.updatedAt),
      });
      let oldStatus: PetitionStatus | null = null;
      petition.auditTrail.forEach((entry) => {
        const auditRef = doc(collection(petitionRef, 'audit_logs'), entry.id);
        transaction.set(auditRef, {
          action: entry.action,
          actorUid,
          actorName,
          actorRole: entry.actorRole,
          oldStatus,
          newStatus: entry.status,
          remark: entry.remarks,
          proofUrl: null,
          timestamp: new Date(entry.timestamp),
        });
        oldStatus = entry.status;
      });
    }
  });
}

export function exportPetitionsCsv(petitions: Petition[]): void {
  const headers = [
    'Petition ID', 'Petitioner Name', 'Phone', 'Village', 'Taluk', 'Category',
    'Priority', 'Assigned Official', 'Status', 'Days Pending', 'Overdue (>7 Days)',
    'Created Date', 'Last Updated', 'Subject',
  ];
  const escapeCsv = (value: string | number | undefined): string => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = petitions.map((petition) => {
    const official = getOfficialById(petition.assignedOfficialId);
    return [
      petition.id, petition.petitionerName, petition.phone ?? '', petition.village,
      petition.taluk, petition.category, petition.priority,
      petition.assignedToName || (official ? `${official.name} (${official.shortLabel})` : petition.assignedOfficialId),
      petition.status, computeDaysPending(petition), isOverdue(petition) ? 'Yes' : 'No',
      formatShortDate(petition.createdAt), formatShortDate(petition.updatedAt), petition.subject,
    ].map(escapeCsv).join(',');
  });
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `PetitionTrack_PBM_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function readImageAsDataUrl(file: File, maxDim = 1600): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Please select an image file.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('Could not decode the selected image.'));
      image.onload = () => {
        const canvas = document.createElement('canvas');
        let scale = Math.min(1, maxDim / Math.max(image.width, image.height));
        const encode = (): string => {
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Image compression is not supported by this browser.');
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          let quality = 0.82;
          let result = canvas.toDataURL('image/jpeg', quality);
          while (result.length * 0.75 > MAX_IMAGE_BYTES && quality > 0.4) {
            quality -= 0.1;
            result = canvas.toDataURL('image/jpeg', quality);
          }
          return result;
        };
        try {
          let compressed = encode();
          while (compressed.length * 0.75 > MAX_IMAGE_BYTES && scale > 0.25) {
            scale *= 0.8;
            compressed = encode();
          }
          if (compressed.length * 0.75 > MAX_IMAGE_BYTES) {
            reject(new Error('Image could not be compressed below 500 KB.'));
            return;
          }
          resolve(compressed);
        } catch (error) {
          reject(error);
        }
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
