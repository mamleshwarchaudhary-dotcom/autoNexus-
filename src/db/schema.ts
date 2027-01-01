import mongoose, { Schema, Model } from "mongoose";

function createModel(name: string, collection: string, definition: Record<string, any> = {}): Model<any> {
  const schema = new Schema(
    {
      id: {
        type: String,
        default: () => new mongoose.Types.ObjectId().toString(),
        index: true,
      },
      ...definition,
    },
    {
      collection,
      strict: false,
      timestamps: true,
      toJSON: {
        virtuals: true,
        transform: (_doc, ret: Record<string, any>) => {
          if (!ret.id && ret._id) ret.id = String(ret._id);
          delete ret.__v;
          return ret;
        },
      },
      toObject: { virtuals: true },
    }
  );

  return mongoose.models[name] || mongoose.model(name, schema);
}

export const users = createModel("User", "users", {
  email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  passwordHash: String,
  role: { type: String, default: "customer", index: true },
  fullName: String,
  name: String,
  phone: String,
});

export const dealers = createModel("Dealer", "dealers", {
  userId: { type: String, index: true },
  verified: { type: Boolean, default: false, index: true },
  status: { type: String, default: "pending" },
});

export const dealerDocuments = createModel("DealerDocument", "dealer_documents", {
  dealerId: { type: String, index: true },
});

export const vehicles = createModel("Vehicle", "vehicles", {
  dealerId: { type: String, index: true },
  featured: { type: Boolean, default: false, index: true },
  status: { type: String, default: "available", index: true },
  price: Number,
  make: String,
  brand: String,
  model: String,
});

export const wishlists = createModel("Wishlist", "wishlists", {
  userId: { type: String, index: true },
  vehicleId: { type: String, index: true },
});

export const savedDealers = createModel("SavedDealer", "saved_dealers", {
  userId: { type: String, index: true },
  dealerId: { type: String, index: true },
});

export const recentlyViewed = createModel("RecentlyViewed", "recently_viewed", {
  userId: { type: String, index: true },
  vehicleId: { type: String, index: true },
});

export const enquiries = createModel("Enquiry", "enquiries", {
  userId: { type: String, index: true },
  dealerId: { type: String, index: true },
  vehicleId: { type: String, index: true },
});

export const bookings = createModel("Booking", "bookings", {
  userId: { type: String, index: true },
  dealerId: { type: String, index: true },
  vehicleId: { type: String, index: true },
  status: { type: String, default: "pending" },
});

export const promotions = createModel("Promotion", "promotions", {
  vehicleId: { type: String, index: true },
  dealerId: { type: String, index: true },
  active: { type: Boolean, default: true },
});

export const payments = createModel("Payment", "payments", {
  userId: { type: String, index: true },
  bookingId: { type: String, index: true },
  status: { type: String, default: "pending" },
});

export const referrals = createModel("Referral", "referrals", {
  referrerId: { type: String, index: true },
  code: { type: String, index: true },
});

export const adminAuditLogs = createModel("AdminAuditLog", "admin_audit_logs", {
  adminId: { type: String, index: true },
  action: String,
});

export const savedRecords = createModel("SavedRecord", "saved_records", {
  userId: { type: String, index: true },
});
