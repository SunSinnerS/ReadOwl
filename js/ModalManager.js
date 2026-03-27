/**
 * ModalManager.js
 * ─────────────────────────────────────────────
 * Controla o modal único da aplicação.
 * Possui métodos para abrir diferentes "views":
 *  - openBookDetail(book)
 *  - openAddBook()
 *  - openCoverEditor(book)
 *  - openProfile(user, stats)
 * ─────────────────────────────────────────────
 */
class ModalManager {
  /**
   * @param {object} deps - dependências injetadas
   * @param {BookStore}    deps.store
   * @param {CoverManager} deps.coverManager
   * @param {ToastManager} deps.toast
   * @param {Function}     deps.onSave    - callback após salvar livro
   * @param {Function}     deps.onDelete  - callback após deletar livro
   * @param {Function}     deps.onProfile - callback após salvar perfil
   */
  constructor({ store, coverManager, toast, onSave, onDelete, onProfile }) {
    this.store        = store;
    this.coverManager = coverManager;
    this.toast        = toast;
    this.onSave       = onSave    || (() => {});
    this.onDelete     = onDelete  || (() => {});
    this.onProfile    = onProfile || (() => {});

    this._overlay    = document.getElementById('modalOverlay');
    this._modal      = document.getElementById('modal');
    this._editingShelf = null;  // shelf selecionada no modal de detalhes

    this._bindOverlay();
    this._bindKeyboard();
  }

  /* ─────────────────────────────────────
     ABRIR / FECHAR
  ───────────────────────────────────── */

  open(html) {
    this._modal.innerHTML = html;
    this._overlay.classList.add('open');
  }

  close() {
    this._overlay.classList.remove('open');
    this._editingShelf = null;
    this.coverManager.pendingCover = null;
  }

  /* ─────────────────────────────────────
     VIEWS
  ───────────────────────────────────── */

