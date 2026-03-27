// ═══════════════════════════════════════════════
//  Readowl API — server.js
//  npm install express cors mysql2 bcryptjs jsonwebtoken
//  node server.js
// ═══════════════════════════════════════════════

const express = require('express');
const cors    = require('cors');
const path    = require('path');
const mysql   = require('mysql2/promise');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');

const app  = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'readowl-secret-2026-change-in-prod';

/* ── MySQL ── */
const dbConfig = {
  host: 'localhost', user: 'root', password: 'senac',
  database: 'readowl', waitForConnections: true, connectionLimit: 10,
};
let pool;
async function connectDB() {
  try {
    pool = mysql.createPool(dbConfig);
    const c = await pool.getConnection(); c.release();
    console.log('✅  MySQL conectado!');
  } catch (e) { console.error('❌ MySQL:', e.message); process.exit(1); }
}

/* ── Middleware ── */
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname, '..')));
app.get('/', (_, res) => res.sendFile(path.join(__dirname, '..', 'index.html')));

/* ══════════════════════════════════════════════
   AUTH MIDDLEWARE
══════════════════════════════════════════════ */
function authenticate(req, res, next) {
  const header = req.headers['authorization'] || '';
  const token  = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Token ausente' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch { res.status(401).json({ error: 'Token inválido ou expirado' }); }
}

function requireAdmin(req, res, next) {
  authenticate(req, res, () => {
    if (req.user?.role !== 'admin')
      return res.status(403).json({ error: 'Acesso restrito a administradores' });
    next();
  });
}

/* ══════════════════════════════════════════════
   AUTH ROUTES
══════════════════════════════════════════════ */

/* POST /api/auth/login */
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });

    const [[user]] = await pool.query(
      'SELECT id, name, email, password_hash, role, avatar_color FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );
    if (!user) return res.status(401).json({ error: 'Email ou senha incorretos' });

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) return res.status(401).json({ error: 'Email ou senha incorretos' });

    const payload = { id: user.id, name: user.name, email: user.email, role: user.role, avatar_color: user.avatar_color };
    const token   = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });

    res.json({ token, user: payload });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* GET /api/auth/me */
app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: req.user }));

/* POST /api/auth/register (admin cria usuários) */
app.post('/api/auth/register', requireAdmin, async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ error: 'name, email e password são obrigatórios' });
    const hash = await bcrypt.hash(password, 10);
    const [r] = await pool.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)',
      [name.trim(), email.toLowerCase().trim(), hash, role === 'admin' ? 'admin' : 'user']
    );
    res.status(201).json({ id: r.insertId, name, email, role: role || 'user' });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Email já cadastrado' });
    res.status(500).json({ error: e.message });
  }
});

