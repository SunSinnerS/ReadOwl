/**
 * AllBooksView.js
 * ─────────────────────────────────────────────
 * Renderiza o grid "All Books" com todos os
 * livros filtráveis por prateleira e busca.
 * ─────────────────────────────────────────────
 */
class AllBooksView {
  /**
   * @param {Function} onBookClick     - callback(book)
   * @param {Function} onCoverClick    - callback(book) ao clicar na capa
   */
  constructor(onBookClick, onCoverClick) {
    this.onBookClick  = onBookClick;
    this.onCoverClick = onCoverClick;
    this._gridEl = document.getElementById('allBooksGrid');
  }

  /**
   * Renderiza o grid.
   * @param {object[]} books
   */
  render(books) {
    if (!this._gridEl) return;

    if (!books.length) {
      this._gridEl.innerHTML = `
        <div class="empty-shelf" style="grid-column:1/-1">
          📭 No books found.
        </div>`;
      return;
    }

    this._gridEl.innerHTML = books.map(b => this._gridCardHTML(b)).join('');
    this._bindClicks(books);
  }

  /* ── private ── */

  _gridCardHTML(book) {
    const colorClass = CoverManager.colorClass(book.id);
    const coverImg   = book.cover
      ? `<img src="${this._esc(book.cover)}" alt="" loading="lazy" onerror="this.style.display='none'"/>`
      : `<div class="book-label"><div class="book-label-title">${this._esc(book.title)}</div></div>`;

    const shelfTag   = {
      reading:  'shelf-tag-reading',
      next:     'shelf-tag-next',
      finished: 'shelf-tag-finished',
    }[book.shelf] || '';
    const shelfLabel = { reading:'Reading', next:'Next up', finished:'Finished' }[book.shelf] || book.shelf;

    return `
      <div class="grid-book-item" data-book-id="${book.id}">
        <div class="grid-book-cover ${colorClass}" data-cover-book-id="${book.id}">
          ${coverImg}
          <div class="cover-edit-hint">✏️<span>Edit</span></div>
        </div>
        <div class="grid-book-title">${this._esc(book.title)}</div>
        <div class="grid-book-author">${this._esc(book.author)}</div>
        <span class="grid-book-shelf ${shelfTag}">${shelfLabel}</span>
      </div>
    `;
  }

  _bindClicks(books) {
    /* Click no card inteiro → detalhe */
    this._gridEl.querySelectorAll('.grid-book-item').forEach(el => {
      el.addEventListener('click', (e) => {
        /* Se clicou na capa → editor de capa */
        if (e.target.closest('.grid-book-cover')) {
          const id   = Number(e.target.closest('.grid-book-cover').dataset.coverBookId);
          const book = books.find(b => b.id === id);
          if (book && this.onCoverClick) { this.onCoverClick(book); return; }
        }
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
