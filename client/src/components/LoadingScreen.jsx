import React from 'react';
import { FaGraduationCap } from 'react-icons/fa';
import './LoadingScreen.css';

function LoadingScreen({ message = 'Preparing your AI study workspace...' }) {
  return (
    <div className="modern-loading-screen">
      <div className="loading-card">
        <div className="loading-logo-ring">
          <div className="loading-icon-wrapper">
            <FaGraduationCap className="loading-cap-icon" />
          </div>
          <div className="loading-pulse-ring ring-1" />
          <div className="loading-pulse-ring ring-2" />
        </div>

        <h2 className="loading-app-title">AI Study Buddy</h2>
        <p className="loading-status-message">{message}</p>
        
        <div className="loading-progress-bar">
          <div className="loading-progress-fill" />
        </div>
      </div>
    </div>
  );
}

export default LoadingScreen;