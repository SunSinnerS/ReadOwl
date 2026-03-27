/**
 * ShopStore.js
 * ─────────────────────────────────────────────
 * Camada de dados da loja.
 * Comunicação com API + fallback demo.
 * ─────────────────────────────────────────────
 */
class ShopStore {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl   = baseUrl;
    this.products  = [];
    this.apiOnline = false;

    this._demo = [
      { id:1,  title:'The Midnight Library',          author:'Matt Haig',           price:39.90, stock:12, genre:'Fiction',   description:'Entre a vida e a morte existe uma biblioteca com infinitas possibilidades.', cover:null },
      { id:2,  title:'Atomic Habits',                 author:'James Clear',          price:44.90, stock:8,  genre:'Self-Help', description:'Pequenas mudanças que geram resultados extraordinários.', cover:null },
      { id:3,  title:'Where the Crawdads Sing',       author:'Delia Owens',          price:37.90, stock:5,  genre:'Fiction',   description:'Um suspense emocionante ambientado nos pântanos da Carolina do Norte.', cover:null },
      { id:4,  title:'Lord of the Rings',             author:'J.R.R. Tolkien',       price:89.90, stock:3,  genre:'Fantasy',   description:'A épica batalha pelo destino da Terra-Média. Edição especial.', cover:null },
      { id:5,  title:'The Design of Everyday Things', author:'Don Norman',           price:59.90, stock:6,  genre:'Design',    description:'O livro definitivo sobre design centrado no ser humano.', cover:null },
      { id:6,  title:'Strategic Writing for UX',      author:'Torrey Podmajersky',   price:49.90, stock:9,  genre:'Design',    description:'Como escrever conteúdo que melhora a experiência do usuário.', cover:null },
      { id:7,  title:'1984',                          author:'George Orwell',        price:29.90, stock:15, genre:'Fiction',   description:'A distopia clássica sobre vigilância e totalitarismo.', cover:null },
      { id:8,  title:'Steve Jobs',                    author:'Walter Isaacson',      price:54.90, stock:4,  genre:'Biography', description:'A história definitiva do co-fundador da Apple.', cover:null },
      { id:9,  title:'Sapiens',                       author:'Yuval Noah Harari',    price:52.90, stock:7,  genre:'History',   description:'Uma breve história da humanidade.', cover:null },
      { id:10, title:'Logo Design Love',              author:'David Airey',          price:47.90, stock:10, genre:'Design',    description:'Um guia prático para criar marcas extraordinárias.', cover:null },
    ];
  }

  async _fetch(path, options = {}) {
    const res = await fetch(this.baseUrl + path, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }
    return res.json();
  }

  async fetchProducts({ genre, q } = {}) {
    try {
      const params = new URLSearchParams();
      if (genre) params.set('genre', genre);
      if (q)     params.set('q', q);
      const qs = params.toString();
      this.products  = await this._fetch('/api/shop/products' + (qs ? '?' + qs : ''));
      this.apiOnline = true;
    } catch {
      this.products  = structuredClone(this._demo);
      this.apiOnline = false;
    }
    return this.products;
  }

  filter({ genre = null, query = '' } = {}) {
    const q = query.toLowerCase().trim();
    return this.products.filter(p => {
      const matchGenre = !genre || p.genre === genre;
      const matchQ     = !q || p.title.toLowerCase().includes(q) || p.author.toLowerCase().includes(q);
      return matchGenre && matchQ;
    });
  }

  genres() {
    return [...new Set(this.products.map(p => p.genre).filter(Boolean))].sort();
  }

  async createOrder({ customer_name, customer_email, items }) {
    return this._fetch('/api/shop/orders', {
      method: 'POST',
      body: JSON.stringify({ customer_name, customer_email, items }),
    });
  }

  /** Decrementa estoque localmente após compra confirmada */
  applyPurchase(orderItems) {
    orderItems.forEach(({ product_id, quantity }) => {
      const p = this.products.find(p => p.id === product_id);
      if (p) p.stock = Math.max(0, p.stock - quantity);
    });
  }
}
