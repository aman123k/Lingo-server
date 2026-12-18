import mongoose from "mongoose";

// Throws on failure so the server doesn't start without a database.
const connectDb = async (DATABASE_URL: string) => {
  if (!DATABASE_URL) throw new Error("DATABASE_URL is not set");
  await mongoose.connect(DATABASE_URL);
  console.log("Connected to MongoDB");
};
export default connectDb;
