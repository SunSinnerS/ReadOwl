/**
 * ShelfView.js
 * ─────────────────────────────────────────────
 * Renderiza as 3 prateleiras: Currently Reading,
 * Next Up e Finished.
 * ─────────────────────────────────────────────
 */
class ShelfView {
  /**
   * @param {Function} onBookClick - callback(book) ao clicar em um livro
   */
  constructor(onBookClick) {
    this.onBookClick = onBookClick;

    this._shelves = {
      reading:  { elementId: 'shelfReading',  size: 'lg', showProgress: true  },
      next:     { elementId: 'shelfNext',      size: 'md', showProgress: false },
      finished: { elementId: 'shelfFinished',  size: 'md', showProgress: false },
    };
  }

  /**
   * Renderiza todas as prateleiras.
   * @param {object[]} books - lista completa de livros
   */
  render(books) {
    for (const [shelf, config] of Object.entries(this._shelves)) {
      const list = books.filter(b => b.shelf === shelf);
      this._renderShelf(config.elementId, list, config.size, config.showProgress);
    }
    this._bindClicks(books);
  }

  /* ── private ── */

  _renderShelf(elementId, books, size, showProgress) {
    const el = document.getElementById(elementId);
    if (!el) return;

    if (!books.length) {
      el.innerHTML = '<div class="empty-shelf">No books here yet.</div>';
      return;
    }

    el.innerHTML = books.map(b => this._bookCardHTML(b, size, showProgress)).join('');
  }

  _bookCardHTML(book, size, showProgress) {
    const pct        = book.pages > 0 ? Math.round((book.currentPage / book.pages) * 100) : 0;
    const colorClass = CoverManager.colorClass(book.id);
    const coverImg   = book.cover
      ? `<img src="${this._esc(book.cover)}" alt="" loading="lazy" onerror="this.style.display='none'"/>`
      : `<div class="book-label"><div class="book-label-title">${this._esc(book.title)}</div></div>`;

    const progress = showProgress && book.shelf === 'reading' ? `
      <div class="book-progress">
        <div class="book-progress-fill" style="width:${pct}%"></div>
      </div>` : '';

    return `
      <div class="book-item" data-book-id="${book.id}">
        <div class="book-cover book-${size} ${colorClass}">
          ${coverImg}
        </div>
        ${progress}
        <div class="book-tooltip">
          ${this._esc(book.title)}<br>
          <small>${this._esc(book.author)}</small>
        </div>
      </div>
    `;
  }

  _bindClicks(books) {
    document.querySelectorAll('.book-item[data-book-id]').forEach(el => {
      el.addEventListener('click', () => {
        const id   = Number(el.dataset.bookId);
        const book = books.find(b => b.id === id);
        if (book) this.onBookClick(book);
      });
    });
  }

  _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
}
