import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
  FaTimes, 
  FaPlus, 
  FaChevronRight, 
  FaComments, 
  FaGoogleDrive, 
  FaFileAlt, 
  FaYoutube, 
  FaBrain,
  FaLayerGroup,
  FaGraduationCap,
  FaShieldAlt
} from 'react-icons/fa';
import './Sidebar.css';

function Sidebar({ isOpen, onToggle, onNewChat }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [expandedSections, setExpandedSections] = useState({
    myStuff: true,
    chats: true
  });

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleNewChat = () => {
    if (onNewChat) onNewChat();
    if (window.innerWidth <= 768) {
      onToggle();
    }
  };

  return (
    <>
      {/* Mobile Drawer Overlay */}
      {isOpen && <div className="sidebar-overlay" onClick={onToggle} />}
      
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        {/* Header */}
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="app-logo-badge small">
              <FaGraduationCap />
            </span>
            <span className="sidebar-brand-title">Study Companion</span>
          </div>
          <button 
            type="button" 
            className="sidebar-close-btn" 
            onClick={onToggle}
            title="Close Drawer"
          >
            <FaTimes />
          </button>
        </div>

        {/* New Chat Primary Action */}
        <div className="sidebar-section action-section">
          <button 
            type="button" 
            className="sidebar-new-chat-btn" 
            onClick={handleNewChat}
          >
            <FaPlus className="new-chat-icon" />
            <span>New Study Session</span>
            <span className="shortcut-badge">Alt+N</span>
          </button>
        </div>

        {/* Scrollable Navigation Body */}
        <div className="sidebar-scrollable-body">
          {/* Knowledge Sources Section */}
          <div className="sidebar-section">
            <button 
              type="button"
              className="sidebar-section-header-btn"
              onClick={() => toggleSection('myStuff')}
            >
              <span className="section-title-text">KNOWLEDGE SOURCES</span>
              <FaChevronRight className={`expand-chevron ${expandedSections.myStuff ? 'expanded' : ''}`} />
            </button>
            
            {expandedSections.myStuff && (
              <div className="sidebar-items-group">
                <button 
                  type="button"
                  className={`sidebar-nav-item ${location.pathname === '/drive' ? 'active' : ''}`}
                  onClick={() => {
                    navigate('/drive');
                    if (window.innerWidth <= 768) onToggle();
                  }}
                >
                  <span className="item-icon drive-icon"><FaGoogleDrive /></span>
                  <span className="item-label">Google Drive Cloud</span>
                  <span className="item-tag">Sync</span>
                </button>

                <button 
                  type="button"
                  className="sidebar-nav-item"
                  onClick={() => {
                    navigate('/chat');
                    if (window.innerWidth <= 768) onToggle();
                  }}
                >
                  <span className="item-icon file-icon"><FaFileAlt /></span>
                  <span className="item-label">Document RAG Notes</span>
                </button>

                <button 
                  type="button"
                  className={`sidebar-nav-item ${location.pathname === '/quiz' ? 'active' : ''}`}
                  onClick={() => {
                    navigate('/quiz');
                    if (window.innerWidth <= 768) onToggle();
                  }}
                >
                  <span className="item-icon quiz-icon" style={{ color: 'var(--brand-primary)' }}><FaBrain /></span>
                  <span className="item-label">Quiz & Active Recall</span>
                  <span className="item-tag" style={{ background: 'var(--brand-gradient)', color: 'var(--text-inverted)' }}>New</span>
                </button>

                <button 
                  type="button"
                  className={`sidebar-nav-item ${location.pathname === '/flashcards' ? 'active' : ''}`}
                  onClick={() => {
                    navigate('/flashcards');
                    if (window.innerWidth <= 768) onToggle();
                  }}
                >
                  <span className="item-icon" style={{ color: 'var(--brand-primary)' }}><FaLayerGroup /></span>
                  <span className="item-label">Virtual Flashcards</span>
                  <span className="item-tag" style={{ background: 'var(--brand-gradient)', color: 'var(--text-inverted)' }}>Deck</span>
                </button>
              </div>
            )}
          </div>

          {/* Chat History Section */}
          <div className="sidebar-section">
            <button 
              type="button"
              className="sidebar-section-header-btn"
              onClick={() => toggleSection('chats')}
            >
              <span className="section-title-text">ACTIVE WORKSPACE</span>
              <FaChevronRight className={`expand-chevron ${expandedSections.chats ? 'expanded' : ''}`} />
            </button>
            
            {expandedSections.chats && (
              <div className="sidebar-items-group">
                <button 
                  type="button" 
                  className="sidebar-nav-item active-session-item"
                  onClick={() => {
                    navigate('/chat');
                    if (window.innerWidth <= 768) onToggle();
                  }}
                >
                  <span className="active-dot-indicator" />
                  <span className="item-icon chat-icon"><FaComments /></span>
                  <div className="item-meta">
                    <span className="item-title">Current Study Session</span>
                    <span className="item-subtitle">Live RAG Active</span>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Status / Features Badge */}
        <div className="sidebar-footer">
          <div className="sidebar-status-card">
            <div className="status-card-header">
              <span className="status-badge-live">● Vector Engine Live</span>
            </div>
            <p className="status-card-desc">Grounded semantic search & local index ready.</p>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;