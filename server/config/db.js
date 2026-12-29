const mongoose = require("mongoose");

module.exports = async function connectDB(uri) {
  if (!uri) throw new Error("MONGODB_URI is missing in .env");
  await mongoose.connect(uri);
  console.log("MongoDB connected successfully!");
};
