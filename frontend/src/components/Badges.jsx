import { BadgeCheck, ShieldCheck, Clock, ShieldX } from 'lucide-react';

const LABELS = {
  APPROVED: { text: 'Verified', cls: 'badge-green' },
  PENDING: { text: 'Pending verification', cls: 'badge-amber' },
  PENDING_VERIFICATION: { text: 'Pending verification', cls: 'badge-amber' },
  INFO_REQUESTED: { text: 'Info requested', cls: 'badge-blue' },
  REJECTED: { text: 'Rejected', cls: 'badge-red' },
};

function metaFor(status) {
  return LABELS[status] || LABELS.PENDING;
}

export function VerifiedBadge({ status, compact = false, prefix = '' }) {
  const meta = metaFor(status);
  const Icon = status === 'APPROVED' ? BadgeCheck : status === 'REJECTED' ? ShieldX : status === 'INFO_REQUESTED' ? ShieldCheck : Clock;
  if (compact && status === 'APPROVED') {
    return (
      <span className="verified-inline" title={meta.text}>
        <Icon size={15} />
      </span>
    );
  }
  return (
    <span className={`badge ${meta.cls}`}>
      <Icon size={13} /> {prefix ? `${prefix} ` : ''}
      {meta.text}
    </span>
  );
}

export function RoleBadge({ role }) {
  const map = {
    STUDENT: { text: 'Student', cls: 'badge-blue' },
    COMPANY_SUPERVISOR: { text: 'Company', cls: 'badge-amber' },
    PLATFORM_ADMIN: { text: 'Admin', cls: 'badge-gray' },
    ADMIN: { text: 'Admin', cls: 'badge-gray' },
  };
  const meta = map[role] || { text: role || 'User', cls: 'badge-gray' };
  return <span className={`badge ${meta.cls}`}>{meta.text}</span>;
}

export function StatusPill({ status, map = {} }) {
  const DEFAULTS = {
    PENDING: 'badge-amber',
    PENDING_PAYMENT: 'badge-amber',
    PENDING_APPROVAL: 'badge-blue',
    UNDER_REVIEW: 'badge-blue',
    APPROVED: 'badge-green',
    ACTIVE: 'badge-green',
    ACCEPTED: 'badge-green',
    SHORTLISTED: 'badge-green',
    REJECTED: 'badge-red',
    EXPIRED: 'badge-gray',
    CLOSED: 'badge-gray',
    SUSPENDED: 'badge-red',
    CANCELLED: 'badge-gray',
    SUBMITTED: 'badge-blue',
    WITHDRAWN: 'badge-gray',
    INTERVIEW: 'badge-blue',
  };
  const cls = map[status] || DEFAULTS[status] || 'badge-gray';
  const text = String(status || 'unknown').replace(/_/g, ' ').toLowerCase();
  return <span className={`badge ${cls}`}>{text.charAt(0).toUpperCase() + text.slice(1)}</span>;
}

export default VerifiedBadge;