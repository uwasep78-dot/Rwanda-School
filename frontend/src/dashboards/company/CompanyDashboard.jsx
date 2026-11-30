import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  PlusCircle,
  ClipboardList,
  MessageSquare,
  Building2,
  ShieldCheck,
  Wallet,
  BarChart3,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  Smartphone,
  X,
  RotateCcw,
  BadgeCheck,
} from 'lucide-react';
import DashboardShell from '../../components/DashboardShell';
import MessagesView from '../../components/MessagesView';
import { NotificationList } from '../../components/NotificationsPanel';
import { StatusPill, VerifiedBadge } from '../../components/Badges';
import CompanyLogo from '../../components/CompanyLogo';
import FileDrop from '../../components/FileDrop';
import DocumentViewer from '../../components/DocumentViewer';
import { internshipAPI, applicationAPI, companyAPI, tradeAPI, uploadFile, apiError, authAPI } from '../../api';

const MENU = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'vacancies', label: 'My Vacancies', icon: Briefcase },
  { key: 'publish', label: 'Publish Vacancy', icon: PlusCircle },
  { key: 'payments', label: 'Payments', icon: Wallet },
  { key: 'applications', label: 'Applications', icon: ClipboardList },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
  { key: 'notifications', label: 'Notifications', icon: Clock },
  { key: 'verification', label: 'Verification', icon: ShieldCheck },
  { key: 'profile', label: 'Company Profile', icon: Building2 },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
];

const TITLES = Object.fromEntries(MENU.map((m) => [m.key, m.label]));

const APP_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'ACCEPTED', 'REJECTED'];

const EMPTY_PUBLISH = {
  title: '',
  description: '',
  programme: '',
  location: '',
  trade: '',
  vacancies: 1,
  deadline: '',
  sector: '',
  district: '',
  requirements: '',
  requiredQualifications: '',
  skills: '',
  additionalRequirements: '',
  duration: '',
  targetTrades: [],
  targetEducationLevels: [],
  minEducationLevel: '',
};

const EMPTY_PAY = { amount: '10000', reference: '', payerPhone: '', smsText: '', screenshot: null, smsFile: null };

