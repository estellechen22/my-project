/* =========================================================================
   gameState.js — 游戏状态管理
   ========================================================================= */

const GameState = {
  // ---------- 证据 ID 与合成树 ----------
  EVIDENCE_TREE: [
    { id: 'hehuanhua',        name: '合欢花',   emoji: '🌸',   img: 'hehuanhua.png',        level: 0 },
    { id: 'shanhushouchuan',  name: '珊瑚手钏', emoji: '🪸',   img: 'shanhushouchuan.png',  level: 1 },
    { id: 'zhudi',            name: '竹笛',     emoji: '🎋',   img: 'zhudi.png',            level: 2 },
    { id: 'yupei',            name: '玉佩',     emoji: '💎',   img: 'yupei.png',            level: 3 },
    { id: 'dixuerenqinwan',   name: '认亲碗',   emoji: '🥣',   img: 'dixuerenqinwan.png',   level: 4 },
    { id: 'hujia',            name: '护甲',     emoji: '🛡️',   img: 'hujia.png',            level: 5 },
    { id: 'xiaoxiang',        name: '小像',     emoji: '👤',   img: 'xiaoxiang.png',        level: 6 },
  ],

  // level → id 映射
  get LEVEL_TO_ID() {
    const m = {};
    this.EVIDENCE_TREE.forEach(e => { m[e.level] = e.id; });
    return m;
  },
  get ID_TO_LEVEL() {
    const m = {};
    this.EVIDENCE_TREE.forEach(e => { m[e.id] = e.level; });
    return m;
  },

  // 合成配方：给定低级 id，返回高级 id
  getUpgradedId(lowerId) {
    const level = this.ID_TO_LEVEL[lowerId];
    if (level === undefined || level >= 6) return null;
    return this.LEVEL_TO_ID[level + 1];
  },

  // ---------- 数据 ----------
  _inventory: {},        // { id: count }
  _unlocked: [],         // 已首次合成出的 evidence id 列表
  _endingTriggered: false,
  _stamina: 20,
  _totalPlays: 0,

  // ---------- 初始化 / 加载 ----------
  init() {
    this.load();
    // 同步：背包中存在即为已解锁（兼容旧数据）
    Object.keys(this._inventory).forEach(id => {
      if ((this._inventory[id] || 0) > 0) {
        this.markUnlocked(id);
      }
    });
    // 打过一局必定解锁合欢花
    if (this._totalPlays > 0) {
      this.markUnlocked('hehuanhua');
    }
  },

  save() {
    try {
      localStorage.setItem('qgr_inventory', JSON.stringify(this._inventory));
      localStorage.setItem('qgr_unlocked', JSON.stringify(this._unlocked));
      localStorage.setItem('qgr_ending', JSON.stringify(this._endingTriggered));
      localStorage.setItem('qgr_stamina', String(this._stamina));
      localStorage.setItem('qgr_totalPlays', String(this._totalPlays));
    } catch (e) { /* localStorage 不可用时静默失败 */ }
  },

  load() {
    try {
      const inv = localStorage.getItem('qgr_inventory');
      this._inventory = inv ? JSON.parse(inv) : { hehuanhua: 0 };

      const unl = localStorage.getItem('qgr_unlocked');
      this._unlocked = unl ? JSON.parse(unl) : [];

      const end = localStorage.getItem('qgr_ending');
      this._endingTriggered = end === 'true';

      const sta = localStorage.getItem('qgr_stamina');
      this._stamina = sta ? parseInt(sta, 10) : 20;

      const tp = localStorage.getItem('qgr_totalPlays');
      this._totalPlays = tp ? parseInt(tp, 10) : 0;
    } catch (e) {
      this._inventory = { hehuanhua: 0 };
      this._unlocked = [];
      this._endingTriggered = false;
      this._stamina = 20;
      this._totalPlays = 0;
    }
    // 确保合欢花始终存在
    if (this._inventory.hehuanhua === undefined) this._inventory.hehuanhua = 0;
  },

  resetAll() {
    this._inventory = { hehuanhua: 0 };
    this._unlocked = [];
    this._endingTriggered = false;
    this._stamina = 20;
    this._totalPlays = 0;
    this.save();
  },

  // ---------- 背包操作 ----------
  getInventory(id) {
    return this._inventory[id] || 0;
  },

  addEvidence(id, count = 1) {
    if (!this._inventory[id]) this._inventory[id] = 0;
    this._inventory[id] += count;
    this.markUnlocked(id);
    this.save();
  },

  removeEvidence(id, count = 1) {
    const cur = this._inventory[id] || 0;
    if (cur < count) return false;
    this._inventory[id] = cur - count;
    this.save();
    return true;
  },

  // 是否已解锁（首次合成出）
  isUnlocked(id) {
    return this._unlocked.includes(id);
  },

  markUnlocked(id) {
    if (!this._unlocked.includes(id)) {
      this._unlocked.push(id);
      this.save();
    }
  },

  // 计算进度（已解锁数量 / 7）
  getProgress() {
    return this._unlocked.length;
  },

  isEndingTriggered() {
    return this._endingTriggered;
  },

  triggerEnding() {
    this._endingTriggered = true;
    this.save();
  },

  // ---------- 体力 ----------
  getStamina() {
    return this._stamina;
  },

  consumeStamina(n = 1) {
    if (this._stamina < n) return false;
    this._stamina -= n;
    this.save();
    return true;
  },

  restoreStamina() {
    this._stamina = 20;
    this.save();
  },

  // ---------- 局数 ----------
  getTotalPlays() {
    return this._totalPlays;
  },

  incrementPlays() {
    this._totalPlays++;
    this.save();
  },

  // ---------- 同步证据进度到 UI ----------
  refreshEviSlots() {
    document.querySelectorAll('.evi-slot').forEach(slot => {
      const eviId = slot.dataset.evi;
      // 合欢花特殊逻辑：只要打过一局即点亮
      if (eviId === 'hehuanhua' && this._totalPlays > 0) {
        this.markUnlocked('hehuanhua');
        slot.classList.add('unlocked');
      } else if (this._unlocked.includes(eviId) || (this._inventory[eviId] || 0) > 0) {
        slot.classList.add('unlocked');
      } else {
        slot.classList.remove('unlocked');
      }
    });
    // 主界面进度条
    const pct = Math.min(100, (this._unlocked.length / 7) * 100);
    const fill = document.getElementById('progress-fill');
    if (fill) fill.style.width = pct + '%';

    // 主界面背包文本 + 收集状态提示
    const invText = document.getElementById('inventory-text');
    if (invText) {
      const parts = Object.entries(this._inventory)
        .filter(([_, c]) => c > 0)
        .map(([id, c]) => {
          const e = this.EVIDENCE_TREE.find(x => x.id === id);
          return e ? `${e.name} x${c}` : '';
        });

      // 特殊状态提示
      const unlockedCount = this._unlocked.length;
      if (this._unlocked.includes('xiaoxiang')) {
        invText.textContent = '👑 证据已呈递御前！';
      } else if (unlockedCount === 6) {
        invText.textContent = '⚗️ 还差最后一步——合成小像！';
      } else {
        invText.textContent = parts.length ? '当前持有：' + parts.join('  ') : '当前持有：空';
      }
    }
  },

  // ---------- 合成 ----------
  canSynthesize(lowerId) {
    return this.getInventory(lowerId) >= 2;
  },

  synthesize(lowerId) {
    if (!this.canSynthesize(lowerId)) return null;
    const higherId = this.getUpgradedId(lowerId);
    if (!higherId) return null;
    this.removeEvidence(lowerId, 2);
    this.addEvidence(higherId, 1);
    const isFirst = !this.isUnlocked(higherId);
    if (isFirst) this.markUnlocked(higherId);
    this.save();
    return { higherId, isFirst };
  },
};
