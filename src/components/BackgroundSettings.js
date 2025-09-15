import React, { useState, useRef } from 'react';
import '../styles/BackgroundSettings.css';

const BackgroundSettings = ({ currentBackground, onSetBackground, onClose }) => {
  const [previewImage, setPreviewImage] = useState(currentBackground);
  const fileInputRef = useRef(null);

  // 预设背景图片
  const presetBackgrounds = [
    {
      id: 'default',
      name: '默认渐变',
      url: ''
    },
    {
      id: 'nature1',
      name: '自然风光',
      url: './Images/640.jpeg'
    },
    {
      id: 'nature2',
      name: '简约风格',
      url: './Images/640.webp'
    }
  ];

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageData = e.target.result;
        setPreviewImage(imageData);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePresetSelect = (url) => {
    setPreviewImage(url);
  };

  const handleApply = () => {
    onSetBackground(previewImage);
    onClose();
  };

  const handleBackdropClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="background-settings-backdrop" onClick={handleBackdropClick}>
      <div className="background-settings-modal">
        <div className="background-settings-header">
          <h3 className="background-settings-title">更换背景</h3>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="background-settings-content">
          {/* 预览区域 */}
          <div className="background-preview">
            <div
              className="preview-container"
              style={{
                backgroundImage: previewImage ? `url(${previewImage})` : 'none',
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
            >
              <div className="preview-overlay">
                <span className="preview-text">背景预览</span>
              </div>
            </div>
          </div>

          {/* 背景选项 */}
          <div className="background-options">
            {/* 预设背景 */}
            <div className="option-section">
              <h4 className="option-title">预设背景</h4>
              <div className="preset-grid">
                {presetBackgrounds.map((preset) => (
                  <div
                    key={preset.id}
                    className={`preset-item ${previewImage === preset.url ? 'selected' : ''}`}
                    onClick={() => handlePresetSelect(preset.url)}
                  >
                    <div
                      className="preset-preview"
                      style={{
                        backgroundImage: preset.url ? `url(${preset.url})` : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                      }}
                    >
                      {!preset.url && (
                        <div className="preset-gradient-text">渐变</div>
                      )}
                    </div>
                    <span className="preset-name">{preset.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 自定义上传 */}
            <div className="option-section">
              <h4 className="option-title">自定义背景</h4>
              <div className="upload-section">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  accept="image/*"
                  className="file-input"
                  id="background-upload"
                />
                <label htmlFor="background-upload" className="upload-btn">
                  📁 选择图片
                </label>
                <p className="upload-hint">
                  支持 JPG、PNG、WebP 格式，建议使用高分辨率图片
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="background-settings-actions">
          <button className="cancel-btn" onClick={onClose}>
            取消
          </button>
          <button className="apply-btn" onClick={handleApply}>
            应用背景
          </button>
        </div>
      </div>
    </div>
  );
};

export default BackgroundSettings;