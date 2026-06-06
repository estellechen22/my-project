/* =========================================================================
   staminaSystem.js — 体力系统
   ========================================================================= */

const StaminaSystem = {
  /**
   * 消耗体力（默认 1 点，用于连连看通关时消耗 2 点）
   * @param {number} n - 消耗数量
   * @returns {boolean} 是否成功消耗
   */
  consume(n = 1) {
    if (GameState.getStamina() < n) return false;
    GameState.consumeStamina(n);
    this.updateUI();
    return true;
  },

  /**
   * 恢复满体力
   */
  restore() {
    GameState.restoreStamina();
    this.updateUI();
  },

  /**
   * 更新所有页面的体力显示
   */
  updateUI() {
    const stamina = GameState.getStamina();
    document.querySelectorAll('.stamina-display span').forEach(el => {
      el.textContent = stamina;
    });
  },

  /**
   * 显示体力耗尽弹窗
   */
  showExhaustedModal() {
    const modal = document.getElementById('modal-stamina');
    if (modal) modal.style.display = 'flex';
  },

  /**
   * 隐藏体力耗尽弹窗
   */
  hideExhaustedModal() {
    const modal = document.getElementById('modal-stamina');
    if (modal) modal.style.display = 'none';
  },
};
