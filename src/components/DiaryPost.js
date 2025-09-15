import React, { useState, useRef } from 'react';
import '../styles/DiaryPost.css';

const DiaryPost = ({ selectedDate, onAddDiary, onClose }) => {
  const [content, setContent] = useState('');
  const [images, setImages] = useState([]);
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

  const handleImageChange = (e) => {
    const files = Array.from(e.target.files);
    const promises = files.map(file => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          resolve(e.target.result);
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(promises).then(newImages => {
      setImages(prevImages => [...prevImages, ...newImages].slice(0, 9));
      if (images.length === 0) {
        setCurrentImageIndex(0);
      }
    });
  };

  const removeImage = (index) => {
    const newImages = images.filter((_, i) => i !== index);
    setImages(newImages);
    if (currentImageIndex >= newImages.length && newImages.length > 0) {
      setCurrentImageIndex(newImages.length - 1);
    } else if (newImages.length === 0) {
      setCurrentImageIndex(0);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const nextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % images.length);
  };

  const prevImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (content.trim()) {
      onAddDiary(content.trim(), images[0] || null, images);
      setContent('');
      setImages([]);
      setCurrentImageIndex(0);
    }
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // 键盘事件处理
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (images.length > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prevImage();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          nextImage();
        }
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [images.length, onClose]);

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

    if (images.length > 1) {
      if (isLeftSwipe) {
        nextImage();
      } else if (isRightSwipe) {
        prevImage();
      }
    }
  };

  return (
    <div className="diary-post-backdrop" onClick={handleBackdropClick}>
      <div className="diary-post-modal">
        <div className="diary-post-header">
          <h3 className="diary-post-title">记录今日进展</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="diary-post-date">
          📅 {formatDate(selectedDate)}
        </div>

        <form onSubmit={handleSubmit} className="diary-post-form">
          <div className="content-section">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="分享今天的挑战完成情况、感想收获，或者任何想记录的内容..."
              className="diary-textarea"
              rows={8}
              required
            />
          </div>

          <div className="image-section">
            <div className="image-upload-area">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageChange}
                accept="image/*"
                multiple
                className="image-input"
                id="diary-image"
              />
              <label htmlFor="diary-image" className="image-upload-btn">
                📷 添加图片 ({images.length}/9)
              </label>
            </div>

            {images.length > 0 && (
              <div className="image-preview-container">
                <div className="image-preview">
                  <img 
                    src={images[currentImageIndex]} 
                    alt="预览"
                    onTouchStart={onTouchStart}
                    onTouchMove={onTouchMove}
                    onTouchEnd={onTouchEnd}
                  />

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="nav-btn prev-btn"
                        onClick={prevImage}
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="nav-btn next-btn"
                        onClick={nextImage}
                      >
                        ›
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="remove-image-btn"
                    onClick={() => removeImage(currentImageIndex)}
                    title="删除图片"
                  >
                    ×
                  </button>

                  {images.length > 1 && (
                    <div className="image-counter">
                      {currentImageIndex + 1} / {images.length}
                    </div>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="image-thumbnails">
                    {images.map((img, index) => (
                      <div
                        key={index}
                        className={`thumbnail ${index === currentImageIndex ? 'active' : ''}`}
                        onClick={() => setCurrentImageIndex(index)}
                      >
                        <img src={img} alt={`缩略图 ${index + 1}`} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="diary-post-actions">
            <button type="button" className="cancel-btn" onClick={onClose}>
              取消
            </button>
            <button
              type="submit"
              className="publish-btn"
              disabled={!content.trim()}
            >
              发表 📝
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DiaryPost;