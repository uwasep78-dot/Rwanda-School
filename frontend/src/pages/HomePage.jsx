import {Link} from 'react-router-dom';
import {ArrowRight,GraduationCap,Building2,Briefcase,TrendingUp,Search,ShieldCheck,Wallet,MapPinned,ClipboardCheck,FileText,LineChart,Sparkles} from 'lucide-react';
import SiteHeader,{Logo} from '../components/SiteHeader';

const heroStats=[
  {icon:GraduationCap,value:'25K+',label:'Students'},
  {icon:Building2,value:'1K+',label:'Companies'},
  {icon:Briefcase,value:'5K+',label:'Internships'},
  {icon:TrendingUp,value:'98%',label:'Success Rate'},
];

const features=[
  {icon:Search,title:'Smart Matching',text:'Get matched with internships that fit your TVET trade, skills and career goals.'},
  {icon:ShieldCheck,title:'Verified Companies',text:'Every company is verified by our team before publishing any vacancy.'},
  {icon:Wallet,title:'Free for Students',text:'Create your profile, apply and track applications — completely free.'},
  {icon:MapPinned,title:'Nationwide Reach',text:'Opportunities across all 30 districts of Rwanda, from Kigali to Rusizi.'},
];

const howSteps=[
  {icon:FileText,title:'Create your profile',text:'Sign up in minutes and add your trade, skills, education and certificates.'},
  {icon:ClipboardCheck,title:'Apply to internships',text:'Browse verified vacancies and apply with one click using your profile.'},
  {icon:LineChart,title:'Grow your career',text:'Track applications, message companies and land your placement.'},
];

export default function HomePage(){
  return (
    <>
      <SiteHeader/>
      <section className="hero">
        <div className="container">
          <div>
            <h1>Connect Your Skills<br/>to <span className="accent">Real-World</span><br/>Opportunities.</h1>
            <p>InternConnect Rwanda connects TVET students with companies offering practical training, internships, and career opportunities.</p>
            <div className="hero-actions">
              <Link to="/register" className="btn btn-blue">Join as a Student <ArrowRight size={17}/></Link>
              <Link to="/register/company" className="btn btn-outline">Register as a Company <ArrowRight size={17}/></Link>
              <Link to="/opportunities" className="hero-browse">Explore internships <ArrowRight size={16}/></Link>
            </div>
            <div className="hero-stats">
              {heroStats.map(s=>(
                <div className="stat-chip" key={s.label}>
                  <span className="ic"><s.icon size={20}/></span>
                  <span><b>{s.value}</b><span>{s.label}</span></span>
                </div>
              ))}
            </div>
          </div>
          <div className="hero-visual">
            <img src="/images/hero-students.png" alt="TVET students in Rwanda"/>
            <span className="hero-flag">🇷🇼 Made in Rwanda</span>
          </div>
        </div>
      </section>

      <section className="section" id="about">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Why InternConnect</span>
            <h2>Everything you need to launch your career</h2>
            <p>A single platform bridging Rwanda's TVET graduates and the companies that need their skills.</p>
          </div>
          <div className="features-grid">
            {features.map(f=>(
              <article className="feature-card" key={f.title}>
                <span className="ic"><f.icon size={22}/></span>
                <h3>{f.title}</h3><p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section audience-section" id="companies">
        <div className="container">
          <div className="section-head">
            <span className="kicker">One platform, two pathways</span>
            <h2>Find the right next step</h2>
            <p>Whether you are building your experience or looking for emerging talent, start here.</p>
          </div>
          <div className="audience-grid">
            <article className="audience-card audience-student">
              <span className="audience-icon"><GraduationCap size={24}/></span>
              <div>
                <span className="audience-label">For students</span>
                <h3>Turn what you learn into real experience.</h3>
                <p>Build your profile, discover placements that match your skills and follow your applications in one place.</p>
                <Link to="/register" className="audience-link">Create a student profile <ArrowRight size={16}/></Link>
              </div>
            </article>
            <article className="audience-card audience-company">
              <span className="audience-icon"><Building2 size={24}/></span>
              <div>
                <span className="audience-label">For companies</span>
                <h3>Connect with Rwanda’s next generation of talent.</h3>
                <p>Present your organization, publish internship opportunities and manage applications through one platform.</p>
                <Link to="/register/company" className="audience-link">Register your company <ArrowRight size={16}/></Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="how" style={{paddingTop:0}}>
        <div className="container">
          <div className="section-head">
            <span className="kicker">How It Works</span>
            <h2>Three steps to your internship</h2>
          </div>
          <div className="how-grid">
            {howSteps.map((s,i)=>(
              <article className="how-card" key={s.title}>
                <span className="step">0{i+1}</span>
                <span className="ic"><s.icon size={22}/></span>
                <h3>{s.title}</h3><p>{s.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="container cta-banner">
        <div className="cta-inner">
          <img src="/images/cta-kigali.png" alt="Kigali skyline"/>
          <div className="cta-overlay"/>
          <div className="cta-content">
            <h2>Building a Skilled and Innovative Rwanda</h2>
            <p>Together, let's build a future where skills meet opportunities. Join thousands of students and companies already connected.</p>
            <Link to="/register" className="btn btn-blue">Join InternConnect Rwanda <ArrowRight size={17}/></Link>
            <div className="cta-chips">
              <span className="cta-chip"><Wallet size={16}/>Free for Students</span>
              <span className="cta-chip"><ShieldCheck size={16}/>Verified Companies</span>
              <span className="cta-chip"><Sparkles size={16}/>Secure Platform</span>
              <span className="cta-chip"><MapPinned size={16}/>Nationwide Impact</span>
            </div>
          </div>
        </div>
      </div>

      <footer className="site-footer">
        <div className="container">
          <Logo/>
          <nav>
            <Link to="/opportunities">Find Internships</Link>
            <Link to="/choose-path">Get Started</Link>
            <Link to="/login">Login</Link>
          </nav>
          <span>© 2026 InternConnect Rwanda. All rights reserved.</span>
        </div>
      </footer>
    </>
  );
}
