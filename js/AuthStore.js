/**
 * AuthStore.js
 * ─────────────────────────────────────────────
 * Gerencia autenticação no frontend.
 * Token JWT em localStorage.
 * ─────────────────────────────────────────────
 */
class AuthStore {
  constructor(baseUrl = 'http://localhost:3000') {
    this.baseUrl = baseUrl;
    this.token   = localStorage.getItem('readowl_token') || null;
    this.user    = JSON.parse(localStorage.getItem('readowl_user') || 'null');
  }

  isLoggedIn() { return !!this.token; }
  isAdmin()    { return this.user?.role === 'admin'; }

  /** Injeta header Authorization em todas as requisições autenticadas */
  authHeaders() {
    return this.token ? { 'Authorization': `Bearer ${this.token}` } : {};
  }

  async login(email, password) {
    const res = await fetch(`${this.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Erro ao fazer login');
    }
    const data = await res.json();
    this.token = data.token;
    this.user  = data.user;
    localStorage.setItem('readowl_token', this.token);
    localStorage.setItem('readowl_user',  JSON.stringify(this.user));
    return data;
  }

  async verify() {
    if (!this.token) return false;
    try {
      const res = await fetch(`${this.baseUrl}/api/auth/me`, {
        headers: this.authHeaders(),
      });
      if (!res.ok) { this._clear(); return false; }
      const { user } = await res.json();
      this.user = user;
      localStorage.setItem('readowl_user', JSON.stringify(user));
      return true;
    } catch { return true; } // offline → usa cache
  }

  logout() {
    this._clear();
  }

  _clear() {
    this.token = null;
    this.user  = null;
    localStorage.removeItem('readowl_token');
    localStorage.removeItem('readowl_user');
  }
}
