export type UserRole = 'customer' | 'dealer' | 'admin';

export type LanguageCode = 'en' | 'zh' | 'hi' | 'es' | 'ar' | 'fr' | 'bn' | 'pt' | 'ru' | 'ur';

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  role: UserRole;
  fullName: string;
  phone?: string | null;
  location?: string | null;
  language: LanguageCode;
  currency: string;
  referralCode: string;
  status: string;
  isDemo: boolean;
  dealerId?: number | null;
  dealerVerificationStatus?: string | null;
}

export interface VehicleColor {
  name: string;
  hex: string;
}

export interface DealerSummary {
  id: number;
  companyName: string;
  city: string;
  state: string;
  businessAddress?: string;
  phone?: string;
  hours?: string;
  description?: string;
  lat: number;
  lng: number;
  verificationStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  isFeaturedDealer?: boolean;
  rating: number;
  reviewCount?: number;
  isDemo: boolean;
  listingCount?: number;
  availableStock?: number;
  distanceKm?: number | null;
  ownerName?: string;
  gstinFormatValid?: boolean;
}

export interface VehicleRecord {
  id: number;
  dealerId: number;
  manufacturer: string;
  model: string;
  variant: string;
  mfgYear: number;
  regYear?: number | null;
  condition: 'new' | 'used';
  fuelType: string;
  transmission: string;
  bodyType: string;
  seatingCapacity: number;
  doors: number;
  displacementCc: number;
  horsepower: number;
  torqueNm: number;
  mileageKmpl: string;
  bootCapacityL: number;
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  wheelbaseMm: number;
  airbags: number;
  safetyFeatures: string[];
  infotainmentFeatures: string[];
  interiorFeatures: string[];
  exteriorFeatures: string[];
  colors: VehicleColor[];
  warrantyInfo: string;
  exShowroomPriceInr: number;
  onRoadPriceInr: number;
  insuranceEstimateInr: number;
  stockQuantity: number;
  stockStatus: 'available' | 'reserved' | 'sold';
  kmDriven: number;
  ownerCount: number;
  city: string;
  images: string[];
  has3dModel: boolean;
  model3dBodyStyle: 'sedan' | 'suv' | 'hatchback' | 'ev';
  description: string;
  isSponsored: boolean;
  sponsoredUntil?: string | null;
  isFeatured: boolean;
  viewsCount: number;
  isDemo: boolean;
  updatedAt: string;
  createdAt: string;
  dealer?: DealerSummary;
  distanceKm?: number | null;
}

export type AppPage =
  | { name: 'home' }
  | { name: 'explore'; query?: string; manufacturer?: string; bodyType?: string; condition?: string }
  | { name: 'car'; id: number }
  | { name: 'compare' }
  | { name: 'dealers' }
  | { name: 'dealer'; id: number }
  | { name: 'login'; tab?: 'login' | 'customer_register' | 'dealer_register' | 'forgot' }
  | { name: 'customer_dashboard'; tab?: string }
  | { name: 'dealer_dashboard'; tab?: string }
  | { name: 'admin_dashboard'; tab?: string }
  | { name: 'rto' }
  | { name: 'ai'; role?: 'customer' | 'dealer' }
  | { name: 'wishlist' }
  | { name: 'payments' }
  | { name: 'referrals' }
  | { name: 'about' }
  | { name: 'contact' }
  | { name: 'help' }
  | { name: 'privacy' }
  | { name: 'terms' };
