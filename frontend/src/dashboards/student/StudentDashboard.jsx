import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Search,
  ClipboardList,
  Bell,
  User,
  Briefcase,
  Clock,
  CheckCircle2,
  MapPin,
  CalendarDays,
  Pencil,
  Filter,
  Send,
  X,
  ShieldAlert,
  BadgeCheck,
  RotateCcw,
} from 'lucide-react';
import DashboardShell from '../../components/DashboardShell';
import MessagesView from '../../components/MessagesView';
import { NotificationList } from '../../components/NotificationsPanel';
import { StatusPill } from '../../components/Badges';
import CompanyLogo from '../../components/CompanyLogo';
import FileDrop from '../../components/FileDrop';
import DocumentViewer from '../../components/DocumentViewer';
import { internshipAPI, applicationAPI, studentAPI, uploadFile, apiError } from '../../api';
import { useAuth } from '../../context/AuthContext';

// Trade alias mapping for frontend filtering (mirrors backend logic)
const TRADE_ALIASES = {
  "hospitality & tourism": ["hospitality", "tourism", "culinary arts", "food and beverage services", "room division management"],
  "hospitality": ["tourism", "culinary arts", "food and beverage services", "room division management"],
  "tourism": ["hospitality", "travel and tourism"],
  "travel and tourism": ["tourism", "hospitality"],
  "culinary arts": ["hospitality", "food and beverage services"],
  "food and beverage services": ["hospitality", "culinary arts"],
  "room division management": ["hospitality"],
  "software development": ["computer systems and architecture", "computer systems and networks", "networking", "computer application"],
  "computer systems and architecture": ["software development", "computer systems and networks"],
  "computer systems and networks": ["software development", "computer systems and architecture", "networking"],
  "networking": ["software development", "computer systems and networks"],
  "electrical technology": ["domestic electricity", "industrial electricity", "electronics"],
  "electronics": ["electrical technology", "electronic services"],
  "automotive technology": ["automobile engine technology", "automobile body work technology"],
  "construction": ["building technology", "masonry", "carpentry", "civil construction"],
  "welding and metal fabrication": ["production and manufacturing technology"],
  "accounting": ["business services", "secretarial and office management"],
};

function normalizeTrade(name) {
  return String(name || "").trim().toLowerCase();
}

function getRelatedTrades(trade) {
  const norm = normalizeTrade(trade);
  const aliases = TRADE_ALIASES[norm] || [];
  return [norm, ...aliases.map(normalizeTrade)];
}

function tradeMatches(studentTrade, internshipTrade, targetTrades = []) {
  const related = getRelatedTrades(studentTrade);
  const internshipNorm = normalizeTrade(internshipTrade);
  if (related.includes(internshipNorm)) return true;
  for (const t of targetTrades) {
    if (related.includes(normalizeTrade(t))) return true;
  }
  return false;
}

const MENU = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'find', label: 'Find Internships', icon: Search },
  { key: 'applications', label: 'My Applications', icon: ClipboardList },
  { key: 'verification', label: 'Verification', icon: BadgeCheck },
  { key: 'messages', label: 'Messages', icon: Send },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'profile', label: 'My Profile', icon: User },
];

const TITLES = Object.fromEntries(MENU.map((m) => [m.key, m.label]));

