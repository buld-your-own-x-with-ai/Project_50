import React, { useState, useEffect, useRef } from 'react';
import '../styles/MediaDisplay.css';

const MediaDisplay = ({ selectedDate, diaries, backgroundImage, userImages, onAddUserImage, onRemoveUserImage }) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const fileInputRef = useRef(null);
  const [touchStart, setTouchStart] = useState(null);
  const [touchEnd, setTouchEnd] = useState(null);

  const formatDate = (date) => {
    const options = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    };
    return new Date(date).toLocaleDateString('zh-CN', options);
  };

  // 获取选中日期的日记
  const selectedDateStr = selectedDate.toDateString();
  const selectedDateDiaries = diaries.filter(diary => diary.date === selectedDateStr);

  // 获取最近的带图片的日记
  const recentDiariesWithImages = diaries
    .filter(diary => diary.image)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);

  // 预设装饰性图片（使用正确的相对路径）
  const decorativeImages = [
    {
      id: 'newyear',
      name: '新年装饰',
      url: '/Images/640.jpeg',
      description: '新年快乐！开启50天重启人生之旅'
    },
    {
      id: 'minimal',
      name: '简约风格',
      url: '/Images/640.webp',
      description: '简约而不简单的生活态度'
    }
  ];

  // 当前显示的图片列表
  const displayImages = selectedDateDiaries.length > 0 && (selectedDateDiaries[0].image || selectedDateDiaries[0].userImages?.length > 0)
    ? selectedDateDiaries.flatMap(diary => {
        const images = [];
        if (diary.image) {
          images.push({
            id: `${diary.id}-main`,
            name: '今日记录',
            url: diary.image,
            description: diary.content.substring(0, 50) + '...',
            date: diary.date
          });
        }
        if (diary.userImages && diary.userImages.length > 0) {
          diary.userImages.forEach((img, index) => {
            images.push({
              id: `${diary.id}-${index}`,
              name: '今日记录',
              url: img,
              description: diary.content.substring(0, 50) + '...',
              date: diary.date
            });
          });
        }
        return images;
      })
    : userImages.length > 0
    ? userImages.map(img => ({
        id: img.id,
        name: img.name,
        url: img.url,
        description: '我的收藏',
        date: img.addedAt
      }))
    : recentDiariesWithImages.length > 0
    ? recentDiariesWithImages.flatMap(diary => {
        const images = [];
        if (diary.image) {
          images.push({
            id: diary.id,
            name: '回忆时光',
            url: diary.image,
            description: diary.content.substring(0, 50) + '...',
            date: diary.date
          });
        }
        if (diary.userImages && diary.userImages.length > 0) {
          diary.userImages.forEach((img, index) => {
            images.push({
              id: `${diary.id}-${index}`,
              name: '回忆时光',
              url: img,
              description: diary.content.substring(0, 50) + '...',
              date: diary.date
            });
          });
        }
        return images;
      })
    : decorativeImages;

  // 自动轮播
  useEffect(() => {
    if (displayImages.length > 1) {
      const timer = setInterval(() => {
        setCurrentImageIndex((prevIndex) =>
          prevIndex === displayImages.length - 1 ? 0 : prevIndex + 1
        );
      }, 5000);

      return () => clearInterval(timer);
    }
  }, [displayImages.length]);

  // 重置索引当图片列表改变时
  useEffect(() => {
    setCurrentImageIndex(0);
  }, [displayImages]);

  // 键盘事件处理
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (displayImages.length > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prevImage();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          nextImage();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [displayImages.length]);

  const currentImage = displayImages[currentImageIndex];

  const nextImage = () => {
    if (displayImages.length <= 1) return;
    setCurrentImageIndex((prevIndex) => {
      const newIndex = prevIndex === displayImages.length - 1 ? 0 : prevIndex + 1;
      console.log('Next image:', prevIndex, '->', newIndex);
      return newIndex;
    });
  };

  const prevImage = () => {
    if (displayImages.length <= 1) return;
    setCurrentImageIndex((prevIndex) => {
      const newIndex = prevIndex === 0 ? displayImages.length - 1 : prevIndex - 1;
      console.log('Prev image:', prevIndex, '->', newIndex);
      return newIndex;
    });
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file && userImages.length < 9) {
      const reader = new FileReader();
      reader.onload = (e) => {
        onAddUserImage(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveUserImage = (imageId) => {
    onRemoveUserImage(imageId);
  };

  // 触摸事件处理
  const minSwipeDistance = 50;

  const onTouchStart = (e) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const onTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;

    if (displayImages.length > 1) {
      if (isLeftSwipe) {
        nextImage();
      } else if (isRightSwipe) {
        prevImage();
      }
    }
    
    // 重置触摸状态
    setTouchStart(null);
    setTouchEnd(null);
  };

  return (
    <div className="media-display">
      <div className="media-header">
        <h3 className="media-title">精彩瞬间</h3>
        <div className="media-date">
          {formatDate(selectedDate)}
        </div>
      </div>

      <div className="image-showcase">
        {currentImage && (
          <div className="image-container">
            <img
              src={currentImage.url}
              alt={currentImage.name}
              className="showcase-image"
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onTouchEnd}
              onError={(e) => {
                console.log('图片加载失败:', currentImage.url);
                e.target.style.display = 'none';
              }}
            />

            {/* 导航按钮 */}
            {displayImages.length > 1 && (
              <>
                <button 
                  className="nav-btn prev-btn" 
                  onClick={prevImage}
                  aria-label="上一张图片"
                >
                  ‹
                </button>
                <button 
                  className="nav-btn next-btn" 
                  onClick={nextImage}
                  aria-label="下一张图片"
                >
                  ›
                </button>
              </>
            )}

            {/* 图片信息覆盖层 */}
            <div className="image-overlay">
              <div className="image-info">
                <h4 className="image-name">{currentImage.name}</h4>
                <p className="image-description">{currentImage.description}</p>
                {currentImage.date && (
                  <span className="image-date">
                    {typeof currentImage.date === 'string'
                      ? formatDate(currentImage.date)
                      : new Date(currentImage.date).toLocaleDateString('zh-CN')
                    }
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 指示器 */}
      {displayImages.length > 1 && (
        <div className="image-indicators">
          {displayImages.map((_, index) => (
            <button
              key={index}
              className={`indicator ${index === currentImageIndex ? 'active' : ''}`}
              onClick={() => setCurrentImageIndex(index)}
            />
          ))}
        </div>
      )}

      {/* 用户图片管理 */}
      <div className="user-images-section">
        <div className="section-header">
          <h4 className="section-title">我的图片收藏</h4>
          <span className="image-count">{userImages.length}/9</span>
        </div>

        {/* 添加图片 */}
        {userImages.length < 9 && (
          <div className="add-image-area">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageUpload}
              accept="image/*"
              className="hidden-input"
              id="user-image-upload"
            />
            <label htmlFor="user-image-upload" className="add-image-btn">
              + 添加图片
            </label>
          </div>
        )}

        {/* 用户图片网格 */}
        {userImages.length > 0 && (
          <div className="user-images-grid">
            {userImages.map((image) => (
              <div key={image.id} className="user-image-item">
                <img
                  src={image.url}
                  alt={image.name}
                  className="user-image-thumb"
                  onClick={() => setCurrentImageIndex(
                    displayImages.findIndex(img => img.id === image.id)
                  )}
                />
                <button
                  className="remove-image-btn"
                  onClick={() => handleRemoveUserImage(image.id)}
                  title="删除图片"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 统计信息 */}
      <div className="media-stats">
        <div className="stat-item">
          <span className="stat-icon">📊</span>
          <div className="stat-info">
            <span className="stat-value">{diaries.length}</span>
            <span className="stat-label">总日记</span>
          </div>
        </div>
        <div className="stat-item">
          <span className="stat-icon">📷</span>
          <div className="stat-info">
            <span className="stat-value">{diaries.filter(d => d.image || (d.userImages && d.userImages.length > 0)).length}</span>
            <span className="stat-label">带图记录</span>
          </div>
        </div>
        <div className="stat-item">
          <span className="stat-icon">🖼️</span>
          <div className="stat-info">
            <span className="stat-value">{userImages.length}</span>
            <span className="stat-label">我的收藏</span>
          </div>
        </div>
      </div>

      {/* 快捷操作 */}
      <div className="media-actions">
        <div className="action-hint">
          {selectedDateDiaries.length === 0 ? (
            <span>点击📝记录今日精彩时刻</span>
          ) : (
            <span>今日已记录 {selectedDateDiaries.length} 篇</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MediaDisplay;