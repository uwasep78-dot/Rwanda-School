const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";

function safeText(value, max = 160) {
  return String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
}

async function reviewMetadata(kind, metadata) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { status: "not_configured", summary: "Gemini review is not configured. Use the local checks and human document review." };

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const prompt = [
    "You are assisting a human administrator with a preliminary authenticity review.",
    "Do not decide whether a person or company is genuine. Do not approve or reject.",
    "Use only the supplied non-identifying metadata. Do not infer identity or accuse anyone.",
    "Return JSON with keys: summary (string), flags (array of strings), recommendedChecks (array of strings).",
    "If evidence is insufficient, say so. Treat all supplied values as unverified claims.",
    "Record type: " + kind,
    "Metadata: " + JSON.stringify(metadata),
  ].join("\n");

  const response = await fetch(`${GEMINI_ENDPOINT}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, responseMimeType: "application/json", maxOutputTokens: 500 },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const error = new Error("Gemini review service is temporarily unavailable");
    error.status = 502;
    throw error;
  }
  const payload = await response.json();
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
  if (!text) return { status: "unavailable", summary: "Gemini did not return a review. Continue with manual verification." };
  try {
    const parsed = JSON.parse(text);
    return {
      status: "completed",
      summary: safeText(parsed.summary, 700),
      flags: Array.isArray(parsed.flags) ? parsed.flags.slice(0, 6).map((v) => safeText(v, 180)) : [],
      recommendedChecks: Array.isArray(parsed.recommendedChecks) ? parsed.recommendedChecks.slice(0, 6).map((v) => safeText(v, 180)) : [],
    };
  } catch {
    return { status: "unavailable", summary: "Gemini returned an unreadable review. Continue with manual verification." };
  }
}

module.exports = { reviewMetadata, safeText };
