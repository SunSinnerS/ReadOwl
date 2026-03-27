/**
 * NewsView.js
 * ─────────────────────────────────────────────
 * Página de Notícias:
 *  - Grid de artigos com filtro por categoria
 *  - Leitura completa em modal
 *  - Admin: criar / editar / deletar artigos
 * ─────────────────────────────────────────────
 */
class NewsView {
  constructor({ auth, toast }) {
    this.auth      = auth;
    this.toast     = toast;
    this.articles  = [];
    this._cat      = null;
    this._searchQ  = '';
    this.apiOnline = false;
  }

  async mount(container) {
    this._container = container;
    container.innerHTML = this._shellHTML();
    this._bindShell();
    await this._load();
  }

  unmount() { this._closeModal(); }

  /* ─────────────────────────────────────
     SHELL
  ───────────────────────────────────── */
  _shellHTML() {
    return `
    <div class="news-wrap">
      <div class="news-topbar">
        <div>
          <h2 class="news-heading">📰 Notícias & Artigos</h2>
          <p class="news-subheading">Resenhas, lançamentos e entrevistas com autores</p>
        </div>
        <div class="news-controls">
          <div class="shop-search-wrap">
            <span class="search-icon">🔍</span>
            <input class="search-input" id="newsSearch" placeholder="Buscar artigos…"/>
          </div>
          ${this.auth.isAdmin() ? `<button class="btn btn-primary news-new-btn" id="newsNewBtn" style="white-space:nowrap;font-size:13px;padding:8px 14px">+ Novo artigo</button>` : ''}
        </div>
      </div>

      <!-- Category filters -->
      <div class="shop-genres" id="newsCats">
        <button class="genre-chip active" data-cat="">Todos</button>
        <button class="genre-chip" data-cat="Resenha">Resenha</button>
        <button class="genre-chip" data-cat="Lançamento">Lançamento</button>
        <button class="genre-chip" data-cat="Entrevista">Entrevista</button>
        <button class="genre-chip" data-cat="Atualização">Atualização</button>
      </div>

      <div class="news-grid" id="newsGrid">
        <div class="loading-spinner" style="margin:60px auto;display:block"></div>
      </div>
    </div>
    `;
  }

