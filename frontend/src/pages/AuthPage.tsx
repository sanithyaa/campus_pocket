import { useState } from 'react';
import { GraduationCap, Users, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface AuthPageProps {
  onLogin: (role: 'student' | 'parent') => void;
}

export default function AuthPage({ onLogin }: AuthPageProps) {
  const [role, setRole] = useState<'student' | 'parent'>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    // Simulate network delay
    setTimeout(() => {
      setIsLoading(false);
      onLogin(role);
      navigate(`/${role}`);
    }, 1000);
  };

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', backgroundColor: 'var(--bg-color)' }}>
      
      {/* Left Side - Visual/Branding */}
      <div style={{ 
        flex: 1, 
        background: 'linear-gradient(135deg, var(--primary), var(--primary-light))',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        color: 'white',
        padding: '40px'
      }}>
        <GraduationCap size={80} style={{ marginBottom: '24px' }} />
        <h1 style={{ color: 'white', background: 'none', WebkitBackgroundClip: 'initial' }}>Campus Pocket</h1>
        <p style={{ fontSize: '1.2rem', textAlign: 'center', maxWidth: '400px', opacity: 0.9 }}>
          Your all-in-one academic command center. Connect, track, and succeed together.
        </p>
      </div>

      {/* Right Side - Auth Form */}
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center',
        padding: '40px'
      }}>
        <div className="glass-panel" style={{ width: '100%', maxWidth: '450px', padding: '40px' }}>
          <h2 style={{ textAlign: 'center', marginBottom: '8px' }}>Welcome Back</h2>
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', marginBottom: '32px' }}>Please sign in to continue</p>
          
          <form onSubmit={handleLogin}>
            
            {/* Role Selector */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
              <button
                type="button"
                onClick={() => setRole('student')}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '8px',
                  border: `2px solid ${role === 'student' ? 'var(--primary)' : 'rgba(0,0,0,0.1)'}`,
                  background: role === 'student' ? 'rgba(59, 130, 246, 0.1)' : 'white',
                  cursor: 'pointer',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  color: role === 'student' ? 'var(--primary)' : 'var(--text-muted)'
                }}
              >
                <GraduationCap size={18} /> Student
              </button>
              <button
                type="button"
                onClick={() => setRole('parent')}
                style={{
                  flex: 1,
                  padding: '12px',
                  borderRadius: '8px',
                  border: `2px solid ${role === 'parent' ? 'var(--primary)' : 'rgba(0,0,0,0.1)'}`,
                  background: role === 'parent' ? 'rgba(59, 130, 246, 0.1)' : 'white',
                  cursor: 'pointer',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  color: role === 'parent' ? 'var(--primary)' : 'var(--text-muted)'
                }}
              >
                <Users size={18} /> Parent
              </button>
            </div>

            <div className="input-group">
              <label className="input-label">Email Address</label>
              <input 
                type="email" 
                className="input-field" 
                placeholder="Enter your email" 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="input-group" style={{ marginBottom: '32px' }}>
              <label className="input-label">Password</label>
              <input 
                type="password" 
                className="input-field" 
                placeholder="Enter your password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-primary" style={{ width: '100%', padding: '16px' }} disabled={isLoading}>
              {isLoading ? <Loader2 className="animate-pulse-danger" style={{ animation: 'spin 1s linear infinite' }} /> : 'Sign In'}
            </button>
          </form>
        </div>
      </div>

    </div>
  );
}
