require("dotenv").config();
const fs = require("fs");
const path = require("path");
const os = require("os");
const mongoose = require("mongoose");

const connectDB = require("../config/db");
const fileService = require("../services/fileService");

let passed = 0;
let failed = 0;

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`  PASS ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name}${detail ? ` -> ${detail}` : ""}`);
  }
}

const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n%%EOF", "latin1");
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.alloc(64, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 2)]);
const EXE = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(128, 9)]);

async function run() {
  await connectDB();
  console.log("1. Signature sniffing");
  check("detects PDF", fileService.sniff(PDF) === "application/pdf", fileService.sniff(PDF));
  check("detects JPEG", fileService.sniff(JPEG) === "image/jpeg", fileService.sniff(JPEG));
  check("detects PNG", fileService.sniff(PNG) === "image/png", fileService.sniff(PNG));
  check("rejects executable", fileService.sniff(EXE) === null, fileService.sniff(EXE));

  const ownerA = "000000000000000000000001";
  const ownerB = "000000000000000000000002";
  const adminUser = { id: "000000000000000000000009", role: "PLATFORM_ADMIN" };
  const companyUser = { id: "000000000000000000000010", role: "COMPANY_SUPERVISOR" };

  console.log("2. Saving documents");
  let saved;
  try {
    saved = await fileService.save(PDF, {
      category: "document",
      originalName: "introduction-letter.pdf",
      mimeType: "application/pdf",
      ownerId: ownerA,
    });
    check("saves a valid PDF", !!saved.fileId, JSON.stringify(saved));
  } catch (err) {
    check("saves a valid PDF", false, err.message);
  }

  if (saved) {
    const meta = await fileService.findByFileId(saved.fileId);
    const storedPath = path.join(fileService.PRIVATE_ROOT, "document", meta.storedName);
    check("file written to disk under private/", fs.existsSync(storedPath), storedPath);
    check("stored name is not the original name", !storedPath.includes("introduction-letter"));
    check("url points at the authorized endpoint", saved.url.startsWith("/api/files/"), saved.url);
    check("metadata persisted", !!meta && meta.size === PDF.length);
    check("sha256 recorded", !!meta.sha256 && meta.sha256.length === 64);

    const served = await fileService.resolve(saved.fileId);
    check("resolve returns metadata", served.asset.storedName === meta.storedName);
    check("resolve returns the same bytes", fs.readFileSync(served.absolutePath).equals(PDF));

    let rejected = false;
    try {
      await fileService.save(EXE, {
        category: "document",
        originalName: "malware.pdf",
        mimeType: "application/pdf",
        ownerId: ownerA,
      });
    } catch (err) {
      rejected = err.status === 400;
    }
    check("rejects renamed executable", rejected);

    let sniffMismatch = false;
    try {
      await fileService.save(PDF, {
        category: "logo",
        originalName: "logo.png",
        mimeType: "image/png",
        ownerId: ownerA,
      });
    } catch (err) {
      sniffMismatch = err.status === 400;
    }
    check("rejects declared type that does not match content", sniffMismatch);

    let categoryMismatch = false;
    try {
      await fileService.save(PDF, {
        category: "logo",
        originalName: "logo.pdf",
        mimeType: "application/pdf",
        ownerId: ownerA,
      });
    } catch (err) {
      categoryMismatch = err.status === 400;
    }
    check("rejects PDF in a logo-only category", categoryMismatch);

    const traversalName = "../../../../Windows/win.ini";
    check("sanitizes traversal in stored name", !path.join(fileService.PRIVATE_ROOT, fileService.sanitizeName(traversalName)).includes(".."), fileService.sanitizeName(traversalName));

    const big = Buffer.concat([PDF, Buffer.alloc(fileService.CONFIG.limits.document + 1024)]);
    let oversize = false;
    try {
      await fileService.save(big, { category: "document", originalName: "huge.pdf", mimeType: "application/pdf", ownerId: ownerA });
    } catch (err) {
      oversize = err.status === 413;
    }
    check("rejects oversized document", oversize);

    console.log("3. Access matrix");
    check("owner can read own private document", await fileService.canAccess(meta, { id: ownerA, role: "STUDENT" }));
    check("stranger cannot read private document", !(await fileService.canAccess(meta, { id: ownerB, role: "STUDENT" })));
    check("admin can read private document", await fileService.canAccess(meta, adminUser));
    check("company cannot read student ID", !(await fileService.canAccess(meta, companyUser)));
  }

  console.log("4. Public categories");
  const logo = await fileService.save(PNG, { category: "logo", originalName: "logo.png", mimeType: "image/png", ownerId: ownerB });
  const logoAsset = await fileService.findByFileId(logo.fileId);
  check("logo is publicly readable", await fileService.canAccess(logoAsset, { id: "000000000000000000000003", role: "STUDENT" }));

  const chat = await fileService.save(PDF, { category: "chat", originalName: "notes.pdf", mimeType: "application/pdf", ownerId: ownerA });
  const chatAsset = await fileService.findByFileId(chat.fileId);
  check("chat file readable by uploader", await fileService.canAccess(chatAsset, { id: ownerA, role: "STUDENT" }));
  check("chat file rejected for unrelated user", !(await fileService.canAccess(chatAsset, { id: ownerB, role: "STUDENT" })));
  check("chat file readable by admin", await fileService.canAccess(chatAsset, adminUser));

  console.log("5. Streaming");
  if (saved) {
    const { asset } = await fileService.resolve(saved.fileId);
    check("private category is not under public root", !path.join(fileService.PRIVATE_ROOT, asset.category).startsWith(fileService.PUBLIC_ROOT));
  }

  if (saved) await fileService.remove(saved.fileId);
  if (logo) await fileService.remove(logo.fileId);
  if (chat) await fileService.remove(chat.fileId);

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  await mongoose.disconnect();
  process.exit(failed ? 1 : 0);
}

run().catch((err) => {
  console.error("Verification crashed:", err);
  process.exit(1);
});