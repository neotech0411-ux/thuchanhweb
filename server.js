const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const SEED_PATH = path.join(DATA_DIR, 'seed.json');

// Session secret persisted in memory per run (plus simple signed token)
const SESSION_SECRET = process.env.SESSION_SECRET || 'tttvcl-neo-secret-2026';
const ADMIN_USERS = [
  { email: 'admin@tattantatcaulong.vn', password: 'neo2026', name: 'Neo (Admin)' },
  { email: 'neo', password: 'neo2026', name: 'Neo (Admin)' }
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const seed = fs.readFileSync(SEED_PATH, 'utf8');
    fs.writeFileSync(DB_PATH, seed, 'utf8');
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function slugify(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '') || 'danh-muc';
}

function extractTikTokInfo(url) {
  const cleaned = String(url || '').trim();
  const validPattern = /^https?:\/\/(www\.|vm\.|vt\.)?tiktok\.com\/.+/i;
  if (!validPattern.test(cleaned)) {
    return { valid: false, videoId: null, handle: null };
  }
  const idMatch = cleaned.match(/\/video\/(\d+)/);
  const handleMatch = cleaned.match(/@([a-zA-Z0-9._-]+)/);
  return {
    valid: true,
    videoId: idMatch ? idMatch[1] : null,
    handle: handleMatch ? '@' + handleMatch[1] : null
  };
}

function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (sig !== expected) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function getAuthUser(req) {
  const authHeader = req.headers['authorization'] || '';
  if (authHeader.startsWith('Bearer ')) {
    return verifyToken(authHeader.slice(7).trim());
  }
  const cookieHeader = req.headers['cookie'] || '';
  const match = cookieHeader.match(/tttvcl_token=([^;]+)/);
  if (match) {
    return verifyToken(decodeURIComponent(match[1]));
  }
  return null;
}

