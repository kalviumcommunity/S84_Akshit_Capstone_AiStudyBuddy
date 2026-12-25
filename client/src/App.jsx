import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LoadingProvider } from './context/LoadingContext';
import { ThemeProvider } from './context/ThemeContext';
import Auth from './components/Auth';
import ProtectedRoute from './components/ProtectedRoute';
import Welcome from './components/Welcome';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Chat from './components/Chat';
import DriveManager from './components/DriveManager';
import Quiz from './components/Quiz';
import Flashcards from './components/Flashcards';
import LoadingScreen from './components/LoadingScreen';
import './App.css';

// Component for the dashboard layout
function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleNewChat = () => {
    // Reset chat session storage for fresh session
    try {
      Object.keys(sessionStorage).forEach(key => {
        if (key.startsWith('studybuddy_')) {
          sessionStorage.removeItem(key);
        }
      });
    } catch (e) {
      console.warn('Error clearing session:', e);
    }
    window.location.reload();
  };

  // Close sidebar with Escape key
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [sidebarOpen]);

  return (
    <div className="app-root">
      <Navbar onSidebarToggle={toggleSidebar} showBackButton={false} />
      <Sidebar 
        isOpen={sidebarOpen} 
        onToggle={toggleSidebar}
        onNewChat={handleNewChat}
      />
      <div className={`dashboard-layout ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <main className="dashboard-main">
          <Chat />
        </main>
      </div>
    </div>
  );
}

// Component for other pages that need back button and full scrolling
function StandardLayout({ children }) {
  return (
    <div className="app-root">
      <Navbar showBackButton={true} />
      <div className="dashboard-layout standard-page-layout">
        <main className="dashboard-main standard-page-main">
          {children}
        </main>
      </div>
    </div>
  );
}

function AppContent() {
  const [isFrontendLoading, setIsFrontendLoading] = useState(true);

  useEffect(() => {
    // Fast graceful startup transition
    const timer = setTimeout(() => {
      setIsFrontendLoading(false);
    }, 600); // Snappy, elegant initial load

    return () => clearTimeout(timer);
  }, []);

  if (isFrontendLoading) {
    return <LoadingScreen message="Starting AI Study Buddy..." />;
  }

  return (
    <Routes>
      {/* Welcome page */}
      <Route path="/" element={<Welcome />} />
      {/* Public routes - unified auth page */}
      <Route path="/login" element={<Auth />} />
      <Route path="/register" element={<Auth />} />
      <Route path="/auth" element={<Auth />} />
      {/* Protected dashboard routes */}
      <Route
        path="/chat"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/study"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      />
      <Route
        path="/drive"
        element={
          <ProtectedRoute>
            <StandardLayout>
              <DriveManager />
            </StandardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/quiz"
        element={
          <ProtectedRoute>
            <StandardLayout>
              <Quiz />
            </StandardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/flashcards"
        element={
          <ProtectedRoute>
            <StandardLayout>
              <Flashcards />
            </StandardLayout>
          </ProtectedRoute>
        }
      />
      {/* Catch all other protected routes */}
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

function App() {
  return (
    <ThemeProvider>
      <LoadingProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </LoadingProvider>
    </ThemeProvider>
  );
}

export default App;
