import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  BadgeCheck,
  Building2,
  Wallet,
  Briefcase,
  School,
  Users,
  Activity,
  ClipboardList,
  X,
  Check,
  RefreshCw,
  Power,
  FileText,
} from 'lucide-react';
import DashboardShell from '../../components/DashboardShell';
import { NotificationList } from '../../components/NotificationsPanel';
import { StatusPill, VerifiedBadge, RoleBadge } from '../../components/Badges';
import CompanyLogo from '../../components/CompanyLogo';
import DocumentViewer from '../../components/DocumentViewer';
import { adminAPI, geoAPI, apiError } from '../../api';

const MENU = [
  { key: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { key: 'students', label: 'Student verification', icon: BadgeCheck },
  { key: 'directory', label: 'Student & company directory', icon: Users },
  { key: 'companies', label: 'Company verification', icon: Building2 },
  { key: 'payments', label: 'Payments', icon: Wallet },
  { key: 'subscriptions', label: 'Subscriptions', icon: RefreshCw },
  { key: 'vacancies', label: 'Vacancies', icon: Briefcase },
  { key: 'applications', label: 'Applications', icon: ClipboardList },
  { key: 'schools', label: 'Schools & codes', icon: School },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'files', label: 'Files', icon: FileText },
  { key: 'activity', label: 'Activity log', icon: Activity },
  { key: 'notifications', label: 'Notifications', icon: ClipboardList },
];

const TITLES = Object.fromEntries(MENU.map((m) => [m.key, m.label]));

