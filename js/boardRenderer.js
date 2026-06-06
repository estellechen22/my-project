/* =========================================================================
   boardRenderer.js — 连连看棋盘渲染与交互
   ========================================================================= */

const BoardRenderer = {
  board: null,       // 当前棋盘数据
  rows: 10,
  cols: 8,
  selected: null,    // 当前选中的格子 { r, c }
  isAnimating: false,

  /** 人物图案（索引 1~10 对应棋盘方块类型） */
  CHAR_NAMES: [
    '',          // 0 (unused)
    '熹妃',      // 1
    '嬛嬛',      // 2
    '皇帝',      // 3
    '皇后',      // 4
    '华妃',      // 5
    '敬妃',      // 6
    '沈眉庄',    // 7
    '苏培盛',    // 8
    '淳常在',    // 9
    '叶澜依',    // 10
  ],

  /**
   * 初始化新游戏
   */
  initGame() {
    this.board = BoardGenerator.generate(this.rows, this.cols);
    this.selected = null;
    this.isAnimating = false;
    this.render();
    this.updatePairCount();
  },

  /**
   * 渲染棋盘到 DOM
   */
  render() {
    const container = document.getElementById('game-board');
    if (!container) return;
    container.innerHTML = '';

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const tile = document.createElement('div');
        tile.className = 'game-tile';
        tile.dataset.r = r;
        tile.dataset.c = c;

        const val = this.board[r][c];
        if (val === 0) {
          tile.classList.add('removed');
        } else {
          const img = document.createElement('img');
          img.src = `assets/characters/${val}.png`;
          img.alt = this.CHAR_NAMES[val] || '';
          img.className = 'tile-img';
          tile.appendChild(img);
          tile.title = this.CHAR_NAMES[val] || '';
          tile.addEventListener('click', () => this.onTileClick(r, c));
        }

        container.appendChild(tile);
      }
    }

    // 清除选中状态
    this.selected = null;
  },

  /**
   * 点击格子
   */
  onTileClick(r, c) {
    if (this.isAnimating) return;
    const val = this.board[r][c];
    if (val === 0) return;

    if (this.selected === null) {
      // 第一次选中
      this.selected = { r, c };
      this.highlightTile(r, c, true);
    } else {
      const { r: r1, c: c1 } = this.selected;
      if (r1 === r && c1 === c) {
        // 取消选中
        this.highlightTile(r, c, false);
        this.selected = null;
        return;
      }

      // 第二次点击，判断是否可以消除
      if (this.board[r1][c1] === val && PathFinder.canConnect(this.board, r1, c1, r, c)) {
        // 可消除
        this.removePair(r1, c1, r, c);
      } else {
        // 不可消除，取消旧的选中，选中新的
        this.highlightTile(r1, c1, false);
        this.selected = { r, c };
        this.highlightTile(r, c, true);
      }
    }
  },

  /**
   * 高亮/取消高亮某个格子
   */
  highlightTile(r, c, on) {
    const idx = r * this.cols + c;
    const tiles = document.getElementById('game-board').children;
    if (tiles[idx]) {
      if (on) {
        tiles[idx].classList.add('selected');
      } else {
        tiles[idx].classList.remove('selected');
      }
    }
  },

  /**
   * 绘制消除路径折线动画
   * @param {Array<{r:number,c:number}>} path - 路径坐标数组（起点→拐点→终点）
   * @returns {Promise} 动画完成后 resolve
   */
  _showConnectLine(path) {
    return new Promise(resolve => {
      const board = document.getElementById('game-board');
      const boardRect = board.getBoundingClientRect();

      // 确保 board 为 SVG 提供定位上下文
      board.style.position = 'relative';

      // 创建或获取 SVG 覆盖层
      let svg = document.getElementById('connect-line-svg');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.id = 'connect-line-svg';
        svg.style.cssText =
          'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:15;overflow:visible;';
        board.appendChild(svg);
      }
      svg.innerHTML = '';

      // 计算路径各点的像素坐标（相对于 board）
      // 支持棋盘外虚拟通道点（r/c 可能为 -1 或 rows/cols）
      const pointCoords = path.map(p => {
        let x, y;

        if (p.r >= 0 && p.r < this.rows && p.c >= 0 && p.c < this.cols) {
          // —— 棋盘内有效点：取 tile 中心 ——
          const idx = p.r * this.cols + p.c;
          const tile = board.children[idx];
          if (!tile) return null;
          const rect = tile.getBoundingClientRect();
          x = rect.left - boardRect.left + rect.width / 2;
          y = rect.top - boardRect.top + rect.height / 2;
        } else {
          // —— 虚拟通道点：以最近的合法 tile 为参考推算位置 ——
          const refR = Math.max(0, Math.min(p.r, this.rows - 1));
          const refC = Math.max(0, Math.min(p.c, this.cols - 1));
          const refIdx = refR * this.cols + refC;
          const refTile = board.children[refIdx];
          if (!refTile) return null;
          const rt = refTile.getBoundingClientRect();
          const tw = rt.width;
          const th = rt.height;

          if (p.c < 0) {
            x = rt.left - boardRect.left - tw * 0.3; // 左侧虚拟通道
          } else if (p.c >= this.cols) {
            x = rt.right - boardRect.left + tw * 0.3; // 右侧虚拟通道
          } else {
            x = rt.left - boardRect.left + tw / 2;
          }

          if (p.r < 0) {
            y = rt.top - boardRect.top - th * 0.3; // 上方虚拟通道
          } else if (p.r >= this.rows) {
            y = rt.bottom - boardRect.top + th * 0.3; // 下方虚拟通道
          } else {
            y = rt.top - boardRect.top + th / 2;
          }
        }

        return { x, y };
      });

      // 过滤无效点
      const validPoints = pointCoords.filter(pt => pt !== null);
      if (validPoints.length < 2) { resolve(); return; }

      // 构建 polyline points 字符串
      const pointsStr = validPoints.map(pt => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

      // 创建折线元素
      const polyline = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      polyline.setAttribute('points', pointsStr);
      polyline.setAttribute('fill', 'none');
      polyline.setAttribute('stroke', '#E8D48B');
      polyline.setAttribute('stroke-width', '3.5');
      polyline.setAttribute('stroke-linejoin', 'round');
      polyline.setAttribute('stroke-linecap', 'round');

      // 先加入 DOM 才能获取 totalLength
      svg.appendChild(polyline);

      // 等待一帧让浏览器完成布局
      requestAnimationFrame(() => {
        const totalLen = polyline.getTotalLength();

        // 初始化：dashoffset = 全长（线条完全隐藏）
        polyline.setAttribute('stroke-dasharray', totalLen);
        polyline.setAttribute('stroke-dashoffset', totalLen);

        // 再加一个发光描边
        const glow = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        glow.setAttribute('points', pointsStr);
        glow.setAttribute('fill', 'none');
        glow.setAttribute('stroke', '#FFF8DC');
        glow.setAttribute('stroke-width', '6');
        glow.setAttribute('stroke-linejoin', 'round');
        glow.setAttribute('stroke-linecap', 'round');
        glow.setAttribute('stroke-dasharray', totalLen);
        glow.setAttribute('stroke-dashoffset', totalLen);
        glow.setAttribute('opacity', '0.4');
        svg.insertBefore(glow, polyline);

        // 再等一帧后启动过渡动画
        requestAnimationFrame(() => {
          glow.style.transition = 'stroke-dashoffset 0.3s ease-out';
          glow.style.strokeDashoffset = '0';
          polyline.style.transition = 'stroke-dashoffset 0.3s ease-out';
          polyline.style.strokeDashoffset = '0';
        });
      });

      // 动画完成后清理
      setTimeout(() => {
        svg.remove();
        resolve();
      }, 380);
    });
  },

  /**
   * 移除一对方块
   */
  async removePair(r1, c1, r2, c2) {
    this.isAnimating = true;

    // 清除高亮
    this.highlightTile(r1, c1, false);
    this.highlightTile(r2, c2, false);

    // 获取路径并播放连线动画
    const path = PathFinder.findPath(this.board, r1, c1, r2, c2);
    if (path) {
      await this._showConnectLine(path);
    }

    // 数据更新
    BoardGenerator.removePair(this.board, r1, c1, r2, c2);

    // DOM 更新
    const tiles = document.getElementById('game-board').children;
    const idx1 = r1 * this.cols + c1;
    const idx2 = r2 * this.cols + c2;
    if (tiles[idx1]) { tiles[idx1].classList.add('removed'); tiles[idx1].textContent = ''; }
    if (tiles[idx2]) { tiles[idx2].classList.add('removed'); tiles[idx2].textContent = ''; }

    this.selected = null;
    this.updatePairCount();

    // 延迟检测
    setTimeout(() => {
      this.isAnimating = false;
      // 检测是否通关
      if (this.checkWin()) return;
      // 检测是否无解
      this.checkNoSolution();
    }, 50);
  },

  /**
   * 更新配对计数
   */
  updatePairCount() {
    const count = BoardGenerator.countRemaining(this.board);
    const el = document.getElementById('pair-count');
    if (el) el.textContent = count;
  },

  /**
   * 检测是否通关（无剩余方块）
   */
  checkWin() {
    const remaining = BoardGenerator.countRemaining(this.board);
    if (remaining === 0) {
      // 通关消耗 2 点体力
      if (!StaminaSystem.consume(2)) {
        // 理论上不会发生（体力足够才能开始），以防万一
      }

      const dropCount = Math.floor(Math.random() * 4) + 5; // 5~8
      GameState.addEvidence('hehuanhua', dropCount);
      GameState.incrementPlays();
      GameState.refreshEviSlots();

      // 显示通关动画弹窗（带合欢花掉落效果）
      const overlay = document.createElement('div');
      overlay.className = 'game-overlay';
      // 掉落合欢花粒子
      let flowers = '';
      for (let i = 0; i < dropCount; i++) {
        const left = 20 + Math.random() * 60;
        const delay = Math.random() * 0.5;
        flowers += `<span class="flower-particle" style="left:${left}%;animation-delay:${delay}s">🌸</span>`;
      }
      overlay.innerHTML = `
        <div class="overlay-text">🎉 后宫搜寻完成！</div>
        <div class="flower-rain">${flowers}</div>
        <div class="overlay-sub">
          <span class="drop-evidence"><img class="evidence-img evidence-img-sm" src="assets/evidence/hehuanhua.png" alt="合欢花"> 合欢花</span>
          <span class="drop-count">x${dropCount}</span>
        </div>
        <div class="overlay-desc">祺贵人获得了一些线索…</div>
        <button class="overlay-btn" id="overlay-btn-ok">前　往　合　成</button>
      `;
      document.getElementById('page-game').appendChild(overlay);

      // 如果小像已解锁 → 游戏已通关，回主界面；否则前往合成
      if (GameState.isUnlocked('xiaoxiang')) {
        document.getElementById('overlay-btn-ok').textContent = '确　认';
        document.getElementById('overlay-btn-ok').onclick = () => {
          overlay.remove();
          UIManager.showPage('page-main');
        };
      } else {
        document.getElementById('overlay-btn-ok').onclick = () => {
          overlay.remove();
          UIManager.showPage('page-synthesis');
          UIManager.initSynthesis();
        };
      }
      return true;
    }
    return false;
  },

  /**
   * 检测无解 → 自动洗牌
   */
  checkNoSolution() {
    if (PathFinder.hasNoSolution(this.board)) {
      BoardGenerator.reshuffle(this.board);
      this.render();
      this.updatePairCount();
      // 显示提示
      const footer = document.querySelector('.game-footer');
      const msg = document.createElement('span');
      msg.textContent = '♻️ 已自动洗牌';
      msg.style.cssText = 'color:var(--gold);font-size:12px;margin-left:12px;';
      footer.appendChild(msg);
      setTimeout(() => msg.remove(), 2000);
    }
  },
};
