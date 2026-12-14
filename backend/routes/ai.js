const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const { authenticate } = require("../middleware/auth");

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many AI requests. Please wait a minute and try again." },
});

router.post("/chat", authenticate, aiLimiter, async (req, res, next) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ message: "AI assistant is not configured. Add GEMINI_API_KEY in the backend environment." });
    }

    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message || message.length > 4000) {
      return res.status(400).json({ message: "Message must contain 1-4000 characters." });
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are the Rwanda School learning and internship assistant. Give clear, age-appropriate educational and career guidance. Do not request passwords, API keys, or other secrets. Do not claim to perform actions in the Rwanda School platform."
            }]
          },
          contents: [{ role: "user", parts: [{ text: message }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 800 }
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const status = response.status === 429 ? 429 : 502;
      return res.status(status).json({
        message: response.status === 429
          ? "The AI service is busy. Please try again shortly."
          : "The AI service could not complete the request. Check the server configuration."
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!answer) return res.status(502).json({ message: "The AI service returned an empty response." });
    return res.json({ answer, model });
  } catch (err) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      return res.status(504).json({ message: "The AI request timed out. Please try again." });
    }
    next(err);
  }
});

module.exports = router;