export default function CompanyDashboard() {
  const [tab, setTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [internships, setInternships] = useState([]);
  const [applications, setApplications] = useState([]);
  const [trades, setTrades] = useState([]);
  const [profile, setProfile] = useState(null);
  const [verification, setVerification] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [plans, setPlans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [payConfig, setPayConfig] = useState(null);
  const [publishForm, setPublishForm] = useState(EMPTY_PUBLISH);
  const [payingId, setPayingId] = useState(null);
  const [payForm, setPayForm] = useState(EMPTY_PAY);
  const [submitting, setSubmitting] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState('');
  const [editingId, setEditingId] = useState(null);

  const isVerified = profile?.verificationStatus === 'APPROVED';
  const isActive = subscription && subscription.status === 'ACTIVE';

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [iRes, tRes, pRes, vRes, sRes, payRes, payCfg] = await Promise.all([
        internshipAPI.mine().catch(() => ({ data: [] })),
        tradeAPI.list().catch(() => ({ data: [] })),
        companyAPI.profileMe().catch(() => ({ data: null })),
        companyAPI.verificationMe().catch(() => ({ data: null })),
        companyAPI.subscriptionMe().catch(() => ({ data: null })),
        companyAPI.payments().catch(() => ({ data: [] })),
        authAPI.paymentConfig().catch(() => ({ data: null })),
      ]);
      const mine = iRes.data || [];
      setInternships(mine);
      setTrades(tRes.data || []);
      setProfile(pRes.data || null);
      setVerification(vRes.data?.verification || null);
      setSubscription(sRes.data || null);
      setPayments(payRes.data || []);
      setPayConfig(payCfg.data || null);
      const availablePlans = (payCfg.data && payCfg.data.plans) || [];
      setPlans(availablePlans);
      setSelectedPlan((prev) => prev || (availablePlans[0] ? availablePlans[0]._id : ''));

      const appLists = await Promise.all(mine.map((j) => applicationAPI.forInternship(j.id).catch(() => ({ data: [] }))));
      const flat = [];
      appLists.forEach((res, idx) => {
        const title = mine[idx] ? mine[idx].title : 'Internship';
        (res.data || []).forEach((a) => flat.push({ ...a, internshipTitle: title }));
      });
      setApplications(flat);
    } catch (err) {
      setError(apiError(err, 'Could not load company dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const statCards = useMemo(
    () => [
      { icon: Briefcase, value: internships.filter((v) => v.status === 'APPROVED').length, label: 'Active Vacancies', bg: '#e8f1fd', color: '#1d6fe0' },
      { icon: Users, value: applications.length, label: 'Applications', bg: '#f3e8fd', color: '#7c3aed' },
      { icon: CheckCircle2, value: applications.filter((a) => a.status === 'ACCEPTED').length, label: 'Accepted', bg: '#e7f6ec', color: '#16a34a' },
      {
        icon: AlertCircle,
        value: internships.filter((v) => v.status === 'PENDING_PAYMENT' || v.status === 'PENDING_APPROVAL').length,
        label: 'Awaiting action',
        bg: '#fef6e0',
        color: '#b45309',
      },
    ],
    [internships, applications]
  );

  async function publish() {
    setError('');
    if (!publishForm.title.trim() || !publishForm.description.trim() || !publishForm.programme.trim() || !publishForm.location.trim() || !publishForm.trade.trim()) {
      setError('Title, trade, programme, location and description are required.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...publishForm,
        vacancies: Number(publishForm.vacancies) || 1,
        deadline: publishForm.deadline ? new Date(publishForm.deadline).toISOString() : undefined,
        skills: publishForm.skills
          ? publishForm.skills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      };
      if (editingId) {
        await internshipAPI.update(editingId, payload);
      } else {
        await internshipAPI.create(payload);
      }
      setPublishForm(EMPTY_PUBLISH);
      setEditingId(null);
      await loadAll();
      setTab('vacancies');
    } catch (err) {
      setError(apiError(err, editingId ? 'Update failed' : 'Publish failed'));
    } finally {
      setSubmitting(false);
    }
  }

  function startEdit(v) {
    setEditingId(v.id);
    setPublishForm({
      title: v.title || '',
      description: v.description || '',
      programme: v.programme || '',
      location: v.location || '',
      trade: v.trade || '',
      vacancies: v.vacancies || 1,
      deadline: v.deadline ? new Date(v.deadline).toISOString().slice(0, 10) : '',
      sector: v.sector || '',
      district: v.district || '',
      requirements: v.requirements || '',
      requiredQualifications: v.requiredQualifications || '',
      skills: (v.skills || []).join(', '),
      additionalRequirements: v.additionalRequirements || '',
      duration: v.duration || '',
      targetTrades: v.targetTrades || [],
      targetEducationLevels: v.targetEducationLevels || [],
      minEducationLevel: v.minEducationLevel || '',
    });
    setTab('publish');
  }

  async function submitPayment(internship) {
    setError('');
    if (!payForm.screenshot) return setError('Mobile Money confirmation screenshot is required.');
    if (!payForm.reference.trim()) return setError('MTN transaction reference is required.');
    if (!payForm.smsText.trim() && !payForm.smsFile) return setError('Provide the MTN confirmation SMS text or its screenshot.');
    setSubmitting(true);
    try {
      const shot = await uploadFile(payForm.screenshot, 'document');
      let smsId;
      if (payForm.smsFile) {
        const sms = await uploadFile(payForm.smsFile, 'document');
        smsId = sms.data.id;
      }
      await internshipAPI.submitPayment(internship.id, {
        amount: Number(payForm.amount) || 10000,
        currency: 'RWF',
        reference: payForm.reference,
        payerPhone: payForm.payerPhone,
        smsText: payForm.smsText,
        screenshotFileId: shot.data.id,
        smsFileId: smsId,
      });
      setPayForm(EMPTY_PAY);
      setPayingId(null);
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Payment submission failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function requestSubscription() {
    setError('');
    if (!selectedPlan) return setError('Choose a subscription plan first.');
    setSubmitting(true);
    try {
      await companyAPI.subscribe(selectedPlan);
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Subscription request failed'));
    } finally {
      setSubmitting(false);
    }
  }

  async function changeStatus(app, status) {
    try {
      await applicationAPI.updateStatus(app.id, status);
      setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, status } : a)));
    } catch (err) {
      setError(apiError(err, 'Could not update application'));
    }
  }

  async function closeVacancy(id) {
    try {
      await internshipAPI.close(id);
      await loadAll();
    } catch (err) {
      setError(apiError(err, 'Could not close vacancy'));
    }
  }

  return (
    <DashboardShell
      menu={MENU}
      active={tab}
      onNavigate={setTab}
      title={TITLES[tab]}
      sub={profile?.companyName || 'Company'}
      badge={<VerifiedBadge status={profile?.verificationStatus} />}
    >
      {error && (
        <div className="form-error" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span>{error}</span>
          <button className="icon-btn" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {loading && <div className="panel" style={{ padding: 40, textAlign: 'center' }}>Loading company dashboard...</div>}

      {!loading && tab === 'dashboard' && (
        <>
          {!isVerified && (
            <div className="notice-box">
              <ShieldCheck size={18} />
              <div>
                <b>Company verification required</b>
                <p>Upload your business registration certificate and logo, then wait for admin approval to subscribe and publish.</p>
              </div>
              <button className="btn btn-blue btn-sm" onClick={() => setTab('verification')}>
                View status
              </button>
            </div>
          )}

          {isVerified && !isActive && (
            <div className="notice-box">
              <Wallet size={18} />
              <div>
                <b>No active subscription</b>
                <p>
                  {subscription
                    ? `Subscription is ${subscription.status}. Renew to keep publishing vacancies.`
                    : 'Choose a plan and pay via MTN MoMo to activate your subscription.'}
                </p>
              </div>
              <button className="btn btn-blue btn-sm" onClick={() => setTab('payments')}>
                Manage subscription
              </button>
            </div>
          )}

          {isActive && (
            <div className="notice-box" style={{ background: 'var(--green-soft)', borderColor: '#bfe6cd' }}>
              <BadgeCheck size={18} style={{ color: 'var(--green)' }} />
              <div>
                <b>
                  Subscription active · {subscription.plan?.name} · {subscription.quota?.remaining} of {subscription.quota?.max} vacancies left
                </b>
                <p>
                  Expires {subscription.expiryDate ? new Date(subscription.expiryDate).toLocaleDateString() : '—'} (
                  {subscription.daysRemaining} days remaining)
                </p>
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
                <h3>Vacancy status</h3>
                <button className="btn btn-blue btn-sm" onClick={() => setTab('publish')}>
                  <PlusCircle size={15} /> Publish
                </button>
              </div>
              {internships.length === 0 && <p className="muted-note">No vacancies yet. Publish your first vacancy.</p>}
              {internships.slice(0, 5).map((v) => (
                <div className="list-row" key={v.id}>
                  <CompanyLogo name={v.companyName} url={v.logoFileId} size={38} />
                  <div className="grow">
                    <h4>{v.title}</h4>
                    <p>
                      {v.trade} · {v.location} · {v.filledVacancies}/{v.vacancies} filled
                    </p>
                  </div>
                  <StatusPill status={v.status} />
                </div>
              ))}
            </div>
            <div className="panel">
              <div className="panel-head">
                <h3>Recent applications</h3>
              </div>
              {applications.length === 0 && <p className="muted-note">No applications yet.</p>}
              {applications.slice(0, 5).map((a) => (
                <div className="list-row" key={a.id}>
                  <span className="mini-logo" style={{ background: '#1d6fe0' }}>
                    {(a.student?.trade || a.studentEmail || '?').charAt(0).toUpperCase()}
                  </span>
                  <div className="grow">
                    <h4>{a.student?.admissionNumber || a.studentEmail}</h4>
                    <p>
                      {a.internshipTitle} · {a.student?.trade || '—'}
                    </p>
                  </div>
                  <StatusPill status={a.status} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {!loading && tab === 'vacancies' && (
        <div className="panel table-wrap">
          <div className="panel-head">
            <h3>My Vacancies ({internships.length})</h3>
            <button className="btn btn-blue btn-sm" onClick={() => setTab('publish')}>
              <PlusCircle size={15} /> New vacancy
            </button>
          </div>
          {internships.length === 0 ? (
            <p className="muted-note">No vacancies yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Trade</th>
                  <th>Location</th>
                  <th>Filled</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {internships.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <b>{v.title}</b>
                      {v.adminNotes && <span className="muted-note" style={{ display: 'block' }}>{v.adminNotes}</span>}
                      {v.rejectionReason && <span className="muted-note" style={{ display: 'block' }}>{v.rejectionReason}</span>}
                    </td>
                    <td>{v.trade || v.programme}</td>
                    <td>{v.location}</td>
                    <td>
                      {v.filledVacancies || 0} / {v.vacancies || 1}
                    </td>
                    <td>
                      <StatusPill status={v.status} />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {['PENDING_PAYMENT', 'PENDING_APPROVAL', 'REJECTED'].includes(v.status) && (
                          <button className="btn btn-outline-dark btn-sm" onClick={() => startEdit(v)}>
                            Edit
                          </button>
                        )}
                        {v.status === 'PENDING_PAYMENT' && (
                          <button
                            className="btn btn-blue btn-sm"
                            onClick={() => {
                              setPayingId(v.id);
                              setTab('payments');
                            }}
                          >
                            <Smartphone size={14} /> Pay
                          </button>
                        )}
                        {v.status === 'PENDING_APPROVAL' && <span className="badge badge-blue">Awaiting admin</span>}
                        {v.status === 'REJECTED' && (
                          <button
                            className="btn btn-outline-dark btn-sm"
                            onClick={() => {
                              setPayingId(v.id);
                              setTab('payments');
                            }}
                          >
                            <RotateCcw size={14} /> Resubmit
                          </button>
                        )}
                        {v.status === 'APPROVED' && (
                          <button className="btn btn-outline-dark btn-sm" onClick={() => closeVacancy(v.id)}>
                            Close
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {!loading && tab === 'publish' && (
        <div className="panel">
          <div className="panel-head">
            <h3>{editingId ? 'Edit vacancy' : 'Publish a new vacancy'}</h3>
            {!isActive && !editingId && <span className="badge badge-amber">Active subscription required</span>}
          </div>
          <div className="form-grid">
            <div className="field full">
              <label>Internship title</label>
              <input placeholder="e.g. Software Development Intern" value={publishForm.title} onChange={(e) => setPublishForm({ ...publishForm, title: e.target.value })} />
            </div>
            <div className="field">
              <label>Trade / field</label>
              <select value={publishForm.trade} onChange={(e) => setPublishForm({ ...publishForm, trade: e.target.value })}>
                <option value="">Select trade</option>
                {trades.map((t) => (
                  <option key={t._id || t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Additional target trades (optional)</label>
              <select
                multiple
                value={publishForm.targetTrades || []}
                onChange={(e) => {
                  const selected = Array.from(e.target.selectedOptions).map((o) => o.value);
                  setPublishForm({ ...publishForm, targetTrades: selected });
                }}
              >
                {trades.map((t) => (
                  <option key={t._id || t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
              <span className="muted-note" style={{ fontSize: 11 }}>Hold Ctrl/Cmd to select multiple</span>
            </div>
            <div className="field">
              <label>Programme</label>
              <input placeholder="e.g. Software Development" value={publishForm.programme} onChange={(e) => setPublishForm({ ...publishForm, programme: e.target.value })} />
            </div>
            <div className="field">
              <label>Location (district)</label>
              <input placeholder="e.g. Gasabo" value={publishForm.location} onChange={(e) => setPublishForm({ ...publishForm, location: e.target.value })} />
            </div>
            <div className="field">
              <label>Number of vacancies</label>
              <input type="number" min="1" value={publishForm.vacancies} onChange={(e) => setPublishForm({ ...publishForm, vacancies: e.target.value })} />
            </div>
            <div className="field">
              <label>Target education level</label>
              <select value={publishForm.minEducationLevel} onChange={(e) => setPublishForm({ ...publishForm, minEducationLevel: e.target.value })}>
                <option value="">Any level</option>
                {['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5'].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Application deadline</label>
              <input type="date" value={publishForm.deadline} onChange={(e) => setPublishForm({ ...publishForm, deadline: e.target.value })} />
            </div>
            <div className="field">
              <label>Internship duration</label>
              <input placeholder="e.g. 3 months" value={publishForm.duration} onChange={(e) => setPublishForm({ ...publishForm, duration: e.target.value })} />
            </div>
            <div className="field full">
              <label>Description</label>
              <textarea rows={4} placeholder="Role, responsibilities, what the intern will learn" value={publishForm.description} onChange={(e) => setPublishForm({ ...publishForm, description: e.target.value })} />
            </div>
            <div className="field full">
              <label>Required qualifications</label>
              <textarea rows={2} placeholder="e.g. Level 3 Masonry student, able to read technical drawings" value={publishForm.requiredQualifications} onChange={(e) => setPublishForm({ ...publishForm, requiredQualifications: e.target.value })} />
            </div>
            <div className="field full">
              <label>Required skills (comma separated)</label>
              <input placeholder="e.g. React, Node.js, MySQL" value={publishForm.skills} onChange={(e) => setPublishForm({ ...publishForm, skills: e.target.value })} />
            </div>
            <div className="field full">
              <label>Additional requirements (optional)</label>
              <textarea rows={2} placeholder="Any other requirements" value={publishForm.additionalRequirements} onChange={(e) => setPublishForm({ ...publishForm, additionalRequirements: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn btn-blue" onClick={publish} disabled={submitting || (!editingId && (!isVerified || !isActive))}>
              <PlusCircle size={16} /> {submitting ? 'Submitting...' : editingId ? 'Update vacancy' : 'Submit vacancy'}
            </button>
            {editingId && (
              <button
                className="btn btn-outline-dark"
                onClick={() => {
                  setEditingId(null);
                  setPublishForm(EMPTY_PUBLISH);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
          <p className="muted-note" style={{ marginTop: 8 }}>
            {editingId
              ? 'You can edit a vacancy only while it is pending payment, pending approval, or rejected.'
              : 'After submitting, pay the per-vacancy MTN MoMo fee, then an administrator approves it before students can see it.'}
          </p>
        </div>
      )}

      {!loading && tab === 'payments' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="panel">
            <div className="panel-head">
              <h3>Subscription</h3>
              {subscription ? <StatusPill status={subscription.status} /> : <span className="badge badge-gray">No subscription</span>}
            </div>
            {subscription ? (
              <div className="detail-grid">
                <div className="detail-item">
                  <span>Plan</span>
                  <b>{subscription.plan?.name || '—'}</b>
                </div>
                <div className="detail-item">
                  <span>Vacancies used</span>
                  <b>
                    {subscription.vacanciesUsed} / {subscription.quota?.max ?? '—'}
                  </b>
                </div>
                <div className="detail-item">
                  <span>Expires</span>
                  <b>{subscription.expiryDate ? new Date(subscription.expiryDate).toLocaleDateString() : '—'}</b>
                </div>
                <div className="detail-item">
                  <span>Days remaining</span>
                  <b>{subscription.daysRemaining ?? '—'}</b>
                </div>
              </div>
            ) : (
              <p className="muted-note">No active subscription. Choose a plan below.</p>
            )}

            {plans.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h4 style={{ fontSize: 14, marginBottom: 8 }}>Choose a plan</h4>
                <div className="plan-grid">
                  {plans.map((p) => (
                    <button
                      key={p._id}
                      className={`plan-card ${selectedPlan === p._id ? 'active' : ''}`}
                      onClick={() => setSelectedPlan(p._id)}
                    >
                      <b>{p.name}</b>
                      <span className="plan-price">
                        {p.monthlyPrice} {p.currency || 'RWF'}
                      </span>
                      <span className="muted-note">
                        {p.maxVacancies} vacancies · {p.durationDays} days
                      </span>
                    </button>
                  ))}
                </div>
                <button className="btn btn-blue" style={{ marginTop: 12 }} onClick={requestSubscription} disabled={submitting}>
                  <Wallet size={15} /> Request subscription
                </button>
              </div>
            )}

            <div className="pay-config" style={{ marginTop: 16 }}>
              <b>MTN Mobile Money payment details</b>
              <p>
                Payee number: <b>{payConfig?.payeeNumber || 'configured by admin'}</b> · USSD: <b>{payConfig?.ussd || 'configured by admin'}</b> · Currency:{' '}
                <b>{payConfig?.currency || 'RWF'}</b>
              </p>
              {payConfig?.instructions && <p className="muted-note">{payConfig.instructions}</p>}
            </div>
          </div>

          {internships.filter((v) => v.status === 'PENDING_PAYMENT' || v.status === 'REJECTED').length === 0 && (
            <div className="panel">
              <p className="muted-note">No vacancies awaiting payment.</p>
            </div>
          )}

          {internships
            .filter((v) => v.status === 'PENDING_PAYMENT' || v.status === 'REJECTED')
            .map((v) => (
              <div className="panel" key={v.id}>
                <div className="panel-head">
                  <div>
                    <h3>{v.title}</h3>
                    <span className="muted-note">
                      {v.trade} · {v.vacancies} vacancies · {v.location}
                    </span>
                  </div>
                  <StatusPill status={v.status} />
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Amount (RWF)</label>
                    <input type="number" min="1000" value={payingId === v.id ? payForm.amount : '10000'} onFocus={() => setPayingId(v.id)} onChange={(e) => { setPayingId(v.id); setPayForm({ ...payForm, amount: e.target.value }); }} />
                  </div>
                  <div className="field">
                    <label>MTN transaction reference</label>
                    <input placeholder="e.g. 2A45B7C9D1" value={payingId === v.id ? payForm.reference : ''} onFocus={() => setPayingId(v.id)} onChange={(e) => { setPayingId(v.id); setPayForm({ ...payForm, reference: e.target.value }); }} />
                  </div>
                  <div className="field">
                    <label>Payer phone (MoMo)</label>
                    <input placeholder="e.g. 0788123456" value={payingId === v.id ? payForm.payerPhone : ''} onFocus={() => setPayingId(v.id)} onChange={(e) => { setPayingId(v.id); setPayForm({ ...payForm, payerPhone: e.target.value }); }} />
                  </div>
                  <div className="field">
                    <label>MTN confirmation SMS text</label>
                    <input placeholder="Paste the SMS you received" value={payingId === v.id ? payForm.smsText : ''} onFocus={() => setPayingId(v.id)} onChange={(e) => { setPayingId(v.id); setPayForm({ ...payForm, smsText: e.target.value }); }} />
                  </div>
                  <FileDrop
                    label="Mobile Money payment screenshot"
                    hint="Screenshot of the MoMo confirmation"
                    kind="document"
                    file={payingId === v.id ? payForm.screenshot : null}
                    onChange={(f) => { setPayingId(v.id); setPayForm({ ...payForm, screenshot: f }); }}
                  />
                  <FileDrop
                    label="SMS screenshot (optional)"
                    hint="Screenshot of the confirmation SMS"
                    kind="document"
                    file={payingId === v.id ? payForm.smsFile : null}
                    onChange={(f) => { setPayingId(v.id); setPayForm({ ...payForm, smsFile: f }); }}
                  />
                </div>
                <button className="btn btn-blue" onClick={() => submitPayment(v)} disabled={submitting}>
                  <Smartphone size={15} /> {submitting ? 'Submitting...' : 'Submit payment evidence'}
                </button>
              </div>
            ))}

          <div className="panel table-wrap">
            <div className="panel-head">
              <h3>Payment history</h3>
            </div>
            {payments.length === 0 ? (
              <p className="muted-note">No payments submitted yet.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Purpose</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.reference || '—'}</b>
                      </td>
                      <td>{p.purpose || '—'}</td>
                      <td>
                        {p.amount} {p.currency}
                      </td>
                      <td>
                        <StatusPill status={p.status} />
                        {p.rejectionReason && <span className="muted-note" style={{ display: 'block' }}>{p.rejectionReason}</span>}
                      </td>
                      <td>{p.createdAt ? new Date(p.createdAt).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {!loading && tab === 'applications' && (
        <div className="panel table-wrap">
          <div className="panel-head">
            <h3>Applications ({applications.length})</h3>
          </div>
          {applications.length === 0 ? (
            <p className="muted-note">No applications received yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Trade</th>
                  <th>Vacancy</th>
                  <th>Letter</th>
                  <th>Applied</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>{a.student?.admissionNumber || a.studentEmail}</b>
                      <span className="muted-note" style={{ display: 'block' }}>
                        {a.student?.schoolName || a.student?.institution || '—'}
                      </span>
                    </td>
                    <td>{a.student?.trade || '—'}</td>
                    <td>{a.internshipTitle}</td>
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
                    <td>
                      <StatusPill status={a.status} />
                    </td>
                    <td>
                      <select value={a.status} onChange={(e) => changeStatus(a, e.target.value)} style={{ padding: 6, fontSize: 12.5 }}>
                        {APP_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, ' ').toLowerCase()}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {!loading && tab === 'messages' && <MessagesView />}

      {!loading && tab === 'notifications' && (
        <div className="panel">
          <NotificationList />
        </div>
      )}

      {!loading && tab === 'verification' && (
        <div className="panel" style={{ maxWidth: 760 }}>
          <div className="panel-head">
            <h3>Company verification</h3>
            <VerifiedBadge status={profile?.verificationStatus} />
          </div>
          {profile ? (
            <div className="detail-grid">
              <div className="detail-item">
                <span>Company name</span>
                <b>{profile.companyName}</b>
              </div>
              <div className="detail-item">
                <span>Official email</span>
                <b>{profile.officialEmail}</b>
              </div>
              <div className="detail-item">
                <span>Phone</span>
                <b>{profile.phone}</b>
              </div>
              <div className="detail-item">
                <span>Business registration number</span>
                <b>{profile.businessRegistrationNumber || '—'}</b>
              </div>
              <div className="detail-item">
                <span>District</span>
                <b>{profile.district || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Sector</span>
                <b>{profile.sector || '—'}</b>
              </div>
            </div>
          ) : (
            <p className="muted-note">No company profile found.</p>
          )}

          {profile?.registrationDocument?.url && (
            <button className="btn btn-outline-dark btn-sm" style={{ marginTop: 12 }} onClick={() => setViewer(profile.registrationDocument)}>
              View registration certificate
            </button>
          )}

          {profile?.rejectionReason && <div className="form-error" style={{ marginTop: 14 }}>Rejection reason: {profile.rejectionReason}</div>}
          {profile?.requestedInfo && (
            <div className="form-error" style={{ marginTop: 14, background: 'var(--blue-soft)', color: 'var(--blue)', borderColor: '#cfe1fb' }}>
              Additional information requested: {profile.requestedInfo}
            </div>
          )}

          {(profile?.verificationStatus === 'REJECTED' || profile?.verificationStatus === 'INFO_REQUESTED') && (
            <p className="muted-note" style={{ marginTop: 12 }}>
              Please contact the administrator with corrected documents to be re-verified.
            </p>
          )}
        </div>
      )}

      {!loading && tab === 'profile' && (
        <div className="panel" style={{ maxWidth: 760 }}>
          <div className="panel-head">
            <h3>Company profile</h3>
            <VerifiedBadge status={profile?.verificationStatus} />
          </div>
          {profile ? (
            <div className="detail-grid">
              <div className="detail-item">
                <span>Company name</span>
                <b>{profile.companyName}</b>
              </div>
              <div className="detail-item">
                <span>Official email</span>
                <b>{profile.officialEmail}</b>
              </div>
              <div className="detail-item">
                <span>Phone</span>
                <b>{profile.phone}</b>
              </div>
              <div className="detail-item">
                <span>Address</span>
                <b>{profile.address || '—'}</b>
              </div>
              <div className="detail-item">
                <span>District</span>
                <b>{profile.district || '—'}</b>
              </div>
              <div className="detail-item">
                <span>Sector</span>
                <b>{profile.sector || '—'}</b>
              </div>
              <div className="detail-item" style={{ gridColumn: '1 / -1' }}>
                <span>About</span>
                <b>{profile.description || '—'}</b>
              </div>
            </div>
          ) : (
            <p className="muted-note">Profile not found.</p>
          )}
          {profile?.logoUrl && (
            <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="muted-note">Company logo:</span>
              <CompanyLogo name={profile.companyName} url={profile.logoFileId} size={48} />
            </div>
          )}
        </div>
      )}

      {!loading && tab === 'reports' && (
        <div className="grid-1-1">
          <div className="panel">
            <div className="panel-head">
              <h3>Vacancy performance</h3>
            </div>
            {internships.slice(0, 6).map((v) => (
              <div key={v.id} style={{ marginBottom: 14 }}>
                <div className="usage-row">
                  <span>{v.title}</span>
                  <span>{applications.filter((a) => a.internshipTitle === v.title).length} applicants</span>
                </div>
                <div className="meter">
                  <div
                    style={{
                      width: `${Math.min(100, ((applications.filter((a) => a.internshipTitle === v.title).length / Math.max(1, v.vacancies)) * 100) || 4)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
            {internships.length === 0 && <p className="muted-note">No vacancies yet.</p>}
          </div>
          <div className="panel">
            <div className="panel-head">
              <h3>Summary</h3>
            </div>
            <div className="sub-row">
              <span>Total applications</span>
              <b>{applications.length}</b>
            </div>
            <div className="sub-row">
              <span>Active vacancies</span>
              <b>{internships.filter((v) => v.status === 'APPROVED').length}</b>
            </div>
            <div className="sub-row">
              <span>Pending payment</span>
              <b>{internships.filter((v) => v.status === 'PENDING_PAYMENT').length}</b>
            </div>
            <div className="sub-row">
              <span>Pending approval</span>
              <b>{internships.filter((v) => v.status === 'PENDING_APPROVAL').length}</b>
            </div>
          </div>
        </div>
      )}

      <DocumentViewer doc={viewer} onClose={() => setViewer(null)} />
    </DashboardShell>
  );
}