export default function StudentDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [internships, setInternships] = useState([]);
  const [apps, setApps] = useState([]);
  const [profile, setProfile] = useState(null);
  const [verification, setVerification] = useState(null);
  const [error, setError] = useState('');
  const [tradeFilter, setTradeFilter] = useState('');
  const [query, setQuery] = useState('');
  const [applyFor, setApplyFor] = useState(null);
  const [letterFile, setLetterFile] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [skills, setSkills] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [resubmitting, setResubmitting] = useState(false);
  const [resubmitFile, setResubmitFile] = useState(null);
  const [letterPreview, setLetterPreview] = useState(null);

  const isVerified = profile?.verificationStatus === 'APPROVED' || user?.verificationStatus === 'APPROVED';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [iRes, aRes, vRes] = await Promise.all([
        internshipAPI.list().catch(() => ({ data: [] })),
        applicationAPI.mine().catch(() => ({ data: [] })),
        studentAPI.verificationMe().catch(() => ({ data: null })),
      ]);
      setInternships(iRes.data || []);
      setApps(aRes.data || []);
      setProfile(vRes.data?.profile || null);
      setVerification(vRes.data?.verification || null);
    } catch (err) {
      setError(apiError(err, 'Could not load your dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(
    () => ({
      total: apps.length,
      pending: apps.filter((a) => ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW'].includes(a.status)).length,
      accepted: apps.filter((a) => a.status === 'ACCEPTED').length,
    }),
    [apps]
  );

  const trades = useMemo(() => {
    const allTrades = new Set();
    internships.forEach((j) => {
      if (j.trade) allTrades.add(j.trade);
      if (j.targetTrades && j.targetTrades.length) {
        j.targetTrades.forEach((t) => allTrades.add(t));
      }
      if (j.programme) allTrades.add(j.programme);
    });
    return [...allTrades];
  }, [internships]);

  const filtered = useMemo(() => {
    let list = internships;
    if (tradeFilter) {
      list = list.filter((j) => tradeMatches(tradeFilter, j.trade, j.targetTrades) || normalizeTrade(j.programme) === normalizeTrade(tradeFilter));
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((j) =>
        [j.title, j.companyName, j.location, j.programme, j.trade].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
      );
    }
    return list;
  }, [internships, tradeFilter, query]);

  const recommended = useMemo(() => {
    if (!profile?.trade) return [];
    return internships.filter((j) => tradeMatches(profile.trade, j.trade, j.targetTrades)).slice(0, 4);
  }, [internships, profile?.trade]);

  const appliedIds = useMemo(() => new Set(apps.map((a) => String(a.internshipId))), [apps]);

  async function submitApplication() {
    if (!applyFor) return;
    setError('');
    if (!letterFile) {
      setError('Your school internship introduction letter is required.');
      return;
    }
    setSubmitting(true);
    try {
      const uploaded = await uploadFile(letterFile, 'document');
      const { data } = await applicationAPI.apply(applyFor.id, {
        introLetterFileId: uploaded.data.id,
        coverLetter,
        skills,
        phone,
        message,
      });
      setApps((prev) => [data, ...prev]);
      setApplyFor(null);
      setLetterFile(null);
      setCoverLetter('');
      setSkills('');
      setPhone('');
      setMessage('');
      if (letterPreview) {
        URL.revokeObjectURL(letterPreview);
        setLetterPreview(null);
      }
    } catch (err) {
      setError(apiError(err, 'Application failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitResubmit() {
    if (!resubmitFile) return;
    setResubmitting(true);
    setError('');
    try {
      const uploaded = await uploadFile(resubmitFile, 'document');
      await studentAPI.resubmit({
        studentIdDocumentFileId: uploaded.data.id,
        schoolId: profile?.schoolId,
        schoolName: profile?.schoolName,
        admissionNumber: profile?.admissionNumber,
        educationLevel: profile?.educationLevel,
        trade: profile?.trade,
        department: profile?.department,
        section: profile?.section,
        specialization: profile?.specialization,
        academicYear: profile?.academicYear,
        district: profile?.district,
      });
      await load();
      setResubmitFile(null);
    } catch (err) {
      setError(apiError(err, 'Resubmission failed'));
    } finally {
      setResubmitting(false);
    }
  }

  const statCards = [
    { icon: ClipboardList, value: counts.total, label: 'Applications', bg: '#e8f1fd', color: '#1d6fe0' },
    { icon: Clock, value: counts.pending, label: 'Pending', bg: '#fef6e0', color: '#b45309' },
    { icon: CheckCircle2, value: counts.accepted, label: 'Accepted', bg: '#e7f6ec', color: '#16a34a' },
    { icon: Briefcase, value: internships.length, label: 'Open Vacancies', bg: '#f3e8fd', color: '#7c3aed' },
  ];

  return (
    <DashboardShell
      menu={MENU}
      active={tab}
      onNavigate={setTab}
      title={TITLES[tab]}
      sub={profile?.schoolName || user?.schoolName || user?.email}
      badge={isVerified ? <span className="badge badge-green"><BadgeCheck size={13} /> Verified</span> : <span className="badge badge-amber">Verification pending</span>}
    >
      {error && (
        <div className="form-error" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span>{error}</span>
          <button className="icon-btn" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {loading && <div className="panel" style={{ padding: 40, textAlign: 'center' }}>Loading your dashboard...</div>}

      {!loading && tab === 'dashboard' && (
        <>
          <div className="welcome-row">
            <div>
              <h3>Welcome back, {user?.fullName?.split(' ')[0] || 'Student'}!</h3>
              <p>
                {isVerified
                  ? 'Your account is verified. Apply for approved internships.'
                  : 'Verify your student account to unlock internship applications.'}
              </p>
            </div>
            <div className="profile-meter">
              <div className="row">
                <span>Account status</span>
                <span style={{ color: isVerified ? 'var(--green)' : 'var(--amber)' }}>
                  {isVerified ? 'Verified' : 'Pending'}
                </span>
              </div>
              <div className="meter">
                <div style={{ width: isVerified ? '100%' : '45%' }} />
              </div>
            </div>
          </div>

          {!isVerified && (
            <div className="notice-box">
              <ShieldAlert size={18} />
              <div>
                <b>Verification required</b>
                <p>Your school ID and details are under review. You can browse vacancies now, but applications open once approved.</p>
              </div>
              <button className="btn btn-blue btn-sm" onClick={() => setTab('verification')}>
                View status
              </button>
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
                <h3>Recommended Opportunities</h3>
                <a onClick={() => setTab('find')} style={{ cursor: 'pointer' }}>
                  View all →
                </a>
              </div>
              {recommended.length === 0 && (
                <p style={{ color: '#64748b', fontSize: 13 }}>
                  No vacancies match your trade yet. Browse all approved vacancies.
                </p>
              )}
              {recommended.map((j) => (
                <div className="list-row" key={j.id}>
                  <CompanyLogo name={j.companyName} url={j.logoFileId} size={38} />
                  <div className="grow">
                    <h4>{j.title}</h4>
                    <p>
                      {j.companyName} · {j.location} · {j.vacancies - j.filledVacancies} of {j.vacancies} remaining
                    </p>
                    {(j.trade || j.targetTrades?.length || j.programme) && (
                      <span className="badge badge-blue" style={{ fontSize: 11, marginLeft: 8 }}>
                        {j.trade || j.programme}
                        {j.targetTrades?.length && <span> + {j.targetTrades.length} more</span>}
                      </span>
                    )}
                  </div>
                  <button className="btn btn-blue btn-sm" onClick={() => setApplyFor(j)} disabled={!isVerified || appliedIds.has(String(j.id))}>
                    {appliedIds.has(String(j.id)) ? 'Applied' : 'Apply'}
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gap: 16 }}>
              <div className="panel">
                <div className="panel-head">
                  <h3>Latest application</h3>
                </div>
                {apps.length === 0 && <p style={{ color: '#64748b', fontSize: 13 }}>No applications yet.</p>}
                {apps[0] && (
                  <div>
                    <h4 style={{ fontSize: 14, marginBottom: 4 }}>{apps[0].internship?.title || 'Internship'}</h4>
                    <p className="muted-note" style={{ marginBottom: 8 }}>
                      {apps[0].internship?.companyName} · {apps[0].internship?.location}
                    </p>
                    <StatusPill status={apps[0].status} />
                  </div>
                )}
              </div>
              <div className="panel">
                <div className="panel-head">
                  <h3>Quick actions</h3>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  <button className="btn btn-outline-dark btn-sm" onClick={() => setTab('find')}>
                    <Search size={15} /> Find internships
                  </button>
                  <button className="btn btn-outline-dark btn-sm" onClick={() => setTab('verification')}>
                    <BadgeCheck size={15} /> Verification status
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {!loading && tab === 'find' && (
        <div className="panel">
          <div className="panel-head">
            <h3>Find Internships ({filtered.length})</h3>
            {!isVerified && <span className="badge badge-amber">Verification required to apply</span>}
          </div>
          <div className="filter-bar">
            <div className="inline-check">
              <Search size={16} />
              <input placeholder="Search title, company or location" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="inline-check">
              <Filter size={16} />
              <select value={tradeFilter} onChange={(e) => setTradeFilter(e.target.value)}>
                <option value="">All trades</option>
                {trades.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-box">
              <Search size={40} />
              <h3>{internships.length === 0 ? 'No approved vacancies yet' : 'No matches'}</h3>
              <p>
                {internships.length === 0
                  ? 'Companies must be verified, subscribe and pay per vacancy before their openings appear here.'
                  : 'Try clearing the trade filter or search term.'}
              </p>
            </div>
          ) : (
            filtered.map((j) => (
              <div className="list-row" key={j.id}>
                <CompanyLogo name={j.companyName} url={j.logoFileId} size={40} />
                <div className="grow">
                  <h4>{j.title}</h4>
                  <p>
                    {j.companyName} · <MapPin size={11} /> {j.location} · {j.vacancies - j.filledVacancies} of {j.vacancies} remaining ·{' '}
                    {j.deadline ? `Deadline ${new Date(j.deadline).toLocaleDateString()}` : 'No deadline'}
                    {(j.trade || j.targetTrades?.length || j.programme) && (
                      <span className="badge badge-blue" style={{ fontSize: 11, marginLeft: 8 }}>
                        {j.trade || j.programme}
                        {j.targetTrades?.length && <span> + {j.targetTrades.length} more</span>}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  className="btn btn-blue btn-sm"
                  onClick={() => setApplyFor(j)}
                  disabled={!isVerified || appliedIds.has(String(j.id))}
                  title={!isVerified ? 'Verify your account first' : ''}
                >
                  {appliedIds.has(String(j.id)) ? 'Applied' : 'Apply'}
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {!loading && tab === 'applications' && (
        <div className="panel table-wrap">
          <div className="panel-head">
            <h3>My Applications ({counts.total})</h3>
          </div>
          {apps.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>You have not applied to any internship yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Internship</th>
                  <th>Company</th>
                  <th>Status</th>
                  <th>Letter</th>
                  <th>Applied</th>
                </tr>
              </thead>
              <tbody>
                {apps.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>{a.internship?.title || a.internshipId}</b>
                    </td>
                    <td>{a.internship?.companyName || '—'}</td>
                    <td>
                      <StatusPill status={a.status} />
                    </td>
                    <td>
                      {a.introLetter ? (
                        <button className="link-btn" onClick={() => setViewer({ ...a.introLetter, name: 'Introduction letter' })}>
                          View letter
                        </button>
                      ) : (
                        <span className="muted-note">—</span>
                      )}
                    </td>
                    <td>{a.createdAt ? new Date(a.createdAt).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {!loading && tab === 'verification' && (
        <div className="panel" style={{ maxWidth: 720 }}>
          <div className="panel-head">
            <h3>Account verification</h3>
            {profile?.verificationStatus && <StatusPill status={profile.verificationStatus} />}
          </div>
          {profile ? (
            <div className="detail-grid">
              <div className="detail-item">
                <span>Full name</span>
                <b>{user?.fullName || '—'}</b>
              </div>
              <div className="detail-item">
                <span>School</span>
                <b>{profile.schoolName || profile.institution || '—'}</b>
              </div>
              <div className="detail-item">
                <span>School code</span>
                <b>{profile.schoolCode || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Province</span>
                <b>{profile.province || '—'}</b>
              </div>
              <div className="detail-item">
                <span>District</span>
                <b>{profile.district || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Admission number</span>
                <b>{profile.admissionNumber || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Education level</span>
                <b>{profile.educationLevel || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Trade</span>
                <b>{profile.trade || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Academic year</span>
                <b>{profile.academicYear || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Student ID on file</span>
                <b>{profile.hasStudentIdDocument ? 'Uploaded' : 'Missing'}</b>
              </div>
            </div>
          ) : (
            <p className="muted-note">No student profile found.</p>
          )}

          {profile?.rejectionReason && (
            <div className="form-error" style={{ marginTop: 14 }}>
              Rejection reason: {profile.rejectionReason}
            </div>
          )}
          {profile?.requestedInfo && (
            <div className="form-error" style={{ marginTop: 14, background: 'var(--blue-soft)', color: 'var(--blue)', borderColor: '#cfe1fb' }}>
              Additional information requested: {profile.requestedInfo}
            </div>
          )}

          {verification?.history?.length > 0 && (
            <>
              <h4 style={{ margin: '18px 0 8px', fontSize: 14 }}>Review history</h4>
              <div className="timeline">
                {verification.history.map((h, i) => (
                  <div className="timeline-item" key={i}>
                    <StatusPill status={h.status} />
                    <span className="muted-note">{h.at ? new Date(h.at).toLocaleString() : ''}</span>
                    {h.notes && <p>{h.notes}</p>}
                  </div>
                ))}
              </div>
            </>
          )}

          {(profile?.verificationStatus === 'REJECTED' || profile?.verificationStatus === 'INFO_REQUESTED') && (
            <div style={{ marginTop: 18 }}>
              <FileDrop
                label="Upload a clearer student ID"
                hint="PDF, JPG or PNG"
                kind="document"
                file={resubmitFile}
                onChange={setResubmitFile}
              />
              <button className="btn btn-blue" style={{ marginTop: 10 }} onClick={submitResubmit} disabled={!resubmitFile || resubmitting}>
                <RotateCcw size={15} /> {resubmitting ? 'Submitting...' : 'Resubmit for review'}
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'messages' && <MessagesView />}

      {!loading && tab === 'notifications' && (
        <div className="panel">
          <NotificationList />
        </div>
      )}

      {!loading && tab === 'profile' && (
        <div className="panel" style={{ maxWidth: 720 }}>
          <div className="panel-head">
            <h3>My Profile</h3>
            {profile?.verificationStatus && <StatusPill status={profile.verificationStatus} />}
          </div>
          {profile ? (
            <div className="detail-grid">
              <div className="detail-item">
                <span>Full name</span>
                <b>{user?.fullName || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Email</span>
                <b>{user?.email || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Phone</span>
                <b>{user?.phone || '—'}</b>
              </div>
              <div className="detail-item">
                <span>School</span>
                <b>{profile.schoolName || profile.institution || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Province</span>
                <b>{profile.province || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Trade</span>
                <b>{profile.trade || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Education level</span>
                <b>{profile.educationLevel || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Department</span>
                <b>{profile.department || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Section</span>
                <b>{profile.section || '—'}</b>
              </div>
              <div className="detail-item">
                <span>District</span>
                <b>{profile.district || '—'}</b>
              </div>
            </div>
          ) : (
            <p className="muted-note">Profile not found. Try logging in again.</p>
          )}
          <button className="btn btn-outline-dark" style={{ marginTop: 16 }} onClick={() => setTab('verification')}>
            <Pencil size={15} /> Manage verification details
          </button>
        </div>
      )}

      {applyFor && (
        <div className="modal-overlay" onClick={() => { setApplyFor(null); setLetterFile(null); setCoverLetter(''); setSkills(''); setPhone(''); setMessage(''); if (letterPreview) { URL.revokeObjectURL(letterPreview); setLetterPreview(null); } }}>
          <div className="panel" style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <h3>Apply for internship</h3>
              <button
                className="icon-btn"
                onClick={() => {
                  setApplyFor(null);
                  setLetterFile(null);
                  setCoverLetter('');
                  setSkills('');
                  setPhone('');
                  setMessage('');
                  if (letterPreview) {
                    URL.revokeObjectURL(letterPreview);
                    setLetterPreview(null);
                  }
                }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ marginBottom: 14, color: '#334155' }}>
              <b>{applyFor.title}</b> — {applyFor.companyName} ({applyFor.location})
            </p>
            <div className="notice-box" style={{ marginBottom: 14 }}>
              <ShieldAlert size={18} />
              <div>
                <b>School internship introduction letter required</b>
                <p>Upload the introduction letter issued by your school. Applications without it are rejected.</p>
              </div>
            </div>

            <div className="form-grid" style={{ marginTop: 16 }}>
              <div className="field full">
                <label>Cover letter / Motivation <span className="muted-note" style={{ fontWeight: 'normal' }}>(optional)</span></label>
                <textarea rows={4} placeholder="Why are you interested in this internship? What can you contribute?" value={coverLetter} onChange={(e) => setCoverLetter(e.target.value)} />
              </div>
              <div className="field full">
                <label>Relevant skills <span className="muted-note" style={{ fontWeight: 'normal' }}>(optional)</span></label>
                <input placeholder="e.g. Customer service, Tour guiding, Languages (English, French, Kinyarwanda)" value={skills} onChange={(e) => setSkills(e.target.value)} />
              </div>
              <div className="field">
                <label>Phone number</label>
                <input type="tel" placeholder="e.g. 0788123456" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="field full">
                <label>Additional message <span className="muted-note" style={{ fontWeight: 'normal' }}>(optional)</span></label>
                <textarea rows={2} placeholder="Any other information for the employer" value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
            </div>

            <FileDrop
              label="School internship introduction letter *"
              hint="Upload PDF, JPG or PNG (required)"
              kind="document"
              file={letterFile}
              onChange={(f) => {
                setLetterFile(f);
                if (letterPreview) {
                  URL.revokeObjectURL(letterPreview);
                }
                setLetterPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
            {letterFile && letterPreview && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline-dark btn-sm"
                  onClick={() => {
                    window.open(letterPreview, '_blank');
                  }}
                >
                  Preview letter
                </button>
                <span className="muted-note" style={{ marginLeft: 8 }}>
                  {letterFile.name} ({(letterFile.size / 1024).toFixed(0)} KB)
                </span>
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
              <button
                className="btn btn-outline-dark"
                onClick={() => {
                  setApplyFor(null);
                  setLetterFile(null);
                  setCoverLetter('');
                  setSkills('');
                  setPhone('');
                  setMessage('');
                  if (letterPreview) {
                    URL.revokeObjectURL(letterPreview);
                    setLetterPreview(null);
                  }
                }}
              >
                Cancel
              </button>
              <button className="btn btn-blue" onClick={submitApplication} disabled={submitting || !letterFile}>
                <Send size={15} /> {submitting ? 'Submitting...' : 'Submit application'}
              </button>
            </div>
          </div>
        </div>
      )}

      <DocumentViewer doc={viewer} onClose={() => setViewer(null)} />
    </DashboardShell>
  );
}