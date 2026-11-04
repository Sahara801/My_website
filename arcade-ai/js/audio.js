/**
 * ARCADE AI - Audio & Haptics Engine
 * High fidelity procedural sound effects using Web Audio API (zero audio files).
 */

const AudioManager = (() => {
  let ctx = null;
  let masterGain = null;

  const initContext = () => {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.connect(ctx.destination);
        updateMasterVolume();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  };

  const updateMasterVolume = () => {
    if (!masterGain || !ctx) return;
    const isMuted = !Storage.getSoundEnabled();
    masterGain.gain.setValueAtTime(isMuted ? 0 : 0.8, ctx.currentTime);
  };

  // Helper to trigger haptic vibration
  const vibrate = (pattern = 15) => {
    if (!Storage.getHapticsEnabled()) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch (e) {}
    }
  };

  // Sound synthesis primitives
  const playTone = (freq, duration, type = 'sine', startTime = 0, gainVal = 0.3) => {
    if (!Storage.getSoundEnabled()) return;
    initContext();
    if (!ctx || !masterGain) return;

    try {
      const now = ctx.currentTime + startTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {
      console.warn('Audio play error', e);
    }
  };

  return {
    init: initContext,
    vibrate,
    updateVolume: updateMasterVolume,

    toggleSound: () => {
      const next = !Storage.getSoundEnabled();
      Storage.setSoundEnabled(next);
      updateMasterVolume();
      if (next) {
        AudioManager.playClick();
      }
      return next;
    },

    toggleHaptics: () => {
      const next = !Storage.getHapticsEnabled();
      Storage.setHapticsEnabled(next);
      if (next) vibrate(30);
      return next;
    },

    // UI Click
    playClick: () => {
      vibrate(10);
      if (!Storage.getSoundEnabled()) return;
      initContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.04);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.04);
    },

    // Move piece or snake turn
    playMove: () => {
      vibrate(12);
      if (!Storage.getSoundEnabled()) return;
      initContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.06);
    },

    // Snake eat food
    playEat: () => {
      vibrate([20, 20, 30]);
      if (!Storage.getSoundEnabled()) return;
      playTone(523.25, 0.06, 'sine', 0, 0.3); // C5
      playTone(659.25, 0.06, 'sine', 0.05, 0.35); // E5
      playTone(783.99, 0.12, 'sine', 0.10, 0.4); // G5
    },

    // Snake eat bonus golden food
    playBonus: () => {
      vibrate([30, 30, 40, 20, 50]);
      if (!Storage.getSoundEnabled()) return;
      playTone(587.33, 0.08, 'triangle', 0, 0.3); // D5
      playTone(739.99, 0.08, 'triangle', 0.06, 0.35); // F#5
      playTone(880.00, 0.08, 'triangle', 0.12, 0.38); // A5
      playTone(1174.66, 0.22, 'triangle', 0.18, 0.45); // D6
    },

    // Chess capture or strong hit
    playCapture: () => {
      vibrate([30, 20, 40]);
      if (!Storage.getSoundEnabled()) return;
      initContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.1);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    },

    // Chess check warning
    playCheck: () => {
      vibrate([40, 40, 60]);
      if (!Storage.getSoundEnabled()) return;
      playTone(880, 0.1, 'sawtooth', 0, 0.25);
      playTone(1174.66, 0.18, 'sawtooth', 0.08, 0.35);
    },

    // Win Fanfare
    playWin: () => {
      vibrate([50, 40, 80, 40, 150]);
      if (!Storage.getSoundEnabled()) return;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        playTone(freq, 0.22, 'sine', idx * 0.09, 0.35);
        playTone(freq * 0.5, 0.22, 'triangle', idx * 0.09, 0.2);
      });
      // Final chord
      setTimeout(() => {
        playTone(523.25, 0.5, 'sine', 0, 0.25);
        playTone(659.25, 0.5, 'sine', 0, 0.25);
        playTone(783.99, 0.5, 'sine', 0.25, 0.25);
        playTone(1046.50, 0.6, 'sine', 0, 0.4);
      }, 400);
    },

    // Lose / Defeat
    playLose: () => {
      vibrate([100, 50, 150]);
      if (!Storage.getSoundEnabled()) return;
      playTone(440, 0.15, 'sawtooth', 0, 0.3);
      playTone(392, 0.15, 'sawtooth', 0.12, 0.3);
      playTone(349.23, 0.2, 'sawtooth', 0.24, 0.35);
      playTone(293.66, 0.45, 'sawtooth', 0.38, 0.4);
    },

    // Game Over Crash / Screen Shake
    playGameOver: () => {
      vibrate([80, 40, 80, 40, 200]);
      if (!Storage.getSoundEnabled()) return;
      initContext();
      if (!ctx || !masterGain) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.35);
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  };
})();

if (typeof window !== 'undefined') {
  window.AudioManager = AudioManager;
}
