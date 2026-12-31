import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  doublePrecision,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    role: text('role').notNull().default('customer'), // 'customer' | 'dealer' | 'admin'
    fullName: text('full_name').notNull(),
    phone: text('phone').default(''),
    location: text('location').default(''),
    language: text('language').notNull().default('en'),
    currency: text('currency').notNull().default('INR'),
    referralCode: text('referral_code').notNull().unique(),
    referredBy: text('referred_by'),
    status: text('status').notNull().default('active'), // 'active' | 'suspended'
    emailVerified: boolean('email_verified').notNull().default(false),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('users_role_idx').on(t.role), index('users_email_idx').on(t.email)],
);

export const dealers = pgTable(
  'dealers',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    companyName: text('company_name').notNull(),
    ownerName: text('owner_name').notNull(),
    businessEmail: text('business_email').notNull(),
    phone: text('phone').notNull(),
    gstin: text('gstin').notNull(),
    gstinFormatValid: boolean('gstin_format_valid').notNull().default(false),
    gstinApiStatus: text('gstin_api_status').notNull().default('unverified_api_pending'),
    businessAddress: text('business_address').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    lat: doublePrecision('lat').notNull().default(19.076),
    lng: doublePrecision('lng').notNull().default(72.8777),
    description: text('description').default(''),
    hours: text('hours').default('Mon–Sat · 9:30 AM – 7:30 PM'),
    verificationStatus: text('verification_status').notNull().default('pending'), // 'pending' | 'approved' | 'rejected' | 'suspended'
    verificationNotes: text('verification_notes').default(''),
    bankName: text('bank_name').default(''),
    bankAccountLast4: text('bank_account_last4').default(''),
    bankIfsc: text('bank_ifsc').default(''),
    subscriptionPlan: text('subscription_plan').notNull().default('standard'),
    isFeaturedDealer: boolean('is_featured_dealer').notNull().default(false),
    rating: doublePrecision('rating').notNull().default(4.6),
    reviewCount: integer('review_count').notNull().default(0),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('dealers_city_idx').on(t.city),
    index('dealers_verification_idx').on(t.verificationStatus),
  ],
);

export const dealerDocuments = pgTable('dealer_documents', {
  id: serial('id').primaryKey(),
  dealerId: integer('dealer_id')
    .notNull()
    .references(() => dealers.id, { onDelete: 'cascade' }),
  docType: text('doc_type').notNull(), // 'gst_certificate' | 'identity_proof' | 'business_license'
  fileName: text('file_name').notNull(),
  fileSize: integer('file_size').notNull().default(0),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  status: text('status').notNull().default('submitted'), // 'submitted' | 'verified' | 'rejected'
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
});

