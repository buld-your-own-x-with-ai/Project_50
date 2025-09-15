import React, { useState } from 'react';
import '../styles/DiaryHistory.css';

const DiaryHistory = ({ diaries, onClose }) => {
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' for newest first, 'asc' for oldest first

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    const options = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    };
    return date.toLocaleDateString('zh-CN', options);
  };

  const formatTime = (isoString) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const sortedDiaries = [...diaries].sort((a, b) => {
    const dateA = new Date(a.createdAt);
    const dateB = new Date(b.createdAt);
    return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
  });

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const DiaryItem = ({ diary }) => (
    <div className="diary-item">
      <div className="diary-item-header">
        <div className="diary-date-info">
          <span className="diary-date">{formatDate(diary.date)}</span>
          <span className="diary-time">{formatTime(diary.createdAt)}</span>
        </div>
      </div>

      <div className="diary-content">
        <p className="diary-text">{diary.content}</p>
        {diary.image && (
          <div className="diary-image-container">
            <img
              src={diary.image}
              alt="日记图片"
              className="diary-image"
            />
          </div>
        )}
      </div>

      <div className="diary-item-footer">
        <span className="diary-emoji">💭</span>
        <span className="diary-meta">生活记录</span>
      </div>
    </div>
  );

  return (
    <div className="diary-history-backdrop" onClick={handleBackdropClick}>
      <div className="diary-history-modal">
        <div className="diary-history-header">
          <h3 className="diary-history-title">我的日记本</h3>
          <div className="diary-controls">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="sort-select"
            >
              <option value="desc">最新优先</option>
              <option value="asc">最早优先</option>
            </select>
            <button className="close-btn" onClick={onClose}>×</button>
          </div>
        </div>

        <div className="diary-history-content">
          {sortedDiaries.length > 0 ? (
            <>
              <div className="diary-stats">
                <span className="stat">📖 共 {diaries.length} 篇日记</span>
                <span className="stat">
                  🗓️ 记录了 {new Set(diaries.map(d => d.date)).size} 天
                </span>
              </div>

              <div className="diary-timeline">
                {sortedDiaries.map((diary) => (
                  <DiaryItem key={diary.id} diary={diary} />
                ))}
              </div>
            </>
          ) : (
            <div className="no-diaries">
              <div className="no-diaries-icon">📝</div>
              <h4>还没有日记</h4>
              <p>开始记录你的50天重启人生之旅吧！</p>
            </div>
          )}
        </div>

        {diaries.length > 0 && (
          <div className="diary-history-footer">
            <p className="footer-text">
              🌟 坚持记录，见证成长的每一天
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DiaryHistory;