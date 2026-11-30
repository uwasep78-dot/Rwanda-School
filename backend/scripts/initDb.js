require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("../config/db");

// Load models so Mongoose registers schemas/indexes
require("../models/User");
require("../models/StudentProfile");
require("../models/CompanyProfile");
require("../models/Internship");
require("../models/Application");
require("../models/Trade");
require("../models/AllModels");
require("../models/School");
require("../models/Province");
require("../models/District");
require("../models/FileAsset");
require("../models/StudentVerification");
require("../models/CompanyVerification");
require("../models/ApplicationDocument");
require("../models/MessageAttachment");
require("../models/AuditLog");
require("../models/PaymentSetting");

async function init() {
  await connectDB();
  const db = mongoose.connection.db;
  console.log(`Database: ${db.databaseName}`);

  const models = mongoose.modelNames();
  for (const name of models) {
    const model = mongoose.model(name);
    try {
      await model.createCollection();
    } catch (err) {
      // Collection may already exist
      if (err.codeName !== "NamespaceExists") throw err;
    }
    await model.syncIndexes();
    const count = await model.estimatedDocumentCount();
    console.log(`- ${model.collection.name}: indexes synced, ${count} documents`);
  }

  const collections = (await db.listCollections().toArray()).map((c) => c.name).sort();
  console.log("Collections:", collections.join(", ") || "(none)");

  await mongoose.disconnect();
  console.log("Database initialization complete.");
}

init().catch((err) => {
  console.error("Database initialization failed:", err.message);
  console.error("Ensure local MongoDB is running (default 127.0.0.1:27017).");
  process.exit(1);
});
