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
    const options = { serverSelectionTimeoutMS: 15000 };
    if (!uri) options.directConnection = true;
    await mongoose.connect(connectionUri, options);
    return mongoose.connection;
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    console.error("MongoDB diagnostic:", JSON.stringify({
      name: err.name,
      code: err.code,
      codeName: err.codeName,
      reason: err.reason?.message,
      servers: err.reason?.servers
        ? Array.from(err.reason.servers.entries()).map(([address, server]) => ({
            address,
            error: server.error?.message || null,
            type: server.type,
          }))
        : undefined,
    }));
    if (uri) {
      console.error("Check that the Atlas cluster is running, the Render outbound IP is allowed in Atlas Network Access, and MONGODB_URI contains the current database user's credentials and correct cluster hostname.");
    } else {
      console.error(`Start MongoDB on ${host}:${port} or set MONGODB_URI, then retry.`);
    }
    throw err;
  }
};

module.exports = connectDB;
