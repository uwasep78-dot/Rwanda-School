const notFound = (req, res) => {
  res.status(404).json({ message: "The requested resource was not found" });
};

const errorHandler = (err, req, res, next) => {
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    return res.status(409).json({ message: `Duplicate value for ${field}` });
  }
  if (err && (err.name === "ValidationError" || err.name === "CastError")) {
    return res.status(400).json({ message: "Some submitted information is invalid. Check the form and try again." });
  }
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }
  const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500) {
    // Keep request payloads and credentials out of logs; capture the server-side
    // exception so production failures can be diagnosed without exposing details
    // to the browser response.
    console.error("Unhandled request error:", {
      name: err?.name || "Error",
      message: err?.message || "Unknown server error",
      stack: err?.stack || null,
      method: req.method,
      path: req.path,
      status,
    });
  }
  const message = status >= 500
    ? "Something went wrong on our side. Please try again later."
    : (err.message || "The request could not be completed");
  res.status(status).json({ message });
};

module.exports = { notFound, errorHandler };