/* GET /api/auth/users (admin) */
app.get('/api/auth/users', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY id');
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ══════════════════════════════════════════════
   HOME ROUTES
══════════════════════════════════════════════ */

/* GET /api/home */
app.get('/api/home', async (req, res) => {
  try {
    const [topBooks] = await pool.query(`
      SELECT h.rank_pos, h.badge_text, h.month_label,
             p.id, p.title, p.author, p.price, p.stock, p.genre, p.cover, p.description
      FROM home_top_books h
      JOIN shop_products p ON h.product_id = p.id
      WHERE h.active = 1
      ORDER BY h.rank_pos
      LIMIT 10
    `);

    const [promos] = await pool.query(`
      SELECT pr.id AS promo_id, pr.discount_pct, pr.label, pr.expires_at,
             p.id, p.title, p.author, p.price, p.stock, p.genre, p.cover
      FROM shop_promotions pr
      JOIN shop_products p ON pr.product_id = p.id
      WHERE pr.active = 1
        AND (pr.expires_at IS NULL OR pr.expires_at > NOW())
      ORDER BY pr.discount_pct DESC
      LIMIT 8
    `);

    const [featured] = await pool.query(
      'SELECT id, title, excerpt, category, cover_color, author_name, book_ref FROM news_articles WHERE featured = 1 ORDER BY created_at DESC LIMIT 3'
    );

    res.json({ topBooks, promotions: promos, featuredNews: featured });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* PUT /api/home/top-books (admin) */
app.put('/api/home/top-books', requireAdmin, async (req, res) => {
  try {
    const { product_id, rank_pos, badge_text, month_label } = req.body;
    const conn = await pool.getConnection();
    await conn.beginTransaction();
    await conn.query('UPDATE home_top_books SET active=0 WHERE rank_pos=? AND month_label=?', [rank_pos, month_label]);
    await conn.query(
      'INSERT INTO home_top_books (product_id, rank_pos, badge_text, month_label) VALUES (?,?,?,?)',
      [product_id, rank_pos, badge_text, month_label]
    );
    await conn.commit();
    conn.release();
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ══════════════════════════════════════════════
   NEWS ROUTES
══════════════════════════════════════════════ */

/* GET /api/news */
app.get('/api/news', async (req, res) => {
  try {
    const { category, q } = req.query;
    let sql = 'SELECT id, title, excerpt, category, cover_color, author_name, book_ref, featured, created_at FROM news_articles WHERE 1=1';
    const params = [];
    if (category) { sql += ' AND category = ?'; params.push(category); }
    if (q)        { sql += ' AND (title LIKE ? OR excerpt LIKE ? OR author_name LIKE ?)'; params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    sql += ' ORDER BY featured DESC, created_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* GET /api/news/:id */
app.get('/api/news/:id', async (req, res) => {
  try {
    const [[row]] = await pool.query('SELECT * FROM news_articles WHERE id = ?', [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Artigo não encontrado' });
    res.json(row);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* POST /api/news (admin) */
app.post('/api/news', requireAdmin, async (req, res) => {
  try {
    const { title, excerpt, body, category, cover_color, author_name, book_ref, featured } = req.body;
    if (!title?.trim() || !body?.trim())
      return res.status(400).json({ error: 'title e body são obrigatórios' });
    const [r] = await pool.query(
      'INSERT INTO news_articles (title,excerpt,body,category,cover_color,author_name,book_ref,featured) VALUES (?,?,?,?,?,?,?,?)',
      [title.trim(), excerpt||'', body.trim(), category||'Resenha', cover_color||'#c8873a', author_name||'Equipe Readowl', book_ref||null, featured?1:0]
    );
    const [[art]] = await pool.query('SELECT * FROM news_articles WHERE id=?', [r.insertId]);
    res.status(201).json(art);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* PUT /api/news/:id (admin) */
app.put('/api/news/:id', requireAdmin, async (req, res) => {
  try {
    const allowed = ['title','excerpt','body','category','cover_color','author_name','book_ref','featured'];
    const upd = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) upd[k] = req.body[k]; });
    if (!Object.keys(upd).length) return res.status(400).json({ error: 'Nada para atualizar' });
    const [r] = await pool.query('UPDATE news_articles SET ? WHERE id=?', [upd, req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Artigo não encontrado' });
    const [[art]] = await pool.query('SELECT * FROM news_articles WHERE id=?', [req.params.id]);
    res.json(art);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* DELETE /api/news/:id (admin) */
app.delete('/api/news/:id', requireAdmin, async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM news_articles WHERE id=?', [req.params.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Artigo não encontrado' });
    res.json({ message: 'Deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

/* ══════════════════════════════════════════════
   LIBRARY ROUTES
══════════════════════════════════════════════ */
const BOOK_FIELDS = ['title','author','shelf','pages','currentPage','genre','year','cover'];
function sanitizeBook(b) { const o={}; BOOK_FIELDS.forEach(k=>{ if(b[k]!==undefined) o[k]=b[k]; }); return o; }

app.get('/api/books', async (req, res) => {
  try {
    const { shelf, q } = req.query;
    let sql = 'SELECT * FROM books WHERE 1=1'; const p=[];
    if (shelf) { sql+=' AND shelf=?'; p.push(shelf); }
    if (q)     { sql+=' AND (title LIKE ? OR author LIKE ?)'; p.push(`%${q}%`,`%${q}%`); }
    const [rows] = await pool.query(sql,p); res.json(rows);
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.get('/api/books/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM books WHERE id=?',[req.params.id]);
    if (!rows.length) return res.status(404).json({error:'Not found'});
    res.json(rows[0]);
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.post('/api/books', requireAdmin, async (req, res) => {
  try {
    const { title, author } = req.body;
    if (!title?.trim()||!author?.trim()) return res.status(400).json({error:'"title" and "author" required'});
    const b = { title:String(title).trim(), author:String(author).trim(), shelf:req.body.shelf||'next',
      pages:Number(req.body.pages)||0, currentPage:Number(req.body.currentPage)||0,
      genre:req.body.genre||null, year:req.body.year||null, cover:req.body.cover||null };
    const [r] = await pool.query('INSERT INTO books SET ?',[b]);
    res.status(201).json({id:r.insertId,...b});
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.put('/api/books/:id', requireAdmin, async (req, res) => {
  try {
    const ch = sanitizeBook(req.body);
    if (!Object.keys(ch).length) return res.status(400).json({error:'No fields'});
    const [r] = await pool.query('UPDATE books SET ? WHERE id=?',[ch,req.params.id]);
    if (!r.affectedRows) return res.status(404).json({error:'Not found'});
    const [rows] = await pool.query('SELECT * FROM books WHERE id=?',[req.params.id]);
    res.json(rows[0]);
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.patch('/api/books/:id/cover', requireAdmin, async (req, res) => {
  try {
    const cover = req.body.cover||null;
    const [r] = await pool.query('UPDATE books SET cover=? WHERE id=?',[cover,req.params.id]);
    if (!r.affectedRows) return res.status(404).json({error:'Not found'});
    res.json({id:Number(req.params.id),cover});
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.delete('/api/books/:id', requireAdmin, async (req, res) => {
  try {
    const [r] = await pool.query('DELETE FROM books WHERE id=?',[req.params.id]);
    if (!r.affectedRows) return res.status(404).json({error:'Not found'});
    res.json({message:'Deleted'});
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.get('/api/stats', async (req, res) => {
  try {
    const [[s]] = await pool.query(`SELECT COUNT(*) AS total,
      SUM(shelf='reading') AS reading, SUM(shelf='next') AS next,
      SUM(shelf='finished') AS finished, COALESCE(SUM(currentPage),0) AS pagesRead FROM books`);
    res.json(s);
  } catch(e) { res.status(500).json({error:e.message}); }
});

/* ══════════════════════════════════════════════
   SHOP ROUTES
══════════════════════════════════════════════ */
app.get('/api/shop/products', async (req, res) => {
  try {
    const { genre, q } = req.query;
    let sql = `SELECT p.*,
      (SELECT pr.discount_pct FROM shop_promotions pr
       WHERE pr.product_id=p.id AND pr.active=1 AND (pr.expires_at IS NULL OR pr.expires_at>NOW())
       LIMIT 1) AS discount_pct,
      (SELECT pr.label FROM shop_promotions pr
       WHERE pr.product_id=p.id AND pr.active=1 AND (pr.expires_at IS NULL OR pr.expires_at>NOW())
       LIMIT 1) AS promo_label
      FROM shop_products p WHERE 1=1`;
    const params=[];
    if (genre) { sql+=' AND p.genre=?'; params.push(genre); }
    if (q)     { sql+=' AND (p.title LIKE ? OR p.author LIKE ?)'; params.push(`%${q}%`,`%${q}%`); }
    sql+=' ORDER BY p.id';
    const [rows] = await pool.query(sql,params);
    res.json(rows);
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.get('/api/shop/products/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM shop_products WHERE id=?',[req.params.id]);
    if (!rows.length) return res.status(404).json({error:'Not found'});
    res.json(rows[0]);
  } catch(e) { res.status(500).json({error:e.message}); }
});

/* PUT /api/shop/products/:id — admin edita produto */
app.put('/api/shop/products/:id', requireAdmin, async (req, res) => {
  try {
    const allowed = ['title','author','price','stock','genre','description','cover'];
    const upd = {}; allowed.forEach(k=>{ if(req.body[k]!==undefined) upd[k]=req.body[k]; });
    if (!Object.keys(upd).length) return res.status(400).json({error:'Nada para atualizar'});
    const [r] = await pool.query('UPDATE shop_products SET ? WHERE id=?',[upd,req.params.id]);
    if (!r.affectedRows) return res.status(404).json({error:'Produto não encontrado'});
    const [rows] = await pool.query('SELECT * FROM shop_products WHERE id=?',[req.params.id]);
    res.json(rows[0]);
  } catch(e) { res.status(500).json({error:e.message}); }
});

app.post('/api/shop/orders', authenticate, async (req, res) => {
  const { customer_name, customer_email, items } = req.body;
  if (!customer_name?.trim()||!customer_email?.trim())
    return res.status(400).json({error:'customer_name e customer_email obrigatórios'});
  if (!Array.isArray(items)||!items.length)
    return res.status(400).json({error:'items deve ser array não vazio'});

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let total = 0; const enriched = [];
    for (const { product_id, quantity } of items) {
      if (!product_id||!quantity||quantity<1) throw new Error(`Item inválido: ${product_id}`);
      const [[p]] = await conn.query('SELECT id,title,author,price,stock FROM shop_products WHERE id=? FOR UPDATE',[product_id]);
      if (!p) throw new Error(`Produto #${product_id} não encontrado`);
      if (p.stock < quantity) throw new Error(`Estoque insuficiente para "${p.title}" (${p.stock} disponível)`);
      enriched.push({...p, quantity});
      total += Number(p.price)*quantity;
    }
    const [or] = await conn.query(
      'INSERT INTO shop_orders (customer_name,customer_email,total) VALUES (?,?,?)',
      [customer_name.trim(), customer_email.trim(), total.toFixed(2)]
    );
    for (const it of enriched) {
      await conn.query('INSERT INTO shop_order_items (order_id,product_id,title,author,quantity,unit_price) VALUES (?,?,?,?,?,?)',
        [or.insertId,it.id,it.title,it.author,it.quantity,it.price]);
      await conn.query('UPDATE shop_products SET stock=stock-? WHERE id=?',[it.quantity,it.id]);
    }
    await conn.commit();
    res.status(201).json({order_id:or.insertId, customer_name, customer_email,
      total:Number(total.toFixed(2)), status:'confirmed',
      items:enriched.map(i=>({product_id:i.id,title:i.title,quantity:i.quantity,unit_price:Number(i.price)}))});
  } catch(e) { await conn.rollback(); res.status(400).json({error:e.message}); }
  finally { conn.release(); }
});

app.get('/api/shop/orders', requireAdmin, async (req, res) => {
  try {
    const [orders] = await pool.query('SELECT * FROM shop_orders ORDER BY created_at DESC LIMIT 100');
    if (!orders.length) return res.json([]);
    const ids = orders.map(o=>o.id);
    const [items] = await pool.query('SELECT * FROM shop_order_items WHERE order_id IN (?)',[ids]);
    const map={};
    items.forEach(i=>{ (map[i.order_id]=map[i.order_id]||[]).push(i); });
    res.json(orders.map(o=>({...o, items:map[o.id]||[]})));
  } catch(e) { res.status(500).json({error:e.message}); }
});

/* ── Start ── */
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🦉  Readowl API  →  http://localhost:${PORT}`);
    console.log('  Auth:  POST /api/auth/login  |  GET /api/auth/me');
    console.log('  Home:  GET /api/home');
    console.log('  News:  GET /api/news  |  POST/PUT/DELETE /api/news/:id (admin)');
    console.log('  Books: GET/POST/PUT/DELETE /api/books (POST/PUT/DELETE = admin)');
    console.log('  Shop:  GET /api/shop/products  |  POST /api/shop/orders\n');
  });
});
