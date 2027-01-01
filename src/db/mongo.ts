import mongoose from "mongoose";

export async function connectMongo() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGO_URI is missing in environment variables");
  }
  await mongoose.connect(uri);
  console.log("MongoDB Connected");
}

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["customer", "dealer", "admin"], default: "customer" },
    phone: String,
    city: String,
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const vehicleSchema = new mongoose.Schema(
  {
    dealerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    brand: { type: String, required: true },
    model: { type: String, required: true },
    year: Number,
    price: { type: Number, required: true },
    fuelType: String,
    transmission: String,
    featured: { type: Boolean, default: false },
    status: { type: String, default: "available" },
    images: [String],
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model("User", userSchema);
export const Vehicle = mongoose.models.Vehicle || mongoose.model("Vehicle", vehicleSchema);
