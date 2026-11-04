/**
 * ARCADE AI - Router Module
 * Handles client-side view navigation, smooth transitions, and lifecycle hooks.
 */

const Router = (() => {
  let currentViewId = 'home';
  const views = ['home', 'snake', 'tictactoe', 'chess'];
  const viewHooks = {
    home: { enter: null, leave: null },
    snake: { enter: null, leave: null },
    tictactoe: { enter: null, leave: null },
    chess: { enter: null, leave: null }
  };

  const registerView = (viewId, enterHook, leaveHook) => {
    if (viewHooks[viewId]) {
      viewHooks[viewId].enter = enterHook;
      viewHooks[viewId].leave = leaveHook;
    }
  };

  const navigate = (viewId, skipHash = false) => {
    if (!views.includes(viewId)) {
      viewId = 'home';
    }

    if (currentViewId === viewId) return;

    // Call leave hook on outgoing view
    if (viewHooks[currentViewId]?.leave) {
      try {
        viewHooks[currentViewId].leave();
      } catch (e) {
        console.error('Leave hook error', e);
      }
    }

    const prevViewEl = document.getElementById(`view-${currentViewId}`);
    const nextViewEl = document.getElementById(`view-${viewId}`);

    if (prevViewEl) {
      prevViewEl.classList.remove('active-view');
      setTimeout(() => {
        prevViewEl.classList.add('hidden-view');
      }, 200);
    }

    currentViewId = viewId;

    if (!skipHash) {
      window.location.hash = `#${viewId}`;
    }

    // Update Header State
    updateHeader();

    if (nextViewEl) {
      nextViewEl.classList.remove('hidden-view');
      requestAnimationFrame(() => {
        nextViewEl.classList.add('active-view');
      });
    }

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Call enter hook on incoming view
    if (viewHooks[viewId]?.enter) {
      try {
        viewHooks[viewId].enter();
      } catch (e) {
        console.error('Enter hook error', e);
      }
    }
  };

  const updateHeader = () => {
    const headerHomeControls = document.getElementById('header-home-controls');
    const headerGameControls = document.getElementById('header-game-controls');
    const headerBackBtn = document.getElementById('header-back-btn');
    const headerGameTitle = document.getElementById('header-game-title');

    if (currentViewId === 'home') {
      if (headerHomeControls) headerHomeControls.style.display = 'flex';
      if (headerGameControls) headerGameControls.style.display = 'none';
      if (headerBackBtn) headerBackBtn.style.display = 'none';
    } else {
      if (headerHomeControls) headerHomeControls.style.display = 'none';
      if (headerGameControls) headerGameControls.style.display = 'flex';
      if (headerBackBtn) headerBackBtn.style.display = 'inline-flex';

      const titles = {
        snake: 'CYBER SNAKE',
        tictactoe: 'NEON TIC-TAC-TOE',
        chess: 'ARCADE CHESS'
      };
      if (headerGameTitle) {
        headerGameTitle.textContent = titles[currentViewId] || 'GAME';
      }
    }
  };

  const init = () => {
    // Hash change listener
    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#', '') || 'home';
      navigate(hash, true);
    });

    // Check initial hash
    const initialHash = window.location.hash.replace('#', '') || 'home';
    currentViewId = '';
    navigate(initialHash, true);
  };

  return {
    init,
    navigate,
    registerView,
    getCurrentView: () => currentViewId
  };
})();

if (typeof window !== 'undefined') {
  window.Router = Router;
}
