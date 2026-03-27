/**
 * App.js
 * ─────────────────────────────────────────────
 * Orquestrador principal — com autenticação,
 * controle de roles e todas as páginas.
 * ─────────────────────────────────────────────
 */
class App {
  constructor() {
    this._currentPage = 'library';

    /* ── Auth ── */
    this.auth  = new AuthStore('http://localhost:3000');
    this.toast = new ToastManager('toastContainer');

    /* ── Views auxiliares ── */
    this.loginView = new LoginView({
      auth:      this.auth,
      onSuccess: (user) => this._onLogin(user),
    });

    /* ── Store & views da library ── */
    this.store        = new BookStore('http://localhost:3000');
    this.coverManager = new CoverManager();
    this.modal        = new ModalManager({
      store:        this.store,
      coverManager: this.coverManager,
      toast:        this.toast,
      onSave:       () => this.refresh(),
      onDelete:     () => this.refresh(),
      onProfile:    (name) => this._updateUser(name),
    });
    this.shelfView    = new ShelfView(book => this.modal.openBookDetail(book));
    this.allBooksView = new AllBooksView(
      book => this.modal.openBookDetail(book),
      book => this.modal.openCoverEditor(book, false)
    );
    this.nav = new NavigationManager({
      onTabChange: () => this._renderAllBooks(),
      onSearch:    () => this._renderAllBooks(),
      onNavPage:   page => this._handleNavPage(page),
      onContinue:  () => this._openCurrentBook(),
    });

    /* ── Store & views da shop ── */
    this.shopStore = new ShopStore('http://localhost:3000');
    this.shopView  = new ShopView(this.shopStore, this.toast);

    /* ── Home & News ── */
    this.homeView = new HomeView({
      auth:    this.auth,
      toast:   this.toast,
      onGoShop: () => this._handleNavPage('shop'),
      onGoNews: () => this._handleNavPage('news'),
    });
    this.newsView = new NewsView({ auth: this.auth, toast: this.toast });

    window._app = this;
    this._init();
  }

  /* ─────────────────────────────────────
     INIT — verifica autenticação
  ───────────────────────────────────── */
  async _init() {
    const loginContainer = document.getElementById('loginContainer');
    const appEl          = document.getElementById('app');

    if (!this.auth.isLoggedIn()) {
      // Mostra tela de login
      appEl?.classList.add('hidden');
      this.loginView.mount(loginContainer);
      return;
    }

    // Verifica token (pode estar expirado)
    const valid = await this.auth.verify();
    if (!valid) {
      appEl?.classList.add('hidden');
      this.loginView.mount(loginContainer);
      return;
    }

    loginContainer?.classList.add('hidden');
    appEl?.classList.remove('hidden');
    this._setupApp();
  }

  /* ─────────────────────────────────────
     PÓS-LOGIN
  ───────────────────────────────────── */
  _onLogin(user) {
    document.getElementById('loginContainer')?.classList.add('hidden');
    const appEl = document.getElementById('app');
    appEl?.classList.remove('hidden');
    this._setupApp();
    this.toast.success(`Bem-vindo, ${user.name.split(' ')[0]}! 👋`);
  }

  async _setupApp() {
    const user = this.auth.user;

    // Atualiza sidebar com dados do usuário logado
    document.getElementById('userName').textContent   = user?.name || '—';
    document.getElementById('userAvatar').textContent = (user?.name || '?').split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);

    // Admin: mostra badge no nav + FAB
    const isAdmin = this.auth.isAdmin();
    this._applyRoleUI(isAdmin);

    // Bind FAB, User, Logout
    this._bindFab();
    this._bindUser();
    this._bindLogout();

    // Injeta auth headers no BookStore
    this.store._authHeaders = this.auth.authHeaders();

    // Vai para home por padrão
    this._handleNavPage('home');

