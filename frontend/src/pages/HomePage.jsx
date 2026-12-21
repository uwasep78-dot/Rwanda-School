import {Link} from 'react-router-dom';
import {ArrowRight,GraduationCap,Building2,Briefcase,TrendingUp,Search,ShieldCheck,Wallet,MapPinned,ClipboardCheck,FileText,LineChart,Sparkles,Users,Target,Handshake} from 'lucide-react';
import SiteHeader,{Logo} from '../components/SiteHeader';

const heroStats=[
  {icon:GraduationCap,value:'25K+',label:'Students'},
  {icon:Building2,value:'1K+',label:'Companies'},
  {icon:Briefcase,value:'5K+',label:'Internships'},
  {icon:TrendingUp,value:'98%',label:'Success Rate'},
];

const features=[
  {icon:Search,title:'Discover opportunities',text:'Explore internship opportunities and filter by sector, district, company and keywords.'},
  {icon:ShieldCheck,title:'A focus on verification',text:'Student and company profiles can be reviewed before access to key platform features.'},
  {icon:Wallet,title:'Free student access',text:'Students can create a profile, explore opportunities and submit applications without a platform fee.'},
  {icon:MapPinned,title:'Rwanda-wide discovery',text:'Find opportunities listed by location and explore options across Rwanda.'},
];

const studentSteps=[
  {icon:FileText,title:'Create your account',text:'Register as a student and complete your profile with your school, programme, trade and skills.'},
  {icon:ShieldCheck,title:'Complete verification',text:'Submit the requested student details and supporting evidence for review.'},
  {icon:Search,title:'Find a suitable placement',text:'Browse opportunities and narrow the list by sector, district, company or keyword.'},
  {icon:ClipboardCheck,title:'Apply and follow progress',text:'Open an opportunity, provide the required school introduction letter and submit your application.'},
];

const companySteps=[
  {icon:Building2,title:'Register your company',text:'Create a company account and provide the required business registration information.'},
  {icon:ShieldCheck,title:'Complete company review',text:'Submit the required certificate and wait for the company profile to be reviewed.'},
  {icon:Briefcase,title:'Publish an opportunity',text:'Add the internship role, skills or trade needed, location, vacancies and application deadline.'},
  {icon:Users,title:'Review applicants',text:'View incoming student applications and communicate with candidates through the platform.'},
];

export default function HomePage(){
  return (
    <>
      <SiteHeader/>
      <section className="hero">
        <div className="container">
          <div>
            <h1>Connect Your Skills<br/>to <span className="accent">Real-World</span><br/>Opportunities.</h1>
            <p>Interconnect Rwanda helps TVET students discover practical training and internship opportunities while helping companies connect with emerging talent.</p>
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

      <section className="section" id="platform">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Why Interconnect Rwanda</span>
            <h2>A clearer path from learning to work</h2>
            <p>One place for students to discover opportunities and for employers to share practical experience opportunities.</p>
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

      <section className="section how-section" id="how">
        <div className="container">
          <div className="section-head">
            <span className="kicker">How It Works</span>
            <h2>Simple steps for students and companies</h2>
            <p>Choose your pathway to see what happens from registration to an internship application or listing.</p>
          </div>
          <div className="how-pathway">
            <div className="how-pathway-heading"><span className="audience-icon"><GraduationCap size={22}/></span><div><h3>For students</h3><p>Discover and apply for opportunities.</p></div></div>
            <div className="how-detail-grid">
              {studentSteps.map((s,i)=>(
                <article className="how-detail-card" key={s.title}>
                  <span className="how-detail-number">0{i+1}</span><span className="ic"><s.icon size={21}/></span>
                  <h4>{s.title}</h4><p>{s.text}</p>
                </article>
              ))}
            </div>
          </div>
          <div className="how-pathway">
            <div className="how-pathway-heading"><span className="audience-icon audience-company-icon"><Building2 size={22}/></span><div><h3>For companies</h3><p>Share roles and connect with student talent.</p></div></div>
            <div className="how-detail-grid">
              {companySteps.map((s,i)=>(
                <article className="how-detail-card" key={s.title}>
                  <span className="how-detail-number">0{i+1}</span><span className="ic"><s.icon size={21}/></span>
                  <h4>{s.title}</h4><p>{s.text}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section about-section" id="about">
        <div className="container about-layout">
          <div className="about-copy">
            <span className="kicker">About Us</span>
            <h2>Connecting practical skills with meaningful opportunity.</h2>
            <p>Interconnect Rwanda is a digital platform designed to make it easier for TVET students and employers in Rwanda to find one another for internships and practical experience.</p>
            <p>Students can build a profile, explore opportunities and follow applications. Companies can present their organization, publish openings and review applications. Verification and review features help support a more trusted experience.</p>
            <Link to="/opportunities" className="btn btn-blue">Explore opportunities <ArrowRight size={17}/></Link>
          </div>
          <div className="about-values">
            <article><span className="ic"><Target size={22}/></span><div><h3>Our purpose</h3><p>Make pathways between TVET learning and workplace experience easier to discover.</p></div></article>
            <article><span className="ic"><Handshake size={22}/></span><div><h3>Who we serve</h3><p>TVET students seeking experience and companies looking to host emerging talent.</p></div></article>
            <article><span className="ic"><ShieldCheck size={22}/></span><div><h3>How we work</h3><p>Provide tools for profiles, opportunity listings, applications and review workflows.</p></div></article>
          </div>
        </div>
      </section>

      <div className="container cta-banner">
        <div className="cta-inner">
          <img src="/images/cta-kigali.png" alt="Kigali skyline"/>
          <div className="cta-overlay"/>
          <div className="cta-content">
            <h2>Building a Skilled and Innovative Rwanda</h2>
            <p>Bring skills and opportunity closer together. Create a profile or register your company to get started.</p>
            <Link to="/register" className="btn btn-blue">Join Interconnect Rwanda <ArrowRight size={17}/></Link>
            <div className="cta-chips">
              <span className="cta-chip"><Wallet size={16}/>Free student access</span>
              <span className="cta-chip"><ShieldCheck size={16}/>Review workflows</span>
              <span className="cta-chip"><Sparkles size={16}/>One connected platform</span>
              <span className="cta-chip"><MapPinned size={16}/>Rwanda-wide discovery</span>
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
            <Link to="/#how">How It Works</Link>
            <Link to="/#about">About Us</Link>
          </nav>
          <span>© 2026 Interconnect Rwanda. All rights reserved.</span>
        </div>
      </footer>
    </>
  );
}
