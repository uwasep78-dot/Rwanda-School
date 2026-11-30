const ACCEPTED = {
  logo: ['image/png', 'image/jpeg'],
  document: ['application/pdf', 'image/png', 'image/jpeg'],
  chat: [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
  image: ['image/png', 'image/jpeg'],
};

const LIMITS = {
  logo: 5 * 1024 * 1024,
  document: 10 * 1024 * 1024,
  chat: 25 * 1024 * 1024,
};

const EXTENSIONS = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

export function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function limitMb(kind) {
  return Math.round((LIMITS[kind] || LIMITS.document) / (1024 * 1024));
}

export function validateFile(file, kind = 'document') {
  const allowed = ACCEPTED[kind] || ACCEPTED.document;
  const limit = LIMITS[kind] || LIMITS.document;
  if (!file) return 'No file selected';
  if (!allowed.includes(file.type)) {
    return `Unsupported file type. Allowed: ${allowed.map((t) => (EXTENSIONS[t] || t).replace('.', '').toUpperCase()).join(', ')}`;
  }
  if (file.size > limit) {
    return `File is too large. Maximum ${limitMb(kind)} MB.`;
  }
  if (file.size === 0) return 'File is empty';
  return null;
}

export function isImage(mimeType) {
  return (mimeType || '').startsWith('image/');
}

export function isPdf(mimeType) {
  return mimeType === 'application/pdf';
}

export function acceptAttr(kind = 'document') {
  const map = {
    logo: 'image/png,image/jpeg',
    document: 'application/pdf,image/png,image/jpeg',
    chat: 'application/pdf,image/png,image/jpeg,.doc,.docx',
    image: 'image/png,image/jpeg',
  };
  return map[kind] || map.document;
}

export function fileName(url) {
  if (!url) return 'file';
  const clean = String(url).split('?')[0];
  const parts = clean.split('/');
  return decodeURIComponent(parts[parts.length - 1] || 'file');
}

export function isPreviewable(mimeType) {
  return isImage(mimeType) || isPdf(mimeType);
}