    // Carrega library em segundo plano
    await this.store.fetchAll();
  }

  /* ─────────────────────────────────────
     ROLE UI
  ───────────────────────────────────── */
  _applyRoleUI(isAdmin) {
    const fab = document.getElementById('fabAdd');
    if (fab) fab.classList.toggle('hidden', !isAdmin);

    // Badge de role no user row
    const nameEl = document.getElementById('userName');
    if (nameEl && isAdmin) {
      const badge = document.createElement('span');
      badge.className = 'role-badge admin';
      badge.textContent = 'Admin';
      nameEl.parentNode.insertBefore(badge, nameEl.nextSibling);
    }

    // Item de admin no nav (só para admins)
    if (isAdmin) {
      const nav = document.getElementById('mainNav');
      if (nav && !nav.querySelector('[data-page="admin"]')) {
        const sep = nav.querySelector('.nav-separator');
        if (sep) {
          const adminItem = document.createElement('a');
          adminItem.className = 'nav-item';
          adminItem.dataset.page = 'admin';
          adminItem.innerHTML = '<span class="nav-icon">⚙️</span> Gerenciar';
          nav.insertBefore(adminItem, sep);
        }
      }
    }
  }

  /* ─────────────────────────────────────
     REFRESH (library)
  ───────────────────────────────────── */
  refresh() {
    if (this._currentPage !== 'library') return;
    this._renderShelves();
    this._renderAllBooks();
    this._renderSidebar();
  }

  _renderShelves()  { this.shelfView.render(this.store.books); }
  _renderAllBooks() {
    const books = this.store.filter({
      shelf: this.nav.activeShelfFilter || undefined,
      query: this.nav.getSearchQuery(),
    });
    this.allBooksView.render(books);
  }
  _renderSidebar()  { this.nav.renderContinueReading(this.store.currentReadingBook()); }

  /* ─────────────────────────────────────
     NAVIGATION
  ───────────────────────────────────── */
  _handleNavPage(page) {
    if (page === this._currentPage && page !== 'home') return;
    const prev = this._currentPage;
    this._currentPage = page;

    // Unmount views anteriores
    if (prev === 'shop' && page !== 'shop')  this.shopView.unmount();
    if (prev === 'news' && page !== 'news')  this.newsView.unmount();
    if (prev === 'home' && page !== 'home')  this.homeView.unmount?.();

    const sections = {
      library: document.getElementById('mainContent'),
      shop:    document.getElementById('shopSection'),
      home:    document.getElementById('homeSection'),
      news:    document.getElementById('newsSection'),
    };

    // Oculta todos
    Object.values(sections).forEach(el => el?.classList.add('hidden'));
    document.getElementById('fabAdd')?.classList.add('hidden');

    // Atualiza nav highlight
    this.nav.setActivePage(page);

    const target = sections[page];
    if (target) {
      target.classList.remove('hidden');

      if (page === 'library') {
        if (this.auth.isAdmin()) document.getElementById('fabAdd')?.classList.remove('hidden');
        this.refresh();
      } else if (page === 'shop') {
        this.shopView.mount(target);
      } else if (page === 'home') {
        this.homeView.mount(target);
      } else if (page === 'news') {
        this.newsView.mount(target);
      } else if (page === 'admin') {
        this._showAdminPanel(target);
      }
    } else {
      // Página não encontrada — volta para home
      this.toast.info(`"${page}" – em breve!`);
      setTimeout(() => this._handleNavPage('home'), 300);
    }
  }

  /* ─────────────────────────────────────
     ADMIN PANEL (simples)
  ───────────────────────────────────── */
  _showAdminPanel(container) {
    container.classList.remove('hidden');
    container.innerHTML = `
      <div class="home-wrap" style="padding:24px">
        <div class="home-hero" style="margin-bottom:24px">
          <div class="home-hero-text">
            <h1 class="home-greeting">⚙️ Painel Admin</h1>
            <p class="home-hero-sub">Gerencie os recursos do Readowl</p>
          </div>
        </div>
        <div class="promo-grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">
          <div class="shop-card" style="cursor:pointer" id="adminGoBooks">
            <div class="shop-card-cover" style="height:80px;background:var(--accent-light);justify-content:center;font-size:32px">📚</div>
            <div class="shop-card-body"><div class="shop-card-title">Gerenciar Livros</div><div class="shop-card-author">Adicionar, editar e remover livros da biblioteca</div></div>
          </div>
          <div class="shop-card" style="cursor:pointer" id="adminGoShop">
            <div class="shop-card-cover" style="height:80px;background:var(--accent-light);justify-content:center;font-size:32px">🛍️</div>
            <div class="shop-card-body"><div class="shop-card-title">Gerenciar Loja</div><div class="shop-card-author">Estoque, preços e promoções</div></div>
          </div>
          <div class="shop-card" style="cursor:pointer" id="adminGoNews">
            <div class="shop-card-cover" style="height:80px;background:var(--accent-light);justify-content:center;font-size:32px">📰</div>
            <div class="shop-card-body"><div class="shop-card-title">Gerenciar News</div><div class="shop-card-author">Publicar e editar artigos</div></div>
          </div>
          <div class="shop-card" style="cursor:pointer" id="adminGoOrders">
            <div class="shop-card-cover" style="height:80px;background:var(--accent-light);justify-content:center;font-size:32px">📦</div>
            <div class="shop-card-body"><div class="shop-card-title">Pedidos</div><div class="shop-card-author">Ver todos os pedidos realizados</div></div>
          </div>
        </div>
      </div>
    `;
    document.getElementById('adminGoBooks')?.addEventListener('click',  () => this._handleNavPage('library'));
    document.getElementById('adminGoShop')?.addEventListener('click',   () => this._handleNavPage('shop'));
    document.getElementById('adminGoNews')?.addEventListener('click',   () => this._handleNavPage('news'));
    document.getElementById('adminGoOrders')?.addEventListener('click', () => this._showOrders(container));
  }

  async _showOrders(container) {
    try {
      const r = await fetch('http://localhost:3000/api/shop/orders', { headers: this.auth.authHeaders() });
      if (!r.ok) throw new Error();
      const orders = await r.json();
      const wrap = container.querySelector('.promo-grid');
      if (!wrap) return;
      wrap.innerHTML = orders.length
        ? orders.map(o => `
          <div class="shop-card">
            <div class="shop-card-body">
              <div class="shop-card-genre">Pedido #${o.id}</div>
              <div class="shop-card-title">${o.customer_name}</div>
              <div class="shop-card-author">${o.customer_email}</div>
              <div class="shop-card-price" style="margin-top:8px">R$ ${Number(o.total).toFixed(2).replace('.',',')} • ${o.status}</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:4px">${new Date(o.created_at).toLocaleString('pt-BR')}</div>
            </div>
          </div>`).join('')
        : '<div class="empty-shelf">Nenhum pedido ainda.</div>';
    } catch { this.toast.error('Erro ao carregar pedidos.'); }
  }

  /* ─────────────────────────────────────
     OUTROS HANDLERS
  ───────────────────────────────────── */
  _openCurrentBook() {
    const book = this.store.currentReadingBook();
    if (book) this.modal.openBookDetail(book);
  }

  _updateUser(name) {
    this.auth.user.name = name;
    localStorage.setItem('readowl_user', JSON.stringify(this.auth.user));
    const initials = name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
    document.getElementById('userName').textContent   = name;
    document.getElementById('userAvatar').textContent = initials;
    this.toast.success('Perfil atualizado!');
  }

  _bindFab() {
    const fab = document.getElementById('fabAdd');
    fab?.removeEventListener('click', this._fabHandler);
    this._fabHandler = () => this.modal.openAddBook();
    fab?.addEventListener('click', this._fabHandler);
  }

  _bindUser() {
    document.getElementById('userRow')?.addEventListener('click', () => {
      this.modal.openProfile(this.auth.user, this.store.stats());
    });
  }

  _bindLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (!logoutBtn) return;
    logoutBtn.classList.remove('hidden');
    logoutBtn.addEventListener('click', () => {
      this.auth.logout();
      window.location.reload();
    });
  }
}

document.addEventListener('DOMContentLoaded', () => new App());
