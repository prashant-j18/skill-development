/* ============================================================
   NumConvert - Safe LocalStorage Persistence Layer
   Stores theme, history, quiz stats, and learning mode state.
   ============================================================ */
(function (global) {
  'use strict';

  const KEYS = {
    theme: 'numconvert_theme_v1',
    history: 'numconvert_history_v1',
    quiz: 'numconvert_quiz_v1',
    learningMode: 'numconvert_learning_mode_v1'
  };

  const MAX_HISTORY = 100;

  function safeGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function getTheme() {
    const saved = safeGet(KEYS.theme, null);
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function setTheme(theme) {
    safeSet(KEYS.theme, theme === 'dark' ? 'dark' : 'light');
  }

  function getLearningMode() {
    return Boolean(safeGet(KEYS.learningMode, true));
  }

  function setLearningMode(enabled) {
    safeSet(KEYS.learningMode, Boolean(enabled));
  }

  function getHistory() {
    const list = safeGet(KEYS.history, []);
    return Array.isArray(list) ? list : [];
  }

  function addHistoryItem(conversion) {
    if (!conversion || !conversion.valid) return getHistory();
    const list = getHistory();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const entry = {
      id,
      input: conversion.cleanedInput,
      fromBase: conversion.fromBase,
      toBase: conversion.toBase,
      result: conversion.result,
      decimalValue: conversion.decimalValue,
      timestamp: Date.now()
    };

    // Deduplicate immediate consecutive identical entry
    const top = list[0];
    if (
      top &&
      top.input === entry.input &&
      top.fromBase === entry.fromBase &&
      top.toBase === entry.toBase
    ) {
      top.timestamp = entry.timestamp;
      safeSet(KEYS.history, list);
      return list;
    }

    const updated = [entry, ...list].slice(0, MAX_HISTORY);
    safeSet(KEYS.history, updated);
    return updated;
  }

  function removeHistoryItem(id) {
    const updated = getHistory().filter((item) => item.id !== id);
    safeSet(KEYS.history, updated);
    return updated;
  }

  function clearHistory() {
    safeSet(KEYS.history, []);
    return [];
  }

  function defaultQuizStats() {
    return {
      answered: 0,
      correct: 0,
      streak: 0,
      bestStreak: 0,
      recent: []
    };
  }

  function getQuizStats() {
    const data = safeGet(KEYS.quiz, null);
    if (!data || typeof data !== 'object') return defaultQuizStats();
    return {
      answered: Number(data.answered) || 0,
      correct: Number(data.correct) || 0,
      streak: Number(data.streak) || 0,
      bestStreak: Number(data.bestStreak) || 0,
      recent: Array.isArray(data.recent) ? data.recent : []
    };
  }

  function recordQuizAttempt(attempt) {
    const stats = getQuizStats();
    stats.answered += 1;
    if (attempt.correct) {
      stats.correct += 1;
      stats.streak += 1;
      if (stats.streak > stats.bestStreak) stats.bestStreak = stats.streak;
    } else {
      stats.streak = 0;
    }
    stats.recent = [
      {
        input: attempt.input,
        fromBase: attempt.fromBase,
        toBase: attempt.toBase,
        userAnswer: attempt.userAnswer,
        correctAnswer: attempt.correctAnswer,
        correct: attempt.correct,
        timestamp: Date.now()
      },
      ...stats.recent
    ].slice(0, 20);
    safeSet(KEYS.quiz, stats);
    return stats;
  }

  function resetQuizStats() {
    const fresh = defaultQuizStats();
    safeSet(KEYS.quiz, fresh);
    return fresh;
  }

  global.NumConvert = global.NumConvert || {};
  global.NumConvert.storage = {
    getTheme,
    setTheme,
    getLearningMode,
    setLearningMode,
    getHistory,
    addHistoryItem,
    removeHistoryItem,
    clearHistory,
    getQuizStats,
    recordQuizAttempt,
    resetQuizStats
  };
})(typeof window !== 'undefined' ? window : globalThis);
