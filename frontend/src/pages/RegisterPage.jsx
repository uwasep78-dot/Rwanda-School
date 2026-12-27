import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tradeAPI, geoAPI, uploadRegisterFile, apiError } from '../api';
import SiteHeader from '../components/SiteHeader';
import FileDrop from '../components/FileDrop';

const EDUCATION_LEVELS = ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5'];
const RWANDA_DISTRICTS = [
  'Bugesera', 'Burera', 'Gakenke', 'Gasabo', 'Gatsibo', 'Gicumbi', 'Gisagara', 'Huye',
  'Kamonyi', 'Karongi', 'Kayonza', 'Kicukiro', 'Kirehe', 'Muhanga', 'Musanze',
  'Ngoma', 'Ngororero', 'Nyabihu', 'Nyagatare', 'Nyamagabe', 'Nyamasheke', 'Nyanza',
  'Nyarugenge', 'Nyaruguru', 'Rubavu', 'Ruhango', 'Rulindo', 'Rusizi', 'Rutsiro',
  'Rwamagana',
];

const EMPTY = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirm: '',
  provinceId: '',
  schoolId: '',
  schoolCode: '',
  admissionNumber: '',
  educationLevel: 'Level 3',
  tradeId: '',
  trade: '',
  companyName: '',
  sector: '',
  district: '',
  address: '',
  description: '',
  contactPerson: '',
  contactPosition: '',
  businessRegistrationNumber: '',
  supportedTrades: [],
};