function sendJson(res, statusCode, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function serveStatic(reqPath, res) {
  let target = reqPath === '/' ? '/index.html' : reqPath;
  if (target === '/admin' || target === '/admin/') target = '/admin.html';
  const safePath = path.normalize(target).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not Found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const method = req.method.toUpperCase();

  try {
    // Public Bootstrap
    if (method === 'GET' && pathname === '/api/bootstrap') {
      const db = readDb();
      const activeCats = db.categories.filter(c => c.visible !== false);
      const publishedPosts = db.posts.filter(p => p.status === 'published');
      const approvedVideos = db.videos.filter(v => v.status === 'approved');
      return sendJson(res, 200, {
        categories: activeCats,
        posts: publishedPosts,
        videos: approvedVideos,
        communityPosts: db.communityPosts,
        stats: {
          videoCount: approvedVideos.length,
          postCount: publishedPosts.length,
          categoryCount: activeCats.length,
          communityCount: db.communityPosts.length
        }
      });
    }

    // Public Search
    if (method === 'GET' && pathname === '/api/search') {
      const q = (parsedUrl.searchParams.get('q') || '').trim().toLowerCase();
      const db = readDb();
      if (!q) return sendJson(res, 200, { posts: [], videos: [] });
      const posts = db.posts.filter(
        p =>
          p.status === 'published' &&
          ((p.title || '').toLowerCase().includes(q) ||
            (p.excerpt || '').toLowerCase().includes(q) ||
            (p.content || '').toLowerCase().includes(q) ||
            (p.tags || []).some(t => t.toLowerCase().includes(q)))
      );
      const videos = db.videos.filter(
        v =>
          v.status === 'approved' &&
          ((v.title || '').toLowerCase().includes(q) ||
            (v.description || '').toLowerCase().includes(q) ||
            (v.category || '').toLowerCase().includes(q))
      );
      return sendJson(res, 200, { posts, videos });
    }

    // Auth Login
    if (method === 'POST' && pathname === '/api/auth/login') {
      const body = await readBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = ADMIN_USERS.find(u => u.email.toLowerCase() === email && u.password === password);
      if (!user) {
        return sendJson(res, 401, { error: 'Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra lại.' });
      }
      const token = signToken({ email: user.email, name: user.name, exp: Date.now() + 7 * 24 * 3600 * 1000 });
      return sendJson(
        res,
        200,
        { token, user: { email: user.email, name: user.name } },
        { 'Set-Cookie': `tttvcl_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax` }
      );
    }

    if (method === 'POST' && pathname === '/api/auth/logout') {
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'tttvcl_token=; Path=/; Max-Age=0' });
    }

    if (method === 'GET' && pathname === '/api/auth/me') {
      const user = getAuthUser(req);
      if (!user) return sendJson(res, 401, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, user });
    }

    // Community Interactions (Public)
    if (method === 'POST' && pathname === '/api/community/posts') {
      const body = await readBody(req);
      if (!body.author || !body.title || !body.content) {
        return sendJson(res, 400, { error: 'Vui lòng nhập đầy đủ tên, tiêu đề và nội dung câu hỏi.' });
      }
      const db = readDb();
      const newPost = {
        id: 'comm-' + Date.now(),
        author: String(body.author).trim().slice(0, 60),
        level: String(body.level || 'Số 0 tuyệt đối').trim(),
        topic: String(body.topic || 'Hỏi đáp kỹ thuật').trim(),
        title: String(body.title).trim().slice(0, 140),
        content: String(body.content).trim().slice(0, 1200),
        likes: 1,
        createdAt: new Date().toISOString().slice(0, 10),
        replies: []
      };
      db.communityPosts.unshift(newPost);
      writeDb(db);
      return sendJson(res, 201, { post: newPost });
    }

    if (method === 'POST' && pathname.match(/^\/api\/community\/posts\/[^/]+\/like$/)) {
      const id = pathname.split('/')[4];
      const db = readDb();
      const post = db.communityPosts.find(p => p.id === id);
      if (!post) return sendJson(res, 404, { error: 'Không tìm thấy bài viết.' });
      post.likes = (post.likes || 0) + 1;
      writeDb(db);
      return sendJson(res, 200, { likes: post.likes });
    }

    if (method === 'POST' && pathname.match(/^\/api\/community\/posts\/[^/]+\/replies$/)) {
      const id = pathname.split('/')[4];
      const body = await readBody(req);
      if (!body.author || !body.content) {
        return sendJson(res, 400, { error: 'Vui lòng nhập tên và nội dung phản hồi.' });
      }
      const db = readDb();
      const post = db.communityPosts.find(p => p.id === id);
      if (!post) return sendJson(res, 404, { error: 'Không tìm thấy bài viết.' });
      const reply = {
        id: 'rep-' + Date.now(),
        author: String(body.author).trim().slice(0, 60),
        isAdmin: Boolean(getAuthUser(req)),
        content: String(body.content).trim().slice(0, 800),
        createdAt: new Date().toISOString().slice(0, 10)
      };
      post.replies = post.replies || [];
      post.replies.push(reply);
      writeDb(db);
      return sendJson(res, 201, { reply });
    }

    // Public Video Suggestion
    if (method === 'POST' && pathname === '/api/videos/suggest') {
      const body = await readBody(req);
      const tt = extractTikTokInfo(body.url);
      if (!tt.valid) {
        return sendJson(res, 400, { error: 'Link TikTok chưa đúng định dạng (ví dụ: https://www.tiktok.com/@neoneocutewa/video/...).' });
      }
      if (!body.title) {
        return sendJson(res, 400, { error: 'Vui lòng nhập tiêu đề ngắn mô tả video.' });
      }
      const db = readDb();
      const video = {
        id: 'vid-' + Date.now(),
        url: String(body.url).trim(),
        tiktokId: tt.videoId,
        source: 'community',
        sourceLabel: body.contributor ? `Đề xuất bởi ${String(body.contributor).trim().slice(0, 40)}` : 'Đóng góp từ Cộng đồng',
        title: String(body.title).trim().slice(0, 140),
        description: String(body.description || 'Video được thành viên cộng đồng đề xuất.').trim().slice(0, 300),
        category: String(body.category || 'Video hay từ cộng đồng'),
        level: String(body.level || 'Mọi trình độ'),
        featured: false,
        status: 'pending',
        createdAt: new Date().toISOString().slice(0, 10)
      };
      db.videos.unshift(video);
      writeDb(db);
      return sendJson(res, 201, {
        message: 'Cảm ơn bạn! Link video đã được gửi tới Admin để kiểm duyệt và đưa lên thư viện.',
        video
      });
    }

    // ADMIN PROTECTED ROUTES
    if (pathname.startsWith('/api/admin')) {
      const admin = getAuthUser(req);
      if (!admin) {
        return sendJson(res, 401, { error: 'Phiên đăng nhập quản trị đã hết hạn hoặc chưa hợp lệ.' });
      }

      if (method === 'GET' && pathname === '/api/admin/overview') {
        const db = readDb();
        return sendJson(res, 200, {
          categories: db.categories,
          videos: db.videos,
          posts: db.posts,
          communityPosts: db.communityPosts,
          stats: {
            totalVideos: db.videos.filter(v => v.status === 'approved').length,
            pendingVideos: db.videos.filter(v => v.status === 'pending').length,
            publishedPosts: db.posts.filter(p => p.status === 'published').length,
            draftPosts: db.posts.filter(p => p.status === 'draft').length,
            activeCategories: db.categories.filter(c => c.visible !== false).length
          }
        });
      }

      // Categories CRUD
      if (method === 'POST' && pathname === '/api/admin/categories') {
        const body = await readBody(req);
        if (!body.name) return sendJson(res, 400, { error: 'Tên danh mục không được để trống.' });
        const db = readDb();
        const cat = {
          id: 'cat-' + Date.now(),
          name: String(body.name).trim(),
          group: String(body.group || 'Kiến thức'),
          slug: body.slug ? slugify(body.slug) : slugify(body.name),
          description: String(body.description || '').trim(),
          visible: body.visible !== false
        };
        db.categories.push(cat);
        writeDb(db);
        return sendJson(res, 201, { category: cat });
      }

      if (method === 'PUT' && pathname.startsWith('/api/admin/categories/')) {
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const db = readDb();
        const idx = db.categories.findIndex(c => c.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy danh mục.' });
        const oldName = db.categories[idx].name;
        const updated = {
          ...db.categories[idx],
          name: body.name ? String(body.name).trim() : db.categories[idx].name,
          group: body.group || db.categories[idx].group,
          slug: body.slug ? slugify(body.slug) : slugify(body.name || db.categories[idx].name),
          description: body.description !== undefined ? String(body.description).trim() : db.categories[idx].description,
          visible: body.visible !== undefined ? Boolean(body.visible) : db.categories[idx].visible
        };
        db.categories[idx] = updated;
        if (oldName !== updated.name) {
          db.posts.forEach(p => { if (p.category === oldName) p.category = updated.name; });
          db.videos.forEach(v => { if (v.category === oldName) v.category = updated.name; });
        }
        writeDb(db);
        return sendJson(res, 200, { category: updated });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/categories/')) {
        const id = pathname.split('/')[4];
        const db = readDb();
        const cat = db.categories.find(c => c.id === id);
        if (!cat) return sendJson(res, 404, { error: 'Không tìm thấy danh mục.' });
        db.categories = db.categories.filter(c => c.id !== id);
        db.posts.forEach(p => { if (p.category === cat.name) p.category = 'Chưa phân loại'; });
        db.videos.forEach(v => { if (v.category === cat.name) v.category = 'Chưa phân loại'; });
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }

      // Videos CRUD
      if (method === 'POST' && pathname === '/api/admin/videos') {
        const body = await readBody(req);
        const tt = extractTikTokInfo(body.url);
        if (!tt.valid) {
          return sendJson(res, 400, { error: 'Link TikTok chưa đúng định dạng. Vui lòng kiểm tra lại đường dẫn.' });
        }
        if (!body.title) return sendJson(res, 400, { error: 'Vui lòng nhập tiêu đề video.' });
        const db = readDb();
        const source = body.source === 'community' ? 'community' : 'neo';
        const video = {
          id: 'vid-' + Date.now(),
          url: String(body.url).trim(),
          tiktokId: tt.videoId,
          source,
          sourceLabel: source === 'neo' ? 'Neo @neoneocutewa' : (body.sourceLabel || 'Đóng góp từ Cộng đồng'),
          title: String(body.title).trim(),
          description: String(body.description || '').trim(),
          category: String(body.category || 'Kỹ thuật cơ bản'),
          level: String(body.level || 'Số 0 tuyệt đối'),
          featured: Boolean(body.featured),
          status: body.status || 'approved',
          createdAt: new Date().toISOString().slice(0, 10)
        };
        db.videos.unshift(video);
        writeDb(db);
        return sendJson(res, 201, { video });
      }

      if (method === 'PUT' && pathname.startsWith('/api/admin/videos/')) {
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const db = readDb();
        const idx = db.videos.findIndex(v => v.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy video.' });
        let url = db.videos[idx].url;
        let tiktokId = db.videos[idx].tiktokId;
        if (body.url !== undefined && body.url !== url) {
          const tt = extractTikTokInfo(body.url);
          if (!tt.valid) return sendJson(res, 400, { error: 'Link TikTok chưa đúng định dạng. Vui lòng kiểm tra lại đường dẫn.' });
          url = String(body.url).trim();
          tiktokId = tt.videoId;
        }
        const source = body.source !== undefined ? (body.source === 'community' ? 'community' : 'neo') : db.videos[idx].source;
        db.videos[idx] = {
          ...db.videos[idx],
          url,
          tiktokId,
          source,
          sourceLabel: body.sourceLabel !== undefined ? body.sourceLabel : (source === 'neo' ? 'Neo @neoneocutewa' : 'Đóng góp từ Cộng đồng'),
          title: body.title !== undefined ? String(body.title).trim() : db.videos[idx].title,
          description: body.description !== undefined ? String(body.description).trim() : db.videos[idx].description,
          category: body.category !== undefined ? body.category : db.videos[idx].category,
          level: body.level !== undefined ? body.level : db.videos[idx].level,
          featured: body.featured !== undefined ? Boolean(body.featured) : db.videos[idx].featured,
          status: body.status !== undefined ? body.status : db.videos[idx].status
        };
        writeDb(db);
        return sendJson(res, 200, { video: db.videos[idx] });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/videos/')) {
        const id = pathname.split('/')[4];
        const db = readDb();
        db.videos = db.videos.filter(v => v.id !== id);
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }

      // Posts (Knowledge, Reviews, News) CRUD
      if (method === 'POST' && pathname === '/api/admin/posts') {
        const body = await readBody(req);
        if (!body.title || !body.content) {
          return sendJson(res, 400, { error: 'Vui lòng nhập tiêu đề và nội dung bài viết.' });
        }
        const db = readDb();
        const post = {
          id: 'post-' + Date.now(),
          type: ['knowledge', 'review', 'news'].includes(body.type) ? body.type : 'knowledge',
          category: String(body.category || 'Nhập môn cầm vợt'),
          stage: body.stage || '',
          title: String(body.title).trim(),
          excerpt: String(body.excerpt || '').trim(),
          content: String(body.content).trim(),
          image: String(body.image || '/images/coach-grip.png'),
          readTime: String(body.readTime || '4 phút đọc'),
          level: String(body.level || 'Người mới'),
          tags: Array.isArray(body.tags) ? body.tags : [],
          priceTier: body.priceTier || '',
          beginnerRating: Number(body.beginnerRating || 5),
          pros: Array.isArray(body.pros) ? body.pros : [],
          cons: Array.isArray(body.cons) ? body.cons : [],
          linkedVideoId: body.linkedVideoId || '',
          status: body.status === 'draft' ? 'draft' : 'published',
          createdAt: new Date().toISOString().slice(0, 10)
        };
        db.posts.unshift(post);
        writeDb(db);
        return sendJson(res, 201, { post });
      }

      if (method === 'PUT' && pathname.startsWith('/api/admin/posts/')) {
        const id = pathname.split('/')[4];
        const body = await readBody(req);
        const db = readDb();
        const idx = db.posts.findIndex(p => p.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Không tìm thấy bài viết.' });
        db.posts[idx] = {
          ...db.posts[idx],
          ...body,
          id
        };
        writeDb(db);
        return sendJson(res, 200, { post: db.posts[idx] });
      }

      if (method === 'DELETE' && pathname.startsWith('/api/admin/posts/')) {
        const id = pathname.split('/')[4];
        const db = readDb();
        db.posts = db.posts.filter(p => p.id !== id);
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }

      // Community moderation
      if (method === 'DELETE' && pathname.startsWith('/api/admin/community/')) {
        const id = pathname.split('/')[4];
        const db = readDb();
        db.communityPosts = db.communityPosts.filter(c => c.id !== id);
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    // Fallback: serve static files
    serveStatic(pathname, res);
  } catch (err) {
    console.error('Server error:', err);
    sendJson(res, 500, { error: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại.' });
  }
});

ensureDb();
server.listen(PORT, () => {
  console.log(`Tat Tan Tat Ve Cau Long running at http://localhost:${PORT}`);
});
