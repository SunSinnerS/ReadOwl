/**
 * CoverManager.js
 * ─────────────────────────────────────────────
 * Responsável por toda a lógica de capas:
 *  - Upload de arquivo PNG/JPG (drag-and-drop ou clique)
 *  - Entrada por URL
 *  - Conversão para base64
 *  - Preview antes de salvar
 *  - Renderização de HTML do uploader
 * ─────────────────────────────────────────────
 */
class CoverManager {
  constructor() {
    /** Capa pendente (base64 ou URL) antes de salvar */
    this.pendingCover = null;
    /** Callback chamado quando o preview muda: fn(base64OrUrl | null) */
    this.onPreviewChange = null;
  }

  /* ─────────────────────────────────────
     RENDERIZAÇÃO
  ───────────────────────────────────── */

  /**
   * Retorna o HTML do componente de upload.
   * @param {string|null} currentCover - capa atual do livro
   * @returns {string} HTML string
   */
  renderUploader(currentCover = null) {
    this.pendingCover = null;
    return `
      <div class="cover-upload-section">
        <div class="cover-upload-label">📷 Book Cover</div>

        <!-- Drag & Drop area -->
        <div class="cover-upload-area" id="coverDropZone">
          <input type="file" id="coverFileInput" accept="image/png,image/jpeg,image/webp,image/gif"/>
          <div class="upload-icon">🖼️</div>
          <div class="upload-text">
            <strong>Click or drag an image here</strong><br>
            PNG, JPG, WEBP — max 5 MB
          </div>
          <div class="upload-hint">Or paste an URL below</div>
        </div>

        <!-- Preview + clear -->
        <div class="cover-preview-row" id="coverPreviewRow">
          <img id="coverPreviewThumb" class="cover-preview-thumb ${currentCover ? 'visible' : ''}"
               src="${currentCover || ''}" alt="Preview"/>
          <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-width:0;">
            <span style="font-size:12px;color:var(--text-muted)" id="coverPreviewLabel">
              ${currentCover ? 'Current cover loaded' : 'No cover selected'}
            </span>
            <button class="cover-clear-btn ${currentCover ? '' : 'hidden'}" id="coverClearBtn" type="button">
              ✕ Remove cover
            </button>
          </div>
        </div>

        <!-- URL input -->
        <div class="cover-url-row">
          <input class="form-input cover-url-input" id="coverUrlInput"
                 placeholder="https://example.com/cover.jpg" type="url"/>
          <button class="cover-url-btn" id="coverUrlBtn" type="button">Load URL</button>
        </div>
      </div>
    `;
  }

  /* ─────────────────────────────────────
     BIND: ativa eventos após inserir HTML no DOM
  ───────────────────────────────────── */

  /**
   * Vincula os eventos de upload ao DOM já renderizado.
   * @param {string|null} currentCover - capa atual para inicializar pendingCover
   */
  bindEvents(currentCover = null) {
    this.pendingCover = currentCover;

    const dropZone   = document.getElementById('coverDropZone');
    const fileInput  = document.getElementById('coverFileInput');
    const urlInput   = document.getElementById('coverUrlInput');
    const urlBtn     = document.getElementById('coverUrlBtn');
    const clearBtn   = document.getElementById('coverClearBtn');

    if (!dropZone) return;

    /* ── File input change ── */
    fileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) this._handleFile(file);
    });

    /* ── Drag & drop ── */
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('dragover');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) this._handleFile(file);
    });

    /* ── URL button ── */
    urlBtn?.addEventListener('click', () => {
      const url = urlInput?.value.trim();
      if (url) this._handleUrl(url);
    });
    urlInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const url = urlInput.value.trim();
        if (url) this._handleUrl(url);
      }
    });

    /* ── Clear ── */
    clearBtn?.addEventListener('click', () => {
      this._setPreview(null);
    });
  }

  /* ─────────────────────────────────────
     PRIVATE
  ───────────────────────────────────── */

  /** Lê arquivo e converte para base64 */
  _handleFile(file) {
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      alert('Unsupported format. Use PNG, JPG, WEBP or GIF.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('Image too large. Maximum size is 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => this._setPreview(e.target.result);
    reader.readAsDataURL(file);
  }

  /** Valida e usa URL diretamente */
  _handleUrl(url) {
    // Validação básica
    try { new URL(url); } catch { alert('Invalid URL.'); return; }
    this._setPreview(url);
  }

  /** Atualiza preview e pendingCover */
  _setPreview(value) {
    this.pendingCover = value;

    const thumb   = document.getElementById('coverPreviewThumb');
    const label   = document.getElementById('coverPreviewLabel');
    const clearBtn= document.getElementById('coverClearBtn');

    if (thumb) {
      if (value) {
        thumb.src = value;
        thumb.classList.add('visible');
      } else {
        thumb.src = '';
        thumb.classList.remove('visible');
      }
    }
    if (label) label.textContent = value ? 'Cover ready ✓' : 'No cover selected';
    if (clearBtn) clearBtn.classList.toggle('hidden', !value);

    if (typeof this.onPreviewChange === 'function') {
      this.onPreviewChange(value);
    }
  }

  /* ─────────────────────────────────────
     CORES FALLBACK (sem capa)
  ───────────────────────────────────── */
  static PALETTE = [
    'bc1','bc2','bc3','bc4','bc5','bc6',
    'bc7','bc8','bc9','bc10','bc11','bc12',
  ];

  /** Retorna classe de cor baseada no id do livro */
  static colorClass(id) {
    const idx = (typeof id === 'number'
      ? id
      : [...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0)
    ) % CoverManager.PALETTE.length;
    return CoverManager.PALETTE[idx];
  }

  /**
   * Retorna HTML da capa (img se existir, gradiente se não).
   * @param {object} book
   * @param {boolean} editable - mostra hint de edição ao hover
   */
  static coverHTML(book, editable = false) {
    const colorClass = CoverManager.colorClass(book.id);
    const img = book.cover
      ? `<img src="${book.cover}" alt="${CoverManager._esc(book.title)}" 
             onerror="this.style.display='none'" loading="lazy"/>`
      : `<div class="book-label">
           <div class="book-label-title">${CoverManager._esc(book.title)}</div>
         </div>`;

    const editHint = editable
      ? `<div class="cover-edit-hint">✏️<span>Edit</span></div>`
      : '';

    return `${colorClass} ${img} ${editHint}`;
  }

  static _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
}
