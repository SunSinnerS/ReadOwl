/**
 * HomeView.js
 * ─────────────────────────────────────────────
 * Página Home:
 *  - Saudação ao usuário
 *  - Top Títulos do Mês (carrossel)
 *  - Promoções Imperdíveis (grid)
 *  - Artigos em destaque
 * ─────────────────────────────────────────────
 */
class HomeView {
  constructor({ auth, toast, onGoShop, onGoNews }) {
    this.auth     = auth;
    this.toast    = toast;
    this.onGoShop = onGoShop || (() => {});
    this.onGoNews = onGoNews || (() => {});
    this._data    = null;
  }

  async mount(container) {
    this._container = container;
    container.innerHTML = `<div class="home-loading"><div class="loading-spinner"></div></div>`;
    try {
      const res  = await fetch('http://localhost:3000/api/home', {
        headers: this.auth.authHeaders(),
      });
      this._data = res.ok ? await res.json() : this._demoData();
    } catch {
      this._data = this._demoData();
    }
    container.innerHTML = this._html();
    this._bind();
  }

  unmount() {}

  /* ─────────────────────────────────────
     HTML
  ───────────────────────────────────── */
  _html() {
    const { topBooks, promotions, featuredNews } = this._data;
    const user = this.auth.user;
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    const firstName = (user?.name || 'Leitor').split(' ')[0];

    return `
    <div class="home-wrap">

      <!-- Hero / saudação -->
      <div class="home-hero">
        <div class="home-hero-text">
          <h1 class="home-greeting">${greeting}, <span class="home-name">${this._esc(firstName)}</span> 👋</h1>
          <p class="home-hero-sub">Descubra os livros do momento e aproveite as promoções exclusivas.</p>
        </div>
        <div class="home-hero-badge">
          <span class="hero-badge-icon">📖</span>
          <span class="hero-badge-text">Março 2026</span>
        </div>
      </div>

      <!-- Top Títulos do Mês -->
      <section class="home-section">
        <div class="home-section-header">
          <h2 class="home-section-title">🏆 Top Títulos do Mês</h2>
          <button class="home-section-link" id="homeGoShop">Ver loja →</button>
        </div>
        <div class="top-books-carousel">
          ${topBooks.length ? topBooks.map((b, i) => this._topBookCard(b, i)).join('') : '<p class="empty-shelf">Sem dados disponíveis.</p>'}
        </div>
      </section>

      <!-- Promoções Imperdíveis -->
      <section class="home-section">
        <div class="home-section-header">
          <h2 class="home-section-title">🔥 Promoções Imperdíveis</h2>
          <button class="home-section-link" id="homeGoShop2">Ver todas →</button>
        </div>
        <div class="promo-grid">
          ${promotions.length ? promotions.map(p => this._promoCard(p)).join('') : '<p class="empty-shelf">Sem promoções no momento.</p>'}
        </div>
      </section>

      <!-- Artigos em destaque -->
      ${featuredNews?.length ? `
      <section class="home-section">
        <div class="home-section-header">
          <h2 class="home-section-title">📰 Em Destaque</h2>
          <button class="home-section-link" id="homeGoNews">Ver tudo →</button>
        </div>
        <div class="featured-news-row">
          ${featuredNews.map(a => this._featuredCard(a)).join('')}
        </div>
      </section>` : ''}

    </div>
    `;
  }

  _topBookCard(b, i) {
    const colorClass = CoverManager.colorClass(b.id);
    const cover      = b.cover
      ? `<img src="${this._esc(b.cover)}" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'"/>`
      : `<span style="font-size:22px;opacity:.6">📚</span>`;
    const rankNum = b.rank_pos || (i + 1);
    const rankColors = ['#f59e0b','#94a3b8','#b45309','#6b7280','#6b7280'];
    const rankColor  = rankColors[i] || '#6b7280';

    return `
    <div class="top-book-card" data-id="${b.id}">
      <div class="top-book-rank" style="color:${rankColor}">#${rankNum}</div>
      <div class="top-book-cover ${colorClass}">${cover}</div>
      <div class="top-book-info">
        <div class="top-book-badge">${this._esc(b.badge_text || '')}</div>
        <div class="top-book-title">${this._esc(b.title)}</div>
        <div class="top-book-author">${this._esc(b.author)}</div>
        <div class="top-book-price">R$ ${Number(b.price).toFixed(2).replace('.',',')}</div>
      </div>
      <button class="top-book-btn home-shop-btn" data-id="${b.id}">Ver na loja</button>
    </div>`;
  }

