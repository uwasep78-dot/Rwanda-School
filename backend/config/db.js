const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const host = process.env.MONGO_HOST || "localhost";
  const port = Number(process.env.MONGO_PORT || 27017);
  const dbName = process.env.MONGO_DB || "internconnect_rwanda";
  const connectionUri = uri || `mongodb://${host}:${port}/${dbName}`;

  mongoose.connection.on("connected", () => {
    console.log(`MongoDB connected: ${mongoose.connection.host || host}:${mongoose.connection.port || port}/${mongoose.connection.name || dbName}`);
  });
  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
  });
  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected");
  });

  try {
    const options = { serverSelectionTimeoutMS: 10000 };
    if (!uri) options.directConnection = true;
    await mongoose.connect(connectionUri, options);
    return mongoose.connection;
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    if (uri) {
      console.error("Check MONGODB_URI/MONGO_URI and that the database is reachable, then retry.");
    } else {
      console.error(`Start MongoDB on ${host}:${port} or set MONGODB_URI, then retry.`);
    }
    throw err;
  }
};

module.exports = connectDB;
