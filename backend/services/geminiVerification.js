const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function cleanText(value, max = 180) {
  return String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
}

function companyDomain(value) {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function assess(label, evidence) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error("AI review is not configured. Set GEMINI_API_KEY on the server.");
    error.status = 503;
    throw error;
  }

  const prompt = [
    "You are an administrative quality-control assistant for a Rwanda student internship platform.",
    "Assess ONLY whether the supplied non-identifying profile metadata is internally consistent and whether it suggests items for a human administrator to check.",
    "You CANNOT verify real-world identity, school enrollment, company registration, or whether an organization exists. Never claim that a person or company is genuine or fake.",
    "Do not guess missing facts. A lack of public familiarity is not evidence of fraud. Avoid bias based on location, institution size, language, or sector.",
    "Return only JSON with: riskLevel (LOW, MEDIUM, or HIGH), flags (array of short strings), reasoning (one short paragraph), manualChecks (array of practical checks for an administrator).",
    "Use HIGH only for clear internal contradictions in the supplied fields. Use MEDIUM for unclear/incomplete information. Otherwise use LOW.",
    "Entity type: " + label,
    "Non-identifying profile metadata: " + JSON.stringify(evidence),
  ].join("\n");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
      signal: typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(25000) : undefined,
    }
  );

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || "Gemini AI review request failed.");
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }

  const raw = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
  if (!raw) {
    const error = new Error("Gemini returned an empty AI review.");
    error.status = 502;
    throw error;
  }

  let result;
  try {
    result = JSON.parse(raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
  } catch {
    const error = new Error("Gemini returned an unreadable AI review.");
    error.status = 502;
    throw error;
  }

  const allowed = ["LOW", "MEDIUM", "HIGH"];
  return {
    riskLevel: allowed.includes(String(result.riskLevel).toUpperCase())
      ? String(result.riskLevel).toUpperCase()
      : "MEDIUM",
    flags: Array.isArray(result.flags) ? result.flags.map((x) => cleanText(x, 240)).filter(Boolean).slice(0, 8) : [],
    reasoning: cleanText(result.reasoning, 900),
    manualChecks: Array.isArray(result.manualChecks)
      ? result.manualChecks.map((x) => cleanText(x, 240)).filter(Boolean).slice(0, 8)
      : [],
    model: DEFAULT_MODEL,
    reviewedAt: new Date(),
    scope: "METADATA_CONSISTENCY_ONLY",
    notIdentityProof: true,
  };
}

async function assessStudent(snapshot = {}) {
  return assess("student enrollment profile", {
    schoolName: cleanText(snapshot.schoolName || snapshot.institution),
    schoolCode: cleanText(snapshot.schoolCode, 60),
    province: cleanText(snapshot.province, 80),
    district: cleanText(snapshot.district, 80),
    educationLevel: cleanText(snapshot.educationLevel, 100),
    trade: cleanText(snapshot.trade, 120),
    academicYear: cleanText(snapshot.academicYear, 40),
  });
}

async function assessCompany(snapshot = {}) {
  return assess("company profile", {
    companyName: cleanText(snapshot.companyName),
    district: cleanText(snapshot.district, 80),
    sector: cleanText(snapshot.sector, 100),
    websiteDomain: companyDomain(snapshot.website),
    supportedTrades: Array.isArray(snapshot.supportedTrades)
      ? snapshot.supportedTrades.map((x) => cleanText(x, 100)).filter(Boolean).slice(0, 12)
      : [],
  });
}

module.exports = { assessStudent, assessCompany };
