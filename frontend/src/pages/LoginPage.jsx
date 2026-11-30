import {useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
import SiteHeader from '../components/SiteHeader';

export default function LoginPage(){
  const {login}=useAuth();const navigate=useNavigate();
  const [form,setForm]=useState({email:'',password:''});
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);

  async function submit(e){
    e.preventDefault();setError('');setBusy(true);
    try{
      const user=await login(form.email,form.password);
      navigate(user.home||'/dashboard');
    }catch(err){setError(err.response?.data?.message||'Could not sign in. Check your details and try again.');}
    finally{setBusy(false);}
  }

  return (
    <>
      <SiteHeader/>
      <main className="auth-wrap">
        <form className="auth-card" onSubmit={submit}>
          <h1>Welcome back</h1>
          <p>Log in to your InternConnect Rwanda account.</p>
          {error&&<div className="badge badge-red" style={{marginBottom:14}}>{error}</div>}
          <div className="field">
            <label>Email address</label>
            <input type="email" required placeholder="you@example.com" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
          </div>
          <div className="field">
            <label>Password</label>
            <input type="password" required placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
          </div>
          <button className="btn btn-blue" style={{width:'100%',marginTop:6}} disabled={busy}>{busy?'Signing inâ€¦':'Login'}</button>
          <p className="auth-note">Don't have an account? <Link to="/choose-path">Get started</Link></p>
        </form>
      </main>
    </>
  );
}