  _promoCard(p) {
    const colorClass = CoverManager.colorClass(p.id);
    const cover      = p.cover
      ? `<img src="${this._esc(p.cover)}" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'"/>`
      : `<span style="font-size:24px;opacity:.6">📚</span>`;
    const originalPrice = Number(p.price);
    const discount      = Number(p.discount_pct) || 0;
    const newPrice      = originalPrice * (1 - discount / 100);
    const expires = p.expires_at ? new Date(p.expires_at) : null;
    const daysLeft = expires ? Math.max(0, Math.ceil((expires - Date.now()) / 86400000)) : null;

    return `
    <div class="promo-card">
      <div class="promo-discount-badge">${discount}% OFF</div>
      <div class="promo-cover ${colorClass}">${cover}</div>
      <div class="promo-body">
        <div class="promo-label">${this._esc(p.label || 'Promoção')}</div>
        <div class="promo-title">${this._esc(p.title)}</div>
        <div class="promo-author">${this._esc(p.author)}</div>
        <div class="promo-prices">
          <span class="promo-old-price">R$ ${originalPrice.toFixed(2).replace('.',',')}</span>
          <span class="promo-new-price">R$ ${newPrice.toFixed(2).replace('.',',')}</span>
        </div>
        ${daysLeft !== null ? `<div class="promo-expires">⏰ Termina em ${daysLeft} dia${daysLeft !== 1 ? 's' : ''}</div>` : ''}
      </div>
      <button class="btn btn-primary promo-btn home-shop-btn" data-id="${p.id}" style="font-size:12px;padding:8px">
        Comprar agora
      </button>
    </div>`;
  }

  _featuredCard(a) {
    const bg = a.cover_color || '#c8873a';
    const catColors = {
      'Resenha': '#4a9e6f', 'Lançamento': '#6b7fd4',
      'Entrevista': '#c8873a', 'Atualização': '#8b5a9b',
    };
    const catColor = catColors[a.category] || '#c8873a';
    const date = a.created_at
      ? new Date(a.created_at).toLocaleDateString('pt-BR', {day:'2-digit', month:'short'})
      : '';
    return `
    <div class="featured-card home-news-btn" data-id="${a.id}" style="cursor:pointer">
      <div class="featured-card-accent" style="background:${bg}"></div>
      <div class="featured-card-body">
        <span class="featured-cat" style="color:${catColor}">${this._esc(a.category)}</span>
        <div class="featured-title">${this._esc(a.title)}</div>
        <div class="featured-excerpt">${this._esc(a.excerpt || '')}</div>
        <div class="featured-meta">
          <span>${this._esc(a.author_name)}</span>
          <span>${date}</span>
        </div>
      </div>
    </div>`;
  }

  /* ─────────────────────────────────────
     BIND
  ───────────────────────────────────── */
  _bind() {
    document.getElementById('homeGoShop')?.addEventListener('click',  () => this.onGoShop());
    document.getElementById('homeGoShop2')?.addEventListener('click', () => this.onGoShop());
    document.getElementById('homeGoNews')?.addEventListener('click',  () => this.onGoNews());
    document.querySelectorAll('.home-shop-btn').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.onGoShop(); });
    });
    document.querySelectorAll('.home-news-btn').forEach(btn => {
      btn.addEventListener('click', () => this.onGoNews());
    });
  }

  _esc(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  /* ─────────────────────────────────────
     DEMO DATA (API offline)
  ───────────────────────────────────── */
  _demoData() {
    return {
      topBooks: [
        { id:2, rank_pos:1, badge_text:'🏆 #1 do mês',    title:'Atomic Habits',          author:'James Clear',   price:44.90, cover:null },
        { id:1, rank_pos:2, badge_text:'🥈 Mais vendido', title:'The Midnight Library',   author:'Matt Haig',     price:39.90, cover:null },
        { id:9, rank_pos:3, badge_text:'🥉 Alta demanda', title:'Sapiens',                author:'Y. N. Harari',  price:52.90, cover:null },
        { id:7, rank_pos:4, badge_text:'📈 Subindo',      title:'1984',                   author:'George Orwell', price:29.90, cover:null },
        { id:4, rank_pos:5, badge_text:'✨ Destaque',     title:'Lord of the Rings',      author:'J.R.R. Tolkien',price:89.90, cover:null },
      ],
      promotions: [
        { id:7, title:'1984', author:'George Orwell', price:29.90, discount_pct:40, label:'🔥 Oferta relâmpago', expires_at:null, cover:null },
        { id:5, title:'Design of Everyday Things', author:'Don Norman', price:59.90, discount_pct:25, label:'📦 Frete grátis', expires_at:null, cover:null },
        { id:10, title:'Logo Design Love', author:'David Airey', price:47.90, discount_pct:20, label:'💡 Escolha do editor', expires_at:null, cover:null },
        { id:3, title:'Where the Crawdads Sing', author:'Delia Owens', price:37.90, discount_pct:15, label:'🌟 Mais avaliado', expires_at:null, cover:null },
      ],
      featuredNews: [
        { id:1, title:'Atomic Habits ainda domina as listas em 2026', excerpt:'Três anos depois, o guia de James Clear segue sendo o mais recomendado.', category:'Resenha', cover_color:'#4a9e6f', author_name:'Marina Costa' },
        { id:3, title:'Don Norman fala sobre design pós-pandemia', excerpt:'O autor de O Design do Dia a Dia reflete sobre interfaces e inclusão.', category:'Entrevista', cover_color:'#c8873a', author_name:'Sofia Mendes' },
      ],
    };
  }
}
