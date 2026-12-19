import type { PetitionStatus } from '../types/petition';

const TAMIL_STATUS: Record<PetitionStatus, string> = {
  Received: 'பெறப்பட்டது',
  Allocated: 'ஒதுக்கப்பட்டது',
  'Under Enquiry': 'விசாரணையில்',
  'Action Taken': 'நடவடிக்கை எடுக்கப்பட்டது',
  Disposed: 'முடிக்கப்பட்டது',
};

export function statusLabel(status: PetitionStatus, language: 'en' | 'ta'): string {
  return language === 'ta' ? TAMIL_STATUS[status] : status;
}

export function statusActionLabel(status: PetitionStatus, language: 'en' | 'ta'): string {
  if (language === 'en') {
    const labels: Record<PetitionStatus, string> = {
      Received: 'Mark Allocated',
      Allocated: 'Mark Under Enquiry',
      'Under Enquiry': 'Mark Action Taken',
      'Action Taken': 'Mark Disposed',
      Disposed: 'Completed',
    };
    return labels[status];
  }
  const labels: Record<PetitionStatus, string> = {
    Received: 'ஒதுக்கப்பட்டதாகக் குறி',
    Allocated: 'விசாரணையில் எனக் குறி',
    'Under Enquiry': 'நடவடிக்கை எடுத்ததாகக் குறி',
    'Action Taken': 'முடிக்கப்பட்டதாகக் குறி',
    Disposed: 'முடிக்கப்பட்டது',
  };
  return labels[status];
}
