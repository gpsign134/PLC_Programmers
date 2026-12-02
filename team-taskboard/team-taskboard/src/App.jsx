import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { configured, supabase } from './supabase.js';
import Login from './pages/Login.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import Board from './pages/Board.jsx';
import Users from './pages/Users.jsx';
import Header from './components/Header.jsx';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still loading
  const [profile, setProfile] = useState(null);
  const [authError, setAuthError] = useState('');

  const loadProfile = useCallback(async (sess) => {
    if (!sess) { setProfile(null); return; }
    const { data, error } = await supabase.from('profiles').select('*').eq('id', sess.user.id).maybeSingle();
    if (error || !data || !data.active) {
      setAuthError(data && !data.active ? 'Your account is disabled. Please contact your admin.' : 'Account not found. Please contact your admin.');
      await supabase.auth.signOut();
      setProfile(null);
      return;
    }
    setProfile(data);
  }, []);

  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      loadProfile(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') loadProfile(sess);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  if (!configured) return <NotConfigured />;
  if (session === undefined || (session && !profile && !authError)) return <div className="center-screen"><div className="spinner" /></div>;

  const ctx = {
    session, profile, isAdmin: profile?.role === 'admin',
    refreshProfile: () => loadProfile(session),
    authError, setAuthError,
    signOut: () => supabase.auth.signOut(),
  };

  if (!session || !profile) {
    return (
      <AuthCtx.Provider value={ctx}>
        <Login />
      </AuthCtx.Provider>
    );
  }

  if (profile.must_change_password) {
    return (
      <AuthCtx.Provider value={ctx}>
        <ChangePassword forced />
      </AuthCtx.Provider>
    );
  }

  return (
    <AuthCtx.Provider value={ctx}>
      <Header />
      <Routes>
        <Route path="/" element={<Board />} />
        <Route path="/users" element={ctx.isAdmin ? <Users /> : <Navigate to="/" />} />
        <Route path="/password" element={<ChangePassword />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AuthCtx.Provider>
  );
}

function NotConfigured() {
  return (
    <div className="center-screen">
      <div className="auth-card">
        <h2>Almost there</h2>
        <p>The website is running, but it is not connected to Supabase yet.</p>
        <p>
          In Netlify, add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> under
          <b> Site configuration → Environment variables</b>, then redeploy. See step 5 of the setup guide.
        </p>
      </div>
    </div>
  );
}