export default function RegisterPage({ initialRole = 'student' } = {}) {
  const { registerStudent, registerCompany } = useAuth();
  const navigate = useNavigate();
  const role = initialRole === 'company' ? 'company' : 'student';
  const [form, setForm] = useState(EMPTY);
  const [trades, setTrades] = useState([]);
  const [schools, setSchools] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [provincesLoading, setProvincesLoading] = useState(true);
  const [provinceRequest, setProvinceRequest] = useState(0);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [directoryRequest, setDirectoryRequest] = useState(0);
  const [directoryError, setDirectoryError] = useState('');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [schoolTrades, setSchoolTrades] = useState([]);
  const [studentIdFile, setStudentIdFile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [registrationFile, setRegistrationFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  function onSchoolChange(school) {
    setForm((f) => ({ ...f, schoolId: school.id, schoolCode: school.code, provinceId: school.provinceId || f.provinceId, districtId: school.districtId || '', tradeId: '', trade: '' }));
    setSchoolTrades(school.trades || []);
  }
  function onTradeChange(trade) {
    setForm((f) => ({ ...f, tradeId: trade.tradeId || '', trade: trade.name }));
  }

  useEffect(() => {
    let alive = true;
    setProvincesLoading(true);
    setDirectoryError('');
    tradeAPI.list()
      .then(({ data }) => { if (alive) setTrades(Array.isArray(data) ? data : []); })
      .catch(() => { if (alive) setTrades([]); });
    geoAPI.provinces()
      .then(({ data }) => {
        if (!alive) return;
        const availableProvinces = Array.isArray(data) ? data : [];
        setProvinces(availableProvinces);
        if (availableProvinces.length === 0) setDirectoryError('The province list is currently empty. Please contact the platform administrator to restore the Rwanda province directory.');
      })
      .catch(() => {
        if (alive) setDirectoryError('We could not load the province list. Check your connection and try again.');
      })
      .finally(() => { if (alive) setProvincesLoading(false); });
    return () => { alive = false; };
  }, [provinceRequest]);

  useEffect(() => {
    let alive = true;
    setSchools([]);
    setSchoolTrades([]);
    setDirectoryLoaded(false);
    if (!form.provinceId) {
      setDirectoryLoading(false);
      return () => { alive = false; };
    }
    setDirectoryLoading(true);
    setDirectoryError('');
    geoAPI.schools({ type: 'TVET', provinceId: form.provinceId, limit: 1000 })
      .then(({ data }) => {
        if (!alive) return;
        setSchools(Array.isArray(data) ? data : []);
        setDirectoryLoaded(true);
      })
      .catch(() => {
        if (alive) setDirectoryError('The institution directory could not be reached. Check your connection and try again.');
      })
      .finally(() => { if (alive) setDirectoryLoading(false); });
    return () => { alive = false; };
  }, [form.provinceId, directoryRequest]);

  const filteredSchools = useMemo(() => {
    const query = schoolSearch.trim().toLocaleLowerCase();
    if (!query) return schools;
    return schools.filter((school) => [school.name, school.district, school.provinceName, school.code]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase().includes(query)));
  }, [schools, schoolSearch]);

  const availableLevels = useMemo(() => {
    if (!schoolTrades.length || !form.trade) return EDUCATION_LEVELS;
    const match = schoolTrades.find((t) => (form.tradeId && t.tradeId === form.tradeId) || t.name === form.trade);
    const levels = match && match.levels && match.levels.length ? match.levels : EDUCATION_LEVELS;
    return levels;
  }, [schoolTrades, form.trade, form.tradeId]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');

    setBusy(true);
    try {
      if (role === 'company') {
        if (!registrationFile) throw new Error('Business registration certificate is required.');
        const [logo, certificate] = await Promise.all([
          logoFile ? uploadRegisterFile(logoFile, 'logo') : Promise.resolve({ data: { id: null } }),
          uploadRegisterFile(registrationFile, 'company_registration'),
        ]);
        const user = await registerCompany({
          companyName: form.companyName,
          email: form.email,
          phone: form.phone,
          password: form.password,
          address: form.address,
          district: form.district,
          sector: form.sector,
          description: form.description,
          website: form.website,
          contactPerson: form.contactPerson,
          contactPosition: form.contactPosition,
          businessRegistrationNumber: form.businessRegistrationNumber,
          supportedTrades: form.supportedTrades,
          ...(logo.data.id ? { logoFileId: logo.data.id } : {}),
          registrationDocumentFileId: certificate.data.id,
        });
        navigate(user.home || '/company');
      } else {
        if (!form.schoolCode.trim()) throw new Error('School verification code is required.');
        if (!form.admissionNumber.trim()) throw new Error('Student registration / admission number is required.');
        if (!form.trade) throw new Error('Please select your trade.');
        if (!studentIdFile) throw new Error('Student ID upload is required.');
        const idDoc = await uploadRegisterFile(studentIdFile, 'student_id');
        const user = await registerStudent({
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          password: form.password,
          schoolId: form.schoolId || undefined,
          schoolCode: form.schoolCode,
          admissionNumber: form.admissionNumber,
          educationLevel: form.educationLevel,
          trade: form.trade,
          tradeId: form.tradeId || undefined,
          department: form.department,
          section: form.section,
          specialization: form.specialization,
          studentIdDocumentFileId: idDoc.data.id,
        });
        navigate(user.home || '/student');
      }
    } catch (err) {
      setError(apiError(err, 'Registration failed. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  function toggleTrade(name) {
    setForm((f) => ({
      ...f,
      supportedTrades: f.supportedTrades.includes(name) ? f.supportedTrades.filter((t) => t !== name) : [...f.supportedTrades, name],
    }));
  }

  return (
    <>
      <SiteHeader />
      <main className="auth-wrap">
        <form className="auth-card auth-card-wide" onSubmit={submit} aria-busy={busy}>
          <h1>Create your account</h1>
          <p>Join InternConnect Rwanda. Verification is reviewed by an administrator.</p>
          {error && <div className="form-error" role="alert" aria-live="polite">{error}</div>}

          {role === 'student' ? (
            <>
              <div className="field-row">
                <div className="field">
                  <label>Full name</label>
                  <input required maxLength={100} autoComplete="name" placeholder="Jean Claude Maniraguha" value={form.fullName} onChange={(e) => set('fullName', e.target.value)} />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input required type="tel" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="+250 7XX XXX XXX" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label>Email address</label>
                <input type="email" required maxLength={254} autoComplete="email" inputMode="email" autoCapitalize="none" placeholder="you@student.rw" value={form.email} onChange={(e) => set('email', e.target.value)} />
              </div>

              <div className="field">
                <label htmlFor="student-province">1. Select your province</label>
                <select id="student-province" required disabled={provincesLoading} value={form.provinceId} onChange={(e) => {
                  setForm((f) => ({ ...f, provinceId: e.target.value, schoolId: '', schoolCode: '', districtId: '', tradeId: '', trade: '' }));
                  setSchoolSearch('');
                }}>
                  <option value="">{provincesLoading ? 'Loading provinces…' : 'Choose your province'}</option>
                  {provinces.map((province) => <option key={province.id} value={province.id}>{province.name}</option>)}
                </select>
                {provinces.length === 0 && directoryError && (
                  <span className="field-hint" role="alert">
                    {directoryError}{' '}
                    <button
                      type="button"
                      className="btn btn-outline-dark btn-sm"
                      disabled={provincesLoading}
                      onClick={() => setProvinceRequest((value) => value + 1)}
                    >
                      Retry
                    </button>
                  </span>
                )}
              </div>
              <div className="field">
                <label htmlFor="student-school-search">2. Select your TVET institution</label>
                <input id="student-school-search" type="search" value={schoolSearch} onChange={(e) => setSchoolSearch(e.target.value)} placeholder="Search schools in your selected province" autoComplete="off" disabled={!form.provinceId} />
                {form.provinceId && <span className="field-hint">{directoryLoading ? 'Loading institutions…' : directoryError ? 'Institution directory unavailable' : directoryLoaded ? `${filteredSchools.length} matching institutions` : ''}</span>}
                <select required disabled={!form.provinceId || directoryLoading || schools.length === 0} value={form.schoolId} onChange={(e) => {
                  const school = schools.find((item) => item.id === e.target.value);
                  if (school) onSchoolChange(school);
                }}>
                  <option value="">{!form.provinceId ? 'Choose a province first' : directoryLoading ? 'Loading institutions…' : 'Choose your institution'}</option>
                  {filteredSchools.map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name}
                      {school.district ? ` · ${school.district}` : ''}
                      {school.directoryCategory ? ` · ${school.directoryCategory}` : ''}
                      {school.directoryType ? ` · ${school.directoryType}` : ''}
                    </option>
                  ))}
                </select>
                {form.schoolId && <span className="ok-note"><CheckCircle2 size={14} /> Institution selected</span>}
                {directoryError && form.provinceId && (
                  <span className="field-hint" role="alert">
                    {directoryError}{' '}
                    <button type="button" className="btn btn-outline-dark btn-sm" disabled={directoryLoading} onClick={() => setDirectoryRequest((value) => value + 1)}>
                      Retry
                    </button>
                  </span>
                )}
                {form.provinceId && directoryLoaded && !directoryLoading && !directoryError && schools.length === 0 && <span className="field-hint">No TVET institutions are currently listed for this province. Please contact the platform administrator so the directory can be updated.</span>}
                {schools.length > 0 && filteredSchools.length === 0 && <span className="field-hint">No institution matches that search in this province.</span>}
              </div>

              <div className="field-row">
                <div className="field">
                  <label>3. Choose your trade / course</label>
                  {schoolTrades.length > 0 ? (
                    <select required disabled={!form.schoolId} value={form.tradeId || form.trade} onChange={(e) => {
                      const found = schoolTrades.find((t) => t.tradeId === e.target.value || t.name === e.target.value);
                      if (found) onTradeChange(found);
                    }}>
                      <option value="">Select trade</option>
                      {schoolTrades.map((t) => (
                        <option key={t.tradeId || t.name} value={t.tradeId || t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  ) : trades.length > 0 ? (
                    <select required disabled={!form.schoolId} value={form.trade} onChange={(e) => {
                      const t = trades.find((x) => x.name === e.target.value);
                      setForm((f) => ({ ...f, trade: e.target.value, tradeId: t ? (t._id || t.id) : '' }));
                    }}>
                      <option value="">Select trade</option>
                      {trades.map((t) => (
                        <option key={t._id || t.name} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input required disabled={!form.schoolId} placeholder="Enter your course / specialization" value={form.trade} onChange={(e) => set('trade', e.target.value)} />
                  )}
                </div>
                <div className="field">
                  <label>4. Education level</label>
                  <select required disabled={!form.schoolId} value={form.educationLevel} onChange={(e) => set('educationLevel', e.target.value)}>
                    {availableLevels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>5. Student registration / admission number</label>
                <input required maxLength={80} placeholder="e.g. 2024/CS/01234" value={form.admissionNumber} onChange={(e) => set('admissionNumber', e.target.value)} />
              </div>

              <FileDrop
                label="Student ID / admission letter"
                hint="Upload a clear scan or photo of your student ID"
                kind="document"
                file={studentIdFile}
                onChange={setStudentIdFile}
              />
            </>
          ) : (
            <>
              <div className="field">
                <label>Company name</label>
                <input required minLength={2} maxLength={120} autoComplete="organization" placeholder="e.g. Tech Solutions Ltd." value={form.companyName} onChange={(e) => set('companyName', e.target.value)} />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Work email</label>
                  <input type="email" required maxLength={254} autoComplete="email" inputMode="email" autoCapitalize="none" placeholder="hr@company.rw" value={form.email} onChange={(e) => set('email', e.target.value)} />
                </div>
                <div className="field">
                  <label>Phone</label>
                  <input required placeholder="+250 7XX XXX XXX" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Business registration number</label>
                  <input required minLength={2} maxLength={100} placeholder="e.g. 123456/RDB/2024" value={form.businessRegistrationNumber} onChange={(e) => set('businessRegistrationNumber', e.target.value)} />
                </div>
                <div className="field">
                  <label>Sector (optional)</label>
                  <select value={form.sector} onChange={(e) => set('sector', e.target.value)}>
                    <option value="">Select sector</option>
                    <option>Information Technology</option>
                    <option>Banking &amp; Finance</option>
                    <option>Energy &amp; Utilities</option>
                    <option>Manufacturing</option>
                    <option>Construction</option>
                    <option>Aviation &amp; Tourism</option>
                    <option>Agriculture</option>
                    <option>Health</option>
                    <option>Education</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>District (optional)</label>
                <select value={form.district} onChange={(e) => set('district', e.target.value)}>
                  <option value="">Select district</option>
                  {RWANDA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Physical address (optional)</label>
                <input maxLength={250} autoComplete="street-address" placeholder="Street, building, city" value={form.address} onChange={(e) => set('address', e.target.value)} />
              </div>
              <div className="field">
                <label>Company description (optional)</label>
                <textarea maxLength={2000} rows={3} placeholder="What does your company do?" value={form.description} onChange={(e) => set('description', e.target.value)} />
              </div>
              <div className="field">
                <label>Trades you can host interns in</label>
                <div className="chip-row">
                  {trades.length === 0 && <span className="muted-note">Trade list unavailable. You can set this later.</span>}
                  {trades.map((t) => (
                    <button
                      key={t._id || t.name}
                      type="button"
                      className={`chip ${form.supportedTrades.includes(t.name) ? 'active' : ''}`}
                      onClick={() => toggleTrade(t.name)}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Contact person (optional)</label>
                  <input value={form.contactPerson} onChange={(e) => set('contactPerson', e.target.value)} />
                </div>
                <div className="field">
                  <label>Contact position (optional)</label>
                  <input value={form.contactPosition} onChange={(e) => set('contactPosition', e.target.value)} />
                </div>
              </div>
              <FileDrop label="Company logo (optional)" hint="Upload a PNG or JPG logo if available" kind="logo" file={logoFile} onChange={setLogoFile} />
              <FileDrop
                label="Business registration certificate"
                hint="Upload the certificate as PDF, JPG or PNG"
                kind="document"
                file={registrationFile}
                onChange={setRegistrationFile}
              />
            </>
          )}

          <div className="field-row">
            <div className="field">
              <label>Password</label>
              <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={(e) => set('password', e.target.value)} />
            </div>
            <div className="field">
              <label>Confirm password</label>
              <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" placeholder="Repeat password" value={form.confirm} onChange={(e) => set('confirm', e.target.value)} />
            </div>
          </div>
          <button className="btn btn-blue" style={{ width: '100%', marginTop: 6 }} disabled={busy}>
            {busy ? 'Creating account...' : role === 'student' ? 'Register as a Student' : 'Register as a Company'}
          </button>
          <p className="auth-note">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </form>
      </main>
    </>
  );
}