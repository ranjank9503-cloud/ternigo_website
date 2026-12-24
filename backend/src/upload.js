import multer from "multer";

const photoFilter = (_req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
    return;
  }
  cb(new Error("Only JPG, PNG, or WEBP images are allowed."));
};

export const uploadImageMemory = multer({
  storage: multer.memoryStorage(),
  fileFilter: photoFilter,
  limits: { fileSize: 4 * 1024 * 1024 },
});

const pdfFilter = (_req, file, cb) => {
  const mime = String(file.mimetype ?? "").toLowerCase();
  const name = String(file.originalname ?? "").toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    cb(null, true);
    return;
  }
  cb(new Error("Only PDF files are allowed."));
};

export const uploadPdfMemory = multer({
  storage: multer.memoryStorage(),
  fileFilter: pdfFilter,
  limits: { fileSize: 12 * 1024 * 1024 },
});

const portalDocFilter = (_req, file, cb) => {
  const mime = String(file.mimetype ?? "").toLowerCase();
  const name = String(file.originalname ?? "").toLowerCase();
  const okMime = ["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(mime);
  const okExt = [".jpg", ".jpeg", ".png", ".webp", ".pdf"].some((ext) => name.endsWith(ext));
  if (okMime || okExt) {
    cb(null, true);
    return;
  }
  cb(new Error("Upload JPG, PNG, WEBP, or PDF only."));
};

export const uploadPortalDocumentMemory = multer({
  storage: multer.memoryStorage(),
  fileFilter: portalDocFilter,
  limits: { fileSize: 12 * 1024 * 1024 },
});

const spreadsheetFilter = (_req, file, cb) => {
  const mime = String(file.mimetype ?? "").toLowerCase();
  const name = String(file.originalname ?? "").toLowerCase();
  const okMime = [
    "text/csv",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/csv",
    "application/octet-stream",
  ].includes(mime);
  const okExt = [".csv", ".xls", ".xlsx"].some((ext) => name.endsWith(ext));
  if (okMime || okExt) {
    cb(null, true);
    return;
  }
  cb(new Error("Upload .csv, .xls, or .xlsx only."));
};

export const uploadSpreadsheetMemory = multer({
  storage: multer.memoryStorage(),
  fileFilter: spreadsheetFilter,
  limits: { fileSize: 8 * 1024 * 1024 },
});
