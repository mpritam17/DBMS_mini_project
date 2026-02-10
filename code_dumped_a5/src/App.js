import React, { useState } from 'react';
import './App.css';
import Login from './components/Login';
import Signup from './components/Signup';
import AdminDashboard from './components/AdminDashboard';
import StudentDashboard from './components/StudentDashboard';
import InstructorDashboard from './components/InstructorDashboard';
import AnalystDashboard from './components/AnalystDashboard';

function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('login'); // login | signup

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    setUser(null);
    setPage('login');
  };

  // Not logged in – show login or signup
  if (!user) {
    if (page === 'signup') {
      return <Signup switchToLogin={() => setPage('login')} />;
    }
    return <Login onLogin={handleLogin} switchToSignup={() => setPage('signup')} />;
  }

  // Logged in – render role-based dashboard
  switch (user.Role) {
    case 'Admin':
      return <AdminDashboard user={user} onLogout={handleLogout} />;
    case 'Student':
      return <StudentDashboard user={user} onLogout={handleLogout} />;
    case 'Instructor':
      return <InstructorDashboard user={user} onLogout={handleLogout} />;
    case 'Analyst':
      return <AnalystDashboard user={user} onLogout={handleLogout} />;
    default:
      return <div>Unknown role. <button onClick={handleLogout}>Logout</button></div>;
  }
}

export default App;
