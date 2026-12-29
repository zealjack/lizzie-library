const cfg = window.APP_CONFIG || {};
const ready = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR_');
const sb = ready ? supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const page = location.pathname.split('/').pop() || 'index.html';
const LABELS = { love:'Love Poem', life:'Life Story', heartbreak:'Heartbreak Poem', blog:'Blog' };
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SETUP = '<div class="msg" style="grid-column:1/-1">Backend not set up yet — add your Supabase URL and key in <b>config.js</b>.</div>';
const errBox = e => `<div class="msg" style="grid-column:1/-1">${esc(e.message || e)}</div>`;
const EMPTY = '<p class="empty" style="grid-column:1/-1">No writings published yet. Check back soon.</p>';
const card = p => `<a class="card" href="posts.html?id=${p.id}"><span class="tag">${LABELS[p.category]||p.category}</span><h3>${esc(p.title)}</h3><p>${esc(p.body.slice(0,90))}…</p></a>`;

async function fetchPosts() {
  const { data, error } = await sb.from('posts').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

// read .txt / .md / .docx in the browser → { title, body }
async function readWritingFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (file.size > 2 * 1024 * 1024) throw new Error('File is too large (max 2 MB)');
  let text;
  if (ext === 'docx') {
    if (!window.mammoth) throw new Error('Word support failed to load — check your internet connection');
    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (ext === 'txt' || ext === 'md') text = await file.text();
  else throw new Error('Only .txt, .md or .docx files are allowed');
  text = text.replace(/\r\n/g, '\n').trim();
  if (!text) throw new Error('The file is empty');
  const lines = text.split('\n');
  let title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim(), body = text;
  const first = lines[0].replace(/^#+\s*/, '').trim();
  if (first && first.length <= 100 && lines.length > 2 && lines[1].trim() === '') {   // short first line + blank line = title
    title = first; body = lines.slice(2).join('\n').trim() || text;
  }
  return { title: title.slice(0, 150), body: body.slice(0, 20000) };
}

async function init() {
  let user = null, admin = false;
  if (sb) {
    const { data } = await sb.auth.getSession();
    user = data.session?.user || null;
    if (user) {
      const r = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
      admin = !!r.data;
    }
  }

  $('site-header').innerHTML = `<div class="wrap"><a class="logo" href="index.html">Lizzie Makanja</a><nav id="nav">
    <a href="index.html" class="${page==='index.html'?'active':''}">Home</a>
    <a href="posts.html" class="${page==='posts.html'?'active':''}">Writings</a>
    <a href="about.html" class="${page==='about.html'?'active':''}">About</a>
    ${admin ? `<a href="admin.html" class="${page==='admin.html'?'active':''}">Dashboard</a>` : ''}
    <a href="login.html" id="auth-link">${user?'Sign out':'Sign in'}</a></nav>
    <button class="burger" id="burger" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button></div>`;
  $('site-footer').innerHTML = `<div class="wrap"><span class="logo">Writing heals me, makes me happy and nourishes me.</span>© ${new Date().getFullYear()} Lizzie Makanja. All rights reserved.</div>`;

  $('burger').addEventListener('click', () => {
    const open = $('nav').classList.toggle('open');
    $('burger').classList.toggle('open', open);
    $('burger').setAttribute('aria-expanded', open);
  });
  $('nav').addEventListener('click', e => {
    if (e.target.tagName === 'A') { $('nav').classList.remove('open'); $('burger').classList.remove('open'); }
  });
  $('auth-link').addEventListener('click', async e => {
    if (user) { e.preventDefault(); await sb.auth.signOut(); location.href = 'index.html'; }
  });

  // Home: latest
  if ($('latest')) {
    if (!sb) $('latest').innerHTML = SETUP;
    else try { const p = await fetchPosts(); $('latest').innerHTML = p.length ? p.slice(0, 3).map(card).join('') : EMPTY; }
    catch (e) { $('latest').innerHTML = errBox(e); }
  }

  // Writings
  const list = $('post-list');
  if (list) {
    const q = new URLSearchParams(location.search);
    const id = q.get('id');
    if (!sb) list.innerHTML = SETUP;
    else try {
      if (id) {
        $('filters')?.remove();
        const { data: p, error } = await sb.from('posts').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        list.className = '';
        list.innerHTML = p ? `<p class="tag">${LABELS[p.category]}</p><h1>${esc(p.title)}</h1>
          <p class="post" style="margin:20px 0">${esc(p.body)}</p>
          <a class="btn" href="posts.html">← All writings</a>
          ${admin ? '<button class="btn danger" id="del">Delete</button>' : ''}` : '<p class="empty">Writing not found.</p>';
        $('del')?.addEventListener('click', async () => {
          if (!confirm('Delete this writing?')) return;
          const { error } = await sb.from('posts').delete().eq('id', id);
          if (error) return alert(error.message);
          location.href = 'posts.html';
        });
      } else {
        let f = q.get('category') || (q.get('type') === 'blog' ? 'blog' : 'all');
        const posts = await fetchPosts();
        const draw = () => {
          document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.f === f));
          const l = posts.filter(p => f === 'all' || p.category === f);
          list.innerHTML = l.length ? l.map(card).join('') : EMPTY;
        };
        document.querySelectorAll('.chip').forEach(c => c.onclick = () => { f = c.dataset.f; draw(); });
        draw();
      }
    } catch (e) { list.className = 'grid'; list.innerHTML = errBox(e); }
  }

  // Admin dashboard
  if ($('admin-ui')) {
    if (!admin) { $('admin-denied').style.display = 'block'; }
    else {
      $('admin-ui').style.display = 'block';
      const f = $('post-form'); let editing = null, posts = [];
      const toast = t => { $('admin-msg').innerHTML = `<div class="msg">${esc(t)}</div>`; setTimeout(() => $('admin-msg').innerHTML = '', 4500); };
      const reset = () => { editing = null; f.reset(); $('form-title').textContent = 'Add a new writing';
        $('save-btn').textContent = 'Publish'; $('cancel-edit').style.display = 'none'; };
      const load = async () => {
        try { posts = await fetchPosts(); } catch (e) { $('manage').innerHTML = errBox(e); return; }
        $('count').textContent = posts.length;
        $('manage').innerHTML = posts.length ? posts.map(p => `<div class="item"><div class="info">
          <span class="tag">${LABELS[p.category]}</span><strong>${esc(p.title)}</strong>
          <small>${new Date(p.created_at).toLocaleDateString()}</small></div>
          <div class="actions"><a class="btn sm" href="posts.html?id=${p.id}">View</a>
          <button class="btn sm" data-edit="${p.id}">Edit</button>
          <button class="btn sm danger" data-del="${p.id}">Delete</button></div></div>`).join('')
          : '<p class="empty">Nothing published yet. Add your first writing above.</p>';
      };
      $('manage').addEventListener('click', async e => {
        const ed = e.target.dataset.edit, del = e.target.dataset.del;
        if (ed) {
          const p = posts.find(x => x.id === ed); if (!p) return;
          editing = p.id; f.title.value = p.title; f.cat.value = p.category; f.body.value = p.body;
          $('form-title').textContent = 'Edit writing'; $('save-btn').textContent = 'Save changes';
          $('cancel-edit').style.display = 'inline-block'; window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        if (del) {
          const p = posts.find(x => x.id === del);
          if (!confirm(`Delete “${p.title}”? This cannot be undone.`)) return;
          const { error } = await sb.from('posts').delete().eq('id', del);
          if (error) return toast(error.message);
          if (editing === del) reset();
          toast('Writing deleted'); load();
        }
      });
      $('cancel-edit').onclick = reset;
      $('file-input').onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        try { const r = await readWritingFile(file);
              if (!f.title.value.trim()) f.title.value = r.title; f.body.value = r.body;
              toast('File loaded — review it, pick a category, then publish.'); }
        catch (err) { toast(err.message); }
        e.target.value = '';
      };
      f.onsubmit = async e => {
        e.preventDefault();
        const row = { title: f.title.value.trim(), category: f.cat.value, body: f.body.value.trim() };
        const { error } = editing ? await sb.from('posts').update(row).eq('id', editing)
                                  : await sb.from('posts').insert(row);
        if (error) return toast(error.message);
        toast(editing ? 'Changes saved' : 'Published!'); reset(); load();
      };
      load();
    }
  }

  // Login / sign up
  const login = $('login-form');
  if (login) {
    if (!sb) { $('auth-msg').innerHTML = SETUP; return; }
    let mode = 'in';
    const msg = t => $('auth-msg').innerHTML = `<div class="msg">${esc(t)}</div>`;
    $('toggle-mode').onclick = () => {
      mode = mode === 'in' ? 'up' : 'in';
      $('auth-title').textContent = mode === 'in' ? 'Sign in' : 'Create account';
      $('auth-submit').textContent = mode === 'in' ? 'Sign in' : 'Sign up';
      $('name').style.display = mode === 'in' ? 'none' : 'block';
      $('toggle-mode').textContent = mode === 'in' ? 'No account? Sign up' : 'Have an account? Sign in';
    };
    login.onsubmit = async e => {
      e.preventDefault();
      const email = $('email').value.trim(), password = $('password').value;
      const res = mode === 'in'
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password, options: { data: { name: $('name').value.trim() } } });
      if (res.error) return msg(res.error.message);
      if (mode === 'up' && !res.data.session) return msg('Check your email to confirm your account, then sign in.');
      location.href = 'posts.html';
    };
    $('google-btn').onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google',
        options: { redirectTo: new URL('posts.html', location.href).href } });
      if (error) msg(error.message);
    };
  }
}
init();
