/* =========================================================================
   uiManager.js — 页面路由 / UI 管理 / 合成系统交互
   ========================================================================= */

const UIManager = {
  currentPage: 'page-opening',

  /**
   * 页面切换
   */
  showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => {
      p.style.display = 'none';
    });
    const page = document.getElementById(pageId);
    if (page) {
      page.style.display = 'flex';
      this.currentPage = pageId;
    }
    // 体力显示同步
    StaminaSystem.updateUI();
    // 证据进度同步
    GameState.refreshEviSlots();
  },

  /**
   * 显示台词弹窗
   */
  showLineModal(speaker, line) {
    const modal = document.getElementById('modal-line');
    if (!modal) return;
    document.getElementById('modal-line-text').textContent = `「${line}」`;
    // 可选：显示发言人
    const speakerEl = modal.querySelector('.modal-speaker');
    if (speakerEl) speakerEl.textContent = speaker;
    modal.style.display = 'flex';
  },

  hideLineModal() {
    const modal = document.getElementById('modal-line');
    if (modal) modal.style.display = 'none';
  },

  /**
   * 初始化合成系统
   */
  initSynthesis() {
    this._selectedInvItem = null;
    this._renderInventory();
    this._updateSynthPreview();
    this._renderMiniChain();
  },

  _selectedInvItem: null, // 当前选中的背包证据 id

  /**
   * 渲染背包
   */
  _renderInventory() {
    const grid = document.getElementById('inv-grid');
    if (!grid) return;
    grid.innerHTML = '';

    // 检查是否有任何可展示的物品
    let hasAnyItem = false;
    let firstSynthesizable = null; // 记录第一个可合成的项

    GameState.EVIDENCE_TREE.forEach(evi => {
      const count = GameState.getInventory(evi.id);
      if (count <= 0 && evi.level > 0) return;
      hasAnyItem = true;

      const item = document.createElement('div');
      item.className = 'inv-item';
      if (this._selectedInvItem === evi.id) item.classList.add('selected');

      // 标记可合成项（数量 ≥ 2 且不是最高级）
      const canSynth = count >= 2 && evi.level < 6;

      item.innerHTML = `
        <img class="inv-emoji evidence-img" src="assets/evidence/${evi.img}" alt="${evi.name}">
        <span class="inv-label">${evi.name}</span>
        ${count > 0 ? `<span class="inv-count">${count}</span>` : ''}
        ${canSynth ? '<span class="inv-synth-badge">合</span>' : ''}
      `;

      if (count > 0) {
        item.addEventListener('click', () => this._onInvClick(evi.id));
      }
      grid.appendChild(item);

      // 记录第一个可合成的
      if (canSynth && !firstSynthesizable) {
        firstSynthesizable = item;
      }
    });

    // 空状态提示
    if (!hasAnyItem) {
      grid.innerHTML = `
        <div class="inv-empty">
          <p>📦 背包空空如也</p>
          <p class="inv-empty-sub">前往「后宫搜寻」收集合欢花吧</p>
        </div>
      `;
    }

    // 小像已合成 → 显示"呈递御前"按钮
    if (GameState.getInventory('xiaoxiang') > 0) {
      const presentRow = document.createElement('div');
      presentRow.className = 'present-btn-container';
      presentRow.innerHTML = `<button class="btn-present" id="btn-present-evidence">将证据呈递御前</button>`;
      grid.appendChild(presentRow);
      presentRow.querySelector('.btn-present').addEventListener('click', () => this.presentEvidence());
    }

    // 自动滚动到第一个可合成项
    if (firstSynthesizable) {
      setTimeout(() => {
        firstSynthesizable.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  },

  /**
   * 点击背包中的证据
   */
  _onInvClick(eviId) {
    if (GameState.getInventory(eviId) < 2) return; // 不够 2 个无法合成
    const level = GameState.ID_TO_LEVEL[eviId];
    if (level >= 6) return; // 小像无法再合成

    if (this._selectedInvItem === eviId) {
      // 再次点击已选中的 → 取消选中
      this._selectedInvItem = null;
    } else {
      this._selectedInvItem = eviId;
    }
    this._renderInventory();
    this._updateSynthPreview();
  },

  /**
   * 更新合成预览区
   */
  _updateSynthPreview() {
    const slot1 = document.getElementById('synth-slot-1');
    const result = document.getElementById('synth-result');
    const btn = document.getElementById('btn-synth');

    if (!slot1 || !result || !btn) return;

    if (this._selectedInvItem && GameState.canSynthesize(this._selectedInvItem)) {
      // 显示材料
      const evi = GameState.EVIDENCE_TREE.find(e => e.id === this._selectedInvItem);
      slot1.innerHTML = evi ? `<img class="evidence-img" src="assets/evidence/${evi.img}" alt="${evi.name}">` : '+';
      slot1.classList.add('filled');

      // 显示预览产物
      const higherId = GameState.getUpgradedId(this._selectedInvItem);
      const higherEvi = GameState.EVIDENCE_TREE.find(e => e.id === higherId);
      result.innerHTML = higherEvi ? `<img class="evidence-img" src="assets/evidence/${higherEvi.img}" alt="${higherEvi.name}">` : '?';
      result.classList.add('preview');

      btn.disabled = false;
    } else {
      slot1.textContent = '+';
      slot1.classList.remove('filled');
      result.textContent = '?';
      result.classList.remove('preview');
      btn.disabled = true;
    }
  },

  /**
   * 执行合成（带动画）
   */
  doSynthesize() {
    if (!this._selectedInvItem) return;

    const lowerId = this._selectedInvItem;
    const higherId = GameState.getUpgradedId(lowerId);
    const higherEvi = GameState.EVIDENCE_TREE.find(e => e.id === higherId);
    if (!higherEvi) return;

    // 播放合成动画
    const slot1 = document.getElementById('synth-slot-1');
    const result = document.getElementById('synth-result');
    const btn = document.getElementById('btn-synth');
    btn.disabled = true;

    // 1. 材料缩小消失
    slot1.style.transition = 'transform 0.3s, opacity 0.3s';
    slot1.style.transform = 'scale(0.5)';
    slot1.style.opacity = '0';

    // 2. 结果槽出现光效 + 产物
    setTimeout(() => {
      slot1.textContent = '+';
      slot1.classList.remove('filled');
      slot1.style.transform = 'scale(1)';
      slot1.style.opacity = '1';
      slot1.style.transition = '';

      // 结果槽闪烁
      result.innerHTML = `<img class="evidence-img" src="assets/evidence/${higherEvi.img}" alt="${higherEvi.name}">`;
      result.classList.add('preview');
      result.style.transition = 'transform 0.3s, box-shadow 0.3s';
      result.style.transform = 'scale(1.2)';
      result.style.boxShadow = '0 0 20px rgba(201,168,76,0.8)';

      // 实际执行合成
      const synthResult = GameState.synthesize(lowerId);
      if (!synthResult) return;

      // 3. 动画结束，恢复正常
      setTimeout(() => {
        result.style.transform = 'scale(1)';
        result.style.boxShadow = '';

        // 重置选中
        this._selectedInvItem = null;
        this._renderInventory();
        this._updateSynthPreview();
        this._renderMiniChain();
        GameState.refreshEviSlots();

        // 首次合成触发台词
        if (synthResult.isFirst && higherEvi) {
          const lines = {
            'shanhushouchuan': '这手钏的样式，和果郡王府送出的一模一样，哼，想抵赖？',
            'zhudi': '深夜的笛声……那是他们之间的暗号，本宫亲耳听见的。',
            'yupei': '果郡王的家徽，刻在这玉佩上，他怎么解释？',
            'dixuerenqinwan': '六阿哥的血脉……这碗，便是最好的证明。皇上，您看清楚了吗？',
            'hujia': '护甲上刻了一个"嬛"字……果郡王，你究竟有多痴迷她！',
            'xiaoxiang': '六件证据，本宫一件不少……苏培盛，来人！呈给皇上！',
          };
          const line = lines[higherId] || `成功合成 ${higherEvi.name}！`;
          this.showLineModal('祺贵人', line);

          // 小像 → 交由玩家点击背包"呈递御前"按钮触发结局
        }
      }, 400);
    }, 300);
  },

  /**
   * 渲染合成页面的迷你证据链
   */
  _renderMiniChain() {
    const container = document.getElementById('synth-evidence-chain');
    if (!container) return;
    container.innerHTML = '';
    const slots = GameState.EVIDENCE_TREE.map(evi => {
      const unlocked = GameState.isUnlocked(evi.id);
      return `<span class="evi-slot ${unlocked ? 'unlocked' : ''}">
        ${unlocked ? `<img class="evi-emoji evidence-img" src="assets/evidence/${evi.img}" alt="${evi.name}">` : '<span class="evi-emoji">?</span>'}
      </span>`;
    });
    container.innerHTML = slots.join(' <span class="evi-arrow">→</span> ');

    // 进度
    const pct = Math.min(100, (GameState.getProgress() / 7) * 100);
    const bar = container.querySelector('.mini-progress');
    if (bar) bar.style.width = pct + '%';
  },

  /**
   * 触发结局（分步动画）
   */
  triggerEnding() {
    if (GameState.isEndingTriggered()) return;
    GameState.triggerEnding();
    this.showPage('page-ending');

    // Step 1: 呈递台词（默认显示）
    const step1 = document.getElementById('ending-step-1');
    const step2 = document.getElementById('ending-step-2');
    const step3 = document.getElementById('ending-step-3');
    const restartBtn = document.getElementById('btn-restart');

    // 隐藏其他 step
    if (step2) step2.style.display = 'none';
    if (step3) step3.style.display = 'none';
    if (restartBtn) restartBtn.style.display = 'none';

    // 2 秒后显示证据行
    setTimeout(() => {
      if (step1) step1.style.display = 'none';
      if (step2) {
        step2.style.display = 'block';
        // 重触发动画
        step2.style.animation = 'none';
        requestAnimationFrame(() => {
          step2.style.animation = 'fadeInUp 0.8s ease-out';
        });
      }

      // 再 2 秒后显示结局插画 + 字幕
      setTimeout(() => {
        if (step2) step2.style.display = 'none';
        if (step3) {
          step3.style.display = 'block';
          step3.style.animation = 'none';
          requestAnimationFrame(() => {
            step3.style.animation = 'fadeInUp 0.8s ease-out';
          });
        }

        // 再 3 秒后显示重新开始按钮
        setTimeout(() => {
          if (restartBtn) {
            restartBtn.style.display = 'inline-block';
          }
        }, 3200);
      }, 2200);
    }, 2000);
  },

  /**
   * 呈递御前：小像居中放大动画 → 手动上一步/下一步逐步推进结局
   */
  presentEvidence() {
    if (!GameState.isEndingTriggered()) {
      GameState.triggerEnding();  // 首次触发才标记
    }
    this.showPage('page-ending');

    // 隐藏所有 step 元素
    ['ending-step-1', 'ending-step-2', 'ending-step-3'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    const restartBtn = document.getElementById('btn-restart');
    if (restartBtn) restartBtn.style.display = 'none';

    // Step 0: 小像居中放大
    this._showXiaoxiangZoom();
  },

  /** 小像居中放大 → 动画结束后显示"下一步" */
  _showXiaoxiangZoom() {
    const overlay = document.createElement('div');
    overlay.className = 'xiaoxiang-zoom-overlay';
    overlay.innerHTML = '<img class="xiaoxiang-zoom-img" src="assets/evidence/xiaoxiang.png" alt="小像">';
    document.querySelector('.ending-content').appendChild(overlay);

    setTimeout(() => {
      this._showStepNav({
        onNext: () => {
          overlay.remove();
          this._showStep1();
        },
      });
    }, 2100);
  },

  /** Step 1: 呈递台词 — 立即显示导航按钮 */
  _showStep1() {
    const el = document.getElementById('ending-step-1');
    if (!el) { this._showStep2(); return; }
    el.style.display = 'block';
    el.style.animation = 'none';
    requestAnimationFrame(() => { el.style.animation = 'fadeInUp 0.6s ease-out'; });

    this._showStepNav({
      onPrev: () => {
        el.style.display = 'none';
        this._showXiaoxiangZoom();
      },
      onNext: () => {
        el.style.display = 'none';
        this._showStep2();
      },
    });
  },

  /** Step 2: 六件证据飞入 — 立即显示导航按钮 */
  _showStep2() {
    const el = document.getElementById('ending-step-2');
    if (!el) { this._showStep3(); return; }
    el.style.display = 'block';
    el.style.animation = 'none';
    requestAnimationFrame(() => { el.style.animation = 'fadeInUp 0.6s ease-out'; });

    this._showStepNav({
      onPrev: () => {
        el.style.display = 'none';
        this._showStep1();
      },
      onNext: () => {
        el.style.display = 'none';
        this._showStep3();
      },
    });
  },

  /** Step 3: 结局插画 + 字幕 — 立即显示导航按钮 */
  _showStep3() {
    const el = document.getElementById('ending-step-3');
    if (el) {
      el.style.display = 'block';
      el.style.animation = 'none';
      requestAnimationFrame(() => { el.style.animation = 'fadeInUp 0.6s ease-out'; });
    }
    this._showStepNav({
      onPrev: () => {
        if (el) el.style.display = 'none';
        this._showStep2();
      },
    });
    setTimeout(() => {
      const restartBtn = document.getElementById('btn-restart');
      if (restartBtn) restartBtn.style.display = 'inline-block';
      // 移除导航栏，避免覆盖重新开始按钮
      const oldNav = document.querySelector('.step-nav-bar');
      if (oldNav) oldNav.remove();
    }, 600);
  },

  /**
   * 在页面底部显示导航栏（上一步 / 下一步）
   */
  _showStepNav({ onPrev, onNext, nextText }) {
    // 移除旧导航栏
    const old = document.querySelector('.step-nav-bar');
    if (old) old.remove();

    const nav = document.createElement('div');
    nav.className = 'step-nav-bar';

    if (onPrev) {
      const prevBtn = document.createElement('button');
      prevBtn.className = 'btn-step-prev';
      prevBtn.textContent = '← 上一步';
      prevBtn.addEventListener('click', () => {
        nav.remove();
        onPrev();
      });
      nav.appendChild(prevBtn);
    } else {
      // 占位保持两端对齐
      const spacer = document.createElement('span');
      nav.appendChild(spacer);
    }

    if (onNext) {
      const nextBtn = document.createElement('button');
      nextBtn.className = 'btn-step-next';
      nextBtn.textContent = nextText || '下一步';
      nextBtn.addEventListener('click', () => {
        nav.remove();
        onNext();
      });
      nav.appendChild(nextBtn);
    }

    const container = document.getElementById('page-ending');
    if (container) container.appendChild(nav);
  },
};
