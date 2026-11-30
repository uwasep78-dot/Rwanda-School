const notFound = (req, res, next) => {
  res.status(404).json({ message: `Not found - ${req.originalUrl}` });
};

const errorHandler = (err, req, res, next) => {
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    return res.status(409).json({ message: `Duplicate value for ${field}` });
  }
  if (err && (err.name === "ValidationError" || err.name === "CastError")) {
    return res.status(400).json({ message: err.message });
  }
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }
  const status = err.status || 500;
  if (status >= 500) console.error("Unhandled error:", err);
  res.status(status).json({ message: err.message || "Internal server error" });
};

module.exports = { notFound, errorHandler };