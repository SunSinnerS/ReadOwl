/**
 * NavigationManager.js
 * ─────────────────────────────────────────────
 * Controla:
 *  - Tabs (Shelves / All Books)
 *  - Links do sidebar
 *  - Sidebar "Continue Reading"
 *  - Campo de busca
 * ─────────────────────────────────────────────
 */
class NavigationManager {
  /**
   * @param {object} callbacks
   * @param {Function} callbacks.onTabChange   - (tab: 'shelves'|'allbooks')
   * @param {Function} callbacks.onSearch      - (query: string)
   * @param {Function} callbacks.onNavPage     - (page: string)
   * @param {Function} callbacks.onContinue    - () clicou em "Continue Reading"
   */
  constructor({ onTabChange, onSearch, onNavPage, onContinue }) {
    this.onTabChange = onTabChange || (() => {});
    this.onSearch    = onSearch    || (() => {});
    this.onNavPage   = onNavPage   || (() => {});
    this.onContinue  = onContinue  || (() => {});

    this.currentTab         = 'shelves';
    this.activeShelfFilter  = null;

    this._bindTabs();
    this._bindSearch();
    this._bindNav();
    this._bindContinue();
  }

  /* ─────────────────────────────────────
     TABS
  ───────────────────────────────────── */

  /** Muda tab programaticamente */
  switchTab(tab) {
    this.currentTab = tab;

    document.querySelectorAll('.tab').forEach(el => {
      el.classList.toggle('active', el.dataset.tab === tab);
    });

    const viewShelves  = document.getElementById('viewShelves');
    const viewAllBooks = document.getElementById('viewAllBooks');
    viewShelves.classList.toggle('hidden',  tab !== 'shelves');
    viewAllBooks.classList.toggle('hidden', tab !== 'allbooks');

    this.onTabChange(tab);
  }

  /** Vai para All Books filtrando uma prateleira */
  goToShelfFilter(shelf) {
    this.activeShelfFilter = shelf;
    this.switchTab('allbooks');
    this.onSearch('');
  }

  clearFilter() {
    this.activeShelfFilter = null;
  }

  /* ─────────────────────────────────────
     SIDEBAR NAV
  ───────────────────────────────────── */

  setActivePage(page) {
    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });
  }

  /* ─────────────────────────────────────
     CONTINUE READING (sidebar footer)
  ───────────────────────────────────── */

  renderContinueReading(book) {
    const el = document.getElementById('footerBook');
    if (!el) return;

    if (!book) {
      el.innerHTML = `<small style="color:var(--text-muted)">No active books.</small>`;
      return;
    }

    const pct        = book.pages > 0 ? Math.round((book.currentPage / book.pages) * 100) : 0;
    const colorClass = CoverManager.colorClass(book.id);
    const coverHTML  = book.cover
      ? `<img style="width:100%;height:100%;object-fit:cover" src="${this._esc(book.cover)}" alt="" onerror="this.style.display='none'"/>`
      : '';

    el.innerHTML = `
      <div class="footer-cover ${colorClass}">${coverHTML}</div>
      <div class="footer-book-info">
        <div class="footer-book-title">${this._esc(book.title)}</div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>
        <div class="progress-pct">${pct}%</div>
      </div>
    `;
  }

  /* ─────────────────────────────────────
     SEARCH VALUE
  ───────────────────────────────────── */

  getSearchQuery() {
    return (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  }

  clearSearch() {
    const el = document.getElementById('searchInput');
    if (el) el.value = '';
  }

  /* ─────────────────────────────────────
     PRIVATE BINDS
  ───────────────────────────────────── */

  _bindTabs() {
    document.querySelectorAll('.tab[data-tab]').forEach(el => {
      el.addEventListener('click', () => this.switchTab(el.dataset.tab));
    });
  }

  _bindSearch() {
    const input = document.getElementById('searchInput');
    if (!input) return;
    input.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      if (q && this.currentTab === 'shelves') {
        this.switchTab('allbooks');
      }
      this.onSearch(q);
    });
  }

  _bindNav() {
    /* Sidebar links */
    document.getElementById('mainNav')?.addEventListener('click', (e) => {
      const item = e.target.closest('.nav-item[data-page]');
      if (!item) return;
      const page = item.dataset.page;
      this.setActivePage(page);
      this.onNavPage(page);
    });

    /* "Full shelf" links */
    document.getElementById('linkNext')?.addEventListener('click', () => this.goToShelfFilter('next'));
    document.getElementById('linkFinished')?.addEventListener('click', () => this.goToShelfFilter('finished'));
  }

  _bindContinue() {
    document.getElementById('sidebarContinue')?.addEventListener('click', () => this.onContinue());
  }

  _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
}
