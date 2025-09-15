import React from 'react';
import '../styles/ThemeToggle.css';

const ThemeToggle = ({ theme, onToggle }) => {
  return (
    <div className="theme-toggle">
      <button
        className={`toggle-btn ${theme}`}
        onClick={onToggle}
        title={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
      >
        <div className="toggle-icon">
          {theme === 'dark' ? '🌙' : '☀️'}
        </div>
      </button>
    </div>
  );
};

export default ThemeToggle;