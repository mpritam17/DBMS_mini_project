import React, { useState } from 'react';
import API from '../api';

export default function Signup({ switchToLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [skillLevel, setSkillLevel] = useState('Beginner');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    try {
      const res = await API.post('/signup', { name, email, password, skill_level: skillLevel });
      if (res.data.success) {
        setSuccess('Account created! You can now sign in.');
        setTimeout(() => switchToLogin(), 1500);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Signup failed');
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>📚 Online Course Platform</h1>
        <h2>Student Sign Up</h2>
        {error && <div className="error-msg">{error}</div>}
        {success && <div className="success-msg">{success}</div>}
        <form onSubmit={handleSubmit}>
          <input type="text" placeholder="Full Name" value={name}
            onChange={e => setName(e.target.value)} required />
          <input type="text" placeholder="Username / Email" value={email}
            onChange={e => setEmail(e.target.value)} required />
          <input type="password" placeholder="Password" value={password}
            onChange={e => setPassword(e.target.value)} required />
          <select value={skillLevel} onChange={e => setSkillLevel(e.target.value)}>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <button type="submit" className="btn-primary">Create Account</button>
        </form>
        <p className="switch-link">
          Already have an account? <span onClick={switchToLogin}>Sign In</span>
        </p>
      </div>
    </div>
  );
}
