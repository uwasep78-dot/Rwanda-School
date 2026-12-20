import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tradeAPI, geoAPI, uploadRegisterFile, apiError } from '../api';
import SiteHeader from '../components/SiteHeader';
import FileDrop from '../components/FileDrop';

const EDUCATION_LEVELS = ['Level 1', 'Level 2', 'Level 3', 'Level 4', 'Level 5'];

const EMPTY = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirm: '',
  provinceId: '',
  districtId: '',
  schoolId: '',
  schoolCode: '',
  admissionNumber: '',
  educationLevel: 'Level 3',
  tradeId: '',
  trade: '',
  department: '',
  section: '',
  specialization: '',
  academicYear: '',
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
  const [schoolTrades, setSchoolTrades] = useState([]);
  const [codeStatus, setCodeStatus] = useState(null);
  const [studentIdFile, setStudentIdFile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [registrationFile, setRegistrationFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  function onSchoolChange(school) {
    setForm((f) => ({ ...f, schoolId: school.id, schoolCode: school.code, provinceId: school.provinceId || '', districtId: school.districtId || '', tradeId: '', trade: '' }));
    setSchoolTrades(school.trades || []);
    setCodeStatus({ valid: true, schoolId: school.id, schoolName: school.name, province: school.provinceName, district: school.district, trades: school.trades });
  }
  function onTradeChange(trade) {
    setForm((f) => ({ ...f, tradeId: trade.tradeId || '', trade: trade.name }));
  }

  useEffect(() => {
    (async () => {
      try {
        const [t, schoolList] = await Promise.all([
          tradeAPI.list().catch(() => ({ data: [] })),
          geoAPI.schools({}).catch(() => ({ data: [] })),
        ]);
        setTrades(t.data || []);
        setSchools(schoolList.data || []);
      } catch {
        /* Keep the form available if directory loading needs a retry. */
      }
    })();
  }, []);

  const availableLevels = useMemo(() => {
    if (!schoolTrades.length || !form.trade) return EDUCATION_LEVELS;
    const match = schoolTrades.find((t) => (form.tradeId && t.tradeId === form.tradeId) || t.name === form.trade);
    const levels = match && match.levels && match.levels.length ? match.levels : EDUCATION_LEVELS;
    return levels;
  }, [schoolTrades, form.trade, form.tradeId]);

  async function checkCode() {
    const code = form.schoolCode.trim();
    if (code.length < 4) {
      setCodeStatus({ valid: false });
      return;
    }
    setCodeChecking(true);
    try {
      const { data } = await schoolAPI.validate(code);
      setCodeStatus(data);
      if (data.valid && data.schoolId) {
        const school = schools.find((s) => s.id === data.schoolId) || {
          id: data.schoolId,
          name: data.schoolName,
          code: data.code,
          provinceId: data.provinceId,
          provinceName: data.province,
          districtId: data.districtId,
          district: data.district,
          trades: data.trades || [],
        };
        onSchoolChange(school);
      }
    } catch {
      setCodeStatus({ valid: false });
    } finally {
      setCodeChecking(false);
    }
  }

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
          schoolName: codeStatus && codeStatus.valid ? codeStatus.schoolName : undefined,
          schoolCode: form.schoolCode,
          provinceId: form.provinceId || undefined,
          districtId: form.districtId || undefined,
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
      setError(err && err.message ? err.message : apiError(err, 'Registration failed. Try again.'));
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
                <label>School</label>
                <select required value={form.schoolId} onChange={(e) => {
                  const school = schools.find((item) => item.id === e.target.value);
                  if (school) onSchoolChange(school);
                }}>
                  <option value="">Select your school</option>
                  {schools.map((school) => (
                    <option key={school.id} value={school.id}>
                      {school.name}{school.district ? ` · ${school.district}` : ''}
                    </option>
                  ))}
                </select>
                {form.schoolId && <span className="ok-note"><CheckCircle2 size={14} /> School selected</span>}
                {!schools.length && <span className="field-hint">School directory is loading or unavailable. Refresh and try again.</span>}
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Trade / combination</label>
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
                    <select required value={form.trade} onChange={(e) => {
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
                    <input required placeholder="e.g. Software Development" value={form.trade} onChange={(e) => set('trade', e.target.value)} />
                  )}
                </div>
                <div className="field">
                  <label>Education level</label>
                  <select required value={form.educationLevel} onChange={(e) => set('educationLevel', e.target.value)}>
                    {availableLevels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Student registration / admission number</label>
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
                  <select required value={form.sector} onChange={(e) => set('sector', e.target.value)}>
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
                  {districts.length > 0
                    ? districts.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))
                    : ['Gasabo', 'Kicukiro', 'Nyarugenge', 'Musanze', 'Rubavu', 'Rusizi', 'Huye', 'Bugesera', 'Rwamagana', 'Ngoma', 'Kayonza', 'Gatsibo', 'Nyagatare', 'Gicumbi', 'Rulindo', 'Gakenke', 'Burera', 'Ngororero', 'Karongi', 'Nyamasheke', 'Rutsiro', 'Nyanza', 'Gisagara', 'Nyaruguru', 'Kamonyi', 'Muhanga', 'Ruhango', 'Kirehe'].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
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