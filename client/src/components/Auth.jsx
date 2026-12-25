import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  FaArrowLeft, 
  FaUser, 
  FaEnvelope, 
  FaLock, 
  FaEye, 
  FaEyeSlash,
  FaGraduationCap,
  FaShieldAlt,
  FaCheckCircle
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import StarBackground from './StarBackground';
import './Auth.css';

function Auth() {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const mode = searchParams.get('mode');
  const isRegisterRoute = location.pathname === '/register' || mode === 'signup';
  
  const [isLogin, setIsLogin] = useState(!isRegisterRoute);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  
  // Register state
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [registerError, setRegisterError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { login, register, error } = useAuth();

  useEffect(() => {
    const isReg = location.pathname === '/register' || new URLSearchParams(location.search).get('mode') === 'signup';
    setIsLogin(!isReg);
  }, [location.pathname, location.search]);

  const handleLogoClick = () => {
    navigate('/');
  };

  const handleBackClick = () => {
    navigate(-1);
  };

  const switchTab = (toLogin) => {
    if (isLogin === toLogin) return;
    setIsLogin(toLogin);
    setLoginError('');
    setRegisterError('');
    if (toLogin) {
      navigate('/login', { replace: true });
    } else {
      navigate('/login?mode=signup', { replace: true });
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoading(true);
    
    try {
      const res = await login(loginEmail, loginPassword);
      if (res && res.success) {
        navigate('/chat');
      } else {
        setLoginError(res?.error || 'Invalid email or password. Please try again.');
      }
    } catch (err) {
      setLoginError('Failed to log in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegisterError('');

    if (password !== confirmPassword) {
      setRegisterError('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      setRegisterError('Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    const result = await register(username, email, password);
    if (result && result.success) {
      navigate('/chat');
    } else {
      setRegisterError(result?.error || 'Registration failed. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="auth-container">
      <StarBackground />
      
      {/* Header */}
      <header className="app-header auth-header">
        <button 
          className="back-button-auth" 
          onClick={handleBackClick}
          title="Go Back"
          type="button"
        >
          <FaArrowLeft />
        </button>

        <div className="app-logo" onClick={handleLogoClick}>
          <span className="app-logo-badge">
            <FaGraduationCap />
          </span>
          <span>AI Study Buddy</span>
        </div>

        <div className="auth-buttons">
          <ThemeToggle />
        </div>
      </header>

      {/* Auth Main Card */}
      <div className="auth-content">
        <div className="auth-card">
          {/* Segmented Tab Switcher */}
          <div className="auth-tabs">
            <button 
              type="button"
              className={`auth-tab ${isLogin ? 'active' : ''}`}
              onClick={() => switchTab(true)}
            >
              Sign In
            </button>
            <button 
              type="button"
              className={`auth-tab ${!isLogin ? 'active' : ''}`}
              onClick={() => switchTab(false)}
            >
              Create Account
            </button>
          </div>

          <div className="auth-card-body">
            {isLogin ? (
              /* Login Form */
              <div className="auth-form-wrapper">
                <div className="auth-card-title-group">
                  <h2>Welcome Back</h2>
                  <p>Log in to access your personal study notes and quizzes</p>
                </div>

                <form onSubmit={handleLoginSubmit} className="auth-form">
                  {(loginError || error) && (
                    <div className="error-message">
                      <span>{loginError || error}</span>
                    </div>
                  )}

                  <div className="form-group-custom">
                    <label>Email Address</label>
                    <div className="input-with-icon">
                      <FaEnvelope className="input-icon" />
                      <input
                        type="email"
                        placeholder="you@university.edu"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        required
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <div className="form-group-custom">
                    <div className="label-row">
                      <label>Password</label>
                    </div>
                    <div className="input-with-icon">
                      <FaLock className="input-icon" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                      />
                      <button 
                        type="button" 
                        className="toggle-password-btn"
                        onClick={() => setShowPassword(!showPassword)}
                        tabIndex="-1"
                      >
                        {showPassword ? <FaEyeSlash /> : <FaEye />}
                      </button>
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    className="btn-primary auth-submit-btn" 
                    disabled={loading}
                  >
                    {loading ? (
                      <span className="auth-spinner" />
                    ) : (
                      'Sign In to Buddy'
                    )}
                  </button>
                </form>

                <div className="auth-footer-prompt">
                  Don't have an account?{' '}
                  <button type="button" onClick={() => switchTab(false)} className="inline-link">
                    Create an account free
                  </button>
                </div>
              </div>
            ) : (
              /* Register Form */
              <div className="auth-form-wrapper">
                <div className="auth-card-title-group">
                  <h2>Create Your Account</h2>
                  <p>Start mastering subjects with grounded AI study assistance</p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="auth-form">
                  {(registerError || error) && (
                    <div className="error-message">
                      <span>{registerError || error}</span>
                    </div>
                  )}

                  <div className="form-group-custom">
                    <label>Username</label>
                    <div className="input-with-icon">
                      <FaUser className="input-icon" />
                      <input
                        type="text"
                        placeholder="student_alex"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group-custom">
                    <label>Email Address</label>
                    <div className="input-with-icon">
                      <FaEnvelope className="input-icon" />
                      <input
                        type="email"
                        placeholder="you@university.edu"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <div className="form-group-custom">
                    <label>Password</label>
                    <div className="input-with-icon">
                      <FaLock className="input-icon" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="At least 6 characters"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoComplete="new-password"
                      />
                      <button 
                        type="button" 
                        className="toggle-password-btn"
                        onClick={() => setShowPassword(!showPassword)}
                        tabIndex="-1"
                      >
                        {showPassword ? <FaEyeSlash /> : <FaEye />}
                      </button>
                    </div>
                  </div>

                  <div className="form-group-custom">
                    <label>Confirm Password</label>
                    <div className="input-with-icon">
                      <FaLock className="input-icon" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder="Repeat your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        autoComplete="new-password"
                      />
                      <button 
                        type="button" 
                        className="toggle-password-btn"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        tabIndex="-1"
                      >
                        {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn-primary auth-submit-btn"
                    disabled={loading}
                  >
                    {loading ? (
                      <span className="auth-spinner" />
                    ) : (
                      'Create Free Account'
                    )}
                  </button>
                </form>

                <div className="auth-footer-prompt">
                  Already have an account?{' '}
                  <button type="button" onClick={() => switchTab(true)} className="inline-link">
                    Sign in here
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="auth-card-security">
            <FaShieldAlt className="security-icon" />
            <span>Secure 256-bit encryption • Privacy First</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Auth;
