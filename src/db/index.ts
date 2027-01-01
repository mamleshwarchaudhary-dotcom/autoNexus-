import mongoose from "mongoose";

let isConnected = false;

export async function connectDB(): Promise<void> {
  if (isConnected || mongoose.connection.readyState === 1) {
    isConnected = true;
    return;
  }

  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGO_URI environment variable is missing");
  }

  await mongoose.connect(uri);
  isConnected = true;
  console.log("MongoDB connected successfully");
}

export const db = mongoose.connection;
