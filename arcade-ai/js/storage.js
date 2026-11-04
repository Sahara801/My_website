/**
 * ARCADE AI - Storage Module
 * Manages persistent storage with localStorage and memory fallback.
 */

const Storage = (() => {
  const PREFIX = 'arcade_ai_';
  let memoryStore = {};

  const isAvailable = () => {
    try {
      const test = '__storage_test__';
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch (e) {
      return false;
    }
  };

  const hasStorage = isAvailable();

  const get = (key, defaultValue = null) => {
    try {
      if (hasStorage) {
        const item = localStorage.getItem(PREFIX + key);
        return item !== null ? JSON.parse(item) : defaultValue;
      }
      return key in memoryStore ? memoryStore[key] : defaultValue;
    } catch (e) {
      console.warn('Storage read failed for', key, e);
      return defaultValue;
    }
  };

  const set = (key, value) => {
    try {
      if (hasStorage) {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
      } else {
        memoryStore[key] = value;
      }
    } catch (e) {
      console.warn('Storage write failed for', key, e);
    }
  };

  const remove = (key) => {
    try {
      if (hasStorage) {
        localStorage.removeItem(PREFIX + key);
      } else {
        delete memoryStore[key];
      }
    } catch (e) {
      console.warn('Storage remove failed for', key, e);
    }
  };

  return {
    get,
    set,
    remove,

    // Audio & Haptics
    getSoundEnabled: () => get('sound_enabled', true),
    setSoundEnabled: (val) => set('sound_enabled', !!val),
    getHapticsEnabled: () => get('haptics_enabled', true),
    setHapticsEnabled: (val) => set('haptics_enabled', !!val),

    // Rules dismissal per game
    isRulesDismissed: (gameId) => get(`rules_dismissed_${gameId}`, false),
    setRulesDismissed: (gameId, val) => set(`rules_dismissed_${gameId}`, !!val),

    // Snake stats & settings
    getSnakeHighScore: () => get('snake_high_score', 0),
    setSnakeHighScore: (score) => {
      const current = get('snake_high_score', 0);
      if (score > current) {
        set('snake_high_score', score);
        return true; // New record
      }
      return false;
    },
    getSnakeMode: () => get('snake_mode', 'classic'), // 'classic' or 'wrap'
    setSnakeMode: (mode) => set('snake_mode', mode),
    getSnakeDpad: () => get('snake_dpad', true),
    setSnakeDpad: (val) => set('snake_dpad', !!val),

    // Tic-Tac-Toe stats
    getTicTacToeStats: () => get('ttt_stats', {
      easy: { wins: 0, losses: 0, draws: 0 },
      medium: { wins: 0, losses: 0, draws: 0 },
      hard: { wins: 0, losses: 0, draws: 0 }
    }),
    updateTicTacToeStats: (difficulty, result) => {
      // result: 'win', 'loss', 'draw'
      const stats = Storage.getTicTacToeStats();
      if (!stats[difficulty]) {
        stats[difficulty] = { wins: 0, losses: 0, draws: 0 };
      }
      if (result === 'win') stats[difficulty].wins++;
      else if (result === 'loss') stats[difficulty].losses++;
      else if (result === 'draw') stats[difficulty].draws++;
      set('ttt_stats', stats);
      return stats;
    },
    resetTicTacToeStats: () => {
      set('ttt_stats', {
        easy: { wins: 0, losses: 0, draws: 0 },
        medium: { wins: 0, losses: 0, draws: 0 },
        hard: { wins: 0, losses: 0, draws: 0 }
      });
    },

    // Chess stats & settings
    getChessStats: () => get('chess_stats', {
      beginner: { wins: 0, losses: 0, draws: 0 },
      medium: { wins: 0, losses: 0, draws: 0 },
      hard: { wins: 0, losses: 0, draws: 0 }
    }),
    updateChessStats: (difficulty, result) => {
      const stats = Storage.getChessStats();
      if (!stats[difficulty]) {
        stats[difficulty] = { wins: 0, losses: 0, draws: 0 };
      }
      if (result === 'win') stats[difficulty].wins++;
      else if (result === 'loss') stats[difficulty].losses++;
      else if (result === 'draw') stats[difficulty].draws++;
      set('chess_stats', stats);
      return stats;
    },
    resetChessStats: () => {
      set('chess_stats', {
        beginner: { wins: 0, losses: 0, draws: 0 },
        medium: { wins: 0, losses: 0, draws: 0 },
        hard: { wins: 0, losses: 0, draws: 0 }
      });
    },
    getChessTheme: () => get('chess_theme', 'classic'), // 'classic', 'emerald', 'midnight'
    setChessTheme: (theme) => set('chess_theme', theme),
    getChessTimer: () => get('chess_timer', 0), // 0 (off), 5, 10, 15 minutes
    setChessTimer: (mins) => set('chess_timer', mins)
  };
})();

if (typeof window !== 'undefined') {
  window.Storage = Storage;
}