export const vehicles = pgTable(
  'vehicles',
  {
    id: serial('id').primaryKey(),
    dealerId: integer('dealer_id')
      .notNull()
      .references(() => dealers.id, { onDelete: 'cascade' }),
    manufacturer: text('manufacturer').notNull(),
    model: text('model').notNull(),
    variant: text('variant').notNull(),
    mfgYear: integer('mfg_year').notNull(),
    regYear: integer('reg_year'),
    condition: text('condition').notNull().default('new'), // 'new' | 'used'
    fuelType: text('fuel_type').notNull(), // 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid' | 'CNG'
    transmission: text('transmission').notNull(), // 'Manual' | 'Automatic' | 'DCT' | 'CVT' | 'Single-Speed'
    bodyType: text('body_type').notNull(), // 'SUV' | 'Sedan' | 'Hatchback' | 'MUV' | 'Coupe' | 'EV'
    seatingCapacity: integer('seating_capacity').notNull().default(5),
    doors: integer('doors').notNull().default(4),
    displacementCc: integer('displacement_cc').notNull().default(1498),
    horsepower: integer('horsepower').notNull().default(115),
    torqueNm: integer('torque_nm').notNull().default(145),
    mileageKmpl: text('mileage_kmpl').notNull().default('18.5 km/l'),
    bootCapacityL: integer('boot_capacity_l').notNull().default(430),
    lengthMm: integer('length_mm').notNull().default(4300),
    widthMm: integer('width_mm').notNull().default(1790),
    heightMm: integer('height_mm').notNull().default(1620),
    wheelbaseMm: integer('wheelbase_mm').notNull().default(2610),
    airbags: integer('airbags').notNull().default(6),
    safetyFeatures: jsonb('safety_features').$type<string[]>().notNull().default([]),
    infotainmentFeatures: jsonb('infotainment_features').$type<string[]>().notNull().default([]),
    interiorFeatures: jsonb('interior_features').$type<string[]>().notNull().default([]),
    exteriorFeatures: jsonb('exterior_features').$type<string[]>().notNull().default([]),
    colors: jsonb('colors').$type<{ name: string; hex: string }[]>().notNull().default([]),
    warrantyInfo: text('warranty_info').notNull().default('3 Years / 1,00,000 km'),
    exShowroomPriceInr: integer('ex_showroom_price_inr').notNull(),
    onRoadPriceInr: integer('on_road_price_inr').notNull(),
    insuranceEstimateInr: integer('insurance_estimate_inr').notNull().default(45000),
    stockQuantity: integer('stock_quantity').notNull().default(1),
    stockStatus: text('stock_status').notNull().default('available'), // 'available' | 'reserved' | 'sold'
    kmDriven: integer('km_driven').notNull().default(0),
    ownerCount: integer('owner_count').notNull().default(0),
    city: text('city').notNull(),
    images: jsonb('images').$type<string[]>().notNull().default([]),
    has3dModel: boolean('has_3d_model').notNull().default(true),
    model3dBodyStyle: text('model_3d_body_style').notNull().default('suv'), // 'sedan' | 'suv' | 'hatchback' | 'ev'
    description: text('description').notNull().default(''),
    isSponsored: boolean('is_sponsored').notNull().default(false),
    sponsoredUntil: timestamp('sponsored_until'),
    isFeatured: boolean('is_featured').notNull().default(false),
    viewsCount: integer('views_count').notNull().default(0),
    isDemo: boolean('is_demo').notNull().default(false),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('vehicles_dealer_idx').on(t.dealerId),
    index('vehicles_mfg_idx').on(t.manufacturer),
    index('vehicles_price_idx').on(t.exShowroomPriceInr),
    index('vehicles_city_idx').on(t.city),
    index('vehicles_condition_idx').on(t.condition),
    index('vehicles_sponsored_idx').on(t.isSponsored),
  ],
);

export const wishlists = pgTable(
  'wishlists',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('wishlists_user_vehicle_idx').on(t.userId, t.vehicleId)],
);

export const savedDealers = pgTable(
  'saved_dealers',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dealerId: integer('dealer_id')
      .notNull()
      .references(() => dealers.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('saved_dealers_user_dealer_idx').on(t.userId, t.dealerId)],
);

