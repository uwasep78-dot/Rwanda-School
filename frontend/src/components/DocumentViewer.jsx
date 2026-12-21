import { useEffect, useState } from 'react';
import { Download, ExternalLink, X, FileText, AlertTriangle } from 'lucide-react';
import { fileUrl, fileDownloadUrl, withToken, FILE_BASE } from '../api';
import { formatSize, isImage, isPdf } from '../utils/files';

export default function DocumentViewer({ doc, onClose, canDownload = true }) {
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose && onClose();
    }
    if (onClose) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rawUrl = doc && (doc.url || fileUrl(doc.fileId));
  const rawDownload = doc && (doc.downloadUrl || fileDownloadUrl(doc.fileId));
  const url = rawUrl && rawUrl.startsWith('/') ? `${FILE_BASE}${rawUrl}` : rawUrl;
  const downloadUrl = rawDownload && rawDownload.startsWith('/') ? `${FILE_BASE}${rawDownload}` : rawDownload;
  const mimeType = (doc && doc.mimeType || '').toLowerCase();
  const name = doc && doc.name || 'document';
  const previewable = isImage(mimeType) || isPdf(mimeType) || mimeType === 'image/svg+xml' || /\\.svg(\\?|$)/i.test(name);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    setPreviewUrl('');
    setPreviewError('');
    if (!doc || !url || !previewable) return undefined;

    const token = localStorage.getItem('icr_token');
    fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 403 ? 'You do not have permission to view this file.' : 'Could not load this file.');
        const blob = await response.blob();
        const type = mimeType === 'image/svg+xml' ? 'image/svg+xml' : (blob.type || mimeType || 'application/octet-stream');
        return new Blob([blob], { type });
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch((err) => { if (!cancelled) setPreviewError(err.message || 'Could not load this file.'); });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc && doc.fileId, url, mimeType, previewable]);

  if (!doc) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="doc-modal panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div style={{ minWidth: 0 }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={16} /> {name}
            </h3>
            {doc.size ? <span className="company-sub">{formatSize(doc.size)}</span> : null}
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {canDownload && downloadUrl && (
              <a className="btn btn-outline-dark btn-sm" href={withToken(downloadUrl)} target="_blank" rel="noreferrer">
                <Download size={15} /> Download
              </a>
            )}
            <button className="icon-btn" onClick={onClose} title="Close"><X size={18} /></button>
          </div>
        </div>

        {previewable ? (
          <div className="doc-preview">
            {previewUrl ? (isPdf(mimeType) ? <iframe src={previewUrl} title={name} /> : <img src={previewUrl} alt={name} />) : (
              <div className="doc-fallback">{previewError ? <AlertTriangle size={26} /> : <p>Loading preview…</p>}{previewError && <p>{previewError}</p>}</div>
            )}
          </div>
        ) : (
          <div className="doc-fallback">
            <AlertTriangle size={26} />
            <p>This file type cannot be previewed in the browser.</p>
            {url && <a className="btn btn-blue btn-sm" href={withToken(url)} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open file</a>}
          </div>
        )}
      </div>
    </div>
  );
}