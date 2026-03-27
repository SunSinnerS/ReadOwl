/**
 * LoginView.js
 * ─────────────────────────────────────────────
 * Tela de login full-screen.
 * Chama onSuccess(user) após autenticação.
 * ─────────────────────────────────────────────
 */
class LoginView {
  constructor({ auth, onSuccess }) {
    this.auth      = auth;
    this.onSuccess = onSuccess;
  }

  mount(container) {
    container.innerHTML = this._html();
    this._bind();
  }

  _html() {
    return `
    <div class="login-screen" id="loginScreen">

      <!-- Painel esquerdo — decorativo -->
      <div class="login-left">
        <div class="login-brand">
          <div class="login-owl">🦉</div>
          <span class="login-logo-text">Readowl</span>
        </div>
        <p class="login-tagline">Sua estante digital.<br/>Leia, compre e descubra.</p>

        <!-- Espinhas de livros decorativas -->
        <div class="login-books">
          <div class="lbook" style="--h:110px;--c:#c8873a;--w:22px">Fiction</div>
          <div class="lbook" style="--h:148px;--c:#6b7fd4;--w:18px">Design</div>
          <div class="lbook" style="--h:132px;--c:#4a9e6f;--w:24px">History</div>
          <div class="lbook" style="--h:96px; --c:#e07b4a;--w:20px">Fantasy</div>
          <div class="lbook" style="--h:168px;--c:#8b5a9b;--w:16px">Biography</div>
          <div class="lbook" style="--h:120px;--c:#c8873a;--w:26px">Self-Help</div>
          <div class="lbook" style="--h:88px; --c:#4a9e6f;--w:18px">Travel</div>
          <div class="lbook" style="--h:140px;--c:#6b7fd4;--w:22px">Art</div>
        </div>
        <div class="login-shelf-edge"></div>
      </div>

      <!-- Painel direito — formulário -->
      <div class="login-right">
        <div class="login-card">

          <div class="login-card-header">
            <h1 class="login-title">Bem-vindo de volta</h1>
            <p class="login-subtitle">Acesse sua conta para continuar lendo</p>
          </div>

          <div id="loginError" class="login-error hidden"></div>

          <div class="login-form">
            <div class="form-group">
              <label class="form-label">E-mail</label>
              <input class="form-input" id="loginEmail" type="email"
                placeholder="seu@email.com" autocomplete="email"/>
            </div>
            <div class="form-group">
              <label class="form-label">Senha</label>
              <div class="login-pw-wrap">
                <input class="form-input" id="loginPassword" type="password"
                  placeholder="••••••••" autocomplete="current-password"/>
                <button class="login-pw-toggle" id="pwToggle" type="button" title="Mostrar senha">👁</button>
              </div>
            </div>

            <button class="btn btn-primary login-submit-btn" id="loginSubmit">
              Entrar
            </button>
          </div>

          <!-- Quick-fill para demo -->
          <div class="login-demo">
            <span class="login-demo-label">Acesso rápido para demo:</span>
            <div class="login-demo-btns">
              <button class="login-demo-btn" data-email="admin@readowl.com" data-pw="password">
                🛡 Admin
              </button>
              <button class="login-demo-btn" data-email="user@readowl.com" data-pw="password">
                📖 Usuário
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
    `;
  }

  _bind() {
    /* Submit */
    document.getElementById('loginSubmit')?.addEventListener('click', () => this._submit());
    document.getElementById('loginPassword')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') this._submit();
    });

    /* Toggle senha */
    document.getElementById('pwToggle')?.addEventListener('click', () => {
      const inp = document.getElementById('loginPassword');
      const btn = document.getElementById('pwToggle');
      if (!inp) return;
      const show = inp.type === 'password';
      inp.type  = show ? 'text' : 'password';
      btn.textContent = show ? '🙈' : '👁';
    });

    /* Demo buttons */
    document.querySelectorAll('.login-demo-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const emailEl = document.getElementById('loginEmail');
        const pwEl    = document.getElementById('loginPassword');
        if (emailEl) emailEl.value = btn.dataset.email;
        if (pwEl)    pwEl.value    = btn.dataset.pw;
        this._submit();
      });
    });
  }

  async _submit() {
    const email    = document.getElementById('loginEmail')?.value.trim();
    const password = document.getElementById('loginPassword')?.value;
    const errEl    = document.getElementById('loginError');
    const submitBtn = document.getElementById('loginSubmit');

    if (errEl) errEl.classList.add('hidden');

    if (!email || !password) {
      this._showError('Preencha e-mail e senha.');
      return;
    }

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Entrando…'; }

    try {
      const data = await this.auth.login(email, password);
      this.onSuccess(data.user);
    } catch (err) {
      this._showError(err.message || 'Erro ao fazer login.');
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Entrar'; }
    }
  }

  _showError(msg) {
    const el = document.getElementById('loginError');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}
