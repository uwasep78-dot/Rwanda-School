import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, Briefcase, SearchX, Send, X, CalendarDays, ShieldAlert, BadgeCheck } from 'lucide-react';
import SiteHeader from '../components/SiteHeader';
import CompanyLogo from '../components/CompanyLogo';
import FileDrop from '../components/FileDrop';
import { internshipAPI, applicationAPI, geoAPI, uploadFile, apiError } from '../api';
import { useAuth } from '../context/AuthContext';

function OppCard({ job, onApply, applied }) {
  const company = job.companyName || 'Company';
  return (
    <article className="opp-card">
      <CompanyLogo name={company} url={job.logoFileId} size={46} />
      <div className="opp-info">
        <h3>{job.title}</h3>
        <div className="meta">
          <span>
            <Briefcase size={14} /> {company}
          </span>
          <span>
            <MapPin size={14} /> {job.location}
          </span>
          <span>
            {Math.max(0, (job.vacancies || 0) - (job.filledVacancies || 0))} of {job.vacancies || 0} remaining
          </span>
          {job.deadline && (
            <span>
              <CalendarDays size={14} /> {new Date(job.deadline).toLocaleDateString()}
            </span>
          )}
        </div>
        <div className="opp-tags">
          {(job.trade || job.programme) && <span className="badge badge-blue">{job.trade || job.programme}</span>}
          {job.sector && <span className="badge badge-gray">{job.sector}</span>}
          {job.province && <span className="badge badge-amber">{job.province}</span>}
          {job.district && <span className="badge badge-gray">{job.district}</span>}
          {job.minEducationLevel && <span className="badge badge-gray">{job.minEducationLevel}+</span>}
        </div>
      </div>
      <button className={`btn btn-sm ${applied ? 'btn-outline-dark' : 'btn-blue'}`} onClick={() => onApply(job)} disabled={applied}>
        {applied ? 'Applied' : 'Apply Now'}
      </button>
    </article>
  );
}

