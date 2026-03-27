/**
 * ToastManager.js
 * ─────────────────────────────────────────────
 * Gerencia notificações toast no topo-direito.
 * Tipos: 'success' | 'error' | 'info' (default)
 * ─────────────────────────────────────────────
 */
class ToastManager {
  /**
   * @param {string} containerId - id do elemento container no DOM
   * @param {number} duration     - milissegundos de exibição
   */
  constructor(containerId = 'toastContainer', duration = 3200) {
    this.container = document.getElementById(containerId);
    this.duration  = duration;
  }

  /**
   * Exibe um toast.
   * @param {string} message
   * @param {'success'|'error'|'info'} type
   */
  show(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${this._icon(type)}</span> ${this._escape(message)}`;
    this.container.appendChild(el);
    setTimeout(() => el.remove(), this.duration);
  }

  success(msg) { this.show(msg, 'success'); }
  error(msg)   { this.show(msg, 'error'); }
  info(msg)    { this.show(msg, 'info'); }

  /* ── private ── */
  _icon(type) {
    return { success: '✅', error: '❌', info: 'ℹ️' }[type] ?? 'ℹ️';
  }
  _escape(s) {
    return String(s)
      .replace(/&/g,'&amp;')
      .replace(/</g,'&lt;')
      .replace(/>/g,'&gt;');
  }
}
