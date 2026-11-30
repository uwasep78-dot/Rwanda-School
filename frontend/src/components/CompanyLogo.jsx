import { useState } from 'react';
import { Building2, ImageOff } from 'lucide-react';
import { fileUrl } from '../api';

export default function CompanyLogo({ name, url, src, size = 36, rounded = 10 }) {
  const [failed, setFailed] = useState(false);
  const resolved = src || (url ? fileUrl(url) : null);
  const initial = (name || 'C').trim().charAt(0).toUpperCase();

  const style = {
    width: size,
    height: size,
    borderRadius: rounded,
    fontSize: Math.max(11, Math.round(size * 0.4)),
    flexShrink: 0,
  };

  if (!resolved || failed) {
    return (
      <span className="company-logo fallback" style={style} title={name || 'Company'}>
        {name ? initial : <ImageOff size={Math.round(size * 0.5)} />}
      </span>
    );
  }

  return (
    <img
      className="company-logo"
      style={style}
      src={resolved}
      alt={name || 'Company logo'}
      onError={() => setFailed(true)}
    />
  );
}

export function CompanyLogoOrIcon({ name, url, size = 36 }) {
  if (!url && !name) return <Building2 size={size * 0.6} />;
  return <CompanyLogo name={name} url={url} size={size} />;
}