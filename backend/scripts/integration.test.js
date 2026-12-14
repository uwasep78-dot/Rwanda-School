const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { createApp } = require("../app");
const connectDB = require("../config/db");
const User = require("../models/User");

async function main() {
  assert.ok(process.env.MONGODB_URI, "MONGODB_URI must point to the disposable CI MongoDB service");
  assert.ok(process.env.JWT_SECRET, "JWT_SECRET must be set for integration tests");

  await connectDB();
  await User.init();

  const app = createApp();
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    instance.on("error", reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const createdIds = [];

  try {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200, "health endpoint responds");
    assert.equal((await health.json()).status, "UP");

    const unauthenticated = await fetch(`${base}/api/auth/me`);
    assert.equal(unauthenticated.status, 401, "protected profile endpoint rejects anonymous access");

    const invalidLogin = await fetch(`${base}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", password: "x" }),
    });
    assert.equal(invalidLogin.status, 400, "login route rejects invalid input");

    const suffix = `${Date.now()}-${process.pid}`;
    const userData = {
      fullName: "CI Integration User",
      email: `ci-${suffix}@example.test`,
      phone: `+2507${String(Date.now()).slice(-8)}`,
      passwordHash: "not-a-real-password-hash",
      role: "STUDENT",
    };
    const user = await User.create(userData);
    createdIds.push(user._id);
    assert.equal(user.email, userData.email, "MongoDB persists a user document");

    await assert.rejects(
      User.create({ ...userData, phone: `+2508${String(Date.now()).slice(-8)}` }),
      (error) => error && error.code === 11000,
      "MongoDB enforces unique user email index"
    );

    console.log("MongoDB/API integration tests passed (6 assertions).");
  } finally {
    if (createdIds.length) await User.deleteMany({ _id: { $in: createdIds } });
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
  }
}

main().catch(async (error) => {
  console.error("Integration test failed:", error.message);
  try { await mongoose.disconnect(); } catch {}
  process.exitCode = 1;
});