export const recentlyViewed = pgTable(
  'recently_viewed',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    viewedAt: timestamp('viewed_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('recently_viewed_user_vehicle_idx').on(t.userId, t.vehicleId)],
);

export const enquiries = pgTable(
  'enquiries',
  {
    id: serial('id').primaryKey(),
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    dealerId: integer('dealer_id')
      .notNull()
      .references(() => dealers.id, { onDelete: 'cascade' }),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull(),
    message: text('message').notNull(),
    financeInterested: boolean('finance_interested').notNull().default(false),
    status: text('status').notNull().default('new'), // 'new' | 'responded' | 'closed'
    dealerReply: text('dealer_reply'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('enquiries_dealer_idx').on(t.dealerId), index('enquiries_user_idx').on(t.userId)],
);

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    dealerId: integer('dealer_id')
      .notNull()
      .references(() => dealers.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    variant: text('variant').notNull(),
    selectedColor: text('selected_color').notNull().default('Default'),
    paymentMethod: text('payment_method').notNull(), // 'card' | 'upi' | 'netbanking' | 'cash_at_dealer' | 'finance'
    depositAmountInr: integer('deposit_amount_inr').notNull(),
    currency: text('currency').notNull().default('INR'),
    exchangeRate: doublePrecision('exchange_rate').notNull().default(1),
    status: text('status').notNull().default('pending'), // 'pending' | 'confirmed' | 'cancelled' | 'completed'
    bookingCode: text('booking_code').notNull().unique(),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('bookings_user_idx').on(t.userId), index('bookings_dealer_idx').on(t.dealerId)],
);

export const promotions = pgTable(
  'promotions',
  {
    id: serial('id').primaryKey(),
    dealerId: integer('dealer_id')
      .notNull()
      .references(() => dealers.id, { onDelete: 'cascade' }),
    vehicleId: integer('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'cascade' }),
    packageName: text('package_name').notNull(),
    placement: text('placement').notNull(), // 'homepage_featured' | 'search_sponsored' | 'dealer_spotlight'
    durationDays: integer('duration_days').notNull().default(14),
    priceInr: integer('price_inr').notNull(),
    impressions: integer('impressions').notNull().default(0),
    clicks: integer('clicks').notNull().default(0),
    enquiriesGenerated: integer('enquiries_generated').notNull().default(0),
    status: text('status').notNull().default('active'), // 'pending_payment' | 'active' | 'expired'
    startsAt: timestamp('starts_at').defaultNow().notNull(),
    endsAt: timestamp('ends_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('promotions_dealer_idx').on(t.dealerId)],
);

export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dealerId: integer('dealer_id').references(() => dealers.id, { onDelete: 'set null' }),
    bookingId: integer('booking_id').references(() => bookings.id, { onDelete: 'set null' }),
    promotionId: integer('promotion_id').references(() => promotions.id, { onDelete: 'set null' }),
    purpose: text('purpose').notNull(), // 'booking_deposit' | 'reservation_fee' | 'dealer_subscription' | 'vehicle_promotion'
    amountInr: integer('amount_inr').notNull(),
    currency: text('currency').notNull().default('INR'),
    displayAmount: doublePrecision('display_amount').notNull(),
    exchangeRate: doublePrecision('exchange_rate').notNull().default(1),
    paymentMethod: text('payment_method').notNull(),
    gatewayMode: text('gateway_mode').notNull().default('razorpay_sandbox'), // 'razorpay_live' | 'razorpay_sandbox' | 'dealership_offline'
    status: text('status').notNull().default('pending'), // 'pending' | 'sandbox_authorized' | 'awaiting_dealer' | 'failed' | 'refunded'
    referenceId: text('reference_id').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('payments_user_idx').on(t.userId), index('payments_dealer_idx').on(t.dealerId)],
);

export const referrals = pgTable(
  'referrals',
  {
    id: serial('id').primaryKey(),
    referrerUserId: integer('referrer_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    referredUserId: integer('referred_user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeUsed: text('code_used').notNull(),
    rewardAmountInr: integer('reward_amount_inr').notNull().default(2500),
    status: text('status').notNull().default('pending'), // 'pending' | 'qualified' | 'rewarded' | 'flagged'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('referrals_referrer_idx').on(t.referrerUserId)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    category: text('category').notNull().default('general'),
    title: text('title').notNull(),
    message: text('message').notNull(),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('notifications_user_idx').on(t.userId)],
);

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  dealerId: integer('dealer_id')
    .notNull()
    .references(() => dealers.id, { onDelete: 'cascade' }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiConversations = pgTable('ai_conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  sessionKey: text('session_key').notNull(),
  role: text('role').notNull().default('customer'), // 'customer' | 'dealer'
  userMessage: text('user_message').notNull(),
  assistantMessage: text('assistant_message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rtoLookupLogs = pgTable('rto_lookup_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  regNumber: text('reg_number').notNull(),
  stateCode: text('state_code').notNull(),
  sourceMode: text('source_mode').notNull().default('format_decode_only'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const complaints = pgTable('complaints', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  targetType: text('target_type').notNull().default('listing'), // 'listing' | 'dealer' | 'platform'
  targetId: integer('target_id'),
  status: text('status').notNull().default('open'), // 'open' | 'reviewing' | 'resolved'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  adminUserId: integer('admin_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const salesRecords = pgTable(
  'sales_records',
  {
    id: serial('id').primaryKey(),
    dealerId: integer('dealer_id')
      .notNull()
      .references(() => dealers.id, { onDelete: 'cascade' }),
    vehicleId: integer('vehicle_id').references(() => vehicles.id, { onDelete: 'set null' }),
    modelName: text('model_name').notNull(),
    salePriceInr: integer('sale_price_inr').notNull(),
    saleMonth: text('sale_month').notNull(), // e.g., '2026-07'
    saleWeek: text('sale_week').notNull(), // e.g., 'W1'
    unitsSold: integer('units_sold').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('sales_records_dealer_idx').on(t.dealerId)],
);
