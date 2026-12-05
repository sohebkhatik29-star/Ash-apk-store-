export type PublicationStatus = 'draft' | 'published' | 'archived';
export type VerificationStatus = 'pending_review' | 'verified' | 'rejected';
export type DownloadType = 'apk_storage' | 'official_link';

export interface AppListing {
  appId: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  iconUrl: string;
  screenshotUrls: string[];
  version: string;
  fileSize: string;
  category: string;
  developer: string;
  downloadUrl: string;
  downloadType: DownloadType;
  downloadCount: number;
  rating: number;
  androidCompatibility: string;
  releaseDate: string;
  privacyPolicyUrl: string;
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  isFeatured: boolean;
  isTrending: boolean;
  sha256Checksum: string;
  permissionConfirmed: boolean;
  createdBy: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AppListingInput {
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  iconUrl: string;
  screenshotUrls: string[];
  version: string;
  fileSize: string;
  category: string;
  developer: string;
  downloadUrl: string;
  downloadType: DownloadType;
  downloadCount?: number;
  rating: number;
  androidCompatibility: string;
  releaseDate: string;
  privacyPolicyUrl: string;
  publicationStatus: PublicationStatus;
  verificationStatus: VerificationStatus;
  isFeatured: boolean;
  isTrending: boolean;
  sha256Checksum: string;
  permissionConfirmed: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'resolved';
  createdAt: Date | null;
}
