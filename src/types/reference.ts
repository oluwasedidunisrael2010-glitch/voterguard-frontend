import type { MetadataAvailability, QualityGrade } from './analysis';

export type ReferenceStatus = 'Active' | 'Flagged for Review' | 'Archived';

export interface ReferenceRecord {
  id: string;
  referenceId: string;
  label: string;
  jurisdictionCode: string;
  imageUrl: string;
  sha256Hash: string;
  perceptualHash: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  quality: QualityGrade;
  metadataAvailability: MetadataAvailability;
  status: ReferenceStatus;
  notes: string;
  addedById: string;
  dateAdded: string;
  updatedAt: string;
  syncState: 'synced' | 'pending' | 'failed';
}
