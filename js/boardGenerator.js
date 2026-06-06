/* =========================================================================
   boardGenerator.js — 连连看棋盘生成器
   ========================================================================= */

const CHAR_COUNT = 10; // 10 种人物图案

const BoardGenerator = {
  /**
   * 生成一个有解的连连看棋盘
   * @param {number} rows - 行数（默认 8）
   * @param {number} cols - 列数（默认 10）
   * @returns {number[][]} board - 二维数组，值 1~10 表示图案ID
   */
  generate(rows = 8, cols = 10) {
    const total = rows * cols;
    if (total % 2 !== 0) throw new Error('棋盘格数必须为偶数');

    // 随机分配图案，每种图案出现偶数次
    const pairs = total / 2;
    const values = [];
    for (let i = 0; i < pairs; i++) {
      const type = (i % CHAR_COUNT) + 1;
      values.push(type, type);
    }
    // 洗牌
    this._shuffle(values);

    // 填入二维数组
    const board = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        row.push(values[r * cols + c]);
      }
      board.push(row);
    }

    // 检查是否有解；如果无解则重新生成（递归，但限制层数）
    if (PathFinder.hasNoSolution(board)) {
      return this.generate(rows, cols);
    }

    return board;
  },

  _shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  },

  /** 移除一对并返回新棋盘 */
  removePair(board, r1, c1, r2, c2) {
    board[r1][c1] = 0;
    board[r2][c2] = 0;
    return board;
  },

  /**
   * 自动洗牌重排（保留空格位置）
   */
  reshuffle(board) {
    const ROWS = board.length;
    const COLS = board[0].length;

    // 收集所有非空格子的值
    const values = [];
    const positions = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (board[r][c] !== 0) {
          values.push(board[r][c]);
          positions.push([r, c]);
        }
      }
    }

    // 洗牌值
    this._shuffle(values);

    // 放回
    positions.forEach(([r, c], i) => {
      board[r][c] = values[i];
    });

    return board;
  },

  /**
   * 统计剩余配对数量
   */
  countRemaining(board) {
    let count = 0;
    for (let r = 0; r < board.length; r++) {
      for (let c = 0; c < board[0].length; c++) {
        if (board[r][c] !== 0) count++;
      }
    }
    return count / 2;
  },

  /**
   * 将棋盘数据拷贝一份（深拷贝）
   */
  clone(board) {
    return board.map(row => [...row]);
  },
};
