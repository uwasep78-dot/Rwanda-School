import {Link} from 'react-router-dom';
import {ArrowRight,GraduationCap,Building2} from 'lucide-react';
import SiteHeader from '../components/SiteHeader';

export default function RoleSelectionPage(){
  return (
    <>
      <SiteHeader/>
      <main className="path-page">
        <h1>Choose Your Path</h1>
        <p className="sub">How would you like to join InternConnect Rwanda?</p>
        <div className="path-grid">
          <article className="path-card">
            <img src="/images/path-student.png" alt="Student"/>
            <div className="body">
              <h3>I'm a Student</h3>
              <p>Find internship opportunities that match your TVET trade, academic background, and career goals.</p>
              <Link to="/register?role=student" className="btn btn-blue">Register as a Student <ArrowRight size={16}/></Link>
            </div>
          </article>
          <article className="path-card">
            <img src="/images/path-company.png" alt="Company"/>
            <div className="body">
              <h3>I'm a Company</h3>
              <p>Connect with talented students, publish internship vacancies, and grow your workforce.</p>
              <Link to="/register?role=company" className="btn btn-blue">Register as a Company <ArrowRight size={16}/></Link>
            </div>
          </article>
        </div>
        <p className="path-login">Already have an account? <Link to="/login">Log in</Link></p>
      </main>
    </>
  );
}
