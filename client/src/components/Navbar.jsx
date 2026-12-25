import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  FaHome, 
  FaBook, 
  FaHistory, 
  FaUser, 
  FaSignOutAlt, 
  FaArrowLeft, 
  FaBars,
  FaGraduationCap,
  FaGoogleDrive,
  FaChevronDown,
  FaBrain,
  FaLayerGroup
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import './Navbar.css';

function Navbar({ onSidebarToggle, showBackButton = true }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef(null);

  const handleLogoClick = () => {
    navigate('/');
  };

  const handleBackClick = () => {
    navigate(-1);
  };

  const navItems = [
    { path: '/', icon: <FaHome />, label: 'Home' },
    { path: '/chat', icon: <FaBook />, label: 'Study Chat' },
    { path: '/quiz', icon: <FaBrain />, label: 'Quiz Me' },
    { path: '/flashcards', icon: <FaLayerGroup />, label: 'Flashcards' },
    { path: '/drive', icon: <FaGoogleDrive />, label: 'Cloud Drive' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Close profile menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setShowProfileMenu(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <nav className="navbar">
      <div className="navbar-left">
        {onSidebarToggle ? (
          <button 
            type="button"
            className="nav-control-btn sidebar-toggle-btn" 
            onClick={onSidebarToggle}
            title="Toggle Sidebar"
          >
            <FaBars />
          </button>
        ) : showBackButton && (
          <button 
            type="button"
            className="nav-control-btn back-button" 
            onClick={handleBackClick}
            title="Go Back"
          >
            <FaArrowLeft />
          </button>
        )}

        <div className="navbar-brand" onClick={handleLogoClick}>
          <span className="app-logo-badge">
            <FaGraduationCap />
          </span>
          <span className="navbar-title">AI Study Buddy</span>
        </div>

        <div className="nav-links">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-link-item ${location.pathname === item.path ? 'active' : ''}`}
              title={item.label}
            >
              <span className="nav-link-icon">{item.icon}</span>
              <span className="nav-link-label">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="navbar-right">
        <ThemeToggle />

        <div className="profile-container" ref={profileMenuRef}>
          <button 
            type="button"
            className="profile-btn" 
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            title="User Account"
          >
            <div className="profile-btn-avatar">
              {user?.username ? user.username.charAt(0).toUpperCase() : <FaUser />}
            </div>
            {user?.username && (
              <span className="profile-btn-name">{user.username}</span>
            )}
            <FaChevronDown className="profile-chevron" />
          </button>
          
          {showProfileMenu && (
            <div className="profile-dropdown">
              <div className="profile-dropdown-header">
                <div className="profile-dropdown-avatar">
                  {user?.username ? user.username.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="profile-dropdown-info">
                  <h4>{user?.username || 'Guest Student'}</h4>
                  <p>{user?.email || 'Logged in'}</p>
                </div>
              </div>

              <div className="profile-dropdown-items">
                <Link 
                  to="/drive" 
                  className="profile-dropdown-item"
                  onClick={() => setShowProfileMenu(false)}
                >
                  <FaGoogleDrive />
                  <span>Google Drive Sources</span>
                </Link>
                <Link 
                  to="/chat" 
                  className="profile-dropdown-item"
                  onClick={() => setShowProfileMenu(false)}
                >
                  <FaBook />
                  <span>Current Workspace</span>
                </Link>
                <div className="dropdown-divider" />
                <button 
                  type="button"
                  className="profile-dropdown-item logout" 
                  onClick={handleLogout}
                >
                  <FaSignOutAlt />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;