export default function OpportunitiesPage() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [sector, setSector] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [company, setCompany] = useState('');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sectors, setSectors] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [apps, setApps] = useState([]);
  const [applyModal, setApplyModal] = useState(null);
  const [letterFile, setLetterFile] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [skills, setSkills] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (ready && user && user.role === 'STUDENT') {
      applicationAPI
        .mine()
        .then((r) => setApps(r.data || []))
        .catch(() => setApps([]));
    }
  }, [ready, user]);

  // Load filter choices independently of the currently filtered result list.
  // This keeps sectors and all Rwanda districts available even when there are no
  // approved vacancies yet, or when a user narrows the search.
  useEffect(() => {
    let alive = true;
    Promise.all([geoAPI.filters(), internshipAPI.list({})])
      .then(([filterResponse, jobsResponse]) => {
        if (!alive) return;
        const filterData = filterResponse.data || {};
        const allJobs = jobsResponse.data || [];
        setSectors(filterData.sectors || []);
        setDistricts(filterData.districts || []);
        setProvinces(filterData.provinces || []);
        setCompanies([...new Set(allJobs.map((job) => job.companyName).filter(Boolean))].sort());
      })
      .catch(() => {
        if (alive) {
          setSectors([]);
          setDistricts([]);
          setProvinces([]);
          setCompanies([]);
        }
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const params = {};
        if (q) params.q = q;
        if (sector) params.sector = sector;
        if (province) params.province = province;
        if (district) params.district = district;
        if (company) params.company = company;
        const { data } = await internshipAPI.list(params);
        if (alive) setList(data || []);
      } catch {
        if (alive) setList([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [q, sector, province, district, company]);

  const appliedIds = useMemo(() => new Set(apps.map((a) => String(a.internshipId))), [apps]);

  const handleApply = (job) => {
    if (!ready || !user) {
      navigate('/login', { state: { from: '/opportunities' } });
      return;
    }
    if (user.role !== 'STUDENT') {
      setError('Only student accounts can apply for internships.');
      return;
    }
    setError('');
    setLetterFile(null);
    setCoverLetter('');
    setSkills('');
    setPhone(user.phone || '');
    setMessage('');
    setApplyModal(job);
  };

  const submitApplication = async () => {
    if (!applyModal) return;
    if (!letterFile) {
      setError('Your school internship introduction letter is required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const uploaded = await uploadFile(letterFile, 'document');
      const { data } = await applicationAPI.apply(applyModal.id, {
        introLetterFileId: uploaded.data.id,
        coverLetter,
        skills,
        phone,
        message,
      });
      setApps((prev) => [...prev, data]);
      setApplyModal(null);
      setLetterFile(null);
      setCoverLetter('');
      setSkills('');
      setPhone('');
      setMessage('');
    } catch (err) {
      setError(apiError(err, 'Application failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SiteHeader />
      <section className="page-hero">
        <div className="container">
          <h1>Find Internships</h1>
          <p>Browse {loading ? '...' : list.length} verified opportunities from approved companies in Rwanda.</p>
          <div className="filter-bar">
            <input placeholder="Search by title, company or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="">All sectors</option>
              {sectors.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select value={province} onChange={(e) => { setProvince(e.target.value); setDistrict(''); }}>
              <option value="">All provinces</option>
              {provinces.map((p) => (
                <option key={p.id || p.code || p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            <select value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">All districts</option>
              {districts.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            <select value={company} onChange={(e) => setCompany(e.target.value)}>
              <option value="">All companies</option>
              {companies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="container">
        {loading ? (
          <div className="empty-box">
            <Search size={40} />
            <h3>Loading internships...</h3>
          </div>
        ) : (
          <div className="opp-list">
            {list.length ? (
              list.map((j) => <OppCard key={j.id} job={j} onApply={handleApply} applied={appliedIds.has(String(j.id))} />)
            ) : (
              <div className="empty-box">
                <SearchX size={40} />
                <h3>No internships found</h3>
                <p>
                  Only vacancies from verified companies with an active subscription and an admin-approved payment appear here. Try adjusting your
                  filters.
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {applyModal && (
        <div className="modal-overlay" onClick={() => setApplyModal(null)}>
          <div className="panel" style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <h3>Apply for internship</h3>
              <button className="icon-btn" onClick={() => setApplyModal(null)}>
                <X size={18} />
              </button>
            </div>
            <p style={{ marginBottom: 14, color: '#334155' }}>
              <b>{applyModal.title}</b> — {applyModal.companyName} ({applyModal.location})
            </p>

            {user?.verificationStatus && user.verificationStatus !== 'APPROVED' && (
              <div className="notice-box">
                <ShieldAlert size={18} />
                <div>
                  <b>Your account is not verified yet</b>
                  <p>Applications are only accepted from verified students. Complete verification in your dashboard.</p>
                </div>
              </div>
            )}

            <div className="notice-box">
              <ShieldAlert size={18} />
              <div>
                <b>School internship introduction letter required</b>
                <p>Upload the introduction letter issued by your school. Applications without it are rejected by the company.</p>
              </div>
            </div>

            {error && <div className="form-error">{error}</div>}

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
              onChange={setLetterFile}
            />

            <div style={{ display: 'flex', gap: 10, marginTop: 16, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline-dark" onClick={() => setApplyModal(null)}>
                Cancel
              </button>
              <button className="btn btn-blue" onClick={submitApplication} disabled={submitting || !letterFile}>
                <Send size={15} /> {submitting ? 'Submitting...' : 'Submit application'}
              </button>
            </div>
            <p style={{ fontSize: 12, color: '#64748b', marginTop: 10 }}>
              Need an account? <Link to="/register">Register as a student</Link>
            </p>
          </div>
        </div>
      )}
    </>
  );
}