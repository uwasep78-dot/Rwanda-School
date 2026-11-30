import { useEffect } from 'react';
import { Download, ExternalLink, X, FileText, AlertTriangle } from 'lucide-react';
import { fileAPI, fileUrl, fileDownloadUrl, withToken, FILE_BASE } from '../api';
import { formatSize, isImage, isPdf } from '../utils/files';

export default function DocumentViewer({ doc, onClose, canDownload = true }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose && onClose();
    }
    if (onClose) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!doc) return null;

  const rawUrl = doc.url || fileUrl(doc.fileId);
  const rawDownload = doc.downloadUrl || fileDownloadUrl(doc.fileId);
  const url = rawUrl && rawUrl.startsWith('/') ? `${FILE_BASE}${rawUrl}` : rawUrl;
  const downloadUrl = rawDownload && rawDownload.startsWith('/') ? `${FILE_BASE}${rawDownload}` : rawDownload;
  const mimeType = doc.mimeType || '';
  const name = doc.name || 'document';
  const inline = withToken(url);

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
            {canDownload && downloadUrl !== null && (
              <a className="btn btn-outline-dark btn-sm" href={withToken(downloadUrl)} target="_blank" rel="noreferrer">
                <Download size={15} /> Download
              </a>
            )}
            <button className="icon-btn" onClick={onClose} title="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        {isImage(mimeType) ? (
          <div className="doc-preview">
            <img src={inline} alt={name} />
          </div>
        ) : isPdf(mimeType) ? (
          <div className="doc-preview">
            <iframe src={withToken(url)} title={name} />
          </div>
        ) : (
          <div className="doc-fallback">
            <AlertTriangle size={26} />
            <p>This file cannot be previewed in the browser.</p>
            {url && (
              <a className="btn btn-blue btn-sm" href={withToken(url)} target="_blank" rel="noreferrer">
                <ExternalLink size={15} /> Open file
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}