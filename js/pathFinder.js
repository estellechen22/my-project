/* =========================================================================
   pathFinder.js — 连连看寻路（折点 ≤ 2，支持边沿消除）
   棋盘外虚拟通道视为可通行空间，同边棋子可从外部绕行消除。
   ========================================================================= */

const PathFinder = {
  /**
   * 判断某个坐标在扩展棋盘上是否为空（可通行）
   * 棋盘外虚拟通道（-1 / ROWS / -1 / COLS）视为空
   */
  _isEmpty(board, r, c) {
    const ROWS = board.length;
    const COLS = board[0].length;
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true; // 虚拟通道
    return board[r][c] === 0;
  },

  /**
   * 判断一排（从 c1 到 c2，不包含端点）是否全部可通行
   */
  _rowClear(board, r, c1, c2) {
    const minC = Math.min(c1, c2);
    const maxC = Math.max(c1, c2);
    for (let c = minC + 1; c < maxC; c++) {
      if (!this._isEmpty(board, r, c)) return false;
    }
    return true;
  },

  /**
   * 判断一列（从 r1 到 r2，不包含端点）是否全部可通行
   */
  _colClear(board, c, r1, r2) {
    const minR = Math.min(r1, r2);
    const maxR = Math.max(r1, r2);
    for (let r = minR + 1; r < maxR; r++) {
      if (!this._isEmpty(board, r, c)) return false;
    }
    return true;
  },

  /**
   * 判断两个格子是否可连通（折点 ≤ 2，支持边沿）
   */
  canConnect(board, r1, c1, r2, c2) {
    const ROWS = board.length;
    const COLS = board[0].length;

    if (r1 === r2 && c1 === c2) return false;
    if (board[r1][c1] !== board[r2][c2]) return false;
    if (board[r1][c1] === 0) return false;

    // ===== 0 折：同一直线 =====
    if (r1 === r2 && this._rowClear(board, r1, c1, c2)) return true;
    if (c1 === c2 && this._colClear(board, c1, r1, r2)) return true;

    // ===== 1 折：L 形 =====
    // 拐点 A: (r1, c2)
    if (this._isEmpty(board, r1, c2)) {
      if (this._rowClear(board, r1, c1, c2) && this._colClear(board, c2, r1, r2)) return true;
    }
    // 拐点 B: (r2, c1)
    if (this._isEmpty(board, r2, c1)) {
      if (this._rowClear(board, r2, c1, c2) && this._colClear(board, c1, r1, r2)) return true;
    }

    // ===== 2 折：Z/U 形 =====
    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];

    // 从 (r1, c1) 四个方向延伸搜索中间拐点
    for (const [dr, dc] of dirs) {
      let r = r1 + dr;
      let c = c1 + dc;

      // 持续延伸直到碰到障碍物
      // 注意：扩展范围覆盖 -1 ~ ROWS, -1 ~ COLS（虚拟通道）
      const inBounds = (rr, cc) => rr >= -1 && rr <= ROWS && cc >= -1 && cc <= COLS;

      while (inBounds(r, c) && this._isEmpty(board, r, c)) {
        // 从 (r, c) 到 (r2, c2) 看是否可用 1 折到达
        if (this._oneCornerConnect(board, r, c, r2, c2, ROWS, COLS)) return true;
        r += dr;
        c += dc;
      }
    }

    return false;
  },

  /**
   * 判断 (r1,c1) 到 (r2,c2) 是否 1 折连通（内部辅助，r1,c1 可为虚拟通道）
   */
  _oneCornerConnect(board, r1, c1, r2, c2, ROWS, COLS) {
    if (!this._isEmpty(board, r1, c1)) return false;

    // 拐点 A: (r1, c2)
    if (this._isEmpty(board, r1, c2)) {
      if (this._rowClear(board, r1, c1, c2) && this._colClear(board, c2, r1, r2)) return true;
    }
    // 拐点 B: (r2, c1)
    if (this._isEmpty(board, r2, c1)) {
      if (this._rowClear(board, r2, c1, c2) && this._colClear(board, c1, r1, r2)) return true;
    }
    return false;
  },

  /**
   * 检测棋盘是否无解
   */
  hasNoSolution(board) {
    const ROWS = board.length;
    const COLS = board[0].length;
    const groups = {};
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const val = board[r][c];
        if (val > 0) {
          if (!groups[val]) groups[val] = [];
          groups[val].push([r, c]);
        }
      }
    }
    for (const val in groups) {
      const cells = groups[val];
      for (let i = 0; i < cells.length; i++) {
        for (let j = i + 1; j < cells.length; j++) {
          const [r1, c1] = cells[i];
          const [r2, c2] = cells[j];
          if (this.canConnect(board, r1, c1, r2, c2)) return false;
        }
      }
    }
    return true;
  },

  /**
   * 寻路：返回从 (r1,c1) 到 (r2,c2) 的路径坐标数组
   * 返回 [{r, c}, ...] 包含起点、拐点、终点，或 null（无通路）
   *
   * 规则：路径只由水平和垂直段组成，所有拐点均为 90° 直角。
   * - 0 折 → 直线（无拐点）
   * - 1 折 → L 形（1 个直角拐点）
   * - 2 折 → Z/U 形（2 个直角拐点）
   */
  findPath(board, r1, c1, r2, c2) {
    const ROWS = board.length;
    const COLS = board[0].length;

    if (r1 === r2 && c1 === c2) return null;
    if (board[r1][c1] !== board[r2][c2]) return null;
    if (board[r1][c1] === 0) return null;

    // ===== 0 折 =====
    if (r1 === r2 && this._rowClear(board, r1, c1, c2)) {
      return [{ r: r1, c: c1 }, { r: r2, c: c2 }];
    }
    if (c1 === c2 && this._colClear(board, c1, r1, r2)) {
      return [{ r: r1, c: c1 }, { r: r2, c: c2 }];
    }

    // ===== 1 折：L 形 =====
    // 拐点 A: (r1, c2)
    if (this._isEmpty(board, r1, c2)) {
      if (this._rowClear(board, r1, c1, c2) && this._colClear(board, c2, r1, r2)) {
        return [{ r: r1, c: c1 }, { r: r1, c: c2 }, { r: r2, c: c2 }];
      }
    }
    // 拐点 B: (r2, c1)
    if (this._isEmpty(board, r2, c1)) {
      if (this._rowClear(board, r2, c1, c2) && this._colClear(board, c1, r1, r2)) {
        return [{ r: r1, c: c1 }, { r: r2, c: c1 }, { r: r2, c: c2 }];
      }
    }

    // ===== 2 折：Z/U 形 =====
    const dirs = [[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dr, dc] of dirs) {
      let r = r1 + dr;
      let c = c1 + dc;
      const inBounds = (rr, cc) => rr >= -1 && rr <= ROWS && cc >= -1 && cc <= COLS;

      while (inBounds(r, c) && this._isEmpty(board, r, c)) {
        // 从 (r, c) 到 (r2, c2) 尝试 1 折
        // 拐点 C: (r, c2)
        if (this._isEmpty(board, r, c2)) {
          if (this._rowClear(board, r, c, c2) && this._colClear(board, c2, r, r2)) {
            return [{ r: r1, c: c1 }, { r, c }, { r, c: c2 }, { r: r2, c: c2 }];
          }
        }
        // 拐点 D: (r2, c)
        if (this._isEmpty(board, r2, c)) {
          if (this._colClear(board, c, r, r2) && this._rowClear(board, r2, c, c2)) {
            return [{ r: r1, c: c1 }, { r, c }, { r: r2, c }, { r: r2, c: c2 }];
          }
        }
        r += dr;
        c += dc;
      }
    }

    return null;
  },
};
