import { useRef, useState } from 'react';
import { UploadCloud, FileText, X, Image as ImageIcon } from 'lucide-react';
import { acceptAttr, formatSize, limitMb, validateFile } from '../utils/files';

export default function FileDrop({ label, hint, kind = 'document', file, onChange, error }) {
  const inputRef = useRef(null);
  const [localError, setLocalError] = useState('');
  const shown = error || localError;

  function pick(event) {
    const next = event.target.files && event.target.files[0];
    setLocalError('');
    if (!next) return;
    const problem = validateFile(next, kind);
    if (problem) {
      setLocalError(problem);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    onChange(next);
  }

  function clear(event) {
    event.stopPropagation();
    setLocalError('');
    if (inputRef.current) inputRef.current.value = '';
    onChange(null);
  }

  return (
    <div className="field">
      {label && <label>{label}</label>}
      <div
        className={`file-drop ${file ? 'has-file' : ''} ${shown ? 'has-error' : ''}`}
        onClick={() => inputRef.current && inputRef.current.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') inputRef.current && inputRef.current.click();
        }}
      >
        <input ref={inputRef} type="file" accept={acceptAttr(kind)} onChange={pick} hidden />
        {file ? (
          <>
            {(file.type || '').startsWith('image/') ? <ImageIcon size={20} /> : <FileText size={20} />}
            <span className="file-drop-text">
              <b>{file.name}</b>
              <span>
                {formatSize(file.size)} · max {limitMb(kind)} MB
              </span>
            </span>
            <button type="button" className="icon-btn" onClick={clear} title="Remove file">
              <X size={16} />
            </button>
          </>
        ) : (
          <>
            <UploadCloud size={20} />
            <span className="file-drop-text">
              <b>{hint || 'Click to upload a file'}</b>
              <span>Max {limitMb(kind)} MB</span>
            </span>
          </>
        )}
      </div>
      {shown && <span className="field-error">{shown}</span>}
    </div>
  );
}