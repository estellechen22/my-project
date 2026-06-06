/* =========================================================================
   main.js — 主入口，绑定事件 & 初始化
   ========================================================================= */

document.addEventListener('DOMContentLoaded', () => {

  // ---------- 1. 初始化游戏状态 ----------
  GameState.init();
  StaminaSystem.updateUI();
  GameState.refreshEviSlots();

  // ---------- 2. 开场画面 ----------
  let audioEl = null;

  // 尝试创建音频元素（占位：用户提供后替换路径）
  try {
    audioEl = new Audio('assets/audio/qiguiren.mp3');
    audioEl.preload = 'auto';
  } catch (e) { /* 音频不可用 */ }

  // 音频控制 — 点击即重播
  const audioToggle = document.getElementById('audio-toggle');
  if (audioToggle && audioEl) {
    audioToggle.addEventListener('click', () => {
      audioEl.pause();
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
    });
  }

  // 模拟音频播放完成后启用开始按钮
  let openingTimer = null;

  function enableStartButton() {
    const btn = document.getElementById('btn-start');
    if (btn) {
      btn.disabled = false;
    }
  }

  // 如果音频存在
  if (audioEl) {
    // 试图自动播放（很多浏览器会阻止自动播放）
    const playPromise = audioEl.play();
    if (playPromise !== undefined) {
      playPromise.then(() => {
        // 自动播放成功
        audioPlaying = true;
        // 音频结束后启用按钮
        audioEl.addEventListener('ended', enableStartButton);
        // 超时保护（防止音频过长）
        openingTimer = setTimeout(enableStartButton, 5000);
      }).catch(() => {
        // 自动播放被阻止，直接启用按钮
        enableStartButton();
      });
    }
  } else {
    // 无音频，直接启用
    enableStartButton();
  }

  // 点击画面跳过
  document.getElementById('page-opening').addEventListener('click', (e) => {
    // 不要误触按钮点击
    if (e.target.closest('button') || e.target.closest('.audio-control')) return;
    if (audioEl && !audioEl.paused) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
    clearTimeout(openingTimer);
    enableStartButton();
  });

  // ---------- 2.5 BGM（背景音乐，仅在主界面及之后页面播放） ----------
  let bgmAudio = null;
  try {
    bgmAudio = new Audio('assets/audio/bgm.mp3');
    bgmAudio.loop = true;
    bgmAudio.preload = 'auto';
  } catch (e) { /* BGM 不可用 */ }

  function startBGM() {
    if (bgmAudio && bgmAudio.paused) {
      bgmAudio.play().catch(() => {});
    }
  }

  // BGM 喇叭点击→重播/手动播放
  document.querySelectorAll('.bgm-toggle').forEach(el => {
    el.addEventListener('click', () => {
      if (bgmAudio) {
        bgmAudio.pause();
        bgmAudio.currentTime = 0;
        bgmAudio.play().catch(() => {});
      }
    });
  });

  // BGM 暂停按钮
  document.querySelectorAll('.bgm-pause').forEach(el => {
    el.addEventListener('click', () => {
      if (bgmAudio && !bgmAudio.paused) {
        bgmAudio.pause();
      }
    });
  });

  // 开始按钮
  document.getElementById('btn-start').addEventListener('click', () => {
    if (audioEl) { audioEl.pause(); audioEl.currentTime = 0; }
    clearTimeout(openingTimer);
    UIManager.showPage('page-main');
    // 进入主界面后启动 BGM
    startBGM();
  });

  // ---------- 3. 主界面 ----------
  // 连连看入口（需检查体力 ≥ 2）
  document.getElementById('btn-link').addEventListener('click', () => {
    if (GameState.getStamina() < 2) {
      StaminaSystem.showExhaustedModal();
      return;
    }
    UIManager.showPage('page-game');
    BoardRenderer.initGame();
  });

  // 合成入口
  document.getElementById('btn-synthesis').addEventListener('click', () => {
    UIManager.showPage('page-synthesis');
    UIManager.initSynthesis();
  });

  // 重置游戏
  document.getElementById('btn-reset').addEventListener('click', () => {
    if (confirm('确认重置所有游戏进度？此操作不可撤销。')) {
      localStorage.clear();
      location.reload();
    }
  });

  // ---------- 4. 连连看页面 ----------
  document.getElementById('btn-back-game').addEventListener('click', () => {
    UIManager.showPage('page-main');
  });

  // ---------- 5. 合成页面 ----------
  document.getElementById('btn-back-synthesis').addEventListener('click', () => {
    UIManager.showPage('page-main');
  });

  document.getElementById('btn-synth').addEventListener('click', () => {
    UIManager.doSynthesize();
  });

  // ---------- 6. 弹窗关闭 ----------
  document.getElementById('btn-modal-close').addEventListener('click', () => {
    UIManager.hideLineModal();
  });

  document.getElementById('btn-stamina-rest').addEventListener('click', () => {
    StaminaSystem.restore();
    StaminaSystem.hideExhaustedModal();
  });

  // ---------- 7. 重新开始 ----------
  document.getElementById('btn-restart').addEventListener('click', () => {
    GameState.resetAll();
    // 清理结局页面残留元素
    document.querySelectorAll('.step-nav-bar').forEach(el => el.remove());
    document.querySelectorAll('.xiaoxiang-zoom-overlay').forEach(el => el.remove());
    // 隐藏结局步骤，避免下次闪一下
    ['ending-step-1','ending-step-2','ending-step-3'].forEach(id => {
      const s = document.getElementById(id);
      if (s) s.style.display = 'block';
    });
    // 刷新界面
    GameState.refreshEviSlots();
    StaminaSystem.updateUI();
    UIManager.showPage('page-main');
  });

  // ---------- 8. 初始显示 ----------
  UIManager.showPage('page-opening');

  console.log('[祺贵人告发记] 游戏已启动！');
});
