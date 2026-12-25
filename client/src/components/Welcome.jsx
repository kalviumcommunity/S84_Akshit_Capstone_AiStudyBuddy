import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from './ThemeToggle';
import StarBackground from './StarBackground';
import { 
  FaArrowRight, 
  FaFileAlt, 
  FaYoutube, 
  FaBrain, 
  FaGoogleDrive, 
  FaGraduationCap,
  FaComments,
  FaBolt,
  FaPen
} from 'react-icons/fa';
import './Welcome.css';

function Welcome() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeCapability, setActiveCapability] = useState(0);

  const handleLogoClick = () => {
    navigate('/');
  };

  const capabilities = [
    {
      icon: <FaFileAlt />,
      label: 'PDF & Image OCR',
      detail: 'Upload PDFs or handwritten images — automatic OCR + vector chunking makes every page searchable.'
    },
    {
      icon: <FaComments />,
      label: 'Grounded RAG Chat',
      detail: 'Ask questions and get answers retrieved directly from your indexed study notes with semantic search.'
    },
    {
      icon: <FaBrain />,
      label: 'Quiz Generator',
      detail: 'Generate interactive multiple-choice quizzes with instant explanations on any topic or note.'
    },
    {
      icon: <FaYoutube />,
      label: 'YouTube Transcripts',
      detail: 'Save lecture links, extract full transcripts, and keep timestamped study notes in one place.'
    },
    {
      icon: <FaGoogleDrive />,
      label: 'Drive Folder Sync',
      detail: 'Connect Google Drive study folders for automatic hourly syncing into your knowledge base.'
    }
  ];

  const features = [
    {
      icon: <FaFileAlt />,
      title: 'Document & Lecture RAG',
      desc: 'Upload PDFs, notes, and research papers. Ask deep conceptual questions with verified source-grounded citations.',
      badge: 'Grounded AI'
    },
    {
      icon: <FaYoutube />,
      title: 'YouTube Lecture Intelligence',
      desc: 'Paste university lecture URLs to generate structured chapter notes, key takeaways, and indexed transcripts.',
      badge: 'Video & Audio'
    },
    {
      icon: <FaBrain />,
      title: 'Active Recall & Quizzes',
      desc: 'Instantly generate multi-choice quizzes, self-testing flashcards, and ELI5 analogies to lock in retention.',
      badge: 'Exam Prep'
    },
    {
      icon: <FaGoogleDrive />,
      title: 'Google Drive Cloud Sync',
      desc: 'Link course folders once to keep all course packs, assignments, and slides continuously synchronized.',
      badge: 'Drive Sync'
    }
  ];

  return (
    <div className="welcome-container">
      <StarBackground />
      
      {/* Navigation Header */}
      <header className="app-header welcome-header">
        <div className="app-logo" onClick={handleLogoClick}>
          <span className="app-logo-badge">
            <FaGraduationCap />
          </span>
          <span>AI Study Buddy</span>
        </div>

        <div className="auth-buttons">
          <ThemeToggle />
          {user ? (
            <button className="btn-primary" onClick={() => navigate('/chat')}>
              Go to Workspace <FaArrowRight />
            </button>
          ) : (
            <>
              <button 
                className="glowing-btn" 
                onClick={() => navigate('/auth?mode=login')}
              >
                Sign in
              </button>
              <button 
                className="btn-primary" 
                onClick={() => navigate('/auth?mode=signup')}
              >
                Sign up free
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Flow */}
      <main className="welcome-main">
        {/* Hero Section with Signature Pencil & Paper Card */}
        <section className="hero-section">
          
          <div className="paper-hero-card">
            {/* Product Eyebrow Badge */}
            <div className="hero-eyebrow-wrapper">
              <div className="hero-eyebrow-badge">
                <FaBolt className="eyebrow-icon" />
                <span>RAG-Powered Study Workspace</span>
              </div>
            </div>

            {/* Main Headline */}
            <h1 className="hero-title">
              Learn Smarter.<br />
              Retain Everything.
            </h1>

            {/* Subtitle */}
            <p className="hero-description">
              Transform dense PDFs, complex textbooks, and hours of video lectures into 
              instant executive summaries, instant, interactive quizzes, and accurate grounded answers.
            </p>

            {/* CTAs */}
            <div className="hero-cta-group">
              <button 
                className="btn-primary hero-btn-main" 
                onClick={() => navigate(user ? '/chat' : '/auth?mode=signup')}
              >
                <span>Get Started Free</span>
              </button>

              <button 
                className="btn-secondary hero-btn-sub" 
                onClick={() => navigate(user ? '/chat' : '/auth?mode=login')}
              >
                <span>Open Study Chat</span>
              </button>
            </div>

            {/* Minimalist Footnote Feature List */}
            <div className="hero-minimal-features">
              <span>Plain minimal citations</span>
              <span className="bullet-sep">·</span>
              <span>Vector RAG Search</span>
              <span className="bullet-sep">·</span>
              <span>Day & Night Optimized</span>
            </div>
          </div>

          {/* Interactive Feature Capability Strip */}
          <div className="capability-showcase">
            <div className="capability-strip" role="tablist" aria-label="Core study capabilities">
              {capabilities.map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  role="tab"
                  aria-selected={activeCapability === idx}
                  className={`capability-pill ${activeCapability === idx ? 'active' : ''}`}
                  onClick={() => setActiveCapability(idx)}
                >
                  <span className="capability-pill-icon">{item.icon}</span>
                  <span className="capability-pill-label">{item.label}</span>
                </button>
              ))}
            </div>
            <p className="capability-detail">
              {capabilities[activeCapability].detail}
            </p>
          </div>
        </section>

        {/* Feature Cards Grid */}
        <section className="features-section">
          <div className="section-header">
            <div className="section-pre-title">
              <FaPen className="pre-icon" />
              <span>ACADEMIC TOOLKIT</span>
            </div>
            <h2 className="section-title">Built for Serious Study & High Recall</h2>
            <p className="section-subtitle">
              Every tool is engineered to reduce cognitive fatigue, accelerate comprehension, and maximize exam readiness.
            </p>
          </div>

          <div className="features-grid">
            {features.map((feat, idx) => (
              <div key={idx} className="feature-card">
                <div className="feature-card-header">
                  <div className="feature-icon-wrapper">
                    {feat.icon}
                  </div>
                  <span className="feature-badge">{feat.badge}</span>
                </div>
                <h3 className="feature-title">{feat.title}</h3>
                <p className="feature-desc">{feat.desc}</p>
              </div>
            ))}
          </div>

          {/* Interactive Feature Capability Strip */}
          <div className="capability-showcase">
            <div className="capability-strip" role="tablist" aria-label="Core study capabilities">
              {capabilities.map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  role="tab"
                  aria-selected={activeCapability === idx}
                  className={`capability-pill ${activeCapability === idx ? 'active' : ''}`}
                  onClick={() => setActiveCapability(idx)}
                >
                  <span className="capability-pill-icon">{item.icon}</span>
                  <span className="capability-pill-label">{item.label}</span>
                </button>
              ))}
            </div>
            <p className="capability-detail">
              {capabilities[activeCapability].detail}
            </p>
          </div>
        </section>

        {/* Interactive Notebook Preview Section */}
        <section className="preview-section">
          <div className="preview-card">
            <div className="preview-header">
              <div className="preview-dots">
                <span className="dot paper-dot"></span>
                <span className="dot paper-dot"></span>
                <span className="dot paper-dot"></span>
              </div>
              <div className="preview-title-bar">
                <span>📓 Active Study Session • Molecular Biology 201 — Cellular Respiration</span>
              </div>
            </div>
            <div className="preview-body">
              <div className="preview-message user">
                <div className="preview-avatar user-av">You</div>
                <div className="preview-bubble user-bub">
                  Generate 3 active-recall quiz questions directly from page 14 of my uploaded lecture notes.
                </div>
              </div>
              <div className="preview-message ai">
                <div className="preview-avatar ai-av">Buddy</div>
                <div className="preview-bubble ai-bub">
                  <p><strong>3 Active-Recall Questions (Glycolysis & The Krebs Cycle):</strong></p>
                  <ol>
                    <li>What is the net ATP yield produced per glucose molecule during cytoplasmic glycolysis?</li>
                    <li>Which enzyme complex oxidizes pyruvate into acetyl-CoA prior to matrix entry?</li>
                    <li>What molecule acts as the terminal electron acceptor in the electron transport chain?</li>
                  </ol>
                  <div className="preview-tags">
                    <span className="preview-tag">🧠 Practice Quiz Ready</span>
                    <span className="preview-tag">📄 Source: Bio_Lec4.pdf (p.14)</span>
                    <span className="preview-tag">⚡ Vector RAG Grounded</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Feature Capability Strip */}
          <div className="capability-showcase">
            <div className="capability-strip" role="tablist" aria-label="Core study capabilities">
              {capabilities.map((item, idx) => (
                <button
                  key={item.label}
                  type="button"
                  role="tab"
                  aria-selected={activeCapability === idx}
                  className={`capability-pill ${activeCapability === idx ? 'active' : ''}`}
                  onClick={() => setActiveCapability(idx)}
                >
                  <span className="capability-pill-icon">{item.icon}</span>
                  <span className="capability-pill-label">{item.label}</span>
                </button>
              ))}
            </div>
            <p className="capability-detail">
              {capabilities[activeCapability].detail}
            </p>
          </div>
        </section>

        {/* Footer */}
        <footer className="welcome-footer">
          <div className="footer-content">
            <div className="footer-brand">
              <span className="app-logo-badge small">
                <FaGraduationCap />
              </span>
              <span>AI Study Buddy</span>
            </div>
            <p className="footer-tagline">
              Pencil & Paper aesthetic with grounded AI intelligence for exams, research, and mastery.
            </p>
            <p className="footer-copyright">
              © {new Date().getFullYear()} AI Study Buddy. Designed for focused, peaceful learning.
            </p>
          </div>
        </footer>
      </main>
    </div>
  );
}

export default Welcome;