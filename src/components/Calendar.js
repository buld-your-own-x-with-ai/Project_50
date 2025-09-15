import React from 'react';
import '../styles/Calendar.css';

const Calendar = ({ selectedDate, onDateClick, todos, diaries }) => {
  const currentYear = new Date().getFullYear();
  const months = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];

  const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year, month) => {
    return new Date(year, month, 1).getDay();
  };

  const getTodosForDate = (year, month, day) => {
    const dateStr = new Date(year, month, day).toDateString();
    return todos.filter(todo => todo.date === dateStr);
  };

  const getDiariesForDate = (year, month, day) => {
    const dateStr = new Date(year, month, day).toDateString();
    return diaries.filter(diary => diary.date === dateStr);
  };

  const isSelectedDate = (year, month, day) => {
    if (!selectedDate) return false;
    return selectedDate.getFullYear() === year &&
           selectedDate.getMonth() === month &&
           selectedDate.getDate() === day;
  };

  const isToday = (year, month, day) => {
    const today = new Date();
    return today.getFullYear() === year &&
           today.getMonth() === month &&
           today.getDate() === day;
  };

  const renderMonth = (monthIndex) => {
    const daysInMonth = getDaysInMonth(currentYear, monthIndex);
    const firstDay = getFirstDayOfMonth(currentYear, monthIndex);
    const days = [];

    // 添加月份标题
    days.push(
      <div key={`${monthIndex}-title`} className="month-title">
        {months[monthIndex]}
      </div>
    );

    // 添加星期标题
    const weekdayHeaders = weekdays.map((day, index) => (
      <div key={`${monthIndex}-weekday-${index}`} className="weekday-header">
        {day}
      </div>
    ));
    days.push(...weekdayHeaders);

    // 添加空白天数（上个月的日期）
    for (let i = 0; i < firstDay; i++) {
      days.push(
        <div key={`${monthIndex}-empty-${i}`} className="day empty"></div>
      );
    }

    // 添加这个月的天数
    for (let day = 1; day <= daysInMonth; day++) {
      const dayTodos = getTodosForDate(currentYear, monthIndex, day);
      const dayDiaries = getDiariesForDate(currentYear, monthIndex, day);
      const isSelected = isSelectedDate(currentYear, monthIndex, day);
      const isTodayDate = isToday(currentYear, monthIndex, day);

      const hasContent = dayTodos.length > 0 || dayDiaries.length > 0;

      days.push(
        <div
          key={`${monthIndex}-day-${day}`}
          className={`day ${isSelected ? 'selected' : ''} ${isTodayDate ? 'today' : ''} ${hasContent ? 'has-content' : ''}`}
          onClick={() => onDateClick(new Date(currentYear, monthIndex, day))}
        >
          {day}
          <div className="day-indicators">
            {dayTodos.length > 0 && (
              <div className="todo-indicator" title={`${dayTodos.length} 个待办事项`}>
                ✓
              </div>
            )}
            {dayDiaries.length > 0 && (
              <div className="diary-indicator" title={`${dayDiaries.length} 篇日记`}>
                📝
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div key={monthIndex} className="month">
        {days}
      </div>
    );
  };

  return (
    <div className="calendar">
      <div className="calendar-header">
        <h1 className="year-title">{currentYear}</h1>
        <div className="calendar-legend">
          <div className="legend-item">
            <span className="legend-indicator todo-legend">✓</span>
            <span className="legend-text">待办事项</span>
          </div>
          <div className="legend-item">
            <span className="legend-indicator diary-legend">📝</span>
            <span className="legend-text">日记</span>
          </div>
        </div>
      </div>
      <div className="months-grid">
        {months.map((_, index) => renderMonth(index))}
      </div>
    </div>
  );
};

export default Calendar;