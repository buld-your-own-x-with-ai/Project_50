import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import Calendar from './components/Calendar';
import TodoList from './components/TodoList';
import ThemeToggle from './components/ThemeToggle';
import DiaryPost from './components/DiaryPost';
import DiaryHistory from './components/DiaryHistory';
import BackgroundSettings from './components/BackgroundSettings';
import WallpaperSettings from './components/WallpaperSettings';
import MediaDisplay from './components/MediaDisplay';
import './styles/App.css';

// 预置的50天重启人生挑战项目
const DEFAULT_CHALLENGES = [
  {
    id: 'challenge-1',
    text: '早 8 点前起床',
    description: '挑战期间每日需在 8 点前起床，同时保证每晚至少 6 小时睡眠，维持规律作息；哈佛相关研究显示，天生早起人群患抑郁症概率降低 23%。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  },
  {
    id: 'challenge-2',
    text: '1 小时无干扰晨间流程',
    description: '清晨预留 1 小时专属时间，避免外界干扰，可进行冥想、喝咖啡 / 茶、阅读、陪伴家人宠物、写日记、喝水等活动；建议用保温壶或 reusable 水杯提醒自己补水。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  },
  {
    id: 'challenge-3',
    text: '每日运动 1 小时',
    description: '无特定运动形式限制，健身房锻炼、居家运动（如普拉提、瑜伽）、游泳、跳舞、体育运动等均可，核心是坚持每日 1 小时体育活动，运动可缓解焦虑、改善抑郁情绪并释放内啡肽。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  },
  {
    id: 'challenge-4',
    text: '每天阅读 10 页内容',
    description: '阅读内容不限（书籍、文章、博客等），关键保持连贯性；阅读能改善记忆力、专注力并缓解压力，推荐《人性的弱点》《高效能人士的七个习惯》等激励类书籍。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  },
  {
    id: 'challenge-5',
    text: '1 小时新技能培养',
    description: '每日投入 1 小时学习新技能，需选择自身感兴趣的领域（如绘画、演奏乐器、新语言等），而非 "应该学" 的内容，以热情驱动坚持，长期可收获技能提升与成就感。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  },
  {
    id: 'challenge-6',
    text: '遵循健康饮食',
    description: '注重饮食健康，避免高精制糖饮食（研究表明其与大脑功能受损、抑郁症相关），通过合理饮食维持整体健康与良好情绪状态。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  },
  {
    id: 'challenge-7',
    text: '日记记录每日进展',
    description: '用日记梳理每日挑战情况，既有助于整理思路、自我监督，也能通过回顾进展激发持续动力，同时留存成就以便日后复盘。',
    type: 'challenge',
    category: '50天重启人生',
    completed: false,
    isDefault: true
  }
];

function App() {
  const [theme, setTheme] = useState('dark');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [todos, setTodos] = useState([]);
  const [diaries, setDiaries] = useState([]);
  const [backgroundImage, setBackgroundImage] = useState('');
  const [userImages, setUserImages] = useState([]); // 用户添加的图片（最多9张）
  const [showDiaryPost, setShowDiaryPost] = useState(false);
  const [showDiaryHistory, setShowDiaryHistory] = useState(false);
  const [showBackgroundSettings, setShowBackgroundSettings] = useState(false);
  const [showWallpaperSettings, setShowWallpaperSettings] = useState(false);

  // 从localStorage加载数据
  useEffect(() => {
    const savedTheme = localStorage.getItem('calendar-theme');
    const savedTodos = localStorage.getItem('calendar-todos');
    const savedDiaries = localStorage.getItem('calendar-diaries');
    const savedBackground = localStorage.getItem('calendar-background');
    const savedUserImages = localStorage.getItem('calendar-user-images');

    if (savedTheme) {
      setTheme(savedTheme);
    }

    if (savedTodos) {
      const loadedTodos = JSON.parse(savedTodos);
      // 如果没有默认挑战项目，添加它们
      const hasDefaultChallenges = loadedTodos.some(todo => todo.isDefault);
      if (!hasDefaultChallenges) {
        setTodos([...loadedTodos, ...DEFAULT_CHALLENGES]);
      } else {
        setTodos(loadedTodos);
      }
    } else {
      // 首次使用，添加默认挑战项目
      setTodos(DEFAULT_CHALLENGES);
    }

    if (savedDiaries) {
      setDiaries(JSON.parse(savedDiaries));
    }

    if (savedBackground) {
      setBackgroundImage(savedBackground);
    }

    if (savedUserImages) {
      setUserImages(JSON.parse(savedUserImages));
    }
  }, []);

  // 保存主题到localStorage
  useEffect(() => {
    localStorage.setItem('calendar-theme', theme);
    document.body.className = theme;
  }, [theme]);

  // 保存待办事项到localStorage
  useEffect(() => {
    localStorage.setItem('calendar-todos', JSON.stringify(todos));
  }, [todos]);

  // 保存日记到localStorage
  useEffect(() => {
    localStorage.setItem('calendar-diaries', JSON.stringify(diaries));
  }, [diaries]);

  // 保存用户图片到localStorage
  useEffect(() => {
    localStorage.setItem('calendar-user-images', JSON.stringify(userImages));
  }, [userImages]);

  // 保存背景图片到localStorage
  useEffect(() => {
    localStorage.setItem('calendar-background', backgroundImage);
    if (backgroundImage) {
      document.body.style.backgroundImage = `url(${backgroundImage})`;
      document.body.style.backgroundSize = 'cover';
      document.body.style.backgroundPosition = 'center';
      document.body.style.backgroundAttachment = 'fixed';
    } else {
      document.body.style.backgroundImage = '';
    }
  }, [backgroundImage]);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  const addTodo = (text, date, description = '', type = 'todo') => {
    const newTodo = {
      id: Date.now(),
      text,
      description,
      type,
      category: '自定义',
      completed: false,
      date: date || selectedDate.toDateString(),
      createdAt: new Date().toISOString(),
      isDefault: false
    };
    setTodos([...todos, newTodo]);
  };

  const toggleTodo = (id) => {
    setTodos(todos.map(todo =>
      todo.id === id ? { ...todo, completed: !todo.completed } : todo
    ));
  };

  const deleteTodo = (id) => {
    setTodos(todos.filter(todo => todo.id !== id));
  };

  const addDiary = (content, image = null, userSelectedImages = []) => {
    const newDiary = {
      id: Date.now(),
      content,
      image,
      userImages: userSelectedImages, // 添加用户选择的图片
      date: selectedDate.toDateString(),
      createdAt: new Date().toISOString()
    };
    setDiaries([...diaries, newDiary]);
    setShowDiaryPost(false);
  };

  const addUserImage = (imageData) => {
    if (userImages.length < 9) {
      const newUserImage = {
        id: Date.now(),
        url: imageData,
        name: `图片 ${userImages.length + 1}`,
        addedAt: new Date().toISOString()
      };
      setUserImages([...userImages, newUserImage]);
    }
  };

  const removeUserImage = (imageId) => {
    setUserImages(userImages.filter(img => img.id !== imageId));
  };

  const onDateClick = (date) => {
    setSelectedDate(date);
  };

  return (
    <div className={`app ${theme}`}>
      <ThemeToggle theme={theme} onToggle={toggleTheme} />

      {/* 功能按钮组 */}
      <div className="function-buttons">
        <button
          className="function-btn diary-btn"
          onClick={() => setShowDiaryPost(true)}
          title="写日记"
        >
          📝
        </button>
        <button
          className="function-btn history-btn"
          onClick={() => setShowDiaryHistory(true)}
          title="查看日记历史"
        >
          📖
        </button>
        <button
          className="function-btn background-btn"
          onClick={() => setShowBackgroundSettings(true)}
          title="更换背景"
        >
          🖼️
        </button>
        <button
          className="function-btn wallpaper-btn"
          onClick={() => setShowWallpaperSettings(true)}
          title="壁纸模式设置"
        >
          ⚙️
        </button>
      </div>

      <div className="app-content">
        <div className="calendar-section">
          <Calendar
            selectedDate={selectedDate}
            onDateClick={onDateClick}
            todos={todos}
            diaries={diaries}
          />
        </div>

        <div className="todo-section">
          <TodoList
            todos={todos}
            selectedDate={selectedDate}
            onAddTodo={addTodo}
            onToggleTodo={toggleTodo}
            onDeleteTodo={deleteTodo}
          />
        </div>

        <div className="media-section">
          <MediaDisplay
            selectedDate={selectedDate}
            diaries={diaries}
            backgroundImage={backgroundImage}
            userImages={userImages}
            onAddUserImage={addUserImage}
            onRemoveUserImage={removeUserImage}
          />
        </div>
      </div>

      {/* 弹窗组件 */}
      {showDiaryPost && (
        <DiaryPost
          selectedDate={selectedDate}
          onAddDiary={addDiary}
          onClose={() => setShowDiaryPost(false)}
          userImages={userImages}
        />
      )}

      {showDiaryHistory && (
        <DiaryHistory
          diaries={diaries}
          onClose={() => setShowDiaryHistory(false)}
        />
      )}

      {showBackgroundSettings && (
        <BackgroundSettings
          currentBackground={backgroundImage}
          onSetBackground={setBackgroundImage}
          onClose={() => setShowBackgroundSettings(false)}
        />
      )}

      {showWallpaperSettings && (
        <WallpaperSettings
          onClose={() => setShowWallpaperSettings(false)}
        />
      )}
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);