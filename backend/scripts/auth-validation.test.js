const assert = require("node:assert/strict");
const { validationResult } = require("express-validator");
const {
  registerValidation,
  companyRegisterValidation,
  loginValidation,
} = require("../controllers/authController");

async function validate(chains, body) {
  const req = { body: { ...body } };
  await Promise.all(chains.map((chain) => chain.run(req)));
  return validationResult(req).array().map((error) => error.msg);
}

async function main() {
  const student = {
    fullName: "Aline Uwase",
    email: "aline@example.rw",
    phone: "+250 788 123 456",
    password: "a-strong-passphrase",
    schoolCode: "TVET-NOR-0001",
    admissionNumber: "2024/CS/01234",
    educationLevel: "Level 3",
    trade: "Software Development",
    studentIdDocumentFileId: "507f1f77bcf86cd799439011",
  };
  assert.deepEqual(await validate(registerValidation, student), [], "minimal student registration passes without academic year or location duplication");
  assert.ok((await validate(registerValidation, { ...student, phone: "call-me" })).length > 0, "invalid student phone is rejected");
  assert.ok((await validate(registerValidation, { ...student, studentIdDocumentFileId: "not-an-id" })).length > 0, "invalid student document id is rejected");

  const company = {
    companyName: "Example Rwanda Ltd",
    email: "hr@example.rw",
    phone: "+250788123456",
    password: "a-strong-passphrase",
    businessRegistrationNumber: "123456/RDB/2024",
    registrationDocumentFileId: "507f1f77bcf86cd799439012",
  };
  assert.deepEqual(await validate(companyRegisterValidation, company), [], "minimal company registration passes without optional logo, address, or description");
  assert.ok((await validate(companyRegisterValidation, { ...company, businessRegistrationNumber: "" })).length > 0, "company registration number remains required");

  assert.deepEqual(await validate(loginValidation, { email: "person@example.rw", password: "password" }), [], "valid login passes");
  assert.ok((await validate(loginValidation, { email: "not-an-email", password: "password" })).length > 0, "invalid login email is rejected");

  console.log("Auth validation tests passed (7 assertions).");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