export default function AdminDashboard() {
  const [tab, setTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState(null);

  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [directory, setDirectory] = useState([]);
  const [directorySearch, setDirectorySearch] = useState('');
  const [companies, setCompanies] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentDetail, setPaymentDetail] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [vacancies, setVacancies] = useState([]);
  const [applications, setApplications] = useState([]);
  const [schools, setSchools] = useState([]);
  const [users, setUsers] = useState([]);
  const [activity, setActivity] = useState([]);
  const [tvetStats, setTvetStats] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [files, setFiles] = useState([]);
  const [fileCategory, setFileCategory] = useState('');

  const [decisionNote, setDecisionNote] = useState('');
  const [assistReviews, setAssistReviews] = useState({});
  const [studentSearch, setStudentSearch] = useState('');
  const [companySearch, setCompanySearch] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [st, stu, com, pay, subs, vac, sch, usr, act, tvet, apps, fil, dir] = await Promise.all([
        adminAPI.stats().catch(() => ({ data: null })),
        adminAPI.studentVerifications().catch(() => ({ data: [] })),
        adminAPI.companyVerifications().catch(() => ({ data: [] })),
        adminAPI.payments().catch(() => ({ data: [] })),
        adminAPI.subscriptions().catch(() => ({ data: [] })),
        adminAPI.internships().catch(() => ({ data: [] })),
        adminAPI.schools().catch(() => ({ data: [] })),
        adminAPI.users().catch(() => ({ data: [] })),
        adminAPI.recentActivity({ limit: 60 }).catch(() => ({ data: [] })),
        adminAPI.tvetStats().catch(() => ({ data: null })),
        adminAPI.applications().catch(() => ({ data: [] })),
        adminAPI.files({ category: fileCategory || undefined }).catch(() => ({ data: [] })),
        adminAPI.directory({ limit: 500 }).catch(() => ({ data: { rows: [] } })),
      ]);
      setStats(st.data);
      setStudents(stu.data || []);
      setCompanies(com.data || []);
      setPayments(pay.data || []);
      setSubscriptions(subs.data || []);
      setVacancies(vac.data || []);
      setSchools(sch.data || []);
      setUsers(usr.data || []);
      setActivity(act.data || []);
      setTvetStats(tvet.data || null);
      setApplications(apps.data || []);
      setFiles(fil.data || []);
      setDirectory(dir.data?.rows || []);
    } catch (err) {
      setError(apiError(err, 'Could not load admin data'));
    } finally {
      setLoading(false);
    }
  }, [fileCategory]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function openPayment(payment) {
    setPaymentDetail(null);
    try {
      const { data } = await adminAPI.paymentDetail(payment.id);
      setPaymentDetail(data);
      setDecisionNote('');
    } catch (err) {
      setError(apiError(err, 'Could not load payment detail'));
    }
  }

  async function decidePayment(decision) {
    if (!paymentDetail) return;
    if (decision === 'REJECTED' && !decisionNote.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await adminAPI.decidePayment(paymentDetail.id, decision, { rejectionReason: decisionNote });
      setPaymentDetail(null);
      setDecisionNote('');
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Decision failed'));
    } finally {
      setBusy(false);
    }
  }

  async function runVerificationAssist(v, kind) {
    const key = `${kind}:${v.id}`;
    setAssistReviews((current) => ({ ...current, [key]: { loading: true } }));
    try {
      const { data } = kind === 'student'
        ? await adminAPI.assistStudentVerification(v.id)
        : await adminAPI.assistCompanyVerification(v.id);
      setAssistReviews((current) => ({ ...current, [key]: { loading: false, data } }));
    } catch (err) {
      setAssistReviews((current) => ({ ...current, [key]: { loading: false, error: apiError(err, 'Assisted review unavailable') } }));
    }
  }

  async function decideStudent(v, decision) {
    if (decision === 'REJECTED' && !decisionNote.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await adminAPI.decideStudentVerification(v.id, decision, { notes: decisionNote, requestedInfo: decisionNote });
      setDecisionNote('');
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Decision failed'));
    } finally {
      setBusy(false);
    }
  }

  async function decideCompany(v, decision) {
    if (decision === 'REJECTED' && !decisionNote.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await adminAPI.decideCompanyVerification(v.id, decision, { notes: decisionNote, requestedInfo: decisionNote });
      setDecisionNote('');
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Decision failed'));
    } finally {
      setBusy(false);
    }
  }

  async function subscriptionAction(sub, action) {
    setBusy(true);
    setError('');
    try {
      await adminAPI.subscriptionAction(sub.id, action, decisionNote);
      setDecisionNote('');
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Subscription action failed'));
    } finally {
      setBusy(false);
    }
  }

  async function approveVacancy(v, status) {
    setBusy(true);
    setError('');
    try {
      await adminAPI.approveInternship(v.id, status, decisionNote);
      setDecisionNote('');
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Could not update vacancy'));
    } finally {
      setBusy(false);
    }
  }

  async function rotateCode(school) {
    setBusy(true);
    setError('');
    try {
      await adminAPI.rotateSchoolCode(school._id || school.id, decisionNote);
      setDecisionNote('');
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Could not rotate code'));
    } finally {
      setBusy(false);
    }
  }

  async function toggleSchool(school) {
    setBusy(true);
    setError('');
    try {
      await adminAPI.setSchoolStatus(school._id || school.id, !(school.active !== false));
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Could not update school'));
    } finally {
      setBusy(false);
    }
  }

  function copyCode(school) {
    const code = school.code;
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => {
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(null), 1500);
      });
    }
  }

  async function toggleUser(u) {
    setBusy(true);
    setError('');
    try {
      await adminAPI.setUserStatus(u.id, !u.enabled);
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Could not update user'));
    } finally {
      setBusy(false);
    }
  }

  const pendingCounts = useMemo(
    () => ({
      students: students.filter((s) => s.status === 'PENDING').length,
      companies: companies.filter((c) => c.status === 'PENDING').length,
      payments: payments.filter((p) => p.status === 'PENDING' || p.status === 'UNDER_REVIEW').length,
      applications: applications.filter((a) => a.status === 'SUBMITTED').length,
    }),
    [students, companies, payments, applications]
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => [s.user?.fullName, s.user?.email, s.student?.schoolName, s.student?.institution, s.student?.district, s.student?.admissionNumber].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [students, studentSearch]);

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter((c) => [c.user?.fullName, c.user?.email, c.snapshot?.companyName, c.companyName, c.snapshot?.officialEmail, c.snapshot?.district, c.snapshot?.businessRegistrationNumber].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [companies, companySearch]);

  const menu = MENU.map((m) =>
    m.key === 'students'
      ? { ...m, count: pendingCounts.students }
      : m.key === 'companies'
      ? { ...m, count: pendingCounts.companies }
      : m.key === 'payments'
      ? { ...m, count: pendingCounts.payments }
      : m.key === 'applications'
      ? { ...m, count: pendingCounts.applications }
      : m
  );

  const statCards = [
    { icon: Users, value: stats?.students ?? 0, label: 'Students', bg: '#e8f1fd', color: '#1d6fe0' },
    { icon: Building2, value: stats?.companies ?? 0, label: 'Companies', bg: '#f3e8fd', color: '#7c3aed' },
    { icon: Briefcase, value: stats?.internships ?? 0, label: 'Vacancies', bg: '#e7f6ec', color: '#16a34a' },
    { icon: ClipboardList, value: stats?.applications ?? 0, label: 'Applications', bg: '#fef6e0', color: '#b45309' },
    { icon: BadgeCheck, value: stats?.pendingVerifications ?? 0, label: 'Pending checks', bg: '#fdebec', color: '#e5484d' },
    { icon: Wallet, value: stats?.pendingPayments ?? 0, label: 'Pending payments', bg: '#eef1f6', color: '#475569' },
  ];

  return (
    <DashboardShell menu={menu} active={tab} onNavigate={setTab} title={TITLES[tab]} sub="Platform administration" badge={<span className="badge badge-gray">Admin</span>}>
      {error && (
        <div className="form-error" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span>{error}</span>
          <button className="icon-btn" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {loading && <div className="panel" style={{ padding: 40, textAlign: 'center' }}>Loading admin data...</div>}

      {!loading && tab === 'dashboard' && (
        <>
          {tvetStats && (
            <div className="cards-4" style={{ marginBottom: 16 }}>
              <div className="dash-card stat-card">
                <span className="ic" style={{ background: '#e8f1fd', color: '#1d6fe0' }}>
                  <School size={22} />
                </span>
                <span>
                  <b>{tvetStats.provinces}</b>
                  <span>Provinces</span>
                </span>
              </div>
              <div className="dash-card stat-card">
                <span className="ic" style={{ background: '#f3e8fd', color: '#7c3aed' }}>
                  <Building2 size={22} />
                </span>
                <span>
                  <b>{tvetStats.districts}</b>
                  <span>Districts</span>
                </span>
              </div>
              <div className="dash-card stat-card">
                <span className="ic" style={{ background: '#e7f6ec', color: '#16a34a' }}>
                  <School size={22} />
                </span>
                <span>
                  <b>{tvetStats.schools}</b>
                  <span>TVET schools</span>
                </span>
              </div>
              <div className="dash-card stat-card">
                <span className="ic" style={{ background: '#fef6e0', color: '#b45309' }}>
                  <Briefcase size={22} />
                </span>
                <span>
                  <b>{tvetStats.trades}</b>
                  <span>Trades</span>
                </span>
              </div>
            </div>
          )}
          <div className="cards-4">
            {statCards.map((s) => (
              <div className="dash-card stat-card" key={s.label}>
                <span className="ic" style={{ background: s.bg, color: s.color }}>
                  <s.icon size={22} />
                </span>
                <span>
                  <b>{s.value}</b>
                  <span>{s.label}</span>
                </span>
              </div>
            ))}
          </div>
          <div className="grid-2-1">
            <div className="panel">
              <div className="panel-head">
                <h3>Action queue</h3>
              </div>
              <div className="list-row">
                <div className="grow">
                  <h4>Student verifications</h4>
                  <p>{pendingCounts.students} awaiting review</p>
                </div>
                <button className="btn btn-blue btn-sm" onClick={() => setTab('students')}>
                  Review
                </button>
              </div>
              <div className="list-row">
                <div className="grow">
                  <h4>Company verifications</h4>
                  <p>{pendingCounts.companies} awaiting review</p>
                </div>
                <button className="btn btn-blue btn-sm" onClick={() => setTab('companies')}>
                  Review
                </button>
              </div>
              <div className="list-row">
                <div className="grow">
                  <h4>Payments</h4>
                  <p>{pendingCounts.payments} awaiting decision</p>
                </div>
                <button className="btn btn-blue btn-sm" onClick={() => setTab('payments')}>
                  Review
                </button>
              </div>
            </div>
            <div className="panel">
              <div className="panel-head">
                <h3>Recent activity</h3>
              </div>
              {activity.slice(0, 8).map((a) => (
                <div className="activity-row" key={a.id}>
                  <b>{a.action}</b>
                  <span className="muted-note">
                    {a.actor ? a.actor.fullName || a.actor.email : 'System'} · {a.createdAt ? new Date(a.createdAt).toLocaleString() : ''}
                  </span>
                </div>
              ))}
              {activity.length === 0 && <p className="muted-note">No activity yet.</p>}
            </div>
          </div>
        </>
      )}

      {!loading && tab === 'students' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Student verifications ({filteredStudents.length} shown)</h3>
          </div>
          <div className="field" style={{ maxWidth: 420 }}>
            <label>Search students, school, district or admission number</label>
            <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Search student verification queue" />
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Decision note (used when rejecting)</label>
            <input value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Reason or requested information" />
          </div>
          {students.length === 0 && <p className="muted-note">No student verification requests.</p>}
          {filteredStudents.map((s) => (
            <div className="review-card" key={s.id}>
              <div className="review-head">
                <div>
                  <h4>{s.user?.fullName || s.student?.institution || 'Student'}</h4>
                  <p className="muted-note">
                    {s.student?.schoolName || s.student?.institution || '—'} · {s.student?.admissionNumber || '—'} · {s.student?.trade || '—'} ·{' '}
                    {s.student?.educationLevel || '—'}
                    {s.student?.province || s.student?.district ? ` · ${[s.student?.province, s.student?.district].filter(Boolean).join(', ')}` : ''}
                  </p>
                  <p className="muted-note">{s.user?.email}</p>
                </div>
                <StatusPill status={s.status} />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                {s.document && (
                  <button className="btn btn-outline-dark btn-sm" onClick={() => setViewer({ ...s.document, name: 'Student ID' })}>
                    View document
                  </button>
                )}
                {s.status === 'PENDING' && (
                  <>
                    <button className="btn btn-outline-dark btn-sm" disabled={assistReviews[`student:${s.id}`]?.loading} onClick={() => runVerificationAssist(s, 'student')}>
                      {assistReviews[`student:${s.id}`]?.loading ? 'Checking…' : 'AI-assisted checks'}
                    </button>
                    <button className="btn btn-green btn-sm" disabled={busy} onClick={() => decideStudent(s, 'APPROVED')}>
                      <Check size={14} /> Approve
                    </button>
                    <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => decideStudent(s, 'INFO_REQUESTED')}>
                      Request info
                    </button>
                    <button className="btn btn-red btn-sm" disabled={busy} onClick={() => decideStudent(s, 'REJECTED')}>
                      Reject
                    </button>
                  </>
                )}
              </div>
              {assistReviews[`student:${s.id}`]?.data && (
                <div className="muted-note" style={{ marginTop: 10, padding: 12, background: '#f4f7fb', borderRadius: 8 }}>
                  <b>Decision support — not an approval</b>
                  <p>{assistReviews[`student:${s.id}`].data.notice}</p>
                  <p>Local checks: {Object.entries(assistReviews[`student:${s.id}`].data.checks || {}).map(([k,v]) => `${k}: ${v ? 'yes' : 'no'}`).join(' · ')}</p>
                  <p>{assistReviews[`student:${s.id}`].data.ai?.summary}</p>
                  {(assistReviews[`student:${s.id}`].data.ai?.flags || []).map((flag, i) => <p key={i}>Flag: {flag}</p>)}
                </div>
              )}
              {assistReviews[`student:${s.id}`]?.error && <p className="form-error">{assistReviews[`student:${s.id}`].error}</p>}
              {s.history && s.history.length > 0 && (
                <div className="timeline" style={{ marginTop: 12 }}>
                  {s.history.slice(-3).map((h, i) => (
                    <div className="timeline-item" key={i}>
                      <StatusPill status={h.status} />
                      <span className="muted-note">{h.at ? new Date(h.at).toLocaleString() : ''}</span>
                      {h.notes && <p>{h.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'companies' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Company verifications ({filteredCompanies.length} shown)</h3>
          </div>
          <div className="field" style={{ maxWidth: 420 }}>
            <label>Search companies, registration number or district</label>
            <input value={companySearch} onChange={(e) => setCompanySearch(e.target.value)} placeholder="Search company verification queue" />
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Decision note (used when rejecting)</label>
            <input value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Reason or requested information" />
          </div>
          {companies.length === 0 && <p className="muted-note">No company verification requests.</p>}
          {filteredCompanies.map((c) => (
            <div className="review-card" key={c.id}>
              <div className="review-head">
                <div style={{ display: 'flex', gap: 12 }}>
                  <CompanyLogo name={c.snapshot?.companyName || c.companyName} url={c.logo?.fileId} size={44} />
                  <div>
                    <h4>{c.snapshot?.companyName || c.companyName || 'Company'}</h4>
                    <p className="muted-note">
                      {c.snapshot?.officialEmail || c.officialEmail} · {c.snapshot?.district || '—'} · {c.snapshot?.sector || '—'}
                    </p>
                    <p className="muted-note">Reg no: {c.snapshot?.businessRegistrationNumber || '—'}</p>
                  </div>
                </div>
                <StatusPill status={c.status} />
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                {c.registrationDocument?.url && (
                  <button className="btn btn-outline-dark btn-sm" onClick={() => setViewer({ ...c.registrationDocument, name: 'Registration certificate' })}>
                    View certificate
                  </button>
                )}
                {c.logo?.fileId && (
                  <button className="btn btn-outline-dark btn-sm" onClick={() => setViewer({ ...c.logo, name: 'Company logo' })}>
                    View logo
                  </button>
                )}
                {c.status === 'PENDING' && (
                  <>
                    <button className="btn btn-outline-dark btn-sm" disabled={assistReviews[`company:${c.id}`]?.loading} onClick={() => runVerificationAssist(c, 'company')}>
                      {assistReviews[`company:${c.id}`]?.loading ? 'Checking…' : 'AI-assisted checks'}
                    </button>
                    <button className="btn btn-green btn-sm" disabled={busy} onClick={() => decideCompany(c, 'APPROVED')}>
                      <Check size={14} /> Approve
                    </button>
                    <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => decideCompany(c, 'INFO_REQUESTED')}>
                      Request info
                    </button>
                    <button className="btn btn-red btn-sm" disabled={busy} onClick={() => decideCompany(c, 'REJECTED')}>
                      Reject
                    </button>
                  </>
                )}
              </div>
              {assistReviews[`company:${c.id}`]?.data && (
                <div className="muted-note" style={{ marginTop: 10, padding: 12, background: '#f4f7fb', borderRadius: 8 }}>
                  <b>Decision support — not an approval</b>
                  <p>{assistReviews[`company:${c.id}`].data.notice}</p>
                  <p>Local checks: {Object.entries(assistReviews[`company:${c.id}`].data.checks || {}).map(([k,v]) => `${k}: ${v ? 'yes' : 'no'}`).join(' · ')}</p>
                  <p>{assistReviews[`company:${c.id}`].data.ai?.summary}</p>
                  {(assistReviews[`company:${c.id}`].data.ai?.flags || []).map((flag, i) => <p key={i}>Flag: {flag}</p>)}
                </div>
              )}
              {assistReviews[`company:${c.id}`]?.error && <p className="form-error">{assistReviews[`company:${c.id}`].error}</p>}
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'payments' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Payments ({payments.length})</h3>
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Rejection reason (required to reject)</label>
            <input value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Reason for rejection" />
          </div>
          {payments.length === 0 && <p className="muted-note">No payments submitted.</p>}
          {payments.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Reference</th>
                    <th>Purpose</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.companyName || '—'}</b>
                      </td>
                      <td>{p.reference || '—'}</td>
                      <td>{p.purpose || '—'}</td>
                      <td>
                        {p.amount} {p.currency}
                      </td>
                      <td>
                        <StatusPill status={p.status} />
                      </td>
                      <td>{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '—'}</td>
                      <td>
                        <button className="btn btn-blue btn-sm" onClick={() => openPayment(p)}>
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'subscriptions' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Subscriptions ({subscriptions.length})</h3>
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Reason (for suspend/cancel)</label>
            <input value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Reason" />
          </div>
          {subscriptions.length === 0 && <p className="muted-note">No subscriptions.</p>}
          {subscriptions.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Plan</th>
                    <th>Used</th>
                    <th>Status</th>
                    <th>Expires</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <b>{s.companyName || '—'}</b>
                      </td>
                      <td>{s.plan?.name || '—'}</td>
                      <td>
                        {s.vacanciesUsed} / {s.maxVacancies || s.plan?.maxVacancies || '—'}
                      </td>
                      <td>
                        <StatusPill status={s.status} />
                      </td>
                      <td>
                        {s.expiryDate ? new Date(s.expiryDate).toLocaleDateString() : '—'}
                        {s.status === 'ACTIVE' && s.daysRemaining !== null && <span className="muted-note" style={{ display: 'block' }}>{s.daysRemaining} days left</span>}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {s.status === 'ACTIVE' && (
                            <button className="btn btn-red btn-sm" disabled={busy} onClick={() => subscriptionAction(s, 'SUSPEND')}>
                              <Power size={13} /> Suspend
                            </button>
                          )}
                          {s.status === 'SUSPENDED' && (
                            <button className="btn btn-green btn-sm" disabled={busy} onClick={() => subscriptionAction(s, 'REACTIVATE')}>
                              Reactivate
                            </button>
                          )}
                          {s.status === 'ACTIVE' && (
                            <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => subscriptionAction(s, 'EXPIRE')}>
                              Expire
                            </button>
                          )}
                          {s.status !== 'CANCELLED' && (
                            <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => subscriptionAction(s, 'CANCEL')}>
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'vacancies' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Vacancies ({vacancies.length})</h3>
          </div>
          <div className="field" style={{ maxWidth: 320 }}>
            <label>Note (for rejection)</label>
            <input value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Reason" />
          </div>
          {vacancies.length === 0 && <p className="muted-note">No vacancies.</p>}
          {vacancies.map((v) => (
            <div className="review-card" key={v.id}>
              <div className="review-head">
                <div>
                  <h4>{v.title}</h4>
                  <p className="muted-note">
                    {v.companyName} · {v.trade} · {v.location} · {v.filledVacancies}/{v.vacancies} filled
                  </p>
                  {v.adminNotes && <p className="muted-note">{v.adminNotes}</p>}
                </div>
                <StatusPill status={v.status} />
              </div>
              {v.status === 'PENDING_APPROVAL' && (
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <button className="btn btn-green btn-sm" disabled={busy} onClick={() => approveVacancy(v, 'APPROVED')}>
                    <Check size={14} /> Approve & publish
                  </button>
                  <button className="btn btn-red btn-sm" disabled={busy} onClick={() => approveVacancy(v, 'REJECTED')}>
                    Reject
                  </button>
                </div>
              )}
              {v.status === 'APPROVED' && (
                <div style={{ marginTop: 10 }}>
                  <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => approveVacancy(v, 'CLOSED')}>
                    Close vacancy
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'applications' && (
        <div className="panel table-wrap">
          <div className="panel-head">
            <h3>Internship applications ({applications.length})</h3>
          </div>
          {applications.length === 0 ? (
            <p className="muted-note">No applications submitted yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Trade</th>
                  <th>Vacancy</th>
                  <th>Company</th>
                  <th>Letter</th>
                  <th>Status</th>
                  <th>Applied</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>{a.studentEmail || '—'}</b>
                    </td>
                    <td>{a.verifiedSnapshot?.trade || a.student?.trade || '—'}</td>
                    <td>{a.internship?.title || '—'}</td>
                    <td>{a.internship?.companyName || '—'}</td>
                    <td>
                      {a.introLetter ? (
                        <button className="link-btn" onClick={() => setViewer({ ...a.introLetter, name: 'Introduction letter' })}>
                          View letter
                        </button>
                      ) : (
                        <span className="muted-note">—</span>
                      )}
                    </td>
                    <td>
                      <StatusPill status={a.status} />
                    </td>
                    <td>{a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {!loading && tab === 'schools' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Schools &amp; verification codes ({schools.length})</h3>
            <a
              className="btn btn-outline-dark btn-sm"
              href={adminAPI.studentsExportUrl({})}
              target="_blank"
              rel="noreferrer"
            >
              Export students (CSV)
            </a>
          </div>
          <p className="muted-note" style={{ marginBottom: 12 }}>
            Each institution has a unique verification code. Rotate a code to invalidate the previous one immediately.
            The directory includes standalone TVET schools and TVET wings from the official RTB map.
          </p>
          {schools.length === 0 && <p className="muted-note">No schools registered.</p>}
          {schools.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>School</th>
                    <th>Province</th>
                    <th>District</th>
                    <th>Code</th>
                    <th>Trades</th>
                    <th>Students</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {schools.map((s) => (
                    <tr key={s._id || s.id}>
                      <td>
                        <b>{s.name}</b>
                        {s.ownership && <span className="muted-note" style={{ display: 'block' }}>{s.ownership}</span>}
                        {(s.directoryCategory || s.directoryType) && (
                          <span className="muted-note" style={{ display: 'block' }}>
                            {[s.directoryCategory, s.directoryType].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </td>
                      <td>{s.provinceName || '—'}</td>
                      <td>{s.district || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <code className="code-chip">{s.code}</code>
                          <button
                            className="icon-btn"
                            title="Copy code"
                            onClick={() => copyCode(s)}
                          >
                            {copiedCode === s.code ? <Check size={14} /> : <ClipboardList size={14} />}
                          </button>
                        </div>
                      </td>
                      <td>{(s.trades && s.trades.length) || 0}</td>
                      <td>{s.studentCount ?? 0}</td>
                      <td>
                        <span className={`badge ${s.active === false ? 'badge-gray' : 'badge-green'}`}>{s.active === false ? 'Inactive' : 'Active'}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <a
                            className="btn btn-outline-dark btn-sm"
                            href={adminAPI.schoolExportUrl(s._id || s.id, {})}
                            target="_blank"
                            rel="noreferrer"
                            title="Export students for this school"
                          >
                            Export
                          </a>
                          <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => rotateCode(s)}>
                            <RefreshCw size={13} /> Rotate
                          </button>
                          <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => toggleSchool(s)}>
                            {s.active === false ? 'Activate' : 'Deactivate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'directory' && (
        <div className="panel">
          <div className="panel-head admin-directory-head"><div><h3>Student and company directory</h3><p className="muted-note">{directory.length} accounts loaded</p></div><button className="btn btn-outline-dark btn-sm" onClick={loadAll}><RefreshCw size={14} /> Refresh</button></div>
          <label className="admin-directory-search"><span>Search students and companies</span><input value={directorySearch} onChange={(e) => setDirectorySearch(e.target.value)} placeholder="Name, email, phone, school, company or admission number" /></label>
          <div className="table-wrap admin-directory-wrap">
            <table className="admin-directory-table">
              <thead><tr><th>Account</th><th>Type</th><th>Contact</th><th>School / company</th><th>Location</th><th>Status</th><th>Documents</th></tr></thead>
              <tbody>
                {directory.filter((r) => [r.fullName, r.email, r.phone, r.student?.schoolName, r.student?.admissionNumber, r.company?.companyName, r.company?.businessRegistrationNumber].some((v) => String(v || '').toLowerCase().includes(directorySearch.trim().toLowerCase()))).map((r) => (
                  <tr key={r.id}>
                    <td data-label="Account"><b>{r.fullName || '—'}</b><div className="muted-note">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ''}</div></td>
                    <td data-label="Type">{r.role === 'STUDENT' ? 'Student' : 'Company'}</td>
                    <td data-label="Contact">{r.email || '—'}<div className="muted-note">{r.phone || ''}</div></td>
                    <td data-label="School / company">{r.student ? (r.student.schoolName || r.student.institution || 'Profile incomplete') : (r.company?.companyName || 'Profile incomplete')}</td>
                    <td data-label="Location">{r.student ? [r.student.district, r.student.province].filter(Boolean).join(', ') : [r.company?.district, r.company?.address].filter(Boolean).join(', ')}</td>
                    <td data-label="Status">{r.student?.verificationStatus || r.company?.verificationStatus || 'No profile'}</td>
                    <td data-label="Documents" className="admin-directory-docs">
                      {r.student?.studentIdDocument && <button className="btn btn-outline-dark btn-sm" onClick={() => setViewer({ ...r.student.studentIdDocument, name: 'Student ID', mimeType: 'image/svg+xml' })}>View student ID</button>}
                      {r.company?.registrationDocument && <button className="btn btn-outline-dark btn-sm" onClick={() => setViewer({ ...r.company.registrationDocument, name: 'Company registration document' })}>View registration</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {directory.filter((r) => [r.fullName, r.email, r.phone, r.student?.schoolName, r.student?.admissionNumber, r.company?.companyName, r.company?.businessRegistrationNumber].some((v) => String(v || '').toLowerCase().includes(directorySearch.trim().toLowerCase()))).length === 0 && <p className="muted-note">No matching student or company records found.</p>}
        </div>
      )}

      {!loading && tab === 'users' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Users ({users.length})</h3>
          </div>
          {users.length === 0 && <p className="muted-note">No users.</p>}
          {users.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <b>{u.fullName}</b>
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <RoleBadge role={u.role} />
                      </td>
                      <td>
                        <span className={`badge ${u.enabled ? 'badge-green' : 'badge-red'}`}>{u.enabled ? 'Enabled' : 'Disabled'}</span>
                      </td>
                      <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}</td>
                      <td>
                        <button className="btn btn-outline-dark btn-sm" disabled={busy} onClick={() => toggleUser(u)}>
                          {u.enabled ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'activity' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Activity log ({activity.length})</h3>
            <button className="btn btn-outline-dark btn-sm" onClick={loadAll}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          {activity.length === 0 && <p className="muted-note">No activity recorded.</p>}
          {activity.map((a) => (
            <div className="list-row" key={a.id}>
              <div className="grow">
                <h4>{a.action}</h4>
                <p>
                  {a.actor ? `${a.actor.fullName || ''}${a.actor.role ? ` (${a.actor.role})` : ''}` : 'System'}
                  {a.entityType ? ` · ${a.entityType}` : ''}
                  {a.reason ? ` · ${a.reason}` : ''}
                </p>
              </div>
              <time>{a.createdAt ? new Date(a.createdAt).toLocaleString() : '—'}</time>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'notifications' && (
        <div className="panel">
          <NotificationList />
        </div>
      )}

      {paymentDetail && (
        <div className="modal-overlay" onClick={() => setPaymentDetail(null)}>
          <div className="panel" style={{ width: '100%', maxWidth: 620, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <h3>Payment review</h3>
              <button className="icon-btn" onClick={() => setPaymentDetail(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="detail-grid">
              <div className="detail-item">
                <span>Company</span>
                <b>{paymentDetail.company?.companyName || paymentDetail.companyName || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Reference</span>
                <b>{paymentDetail.reference || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Amount</span>
                <b>
                  {paymentDetail.amount} {paymentDetail.currency}
                </b>
              </div>
              <div className="detail-item">
                <span>Purpose</span>
                <b>{paymentDetail.purpose || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Status</span>
                <b>
                  <StatusPill status={paymentDetail.status} />
                </b>
              </div>
              <div className="detail-item">
                <span>Submitted</span>
                <b>{paymentDetail.createdAt ? new Date(paymentDetail.createdAt).toLocaleString() : '—'}</b>
              </div>
            </div>

            {paymentDetail.evidence?.smsText && (
              <div className="pay-config" style={{ marginTop: 12 }}>
                <b>MTN SMS</b>
                <p>{paymentDetail.evidence.smsText}</p>
              </div>
            )}

            {paymentDetail.duplicateReferences?.length > 0 && (
              <div className="form-error" style={{ marginTop: 12 }}>
                This reference appears in {paymentDetail.duplicateReferences.length} other payment(s).
              </div>
            )}
            {paymentDetail.reusedEvidence?.length > 0 && (
              <div className="form-error" style={{ marginTop: 12 }}>
                Evidence reused across {paymentDetail.reusedEvidence.length} payment(s).
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {paymentDetail.evidence?.screenshot?.fileId && (
                <button
                  className="btn btn-outline-dark btn-sm"
                  onClick={() => setViewer({ fileId: paymentDetail.evidence.screenshot.fileId, name: 'MoMo screenshot' })}
                >
                  View MoMo screenshot
                </button>
              )}
              {paymentDetail.evidence?.smsFile?.fileId && (
                <button
                  className="btn btn-outline-dark btn-sm"
                  onClick={() => setViewer({ fileId: paymentDetail.evidence.smsFile.fileId, name: 'SMS screenshot' })}
                >
                  View SMS screenshot
                </button>
              )}
            </div>

            <div className="field" style={{ marginTop: 14 }}>
              <label>Rejection reason</label>
              <input value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} placeholder="Required to reject" />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button className="btn btn-green" disabled={busy} onClick={() => decidePayment('APPROVED')}>
                <Check size={15} /> Approve payment
              </button>
              <button className="btn btn-red" disabled={busy} onClick={() => decidePayment('REJECTED')}>
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      <DocumentViewer doc={viewer} onClose={() => setViewer(null)} />
    </DashboardShell>
  );
}