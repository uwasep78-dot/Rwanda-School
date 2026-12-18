const bcrypt = require("bcryptjs");
const User = require("../models/User");

/**
 * Reconcile the configured Render admin credentials with the database.
 * Existing account: promote/enable it and reset its hash only when needed.
 * New account: require ADMIN_PHONE because the User schema requires a phone.
 */
async function ensureConfiguredAdmin() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email || !password) {
    console.warn("Admin bootstrap skipped: ADMIN_EMAIL or ADMIN_PASSWORD is not configured.");
    return { status: "skipped" };
  }
  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must be 12-72 bytes.");
  }

  let user = await User.findOne({ email });
  const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;

  if (user) {
    let changed = false;
    if (user.role !== "PLATFORM_ADMIN") {
      user.role = "PLATFORM_ADMIN";
      changed = true;
    }
    if (!user.enabled) {
      user.enabled = true;
      changed = true;
    }
    if (!passwordMatches) {
      user.passwordHash = await bcrypt.hash(password, 12);
      changed = true;
    }
    if (changed) await user.save();
    console.log("Configured platform admin account verified and enabled.");
    return { status: changed ? "updated" : "verified" };
  }

  const phone = String(process.env.ADMIN_PHONE || "").trim();
  if (!phone) {
    console.warn("Admin account was not found. Set ADMIN_PHONE in Render to create it; no placeholder phone was generated.");
    return { status: "missing_admin_phone" };
  }

  const fullName = String(process.env.ADMIN_FULL_NAME || "Platform Admin").trim();
  await User.create({
    fullName,
    email,
    phone,
    passwordHash: await bcrypt.hash(password, 12),
    role: "PLATFORM_ADMIN",
    enabled: true,
  });
  console.log("Configured platform admin account created.");
  return { status: "created" };
}

module.exports = { ensureConfiguredAdmin };
