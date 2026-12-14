import {createContext,useContext,useEffect,useMemo,useState} from 'react';
import { authAPI } from '../api';

const AuthContext=createContext(null);

const roleHome={STUDENT:'/student',COMPANY_SUPERVISOR:'/company',PLATFORM_ADMIN:'/admin',ADMIN:'/admin'};

export function AuthProvider({children}){
  const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('icr_user')||'null')}catch{return null}});
  const [token,setToken]=useState(()=>localStorage.getItem('icr_token')||null);
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    (async()=>{
      try{
        if(token){
          const {data}=await authAPI.me();
          setUser({...data,home:roleHome[data.role]});
          localStorage.setItem('icr_user',JSON.stringify({...data,home:roleHome[data.role]}));
        }
      }catch{
        localStorage.removeItem('icr_token');
        localStorage.removeItem('icr_user');
        setToken(null);
        setUser(null);
      }finally{setReady(true);}
    })();
  },[token]);

  function persist(u,t){const withHome={...u,home:roleHome[u.role]||'/'};localStorage.setItem('icr_token',t);localStorage.setItem('icr_user',JSON.stringify(withHome));setToken(t);setUser(withHome);return withHome;}

  async function login(email,password){
    const {data}=await authAPI.login(email,password);
    return persist(data.user,data.token);
  }

  async function googleLogin(credential){\n    const {data}=await authAPI.googleLogin(credential);\n    return persist(data.user,data.token);\n  }\n\n  async function registerStudent(payload){
    const {data}=await authAPI.registerStudent(payload);
    return persist(data.user,data.token);
  }

  async function registerCompany(payload){
    const {data}=await authAPI.registerCompany(payload);
    return persist(data.user,data.token);
  }

  function logout(){localStorage.removeItem('icr_token');localStorage.removeItem('icr_user');setToken(null);setUser(null);window.location.href='/login';}

  const value=useMemo(()=>({user,ready,token,login,googleLogin,registerStudent,registerCompany,logout}),[user,ready,token]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