  _bindShell() {
    document.querySelectorAll('#newsCats .genre-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        this._cat = btn.dataset.cat || null;
        document.querySelectorAll('#newsCats .genre-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._render();
      });
    });
    document.getElementById('newsSearch')?.addEventListener('input', e => {
      this._searchQ = e.target.value.toLowerCase();
      this._render();
    });
    document.getElementById('newsNewBtn')?.addEventListener('click', () => this._openEditor(null));
  }

  /* ─────────────────────────────────────
     LOAD & RENDER
  ───────────────────────────────────── */
  async _load() {
    try {
      const res = await fetch('http://localhost:3000/api/news', {
        headers: this.auth.authHeaders(),
      });
      this.articles  = res.ok ? await res.json() : this._demoArticles();
      this.apiOnline = res.ok;
    } catch {
      this.articles  = this._demoArticles();
      this.apiOnline = false;
    }
    this._render();
  }

  _filtered() {
    return this.articles.filter(a => {
      const matchCat = !this._cat || a.category === this._cat;
      const matchQ   = !this._searchQ ||
        a.title.toLowerCase().includes(this._searchQ) ||
        (a.excerpt||'').toLowerCase().includes(this._searchQ) ||
        a.author_name.toLowerCase().includes(this._searchQ);
      return matchCat && matchQ;
    });
  }

  _render() {
    const grid = document.getElementById('newsGrid');
    if (!grid) return;
    const list = this._filtered();
    if (!list.length) {
      grid.innerHTML = `<div class="empty-shelf" style="grid-column:1/-1;padding:60px">Nenhum artigo encontrado.</div>`;
      return;
    }
    grid.innerHTML = list.map((a, i) => this._cardHTML(a, i === 0 && !this._cat && !this._searchQ)).join('');
    grid.querySelectorAll('.news-card-read').forEach(btn => {
      btn.addEventListener('click', () => this._openArticle(Number(btn.dataset.id)));
    });
    if (this.auth.isAdmin()) {
      grid.querySelectorAll('.news-edit-btn').forEach(btn => {
        btn.addEventListener('click', e => { e.stopPropagation(); this._openEditor(Number(btn.dataset.id)); });
      });
      grid.querySelectorAll('.news-del-btn').forEach(btn => {
        btn.addEventListener('click', e => { e.stopPropagation(); this._deleteArticle(Number(btn.dataset.id)); });
      });
    }
  }

  _cardHTML(a, featured = false) {
    const catColors = { 'Resenha':'#4a9e6f','Lançamento':'#6b7fd4','Entrevista':'#c8873a','Atualização':'#8b5a9b' };
    const catColor  = catColors[a.category] || '#c8873a';
    const bg        = a.cover_color || '#c8873a';
    const date      = a.created_at
      ? new Date(a.created_at).toLocaleDateString('pt-BR', {day:'2-digit', month:'short', year:'numeric'})
      : '';
    const adminBtns = this.auth.isAdmin() ? `
      <div class="news-admin-btns">
        <button class="news-edit-btn" data-id="${a.id}" title="Editar">✏️</button>
        <button class="news-del-btn"  data-id="${a.id}" title="Deletar">🗑</button>
      </div>` : '';

    return `
    <article class="news-card ${featured ? 'news-card-featured' : ''}" data-id="${a.id}">
      <div class="news-card-accent" style="background:${bg}"></div>
      <div class="news-card-inner">
        <div class="news-card-meta">
          <span class="news-cat-badge" style="background:${catColor}22;color:${catColor}">${this._esc(a.category)}</span>
          ${a.featured ? '<span class="news-featured-star">⭐ Destaque</span>' : ''}
          ${adminBtns}
        </div>
        <h3 class="news-card-title">${this._esc(a.title)}</h3>
        ${a.excerpt ? `<p class="news-card-excerpt">${this._esc(a.excerpt)}</p>` : ''}
        <div class="news-card-footer">
          <span class="news-card-author">✍️ ${this._esc(a.author_name)}</span>
          <span class="news-card-date">${date}</span>
        </div>
        <button class="news-card-read" data-id="${a.id}">Ler artigo →</button>
      </div>
    </article>`;
  }

  /* ─────────────────────────────────────
     ARTICLE MODAL
  ───────────────────────────────────── */
  async _openArticle(id) {
    let article = this.articles.find(a => a.id === id);
    if (!article?.body && this.apiOnline) {
      try {
        const r = await fetch(`http://localhost:3000/api/news/${id}`, { headers: this.auth.authHeaders() });
        if (r.ok) article = await r.json();
      } catch {}
    }
    if (!article) return;

    const overlay = document.getElementById('modalOverlay');
    const modal   = document.getElementById('modal');
    if (!overlay || !modal) return;

    const catColors = { 'Resenha':'#4a9e6f','Lançamento':'#6b7fd4','Entrevista':'#c8873a','Atualização':'#8b5a9b' };
    const catColor  = catColors[article.category] || '#c8873a';
    const date      = article.created_at
      ? new Date(article.created_at).toLocaleDateString('pt-BR', {day:'2-digit', month:'long', year:'numeric'})
      : '';

    modal.innerHTML = `
      <div class="modal-header">
        <div class="modal-title-row">
          <span class="news-cat-badge" style="background:${catColor}22;color:${catColor};font-size:11px;padding:3px 10px;border-radius:99px;font-weight:700">${this._esc(article.category)}</span>
        </div>
        <button class="modal-close-btn" id="artClose">✕</button>
      </div>
      <div class="modal-body" style="gap:14px">
        <h2 class="modal-title" style="font-size:20px;line-height:1.3">${this._esc(article.title)}</h2>
        <div style="display:flex;gap:16px;font-size:12.5px;color:var(--text-sec)">
          <span>✍️ ${this._esc(article.author_name)}</span>
          <span>📅 ${date}</span>
          ${article.book_ref ? `<span>📖 ${this._esc(article.book_ref)}</span>` : ''}
        </div>
        ${article.excerpt ? `<p style="font-size:14px;color:var(--text-sec);font-style:italic;border-left:3px solid var(--accent);padding-left:12px">${this._esc(article.excerpt)}</p>` : ''}
        <div class="news-article-body">${this._renderBody(article.body || '')}</div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" id="artClose2">Fechar</button>
        ${this.auth.isAdmin() ? `<button class="btn btn-primary" id="artEdit">✏️ Editar</button>` : ''}
      </div>
    `;
    overlay.classList.add('open');
    document.getElementById('artClose')?.addEventListener('click',  () => this._closeModal());
    document.getElementById('artClose2')?.addEventListener('click', () => this._closeModal());
    document.getElementById('artEdit')?.addEventListener('click',   () => { this._closeModal(); this._openEditor(id); });
    overlay.addEventListener('click', e => { if (e.target === overlay) this._closeModal(); });
  }

  _renderBody(text) {
    return text.split('\n').map(p => p.trim() ? `<p style="margin-bottom:12px;line-height:1.7;font-size:14px">${this._esc(p)}</p>` : '').join('');
  }

  _closeModal() {
    document.getElementById('modalOverlay')?.classList.remove('open');
  }

  /* ─────────────────────────────────────
     ADMIN EDITOR
  ───────────────────────────────────── */
  _openEditor(id) {
    const existing = id ? this.articles.find(a => a.id === id) : null;
    const overlay  = document.getElementById('modalOverlay');
    const modal    = document.getElementById('modal');
    if (!overlay || !modal) return;

    modal.innerHTML = `
      <div class="modal-header">
        <div class="modal-title-row">
          <span style="font-size:18px">${existing ? '✏️ Editar artigo' : '📝 Novo artigo'}</span>
        </div>
        <button class="modal-close-btn" id="edClose">✕</button>
      </div>
      <div class="modal-body" style="gap:14px">
        <div class="form-group">
          <label class="form-label">Título *</label>
          <input class="form-input" id="edTitle" value="${this._esc(existing?.title||'')}" placeholder="Título do artigo"/>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Categoria</label>
            <select class="form-input" id="edCat">
              ${['Resenha','Lançamento','Entrevista','Atualização'].map(c =>
                `<option value="${c}" ${existing?.category===c?'selected':''}>${c}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Autor</label>
            <input class="form-input" id="edAuthor" value="${this._esc(existing?.author_name||'')}" placeholder="Nome do autor"/>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Livro referenciado</label>
            <input class="form-input" id="edBookRef" value="${this._esc(existing?.book_ref||'')}" placeholder="Ex: Atomic Habits"/>
          </div>
          <div class="form-group">
            <label class="form-label">Cor de destaque</label>
            <input class="form-input" id="edColor" type="color" value="${existing?.cover_color||'#c8873a'}" style="height:42px;cursor:pointer"/>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Resumo (excerpt)</label>
          <textarea class="form-input" id="edExcerpt" rows="2" placeholder="Breve descrição…" style="resize:vertical">${this._esc(existing?.excerpt||'')}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Corpo do artigo *</label>
          <textarea class="form-input" id="edBody" rows="6" placeholder="Texto completo…" style="resize:vertical">${this._esc(existing?.body||'')}</textarea>
        </div>
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:500">
          <input type="checkbox" id="edFeatured" ${existing?.featured?'checked':''}/> Artigo em destaque (aparece na Home)
        </label>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" id="edCancel">Cancelar</button>
        <button class="btn btn-primary" id="edSave">${existing ? 'Salvar alterações' : 'Publicar artigo'}</button>
      </div>
    `;
    overlay.classList.add('open');
    document.getElementById('edClose')?.addEventListener('click',  () => this._closeModal());
    document.getElementById('edCancel')?.addEventListener('click', () => this._closeModal());
    document.getElementById('edSave')?.addEventListener('click',   () => this._saveArticle(id));
    overlay.addEventListener('click', e => { if (e.target === overlay) this._closeModal(); });
  }

  async _saveArticle(id) {
    const payload = {
      title:       document.getElementById('edTitle')?.value.trim(),
      excerpt:     document.getElementById('edExcerpt')?.value.trim(),
      body:        document.getElementById('edBody')?.value.trim(),
      category:    document.getElementById('edCat')?.value,
      cover_color: document.getElementById('edColor')?.value,
      author_name: document.getElementById('edAuthor')?.value.trim(),
      book_ref:    document.getElementById('edBookRef')?.value.trim() || null,
      featured:    document.getElementById('edFeatured')?.checked ? 1 : 0,
    };
    if (!payload.title || !payload.body) {
      this.toast.error('Título e corpo são obrigatórios.'); return;
    }
    const saveBtn = document.getElementById('edSave');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Salvando…'; }

    try {
      if (this.apiOnline) {
        const url    = id ? `http://localhost:3000/api/news/${id}` : 'http://localhost:3000/api/news';
        const method = id ? 'PUT' : 'POST';
        const r = await fetch(url, {
          method, headers: { 'Content-Type':'application/json', ...this.auth.authHeaders() },
          body: JSON.stringify(payload),
        });
        if (!r.ok) throw new Error((await r.json()).error || 'Erro ao salvar');
        const saved = await r.json();
        if (id) {
          const idx = this.articles.findIndex(a => a.id === id);
          if (idx >= 0) this.articles[idx] = saved;
        } else {
          this.articles.unshift(saved);
        }
      } else {
        // fallback demo
        if (id) {
          const idx = this.articles.findIndex(a => a.id === id);
          if (idx >= 0) this.articles[idx] = { ...this.articles[idx], ...payload };
        } else {
          this.articles.unshift({ id: Date.now(), ...payload, created_at: new Date().toISOString() });
        }
      }
      this._closeModal();
      this._render();
      this.toast.success(id ? 'Artigo atualizado!' : 'Artigo publicado!');
    } catch (err) {
      this.toast.error(err.message);
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = id ? 'Salvar alterações' : 'Publicar artigo'; }
    }
  }

  async _deleteArticle(id) {
    if (!confirm('Deletar este artigo?')) return;
    try {
      if (this.apiOnline) {
        const r = await fetch(`http://localhost:3000/api/news/${id}`, {
          method: 'DELETE', headers: this.auth.authHeaders(),
        });
        if (!r.ok) throw new Error((await r.json()).error);
      }
      this.articles = this.articles.filter(a => a.id !== id);
      this._render();
      this.toast.success('Artigo removido.');
    } catch (err) { this.toast.error(err.message); }
  }

  _esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  _demoArticles() {
    return [
      { id:1, title:'Atomic Habits ainda domina as listas em 2026', excerpt:'Três anos depois, o guia de James Clear segue sendo o mais recomendado.', category:'Resenha', cover_color:'#4a9e6f', author_name:'Marina Costa', book_ref:'Atomic Habits', featured:1, created_at:'2026-03-10T10:00:00', body:'James Clear escreveu um dos livros de autoajuda mais impactantes da última década. Em "Atomic Habits", ele argumenta que pequenas mudanças de 1% geram resultados extraordinários ao longo do tempo.' },
      { id:2, title:'Matt Haig anuncia novo romance para o segundo semestre', excerpt:'O autor de A Biblioteca da Meia-Noite revelou que seu próximo livro explora IA e humanidade.', category:'Lançamento', cover_color:'#6b7fd4', author_name:'Pedro Alves', book_ref:'The Midnight Library', featured:0, created_at:'2026-03-15T10:00:00', body:'Matt Haig confirmou que seu novo romance será lançado em outubro de 2026.' },
      { id:3, title:'Don Norman fala sobre design pós-pandemia', excerpt:'O autor de O Design do Dia a Dia reflete sobre como a pandemia mudou interfaces.', category:'Entrevista', cover_color:'#c8873a', author_name:'Sofia Mendes', book_ref:'The Design of Everyday Things', featured:1, created_at:'2026-03-20T10:00:00', body:'Don Norman concedeu entrevista durante congresso de UX em São Paulo.' },
      { id:4, title:'Sapiens completa 10 anos de impacto', excerpt:'Uma década depois, a obra de Harari continua dividindo opiniões e sendo lida por milhões.', category:'Atualização', cover_color:'#8b5a9b', author_name:'Rafael Dias', book_ref:'Sapiens', featured:0, created_at:'2026-03-22T10:00:00', body:'Publicado em 2011, Sapiens vendeu mais de 25 milhões de cópias e foi traduzido para 65 idiomas.' },
    ];
  }
}
