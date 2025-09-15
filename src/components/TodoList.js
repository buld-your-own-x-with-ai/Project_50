import React, { useState } from 'react';
import '../styles/TodoList.css';

const TodoList = ({ todos, selectedDate, onAddTodo, onToggleTodo, onDeleteTodo }) => {
  const [newTodoText, setNewTodoText] = useState('');
  const [expandedTodos, setExpandedTodos] = useState(new Set());

  const selectedDateStr = selectedDate.toDateString();
  const selectedDateTodos = todos.filter(todo => todo.date === selectedDateStr);

  // 按类别分组
  const challengeTodos = todos.filter(todo => todo.type === 'challenge');
  const customTodos = todos.filter(todo => todo.type !== 'challenge');
  const allTodos = [...challengeTodos, ...customTodos];

  const formatDate = (date) => {
    const options = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    };
    return new Date(date).toLocaleDateString('zh-CN', options);
  };

  const handleAddTodo = (e) => {
    e.preventDefault();
    if (newTodoText.trim()) {
      onAddTodo(newTodoText.trim(), selectedDateStr);
      setNewTodoText('');
    }
  };

  const toggleExpanded = (todoId) => {
    const newExpanded = new Set(expandedTodos);
    if (newExpanded.has(todoId)) {
      newExpanded.delete(todoId);
    } else {
      newExpanded.add(todoId);
    }
    setExpandedTodos(newExpanded);
  };

  const TodoItem = ({ todo, showDate = false }) => {
    const isExpanded = expandedTodos.has(todo.id);
    const hasDescription = todo.description && todo.description.trim();

    return (
      <div className={`todo-item ${todo.completed ? 'completed' : ''} ${todo.type === 'challenge' ? 'challenge-item' : ''}`}>
        <label className="todo-checkbox">
          <input
            type="checkbox"
            checked={todo.completed}
            onChange={() => onToggleTodo(todo.id)}
          />
          <span className="checkmark"></span>
        </label>

        <div className="todo-content">
          <div className="todo-header">
            <span className="todo-text">{todo.text}</span>
            <div className="todo-right-section">
              {todo.category && todo.category !== '50天重启人生' && (
                <span className={`todo-category ${todo.type === 'challenge' ? 'challenge-category' : ''}`}>
                  {todo.category}
                </span>
              )}
              {hasDescription && (
                <button
                  className="toggle-description-btn"
                  onClick={() => toggleExpanded(todo.id)}
                  title={isExpanded ? '收起详情' : '查看详情'}
                >
                  {isExpanded ? '收起详情 ▲' : '查看详情 ▼'}
                </button>
              )}
            </div>
          </div>

          {hasDescription && isExpanded && (
            <div className="todo-description">
              {todo.description}
            </div>
          )}

          {showDate && (
            <span className="todo-date">{formatDate(todo.date)}</span>
          )}
        </div>

        {!todo.isDefault && (
          <button
            className="delete-btn"
            onClick={() => onDeleteTodo(todo.id)}
            title="删除"
          >
            ×
          </button>
        )}
      </div>
    );
  };

  const TodoSection = ({ title, todos, showDate = false, className = '' }) => {
    if (todos.length === 0) return null;

    return (
      <div className={`todo-group ${className}`}>
        <h4 className="group-title">{title}</h4>
        <div className="todos-container">
          {todos.map(todo => (
            <TodoItem key={todo.id} todo={todo} showDate={showDate} />
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="todo-list">
      <div className="todo-header">
        <div className="header-top">
          <h2 className="todo-title">50天重启人生</h2>
        </div>
        <div className="challenge-progress">
          <span className="progress-text">
            {challengeTodos.filter(t => t.completed).length} / {challengeTodos.length} 已完成
          </span>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${challengeTodos.length > 0 ? (challengeTodos.filter(t => t.completed).length / challengeTodos.length) * 100 : 0}%`
              }}
            ></div>
          </div>
        </div>
      </div>

      <div className="todo-sections">
        {/* 50天重启人生挑战 - 放在最上面 */}
        <div className="all-challenges-section">
          <TodoSection
            title="挑战列表"
            todos={challengeTodos}
            showDate={false}
            className="challenge-section"
          />
        </div>

        {/* 选中日期的内容 */}
        <div className="selected-date-section">
          <h3 className="section-title">
            {formatDate(selectedDate)}
          </h3>

          <form onSubmit={handleAddTodo} className="add-todo-form">
            <input
              type="text"
              value={newTodoText}
              onChange={(e) => setNewTodoText(e.target.value)}
              placeholder="添加新的待办事项..."
              className="todo-input"
            />
            <button type="submit" className="add-btn">+</button>
          </form>

          {selectedDateTodos.length > 0 ? (
            <div className="selected-date-todos">
              <TodoSection
                title="今日挑战"
                todos={selectedDateTodos.filter(todo => todo.type === 'challenge')}
                className="challenge-section"
              />
              <TodoSection
                title="其他待办"
                todos={selectedDateTodos.filter(todo => todo.type !== 'challenge')}
              />
            </div>
          ) : (
            <div className="no-todos">暂无待办事项</div>
          )}
        </div>

        {/* 自定义待办事项 */}
        {customTodos.length > 0 && (
          <div className="custom-todos-section">
            <TodoSection
              title="自定义待办事项"
              todos={customTodos.slice(0, 5)}
              showDate={true}
            />
          </div>
        )}

        {/* 统计信息 */}
        <div className="stats-section">
          <div className="stat-item">
            <span className="stat-label">挑战进度:</span>
            <span className="stat-value">
              {challengeTodos.filter(t => t.completed).length}/{challengeTodos.length}
            </span>
          </div>
          <div className="stat-item">
            <span className="stat-label">总待办:</span>
            <span className="stat-value">{todos.length}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">今日任务:</span>
            <span className="stat-value">{selectedDateTodos.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TodoList;