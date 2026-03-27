/**
 * BookStore.js
 * ─────────────────────────────────────────────
 * Camada de dados. Responsável por:
 *  - Comunicação com a API Node.js
 *  - Fallback para dados demo se API indisponível
 *  - Cache local em memória
 *  - Persistência de capas em localStorage (base64)
 * ─────────────────────────────────────────────
 */
class BookStore {
  /** @param {string} baseUrl - URL base da API, ex: 'http://localhost:3000' */
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl   = baseUrl;
    this.books     = [];
    this.apiOnline = false;

    /** Dados demo usados quando a API está offline */
    this._demoData = [
      { id:1,  title:'The Hole',       author:'Hiko OyamadaS',        shelf:'reading',  pages:368,  currentPage:210, genre:'Fiction',   year:2018, cover:null },
      { id:2,  title:'Strategic Writing for UX',       author:'Torrey Podmajersky', shelf:'reading',  pages:200,  currentPage:88,  genre:'Design',    year:2019, cover:null },
      { id:3,  title:'The Design of Everyday Things',  author:'Don Norman',         shelf:'reading',  pages:368,  currentPage:30,  genre:'Design',    year:1988, cover:null },
      { id:4,  title:'Lord of the Rings',              author:'J.R.R. Tolkien',     shelf:'next',     pages:1178, currentPage:0,   genre:'Fantasy',   year:1954, cover:null },
      { id:5,  title:'Rides of the World',             author:'Various Authors',    shelf:'next',     pages:320,  currentPage:0,   genre:'Travel',    year:2020, cover:null },
      { id:6,  title:'1984',                           author:'George Orwell',      shelf:'next',     pages:328,  currentPage:0,   genre:'Fiction',   year:1949, cover:null },
      { id:7,  title:'The Midnight Library',           author:'Matt Haig',          shelf:'next',     pages:304,  currentPage:0,   genre:'Fiction',   year:2020, cover:null },
      { id:8,  title:'Atomic Habits',                  author:'James Clear',        shelf:'next',     pages:320,  currentPage:0,   genre:'Self-Help', year:2018, cover:null },
      { id:9,  title:'Steve Jobs',                     author:'Walter Isaacson',    shelf:'finished', pages:656,  currentPage:656, genre:'Biography', year:2011, cover:null },
      { id:10, title:'Mediterranean Arts',             author:'Carlo Petrini',      shelf:'finished', pages:240,  currentPage:240, genre:'Art',       year:2019, cover:null },
      { id:11, title:'One Year Solo',                  author:'Sarah Marquis',      shelf:'finished', pages:288,  currentPage:288, genre:'Travel',    year:2015, cover:null },
      { id:12, title:'101 Amazing Walks',              author:'Various Authors',    shelf:'finished', pages:224,  currentPage:224, genre:'Travel',    year:2021, cover:null },
      { id:13, title:'Switzerland',                    author:'Lonely Planet',      shelf:'finished', pages:336,  currentPage:336, genre:'Travel',    year:2022, cover:null },
      { id:14, title:'Logo Design Love',               author:'David Airey',        shelf:'finished', pages:216,  currentPage:216, genre:'Design',    year:2010, cover:null },
    ];
  }

  /* ── PRIVATE: fetch wrapper ── */
  async _fetch(path, options = {}) {
    const res = await fetch(this.baseUrl + path, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  /* ── PRIVATE: capas em localStorage ── */
  _coverKey(id)       { return `readowl_cover_${id}`; }
  _saveCoverLocal(id, base64) { try { localStorage.setItem(this._coverKey(id), base64); } catch(e) {} }
  _loadCoverLocal(id)          { return localStorage.getItem(this._coverKey(id)) || null; }
  _deleteCoverLocal(id)        { localStorage.removeItem(this._coverKey(id)); }

  /** Injeta capas salvas localmente nos objetos de livro */
  _hydrateCovers(list) {
    return list.map(b => ({
      ...b,
      cover: b.cover || this._loadCoverLocal(b.id),
    }));
  }

  /* ─────────────────────────────────────
     CRUD PÚBLICO
  ───────────────────────────────────── */

  /** Carrega todos os livros (API ou demo) */
  async fetchAll() {
    try {
      const data = await this._fetch('/api/books');
      this.books     = this._hydrateCovers(data);
      this.apiOnline = true;
    } catch {
      this.books     = this._hydrateCovers(structuredClone(this._demoData));
      this.apiOnline = false;
    }
    return this.books;
  }

  /** Retorna livros filtrados (em memória) */
  filter({ shelf = null, query = '' } = {}) {
    const q = query.toLowerCase().trim();
    return this.books.filter(b => {
      const matchShelf = !shelf || b.shelf === shelf;
      const matchQuery = !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q);
      return matchShelf && matchQuery;
    });
  }

  /** Busca livro por id */
  findById(id) {
    return this.books.find(b => b.id === id) || null;
  }

  /** Cria livro */
  async create(payload) {
    let book;
    if (this.apiOnline) {
      book = await this._fetch('/api/books', { method: 'POST', body: JSON.stringify(payload) });
    } else {
      book = { ...payload, id: Date.now() };
    }
    if (payload.cover) this._saveCoverLocal(book.id, payload.cover);
    this.books.push(book);
    return book;
  }

  /** Atualiza livro */
  async update(id, changes) {
    const idx = this.books.findIndex(b => b.id === id);
    if (idx === -1) throw new Error('Book not found');

    // Capa: salva localmente e manda para API separado (evitar payload enorme)
    if (changes.cover !== undefined) {
      const coverValue = changes.cover;
      const apiChanges = { ...changes };
      delete apiChanges.cover;          // não envia base64 para a API

      if (this.apiOnline && Object.keys(apiChanges).length > 0) {
        await this._fetch(`/api/books/${id}`, { method: 'PUT', body: JSON.stringify(apiChanges) });
      }
      if (coverValue) this._saveCoverLocal(id, coverValue);
      else            this._deleteCoverLocal(id);

      this.books[idx] = { ...this.books[idx], ...apiChanges, cover: coverValue };
    } else {
      if (this.apiOnline) {
        await this._fetch(`/api/books/${id}`, { method: 'PUT', body: JSON.stringify(changes) });
      }
      this.books[idx] = { ...this.books[idx], ...changes };
    }

    return this.books[idx];
  }

  /** Remove livro */
  async remove(id) {
    if (this.apiOnline) {
      await this._fetch(`/api/books/${id}`, { method: 'DELETE' });
    }
    this._deleteCoverLocal(id);
    this.books = this.books.filter(b => b.id !== id);
  }

  /** Salva apenas a capa de um livro (base64 ou URL) */
  async updateCover(id, coverValue) {
    return this.update(id, { cover: coverValue });
  }

  /** Estatísticas rápidas */
  stats() {
    return {
      total:     this.books.length,
      reading:   this.books.filter(b => b.shelf === 'reading').length,
      next:      this.books.filter(b => b.shelf === 'next').length,
      finished:  this.books.filter(b => b.shelf === 'finished').length,
      pagesRead: this.books.reduce((s, b) => s + (b.currentPage || 0), 0),
    };
  }

  /** Livro mais avançado na leitura (para sidebar) */
  currentReadingBook() {
    return this.books
      .filter(b => b.shelf === 'reading' && b.pages > 0)
      .sort((a, b) => (b.currentPage / b.pages) - (a.currentPage / a.pages))[0] || null;
  }
}
