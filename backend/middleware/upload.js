const multer = require("multer");
const { HttpError } = require("../services/fileService");

const memoryStorage = multer.memoryStorage();

const baseOptions = {
  storage: memoryStorage,
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 10,
  },
};

const single = (fieldName = "file") => multer(baseOptions).single(fieldName);
const array = (fieldName = "files", maxCount = 10) =>
  multer({ ...baseOptions, limits: { fileSize: 25 * 1024 * 1024, files: maxCount } }).array(fieldName, maxCount);

function handleMulterErrors(err, req, res, next) {
  if (err) {
    if (err instanceof multer.MulterError) {
      const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      return res.status(status).json({ message: err.message });
    }
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
    return next(err);
  }
  next();
}

module.exports = { single, array, handleMulterErrors };