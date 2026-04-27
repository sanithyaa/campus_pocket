import { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { GraduationCap, Users, LogOut } from 'lucide-react';
import StudentPortal from './pages/StudentPortal';
import ParentPortal from './pages/ParentPortal';
import AuthPage from './pages/AuthPage';

interface SidebarProps {
  onLogout: () => void;
  userRole: 'student' | 'parent';
}

function Sidebar({ onLogout, userRole }: SidebarProps) {
  const location = useLocation();
  
  return (
    <div className="sidebar">
      <div>
        <div className="sidebar-title">
          <GraduationCap size={32} />
          Campus Pocket
        </div>
        
        {userRole === 'student' && (
          <Link 
            to="/student" 
            className={`sidebar-link ${location.pathname === '/student' ? 'active' : ''}`}
          >
            <GraduationCap size={20} />
            Student Portal
          </Link>
        )}

        {userRole === 'parent' && (
          <Link 
            to="/parent" 
            className={`sidebar-link ${location.pathname === '/parent' ? 'active' : ''}`}
          >
            <Users size={20} />
            Parent Portal
          </Link>
        )}
      </div>

      <div style={{ marginTop: 'auto' }}>
        <button 
          onClick={onLogout}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--accent-danger)',
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '12px 16px',
            width: '100%',
            borderRadius: '8px',
            transition: 'background 0.2s',
          }}
          onMouseOver={(e) => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'}
          onMouseOut={(e) => e.currentTarget.style.background = 'none'}
        >
          <LogOut size={20} /> Logout
        </button>
      </div>
    </div>
  );
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<'student' | 'parent'>('student');

  const handleLogin = (role: 'student' | 'parent') => {
    setUserRole(role);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
  };

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Route */}
        <Route 
          path="/login" 
          element={!isAuthenticated ? <AuthPage onLogin={handleLogin} /> : <Navigate to={`/${userRole}`} />} 
        />

        {/* Protected Layout */}
        <Route
          path="/*"
          element={
            isAuthenticated ? (
              <div className="app-container">
                <Sidebar onLogout={handleLogout} userRole={userRole} />
                <main className="main-content">
                  <Routes>
                    {userRole === 'student' && <Route path="/student" element={<StudentPortal />} />}
                    {userRole === 'parent' && <Route path="/parent" element={<ParentPortal />} />}
                    {/* Redirect root or mismatched roles */}
                    <Route path="*" element={<Navigate to={`/${userRole}`} />} />
                  </Routes>
                </main>
              </div>
            ) : (
              <Navigate to="/login" />
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
