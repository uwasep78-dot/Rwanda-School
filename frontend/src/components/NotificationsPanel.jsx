import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, CheckCheck, X } from 'lucide-react';
import { notificationAPI, apiError } from '../api';
import { useAuth } from '../context/AuthContext';

const CATEGORY_LABELS = {
  STUDENT_VERIFICATION: 'Student verification',
  COMPANY_REGISTRATION: 'Company registration',
  COMPANY_VERIFICATION: 'Company verification',
  PAYMENT_SUBMITTED: 'Payment submitted',
  PAYMENT_APPROVED: 'Payment approved',
  PAYMENT_REJECTED: 'Payment rejected',
  VACANCY_SUBMITTED: 'Vacancy submitted',
  VACANCY_APPROVED: 'Vacancy approved',
  VACANCY_REJECTED: 'Vacancy rejected',
  APPLICATION_RECEIVED: 'New application',
  APPLICATION_STATUS: 'Application update',
  MESSAGE_RECEIVED: 'New message',
  SUSPICIOUS_ACTIVITY_REPORT: 'Suspicious activity',
  GENERAL: 'Notification',
};

export function NotificationList({ compact = false, onNavigate }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await notificationAPI.list({ limit: 50 });
      setItems(data.items || []);
      setError('');
    } catch (err) {
      setError(apiError(err, 'Could not load notifications'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function markOne(item) {
    if (item.read) return;
    try {
      await notificationAPI.markRead(item.id || item._id);
      setItems((prev) => prev.map((n) => (String(n.id || n._id) === String(item.id || item._id) ? { ...n, read: true } : n)));
    } catch {
      /* ignore */
    }
  }

  async function markAll() {
    try {
      await notificationAPI.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      /* ignore */
    }
  }

  const unread = items.filter((n) => !n.read).length;

  if (loading) return <p className="muted-note">Loading notifications...</p>;
  if (error) return <p className="muted-note">{error}</p>;
  if (!items.length) {
    return (
      <div className="empty-box">
        <Bell size={34} />
        <h3>No notifications yet</h3>
        <p>Updates about applications, payments and verification will appear here.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <span className="muted-note">
          {unread ? `${unread} unread` : 'All caught up'}
        </span>
        {unread > 0 && (
          <button className="btn btn-outline-dark btn-sm" onClick={markAll}>
            <CheckCheck size={15} /> Mark all read
          </button>
        )}
      </div>
      <div className="notif-list">
        {items.map((n) => (
          <div
            key={n.id || n._id}
            className={`notif-item ${n.read ? '' : 'unread'}`}
            onClick={() => {
              markOne(n);
              if (n.entityType && n.entityId && onNavigate) onNavigate(n);
            }}
            role="button"
            tabIndex={0}
          >
            <span className="notif-icon">{n.read ? <Bell size={15} /> : <Check size={15} />}</span>
            <div className="grow">
              <h4>{n.title || CATEGORY_LABELS[n.category] || 'Notification'}</h4>
              <p>{n.message}</p>
              <time>{n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}</time>
            </div>
            {compact ? null : <span className="badge badge-gray">{CATEGORY_LABELS[n.category] || 'Info'}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function NotificationsButton() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [permission, setPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const ref = useRef(null);
  const latestId = useRef(null);
  const firstPoll = useRef(true);

  const pollNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await notificationAPI.list({ limit: 5 });
      setUnread(data.unread || 0);
      const latest = data.items?.[0];
      const latestKey = latest ? String(latest.id || latest._id) : null;

      if (firstPoll.current) {
        latestId.current = latestKey;
        firstPoll.current = false;
        return;
      }

      if (latestKey && latestId.current && latestKey !== latestId.current &&
          document.visibilityState === 'hidden' && 'Notification' in window &&
          Notification.permission === 'granted') {
        const notice = new Notification(latest.title || 'Interconnect Rwanda', {
          body: latest.message || 'You have a new update.',
          tag: latestKey,
          icon: '/interconnect-mark.svg',
          badge: '/interconnect-mark.svg',
        });
        notice.onclick = () => {
          window.focus();
          notice.close();
        };
      }
      latestId.current = latestKey;
    } catch {
      // Keep the dashboard usable if the notification service is temporarily unavailable.
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    firstPoll.current = true;
    pollNotifications();
    const timer = window.setInterval(pollNotifications, 30000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') pollNotifications();
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [user, pollNotifications]);

  async function enableDesktopAlerts() {
    if (!('Notification' in window)) {
      setPermission('unsupported');
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') pollNotifications();
  }

  return (
    <div className="notif-wrap" ref={ref}>
      <button className="icon-btn" title="Notifications" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Bell size={19} />
        {unread > 0 && <span className="notif-dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="notif-popover panel">
          <div className="panel-head">
            <div>
              <h3>Notifications</h3>
              <span className="notif-permission-note">
                {permission === 'granted' ? 'Desktop alerts enabled' :
                  permission === 'denied' ? 'Alerts blocked in browser settings' :
                    permission === 'unsupported' ? 'Desktop alerts unavailable in this browser' : 'Get alerts while this app is open in the background'}
              </span>
            </div>
            <div className="notif-head-actions">
              {permission === 'default' && (
                <button className="btn btn-outline-dark btn-sm" onClick={enableDesktopAlerts}>Enable alerts</button>
              )}
              <button className="icon-btn" aria-label="Close notifications" onClick={() => setOpen(false)}>
                <X size={16} />
              </button>
            </div>
          </div>
          <div className="notif-popover-body">
            <NotificationList compact />
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationList;