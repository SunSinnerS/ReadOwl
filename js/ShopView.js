/**
 * ShopView.js
 * ─────────────────────────────────────────────
 * UI completa da loja:
 *  - Grid de produtos com estoque
 *  - Painel de carrinho lateral
 *  - Modal de checkout
 * ─────────────────────────────────────────────
 */
class ShopView {
  /**
   * @param {ShopStore} store
   * @param {ToastManager} toast
   */
  constructor(store, toast) {
    this.store = store;
    this.toast = toast;
    this.cart  = [];           // [{ product, quantity }]
    this._cartOpen = false;
    this._activeGenre = null;
    this._searchQ = '';
  }

  /* ─────────────────────────────────────
     MOUNT / UNMOUNT
  ───────────────────────────────────── */

  async mount(container) {
    this._container = container;
    container.innerHTML = this._shellHTML();
    this._bindShell();
    await this._loadProducts();
  }

  unmount() {
    this._closeCheckout();
  }

  /* ─────────────────────────────────────
     SHELL HTML
  ───────────────────────────────────── */

  _shellHTML() {
    return `
      <div class="shop-wrap" id="shopWrap">

        <!-- TOP BAR -->
        <div class="shop-topbar">
          <div class="shop-title-row">
            <span class="shop-heading">📖 Bookshop</span>
            ${!this.store.apiOnline ? '' : ''}
          </div>
          <div class="shop-controls">
            <div class="shop-search-wrap">
              <span class="search-icon">🔍</span>
              <input class="search-input" id="shopSearch" placeholder="Buscar livros…"/>
            </div>
            <button class="shop-cart-btn" id="shopCartBtn" title="Carrinho">
              🛒 <span class="cart-badge" id="cartBadge">0</span>
            </button>
          </div>
        </div>

        <!-- GENRE FILTERS -->
        <div class="shop-genres" id="shopGenres"></div>

        <!-- BODY: grid + cart -->
        <div class="shop-body">
          <div class="shop-grid" id="shopGrid">
            <div class="loading-spinner" style="margin:40px auto;display:block"></div>
          </div>

          <!-- CART PANEL -->
          <aside class="shop-cart" id="shopCart">
            <div class="cart-header">
              <span class="cart-title">🛒 Carrinho</span>
              <button class="cart-close-btn" id="cartCloseBtn">✕</button>
            </div>
            <div class="cart-items" id="cartItems">
              <div class="cart-empty">Seu carrinho está vazio</div>
            </div>
            <div class="cart-footer" id="cartFooter" style="display:none">
              <div class="cart-total-row">
                <span>Total</span>
                <span class="cart-total-val" id="cartTotal">R$ 0,00</span>
              </div>
              <button class="btn btn-primary" id="checkoutBtn" style="width:100%;margin-top:10px">
                Finalizar compra
              </button>
            </div>
          </aside>
        </div>

      </div>
    `;
  }

  /* ─────────────────────────────────────
     LOAD & RENDER
  ───────────────────────────────────── */

  async _loadProducts() {
    await this.store.fetchProducts();
    if (!this.store.apiOnline) {
      this.toast.info('🔌 API offline — exibindo produtos demo');
    }
    this._renderGenres();
    this._renderGrid();
  }

  _renderGenres() {
    const el = document.getElementById('shopGenres');
    if (!el) return;
    const genres = this.store.genres();
    el.innerHTML = `
      <button class="genre-chip ${!this._activeGenre ? 'active' : ''}" data-genre="">Todos</button>
      ${genres.map(g => `
        <button class="genre-chip ${this._activeGenre === g ? 'active' : ''}" data-genre="${this._esc(g)}">${this._esc(g)}</button>
      `).join('')}
    `;
    el.querySelectorAll('.genre-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        this._activeGenre = btn.dataset.genre || null;
        this._renderGenres();
        this._renderGrid();
      });
    });
  }

  _renderGrid() {
    const el = document.getElementById('shopGrid');
    if (!el) return;
    const products = this.store.filter({ genre: this._activeGenre, query: this._searchQ });

    if (!products.length) {
      el.innerHTML = `<div class="empty-shelf" style="grid-column:1/-1;padding:60px 0">Nenhum livro encontrado.</div>`;
      return;
    }

    el.innerHTML = products.map(p => this._productCardHTML(p)).join('');

    el.querySelectorAll('.shop-add-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.id);
        this._addToCart(id);
      });
    });
  }

  _productCardHTML(p) {
    const colorClass = CoverManager.colorClass(p.id);
    const coverHTML  = p.cover
      ? `<img src="${this._esc(p.cover)}" alt="${this._esc(p.title)}" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'"/>`
      : `<span style="font-size:30px;opacity:.5">📚</span>`;

    const outOfStock = p.stock === 0;
    const lowStock   = p.stock > 0 && p.stock <= 3;
    const inCart     = this.cart.find(c => c.product.id === p.id);
    const stockLabel = outOfStock
      ? `<span class="stock-badge out">Esgotado</span>`
      : lowStock
        ? `<span class="stock-badge low">⚡ Últimas ${p.stock}</span>`
        : `<span class="stock-badge ok">${p.stock} em estoque</span>`;

    const btnDisabled = outOfStock ? 'disabled' : '';
    const btnLabel    = inCart ? `No carrinho (${inCart.quantity})` : 'Adicionar';

    return `
      <div class="shop-card ${outOfStock ? 'out-of-stock' : ''}">
        <div class="shop-card-cover ${colorClass}">${coverHTML}</div>
        <div class="shop-card-body">
          <div class="shop-card-genre">${this._esc(p.genre || '')}</div>
          <div class="shop-card-title">${this._esc(p.title)}</div>
          <div class="shop-card-author">${this._esc(p.author)}</div>
          ${p.description ? `<div class="shop-card-desc">${this._esc(p.description)}</div>` : ''}
          <div class="shop-card-footer">
            <div>
              <div class="shop-card-price">R$ ${Number(p.price).toFixed(2).replace('.',',')}</div>
              ${stockLabel}
            </div>
            <button class="shop-add-btn ${inCart ? 'in-cart' : ''}" data-id="${p.id}" ${btnDisabled}>
              ${btnLabel}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  /* ─────────────────────────────────────
     CART
  ───────────────────────────────────── */

  _addToCart(productId) {
    const product = this.store.products.find(p => p.id === productId);
    if (!product) return;
    if (product.stock === 0) { this.toast.error('Produto esgotado!'); return; }

    const existing = this.cart.find(c => c.product.id === productId);
    if (existing) {
      if (existing.quantity >= product.stock) {
        this.toast.error(`Máximo disponível: ${product.stock}`);
        return;
      }
      existing.quantity++;
    } else {
      this.cart.push({ product, quantity: 1 });
    }

    this.toast.success(`"${product.title}" adicionado ao carrinho!`);
    this._updateCartUI();
    this._renderGrid();
    this._openCart();
  }

  _removeFromCart(productId) {
    this.cart = this.cart.filter(c => c.product.id !== productId);
    this._updateCartUI();
    this._renderGrid();
  }

  _changeQty(productId, delta) {
    const item = this.cart.find(c => c.product.id === productId);
    if (!item) return;
    item.quantity += delta;
    if (item.quantity <= 0) return this._removeFromCart(productId);
    if (item.quantity > item.product.stock) item.quantity = item.product.stock;
    this._updateCartUI();
    this._renderGrid();
  }

  _cartTotal() {
    return this.cart.reduce((s, c) => s + c.product.price * c.quantity, 0);
  }

  _cartCount() {
    return this.cart.reduce((s, c) => s + c.quantity, 0);
  }

  _openCart() {
    this._cartOpen = true;
    document.getElementById('shopCart')?.classList.add('open');
    document.getElementById('shopWrap')?.classList.add('cart-open');
  }

  _closeCart() {
    this._cartOpen = false;
    document.getElementById('shopCart')?.classList.remove('open');
    document.getElementById('shopWrap')?.classList.remove('cart-open');
  }

  _updateCartUI() {
    // Badge
    const badge = document.getElementById('cartBadge');
    if (badge) badge.textContent = this._cartCount();

    // Items list
    const itemsEl = document.getElementById('cartItems');
    const footerEl = document.getElementById('cartFooter');
    const totalEl  = document.getElementById('cartTotal');
    if (!itemsEl) return;

    if (!this.cart.length) {
      itemsEl.innerHTML = `<div class="cart-empty">Seu carrinho está vazio</div>`;
      if (footerEl) footerEl.style.display = 'none';
      return;
    }

    itemsEl.innerHTML = this.cart.map(({ product: p, quantity: q }) => `
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-title">${this._esc(p.title)}</div>
          <div class="cart-item-author">${this._esc(p.author)}</div>
          <div class="cart-item-price">R$ ${(p.price * q).toFixed(2).replace('.',',')}</div>
        </div>
        <div class="cart-item-controls">
          <button class="qty-btn" data-id="${p.id}" data-delta="-1">−</button>
          <span class="qty-val">${q}</span>
          <button class="qty-btn" data-id="${p.id}" data-delta="1">+</button>
          <button class="cart-remove-btn" data-id="${p.id}" title="Remover">🗑</button>
        </div>
      </div>
    `).join('');

    itemsEl.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => this._changeQty(Number(btn.dataset.id), Number(btn.dataset.delta)));
    });
    itemsEl.querySelectorAll('.cart-remove-btn').forEach(btn => {
      btn.addEventListener('click', () => this._removeFromCart(Number(btn.dataset.id)));
    });

    if (footerEl) footerEl.style.display = '';
    if (totalEl)  totalEl.textContent = 'R$ ' + this._cartTotal().toFixed(2).replace('.',',');
  }

  /* ─────────────────────────────────────
     CHECKOUT
  ───────────────────────────────────── */

  _openCheckout() {
    if (!this.cart.length) return;
    this._closeCart();

    const overlay = document.getElementById('modalOverlay');
    const modal   = document.getElementById('modal');
    if (!overlay || !modal) return;

    const itemsHTML = this.cart.map(({ product: p, quantity: q }) => `
      <div class="checkout-item">
        <span class="checkout-item-title">${this._esc(p.title)}</span>
        <span class="checkout-item-qty">× ${q}</span>
        <span class="checkout-item-sub">R$ ${(p.price * q).toFixed(2).replace('.',',')}</span>
      </div>
    `).join('');

    modal.innerHTML = `
      <div class="modal-header">
        <div class="modal-title-row">
          <span style="font-size:20px">🧾</span>
          <span class="modal-title" style="font-size:18px">Finalizar compra</span>
        </div>
        <button class="modal-close-btn" id="checkoutClose">✕</button>
      </div>

      <div class="modal-body" style="gap:18px">

        <div class="form-group">
          <label class="form-label">Nome completo *</label>
          <input class="form-input" id="ckName" placeholder="Seu nome" autocomplete="name"/>
        </div>
        <div class="form-group">
          <label class="form-label">E-mail *</label>
          <input class="form-input" id="ckEmail" type="email" placeholder="seu@email.com" autocomplete="email"/>
        </div>

        <div class="checkout-summary">
          <div class="checkout-summary-title">Resumo do pedido</div>
          ${itemsHTML}
          <div class="checkout-divider"></div>
          <div class="checkout-total-row">
            <span>Total</span>
            <strong>R$ ${this._cartTotal().toFixed(2).replace('.',',')}</strong>
          </div>
        </div>

        <div class="checkout-note">
          💡 Os itens serão reservados e o estoque atualizado automaticamente.
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn btn-secondary" id="checkoutCancel">Cancelar</button>
        <button class="btn btn-primary" id="checkoutConfirm">✅ Confirmar pedido</button>
      </div>
    `;

    overlay.classList.add('open');
    document.getElementById('checkoutClose')?.addEventListener('click',  () => this._closeCheckout());
    document.getElementById('checkoutCancel')?.addEventListener('click', () => this._closeCheckout());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) this._closeCheckout(); });
    document.getElementById('checkoutConfirm')?.addEventListener('click', () => this._submitOrder());
  }

  _closeCheckout() {
    document.getElementById('modalOverlay')?.classList.remove('open');
  }

  async _submitOrder() {
    const name  = document.getElementById('ckName')?.value.trim();
    const email = document.getElementById('ckEmail')?.value.trim();

    if (!name)  { this.toast.error('Informe seu nome.'); return; }
    if (!email || !email.includes('@')) { this.toast.error('Informe um e-mail válido.'); return; }

    const confirmBtn = document.getElementById('checkoutConfirm');
    if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.textContent = 'Processando…'; }

    try {
      const payload = {
        customer_name:  name,
        customer_email: email,
        items: this.cart.map(({ product, quantity }) => ({
          product_id: product.id,
          quantity,
        })),
      };

      let order;
      if (this.store.apiOnline) {
        order = await this.store.createOrder(payload);
      } else {
        // fallback demo
        order = { order_id: Math.floor(Math.random() * 9000) + 1000, ...payload, status: 'confirmed' };
      }

      // Atualiza estoque local
      this.store.applyPurchase(payload.items.map(i => ({
        product_id: i.product_id,
        quantity:   i.quantity,
      })));

      this.cart = [];
      this._updateCartUI();
      this._renderGrid();
      this._closeCheckout();

      this._showSuccessModal(order, name);

    } catch (err) {
      this.toast.error(err.message || 'Erro ao processar pedido.');
      if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.textContent = '✅ Confirmar pedido'; }
    }
  }

  _showSuccessModal(order, name) {
    const modal = document.getElementById('modal');
    const overlay = document.getElementById('modalOverlay');
    if (!modal || !overlay) return;

    modal.innerHTML = `
      <div class="modal-body" style="text-align:center;padding:40px 24px;gap:16px">
        <div style="font-size:56px">🎉</div>
        <div class="modal-title" style="font-size:20px">Pedido confirmado!</div>
        <div style="color:var(--text-sec);font-size:14px;line-height:1.6">
          Obrigado, <strong>${this._esc(name)}</strong>!<br/>
          Pedido <strong>#${order.order_id}</strong> registrado com sucesso.
        </div>
        <div class="checkout-total-row" style="justify-content:center;gap:8px;font-size:16px">
          <span>Total pago:</span>
          <strong style="color:var(--accent)">R$ ${Number(order.total || this._cartTotal()).toFixed(2).replace('.',',')}</strong>
        </div>
        <button class="btn btn-primary" id="successClose" style="margin-top:8px;max-width:200px;margin-inline:auto">
          Continuar comprando
        </button>
      </div>
    `;

    overlay.classList.add('open');
    document.getElementById('successClose')?.addEventListener('click', () => this._closeCheckout());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) this._closeCheckout(); });
  }

  /* ─────────────────────────────────────
     BIND SHELL EVENTS
  ───────────────────────────────────── */

  _bindShell() {
    document.getElementById('shopCartBtn')?.addEventListener('click', () => {
      this._cartOpen ? this._closeCart() : this._openCart();
    });
    document.getElementById('cartCloseBtn')?.addEventListener('click', () => this._closeCart());

    document.getElementById('shopSearch')?.addEventListener('input', (e) => {
      this._searchQ = e.target.value;
      this._renderGrid();
    });

    // Checkout button (delegado — aparece dentro do cart que é sempre no DOM)
    document.getElementById('shopCart')?.addEventListener('click', (e) => {
      if (e.target.id === 'checkoutBtn') this._openCheckout();
    });
  }

  /* ─────────────────────────────────────
     UTILS
  ───────────────────────────────────── */

  _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }
}
