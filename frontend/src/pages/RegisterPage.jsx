import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GraduationCap, Building2, CheckCircle2, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { tradeAPI, schoolAPI, geoAPI, uploadRegisterFile, apiError } from '../api';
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

export default function RegisterPage() {
  const { registerStudent, registerCompany } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'company' ? 'company' : 'student');
  const [form, setForm] = useState(EMPTY);
  const [trades, setTrades] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [schools, setSchools] = useState([]);
  const [schoolTrades, setSchoolTrades] = useState([]);
  const [schoolQuery, setSchoolQuery] = useState('');
  const [codeStatus, setCodeStatus] = useState(null);
  const [codeChecking, setCodeChecking] = useState(false);
  const [studentIdFile, setStudentIdFile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [registrationFile, setRegistrationFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  // Reset downstream selections whenever an upstream choice changes.
  function onProvinceChange(provinceId) {
    setForm((f) => ({ ...f, provinceId, districtId: '', schoolId: '', schoolCode: '', tradeId: '', trade: '' }));
    setCodeStatus(null);
    setSchoolTrades([]);
  }
  function onDistrictChange(districtId) {
    setForm((f) => ({ ...f, districtId, schoolId: '', schoolCode: '', tradeId: '', trade: '' }));
    setCodeStatus(null);
    setSchoolTrades([]);
  }
  function onSchoolChange(school) {
    setForm((f) => ({
      ...f,
      schoolId: school.id,
      schoolCode: school.code,
      provinceId: school.provinceId || f.provinceId,
      districtId: school.districtId || f.districtId,
      tradeId: '',
      trade: '',
    }));
    setSchoolTrades(school.trades || []);
    setCodeStatus({
      valid: true,
      schoolId: school.id,
      schoolName: school.name,
      province: school.provinceName,
      district: school.district,
      trades: school.trades,
    });
  }
  function onTradeChange(trade) {
    setForm((f) => ({ ...f, tradeId: trade.tradeId || '', trade: trade.name }));
  }

  useEffect(() => {
    (async () => {
      try {
        const [t, p] = await Promise.all([
          tradeAPI.list().catch(() => ({ data: [] })),
          geoAPI.provinces().catch(() => ({ data: [] })),
        ]);
        setTrades(t.data || []);
        setProvinces(p.data || []);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  // Load districts when province changes.
  useEffect(() => {
    if (!form.provinceId) {
      setDistricts([]);
      return;
    }
    geoAPI.districts(form.provinceId).then(({ data }) => setDistricts(data || [])).catch(() => setDistricts([]));
  }, [form.provinceId]);

  // Load schools when province + district chosen (or province only).
  useEffect(() => {
    const params = {};
    if (form.provinceId) params.provinceId = form.provinceId;
    if (form.districtId) params.districtId = form.districtId;
    geoAPI.schools(params).then(({ data }) => setSchools(data || [])).catch(() => setSchools([]));
  }, [form.provinceId, form.districtId]);

  const filteredSchools = useMemo(() => {
    const q = schoolQuery.trim().toLowerCase();
    if (!q) return schools.slice(0, 8);
    return schools.filter((s) => (s.name || '').toLowerCase().includes(q)).slice(0, 12);
  }, [schools, schoolQuery]);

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
        if (!logoFile) throw new Error('Company logo is required.');
        if (!registrationFile) throw new Error('Business registration certificate is required.');
        const [logo, certificate] = await Promise.all([
          uploadRegisterFile(logoFile, 'logo'),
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
          logoFileId: logo.data.id,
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
          academicYear: form.academicYear,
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
          <div className="role-tabs">
            <button type="button" className={`role-tab ${role === 'student' ? 'active' : ''}`} onClick={() => setRole('student')}>
              <GraduationCap size={17} /> Student
            </button>
            <button type="button" className={`role-tab ${role === 'company' ? 'active' : ''}`} onClick={() => setRole('company')}>
              <Building2 size={17} /> Company
            </button>
          </div>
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

              {/* Cascading location selector */}
              <div className="field-row">
                <div className="field">
                  <label>Province</label>
                  <select required value={form.provinceId} onChange={(e) => onProvinceChange(e.target.value)}>
                    <option value="">Select province</option>
                    {provinces.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>District</label>
                  <select required disabled={!form.provinceId} value={form.districtId} onChange={(e) => onDistrictChange(e.target.value)}>
                    <option value="">Select district</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label>School</label>
                <select required disabled={!form.provinceId} value={form.schoolId} onChange={(e) => {
                  const school = schools.find((s) => s.id === e.target.value);
                  if (school) onSchoolChange(school);
                }}>
                  <option value="">Select your school</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.district ? ` · ${s.district}` : ''}
                    </option>
                  ))}
                </select>
                {form.schoolId && form.schoolCode && (
                  <span className="ok-note">
                    <CheckCircle2 size={14} /> {form.schoolCode}
                    {codeStatus && codeStatus.schoolName ? ` · ${codeStatus.schoolName}` : ''}
                  </span>
                )}
              </div>

              <div className="field">
                <label>School verification code</label>
                <div className="inline-check">
                  <input
                    required
                    placeholder="e.g. TVET-NOR-0001"
                    value={form.schoolCode}
                    onChange={(e) => {
                      set('schoolCode', e.target.value.toUpperCase());
                      setCodeStatus(null);
                    }}
                  />
                  <button type="button" className="btn btn-outline-dark btn-sm" onClick={checkCode} disabled={codeChecking || form.schoolCode.trim().length < 4}>
                    <Search size={14} /> {codeChecking ? 'Checking' : 'Verify'}
                  </button>
                </div>
                {codeStatus && codeStatus.valid && (
                  <span className="ok-note">
                    <CheckCircle2 size={14} /> {codeStatus.schoolName} {codeStatus.district ? `· ${codeStatus.district}` : ''}
                  </span>
                )}
                {codeStatus && !codeStatus.valid && <span className="field-error">That school code is not valid or is inactive.</span>}
                <span className="field-hint">The school code is auto-generated (TVET-&lt;PROV&gt;-NNNN) and unique per school. You can also pick your school above.</span>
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

              <div className="field-row">
                <div className="field">
                  <label>Student registration / admission number</label>
                  <input required maxLength={80} placeholder="e.g. 2024/CS/01234" value={form.admissionNumber} onChange={(e) => set('admissionNumber', e.target.value)} />
                </div>
                <div className="field">
                  <label>Academic year</label>
                  <input required maxLength={20} placeholder="e.g. Year 2" value={form.academicYear} onChange={(e) => set('academicYear', e.target.value)} />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Department (optional)</label>
                  <input value={form.department} onChange={(e) => set('department', e.target.value)} />
                </div>
                <div className="field">
                  <label>Section (optional)</label>
                  <input value={form.section} onChange={(e) => set('section', e.target.value)} />
                </div>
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
                  <label>Sector</label>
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
                <label>District</label>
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
                <label>Physical address</label>
                <input required minLength={3} maxLength={250} autoComplete="street-address" placeholder="Street, building, city" value={form.address} onChange={(e) => set('address', e.target.value)} />
              </div>
              <div className="field">
                <label>Company description</label>
                <textarea required minLength={20} maxLength={2000} rows={3} placeholder="What does your company do?" value={form.description} onChange={(e) => set('description', e.target.value)} />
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
                  <label>Contact person</label>
                  <input value={form.contactPerson} onChange={(e) => set('contactPerson', e.target.value)} />
                </div>
                <div className="field">
                  <label>Contact position</label>
                  <input value={form.contactPosition} onChange={(e) => set('contactPosition', e.target.value)} />
                </div>
              </div>
              <FileDrop label="Company logo" hint="Upload a PNG or JPG logo" kind="logo" file={logoFile} onChange={setLogoFile} />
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