  /** Modal de detalhe / edição de um livro */
  openBookDetail(book) {
    this._editingShelf = book.shelf;
    const pct          = book.pages > 0 ? Math.round((book.currentPage / book.pages) * 100) : 0;
    const colorClass   = CoverManager.colorClass(book.id);
    const shelfLabel   = { reading:'Reading', next:'Next up', finished:'Finished' }[book.shelf] || book.shelf;

    const coverHTML = book.cover
      ? `<img src="${book.cover}" alt="" onerror="this.style.display='none'">`
      : '';

    this.open(`
      <div class="modal-header">
        <div class="modal-cover-wrap ${colorClass}" id="detailCoverWrap"
             onclick="window._app.modal.openCoverEditor(window._app.store.findById(${book.id}), true)">
          ${coverHTML}
          <div class="cover-edit-hint">✏️<span>Edit Cover</span></div>
        </div>
        <div class="modal-info">
          <div class="modal-title">${this._esc(book.title)}</div>
          <div class="modal-author">${this._esc(book.author)}</div>
          <div class="modal-tags">
            <span class="modal-tag">${shelfLabel}</span>
            ${book.genre ? `<span class="modal-tag">${this._esc(book.genre)}</span>` : ''}
            ${book.year  ? `<span class="modal-tag">${book.year}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="modal-body">
        ${book.shelf === 'reading' ? `
          <div class="modal-progress-row">
            <span class="modal-progress-label">Progress</span>
            <div class="modal-progress-bar">
              <div class="modal-progress-fill" style="width:${pct}%"></div>
            </div>
            <span class="modal-progress-pct">${pct}%</span>
          </div>
        ` : ''}

        <div class="modal-stats">
          <div class="modal-stat">
            <div class="modal-stat-val">${book.pages || '–'}</div>
            <div class="modal-stat-key">Pages</div>
          </div>
          <div class="modal-stat">
            <div class="modal-stat-val">${book.currentPage || 0}</div>
            <div class="modal-stat-key">Read</div>
          </div>
          <div class="modal-stat">
            <div class="modal-stat-val">${pct}%</div>
            <div class="modal-stat-key">Done</div>
          </div>
        </div>

        ${book.shelf === 'reading' ? `
          <div class="form-group">
            <label class="form-label">Current page</label>
            <input class="form-input" id="pageInput" type="number"
                   min="0" max="${book.pages}" value="${book.currentPage}" placeholder="Page number"/>
          </div>
        ` : ''}

        <div class="form-group">
          <div class="shelf-select-label">Shelf</div>
          <div class="shelf-btns" id="shelfBtns">
            ${this._shelfButtons(book.shelf)}
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-danger"     onclick="window._app.modal._confirmDelete(${book.id})">Remove</button>
        <button class="btn btn-secondary"  onclick="window._app.modal.close()">Close</button>
        <button class="btn btn-primary"    onclick="window._app.modal._saveDetail(${book.id})">Save</button>
      </div>
    `);

    this._bindShelfButtons();
  }

  /** Modal de adição de novo livro */
  openAddBook() {
    this._editingShelf = 'next';

    this.open(`
      <div class="modal-header centered">
        <div style="font-size:32px">📖</div>
        <div class="modal-title">Add a Book</div>
        <div class="modal-author">Add a new book to your personal library</div>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Title *</label>
          <input class="form-input" id="newTitle" placeholder="Book title"/>
        </div>
        <div class="form-group">
          <label class="form-label">Author *</label>
          <input class="form-input" id="newAuthor" placeholder="Author name"/>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Pages</label>
            <input class="form-input" id="newPages" type="number" placeholder="e.g. 320"/>
          </div>
          <div class="form-group">
            <label class="form-label">Year</label>
            <input class="form-input" id="newYear" type="number" placeholder="e.g. 2023"/>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Genre</label>
          <input class="form-input" id="newGenre" placeholder="Fiction, Non-fiction…"/>
        </div>

        ${this.coverManager.renderUploader(null)}

        <div class="form-group">
          <div class="shelf-select-label">Add to shelf</div>
          <div class="shelf-btns" id="shelfBtns">
            ${this._shelfButtons('next')}
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="window._app.modal.close()">Cancel</button>
        <button class="btn btn-primary"   onclick="window._app.modal._submitAdd()">Add Book</button>
      </div>
    `);

    this._bindShelfButtons();
    this.coverManager.bindEvents(null);
  }

  /** Modal de edição de capa */
  openCoverEditor(book, fromDetail = false) {
    const colorClass = CoverManager.colorClass(book.id);
    const currentCover = book.cover;

    this.open(`
      <div class="modal-header">
        <div class="modal-cover-wrap ${colorClass}">
          <img id="coverEditorPreviewMain"
               src="${currentCover || ''}"
               alt=""
               style="${currentCover ? '' : 'display:none'}"
               onerror="this.style.display='none'"/>
          ${!currentCover ? `<div class="book-label"><div class="book-label-title">${this._esc(book.title)}</div></div>` : ''}
        </div>
        <div class="modal-info">
          <div class="modal-title">${this._esc(book.title)}</div>
          <div class="modal-author">${this._esc(book.author)}</div>
          <div style="font-size:12.5px;color:var(--text-muted);margin-top:6px;line-height:1.5;">
            Upload a PNG/JPG image or paste a URL below. The cover will be saved locally in your browser.
          </div>
        </div>
      </div>

      <div class="modal-body">
        ${this.coverManager.renderUploader(currentCover)}
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="window._app.modal._goBack(${book.id}, ${fromDetail})">
          ← Back
        </button>
        <button class="btn btn-primary" onclick="window._app.modal._saveCover(${book.id}, ${fromDetail})">
          Save Cover
        </button>
      </div>
    `);

    this.coverManager.bindEvents(currentCover);

    /* Atualiza preview principal ao vivo */
    this.coverManager.onPreviewChange = (val) => {
      const mainImg = document.getElementById('coverEditorPreviewMain');
      if (mainImg) {
        if (val) { mainImg.src = val; mainImg.style.display = ''; }
        else { mainImg.src = ''; mainImg.style.display = 'none'; }
      }
    };
  }

  /** Modal de perfil */
  openProfile(user, stats) {
    this.open(`
      <div class="modal-header centered">
        <div class="user-avatar" style="width:56px;height:56px;font-size:22px;margin:0 auto;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700">
          ${this._esc(user.initials)}
        </div>
        <div class="modal-title">${this._esc(user.name)}</div>
      </div>
      <div class="modal-body">
        <div class="modal-stats">
          <div class="modal-stat">
            <div class="modal-stat-val">${stats.reading}</div>
            <div class="modal-stat-key">Reading</div>
          </div>
          <div class="modal-stat">
            <div class="modal-stat-val">${stats.finished}</div>
            <div class="modal-stat-key">Finished</div>
          </div>
          <div class="modal-stat">
            <div class="modal-stat-val">${stats.total}</div>
            <div class="modal-stat-key">Total Books</div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Display Name</label>
          <input class="form-input" id="profileName" value="${this._esc(user.name)}"/>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="window._app.modal.close()">Close</button>
        <button class="btn btn-primary"   onclick="window._app.modal._saveProfile()">Save</button>
      </div>
    `);
  }

  /* ─────────────────────────────────────
     ACTIONS (chamadas via onclick inline)
  ───────────────────────────────────── */

  async _saveDetail(id) {
    const book      = this.store.findById(id);
    const pageInput = document.getElementById('pageInput');

    const changes = { shelf: this._editingShelf };
    if (pageInput) changes.currentPage = Math.min(Number(pageInput.value) || 0, book.pages || 9999);
    if (changes.shelf === 'finished') changes.currentPage = book.pages;

    try {
      await this.store.update(id, changes);
      this.toast.success('Book updated! 📚');
      this.close();
      this.onSave();
    } catch (e) {
      this.toast.error('Error saving: ' + e.message);
    }
  }

  async _submitAdd() {
    const title  = document.getElementById('newTitle')?.value.trim();
    const author = document.getElementById('newAuthor')?.value.trim();
    if (!title || !author) { this.toast.error('Title and Author are required.'); return; }

    const payload = {
      title,
      author,
      pages:   Number(document.getElementById('newPages')?.value) || 0,
      year:    Number(document.getElementById('newYear')?.value)  || null,
      genre:   document.getElementById('newGenre')?.value.trim() || null,
      cover:   this.coverManager.pendingCover || null,
      shelf:   this._editingShelf || 'next',
      currentPage: 0,
    };

    try {
      await this.store.create(payload);
      this.toast.success(`"${title}" added! 🎉`);
      this.close();
      this.onSave();
    } catch (e) {
      this.toast.error('Error adding: ' + e.message);
    }
  }

  async _saveCover(bookId, fromDetail) {
    const cover = this.coverManager.pendingCover;
    try {
      await this.store.updateCover(bookId, cover);
      this.toast.success(cover ? 'Cover updated! 🖼️' : 'Cover removed.');
      this.onSave();
      if (fromDetail) {
        this.openBookDetail(this.store.findById(bookId));
      } else {
        this.close();
      }
    } catch (e) {
      this.toast.error('Error saving cover: ' + e.message);
    }
  }

  _goBack(bookId, fromDetail) {
    if (fromDetail) {
      this.openBookDetail(this.store.findById(bookId));
    } else {
      this.close();
    }
  }

  async _confirmDelete(id) {
    const book = this.store.findById(id);
    if (!confirm(`Remove "${book?.title}" from your library?`)) return;
    try {
      await this.store.remove(id);
      this.toast.info('Book removed.');
      this.close();
      this.onDelete();
    } catch (e) {
      this.toast.error('Error removing: ' + e.message);
    }
  }

  _saveProfile() {
    const name = document.getElementById('profileName')?.value.trim();
    if (!name) { this.toast.error('Name cannot be empty.'); return; }
    this.close();
    this.onProfile(name);
  }

  /* ─────────────────────────────────────
     PRIVATE HELPERS
  ───────────────────────────────────── */

  _shelfButtons(activeShelf) {
    return ['reading','next','finished'].map(s => {
      const label = { reading:'Reading', next:'Next up', finished:'Finished' }[s];
      return `<button class="shelf-btn ${s === activeShelf ? 'active' : ''}"
                      data-shelf="${s}">${label}</button>`;
    }).join('');
  }

  _bindShelfButtons() {
    document.querySelectorAll('#shelfBtns .shelf-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#shelfBtns .shelf-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._editingShelf = btn.dataset.shelf;
      });
    });
  }

  _bindOverlay() {
    this._overlay.addEventListener('click', (e) => {
      if (e.target === this._overlay) this.close();
    });
  }

  _bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this._overlay.classList.contains('open')) this.close();
    });
  }

  _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
}
