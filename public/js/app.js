(function () {
  const state = {
    categories: [],
    posts: [],
    videos: [],
    communityPosts: [],
    knowledgeFilter: 'all',
    knowledgeStage: 'all',
    videoFilter: 'all'
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function showToast(msg) {
    const toast = $('#appToast');
    toast.textContent = msg;
    toast.classList.add('is-show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('is-show'), 3600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMarkdownLite(text) {
    const inlineFormat = (s) =>
      s
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+?)\*/g, '<em>$1</em>');

    return escapeHtml(text)
      .split('\n\n')
      .map((block) => {
        const lines = block.split('\n');
        const out = [];
        let listItems = [];

        const flushList = () => {
          if (listItems.length) {
            out.push(`<ul style="margin:6px 0 14px; padding-left:20px;">${listItems.join('')}</ul>`);
            listItems = [];
          }
        };

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          if (line.startsWith('### ')) {
            flushList();
            out.push(`<h4 style="margin:18px 0 8px; font-size:1.08rem; color:var(--navy);">${inlineFormat(line.slice(4))}</h4>`);
          } else if (/^(\d+\.|-)\s+/.test(line)) {
            listItems.push(`<li>${inlineFormat(line.replace(/^(\d+\.|-)\s+/, ''))}</li>`);
          } else {
            flushList();
            out.push(`<p style="margin:0 0 10px;">${inlineFormat(line)}</p>`);
          }
        }
        flushList();
        return out.join('');
      })
      .join('');
  }

  function openModal(html) {
    $('#modalBody').innerHTML = html;
    $('#appModal').classList.add('is-open');
    $('#appModal').setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    $('#appModal').classList.remove('is-open');
    $('#appModal').setAttribute('aria-hidden', 'true');
    $('#modalBody').innerHTML = '';
  }

  async function bootstrap() {
    try {
      const res = await fetch('/api/bootstrap');
      const data = await res.json();
      state.categories = data.categories || [];
      state.posts = data.posts || [];
      state.videos = data.videos || [];
      state.communityPosts = data.communityPosts || [];

      renderKnowledgeFilters();
      renderKnowledge();
      renderVideos();
      renderReviews();
      renderNews();
      renderCommunity();
    } catch (err) {
      console.error(err);
      showToast('Không thể tải dữ liệu trang web. Vui lòng thử tải lại.');
    }
  }

  function renderKnowledgeFilters() {
    const knowledgeCats = state.categories.filter((c) => c.group === 'Kiến thức');
    const bar = $('#knowledgeFilters');
    bar.innerHTML =
      `<button type="button" class="filter-pill ${state.knowledgeFilter === 'all' ? 'is-active' : ''}" data-category="all">Tất cả kiến thức</button>` +
      knowledgeCats
        .map(
          (c) =>
            `<button type="button" class="filter-pill ${state.knowledgeFilter === c.name ? 'is-active' : ''}" data-category="${escapeHtml(c.name)}">${escapeHtml(c.name)}</button>`
        )
        .join('');

    bar.querySelectorAll('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.knowledgeFilter = btn.dataset.category;
        renderKnowledgeFilters();
        renderKnowledge();
      });
    });
  }

  function renderKnowledge() {
    const grid = $('#knowledgeGrid');
    let items = state.posts.filter((p) => p.type === 'knowledge');
    if (state.knowledgeFilter !== 'all') {
      items = items.filter((p) => p.category === state.knowledgeFilter);
    }
    if (state.knowledgeStage !== 'all') {
      items = items.filter((p) => p.stage === state.knowledgeStage);
    }

    if (!items.length) {
      grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:32px; background:rgba(255,255,255,0.08); border-radius:14px;">Chưa có bài viết trong mục này. Bạn có thể chọn "Tất cả kiến thức" hoặc thêm bài mới trong trang Quản trị!</div>`;
      return;
    }

    grid.innerHTML = items.map((p) => renderArticleCard(p)).join('');
    bindArticleClicks(grid);
  }

  function renderReviews() {
    const grid = $('#reviewGrid');
    const items = state.posts.filter((p) => p.type === 'review');
    grid.innerHTML = items.map((p) => renderArticleCard(p, true)).join('');
    bindArticleClicks(grid);
  }

  function renderNews() {
    const grid = $('#newsGrid');
    const items = state.posts.filter((p) => p.type === 'news');
    grid.innerHTML = items.map((p) => renderArticleCard(p)).join('');
    bindArticleClicks(grid);
  }

  function renderArticleCard(post, isReview = false) {
    const stars = isReview && post.beginnerRating ? '★'.repeat(post.beginnerRating) : '';
    return `
      <article class="article-card">
        <img src="${escapeHtml(post.image || '/images/coach-grip.jpg')}" alt="${escapeHtml(post.title)}" class="article-thumb" />
        <div class="article-body">
          <div class="article-meta">
            <span class="badge badge--teal">${escapeHtml(post.category)}</span>
            ${post.stage ? `<span class="badge badge--gold">${escapeHtml(post.stage)}</span>` : ''}
            ${post.priceTier ? `<span class="badge badge--gold">${escapeHtml(post.priceTier)}</span>` : ''}
            ${stars ? `<span class="badge badge--navy" title="Độ phù hợp người mới">Người mới: ${stars}</span>` : ''}
          </div>
          <h3>${escapeHtml(post.title)}</h3>
          <p>${escapeHtml(post.excerpt)}</p>
          <div class="article-footer">
            <span>${escapeHtml(post.readTime || '4 phút đọc')} • ${escapeHtml(post.level || 'Người mới')}</span>
            <button type="button" class="btn btn--navy btn--sm read-post-btn" data-id="${escapeHtml(post.id)}">Đọc chi tiết</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindArticleClicks(container) {
    container.querySelectorAll('.read-post-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const post = state.posts.find((p) => p.id === btn.dataset.id);
        if (post) openPostModal(post);
      });
    });
  }

  function openPostModal(post) {
    const linkedVideo = post.linkedVideoId ? state.videos.find((v) => v.id === post.linkedVideoId) : null;
    const prosHtml =
      post.pros && post.pros.length
        ? `<div style="background:#ECFDF5; border-left:4px solid var(--success); padding:12px 16px; border-radius:8px; margin:14px 0;">
            <strong style="color:#166534;">Ưu điểm nổi bật:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">${post.pros.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>`
        : '';
    const consHtml =
      post.cons && post.cons.length
        ? `<div style="background:#FEF2F2; border-left:4px solid var(--danger); padding:12px 16px; border-radius:8px; margin:14px 0;">
            <strong style="color:#991B1B;">Điểm cần lưu ý:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">${post.cons.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>`
        : '';
    const videoBox = linkedVideo
      ? `<div style="background:var(--navy); color:var(--white); padding:16px 18px; border-radius:12px; margin-top:18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div>
            <span style="font-size:0.75rem; color:var(--gold); font-weight:700; display:block;">VIDEO MINH HỌA ĐI KÈM</span>
            <strong>${escapeHtml(linkedVideo.title)}</strong>
          </div>
          <button type="button" class="btn btn--gold btn--sm" id="modalPlayLinkedVid">Xem video ngay</button>
        </div>`
      : '';

    openModal(`
      <div class="article-meta" style="margin-bottom:12px;">
        <span class="badge badge--teal">${escapeHtml(post.category)}</span>
        <span class="badge badge--navy">${escapeHtml(post.readTime || '4 phút đọc')}</span>
        ${post.priceTier ? `<span class="badge badge--gold">${escapeHtml(post.priceTier)}</span>` : ''}
      </div>
      <h2 id="modalTitle" style="margin:0 0 14px; font-size:1.5rem; line-height:1.3;">${escapeHtml(post.title)}</h2>
      <img src="${escapeHtml(post.image || '/images/coach-grip.jpg')}" alt="${escapeHtml(post.title)}" style="width:100%; max-height:280px; object-fit:cover; border-radius:12px; margin-bottom:18px;" />
      ${prosHtml}
      ${consHtml}
      <div style="font-size:0.96rem; color:var(--text-body);">${formatMarkdownLite(post.content)}</div>
      ${videoBox}
    `);

    if (linkedVideo) {
      $('#modalPlayLinkedVid').addEventListener('click', () => openVideoModal(linkedVideo));
    }
  }

  function renderVideos() {
    const grid = $('#videoGrid');
    let list = state.videos;
    if (state.videoFilter === 'neo') {
      list = list.filter((v) => v.source === 'neo');
    } else if (state.videoFilter === 'community') {
      list = list.filter((v) => v.source === 'community');
    } else if (state.videoFilter !== 'all') {
      list = list.filter((v) => v.category === state.videoFilter);
    }

    if (!list.length) {
      grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:32px; background:var(--white); border-radius:14px;">Chưa có video nào trong mục này.</div>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (v) => `
      <article class="video-card">
        <div class="video-poster" data-vid="${escapeHtml(v.id)}">
          <div class="video-poster-top">
            <span class="video-source-pill ${v.source === 'community' ? 'video-source-pill--community' : ''}">
              ${escapeHtml(v.sourceLabel)}
            </span>
            <span class="badge" style="background:rgba(255,255,255,0.16); color:#fff;">${escapeHtml(v.level)}</span>
          </div>
          <div class="play-btn-circle" aria-label="Phát video">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>
          <div class="video-poster-bottom">
            <span>${escapeHtml(v.category)}</span>
            <span>TikTok Video ↗</span>
          </div>
        </div>
        <div class="video-body">
          <h3>${escapeHtml(v.title)}</h3>
          <p>${escapeHtml(v.description)}</p>
          <button type="button" class="btn btn--navy btn--sm watch-video-btn" data-vid="${escapeHtml(v.id)}">Xem ngay</button>
        </div>
      </article>
    `
      )
      .join('');

    grid.querySelectorAll('.video-poster, .watch-video-btn').forEach((el) => {
      el.addEventListener('click', () => {
        const video = state.videos.find((v) => v.id === el.dataset.vid);
        if (video) openVideoModal(video);
      });
    });
  }

  function openVideoModal(video) {
    const embedHtml = video.tiktokId
      ? `<div style="border-radius:12px; overflow:hidden; background:#000; margin:14px 0;">
           <iframe src="https://www.tiktok.com/embed/v2/${escapeHtml(video.tiktokId)}" style="width:100%; height:520px; border:none;" allowfullscreen></iframe>
         </div>`
      : `<div style="background:linear-gradient(155deg, var(--navy) 0%, var(--teal-dark) 100%); color:#fff; border-radius:14px; padding:28px; text-align:center; margin:14px 0;">
           <span class="badge badge--gold" style="margin-bottom:10px;">${escapeHtml(video.sourceLabel)}</span>
           <h3 style="margin:6px 0 10px; font-size:1.2rem;">Video kiến thức cầu lông trên TikTok</h3>
           <p style="margin:0 0 18px; color:rgba(255,255,255,0.85); font-size:0.94rem;">${escapeHtml(video.description)}</p>
           <a href="${escapeHtml(video.url)}" target="_blank" rel="noopener" class="btn btn--gold">Mở và xem trên TikTok ↗</a>
         </div>`;

    openModal(`
      <div class="article-meta" style="margin-bottom:10px;">
        <span class="badge badge--teal">${escapeHtml(video.category)}</span>
        <span class="badge badge--navy">${escapeHtml(video.level)}</span>
      </div>
      <h2 id="modalTitle" style="margin:0 0 8px; font-size:1.35rem;">${escapeHtml(video.title)}</h2>
      <p style="margin:0; font-size:0.92rem; color:var(--text-body);">${escapeHtml(video.description)}</p>
      ${embedHtml}
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:12px;">
        <span style="font-size:0.84rem; color:var(--text-muted);">Link gốc: <a href="${escapeHtml(video.url)}" target="_blank" rel="noopener" style="color:var(--teal); font-weight:700;">${escapeHtml(video.url)}</a></span>
        <a href="https://www.tiktok.com/@neoneocutewa" target="_blank" rel="noopener" class="btn btn--outline-navy btn--sm">Theo dõi @neoneocutewa</a>
      </div>
    `);
  }

  function renderCommunity() {
    const container = $('#communityThreads');
    $('#communityCounter').textContent = `${state.communityPosts.length} chủ đề thảo luận`;

    container.innerHTML = state.communityPosts
      .map(
        (c) => `
      <article class="thread-card">
        <div class="thread-head">
          <div>
            <strong>${escapeHtml(c.author)}</strong>
            <span class="badge badge--teal" style="margin-left:6px;">${escapeHtml(c.level)}</span>
            <span class="badge badge--gold" style="margin-left:4px;">${escapeHtml(c.topic)}</span>
          </div>
          <span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(c.createdAt)}</span>
        </div>
        <h3>${escapeHtml(c.title)}</h3>
        <p>${escapeHtml(c.content)}</p>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <button type="button" class="btn btn--outline-navy btn--sm like-thread-btn" data-cid="${escapeHtml(c.id)}">
            👍 Hữu ích (${c.likes || 0})
          </button>
          <button type="button" class="btn btn--teal btn--sm toggle-reply-btn" data-cid="${escapeHtml(c.id)}">
            💬 Trả lời (${(c.replies || []).length})
          </button>
        </div>

        ${
          c.replies && c.replies.length
            ? `<div class="thread-replies">
                ${c.replies
                  .map(
                    (r) => `
                  <div class="reply-item">
                    <strong>${escapeHtml(r.author)}</strong>
                    ${r.isAdmin ? `<span class="badge badge--gold" style="margin-left:6px;">Admin / Neo</span>` : ''}
                    <div style="margin-top:4px; color:var(--text-body);">${escapeHtml(r.content)}</div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : ''
        }

        <form class="reply-form" data-cid="${escapeHtml(c.id)}" style="display:none; margin-top:12px; padding-top:12px; border-top:1px solid var(--border-light);">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <input type="text" name="author" required placeholder="Tên của bạn" style="flex:0 0 160px; padding:8px 10px; border:1.5px solid var(--border-light); border-radius:8px;" />
            <input type="text" name="content" required placeholder="Nhập lời khuyên hoặc chia sẻ của bạn..." style="flex:1; min-width:200px; padding:8px 10px; border:1.5px solid var(--border-light); border-radius:8px;" />
            <button type="submit" class="btn btn--navy btn--sm">Gửi</button>
          </div>
        </form>
      </article>
    `
      )
      .join('');

    container.querySelectorAll('.like-thread-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await fetch(`/api/community/posts/${btn.dataset.cid}/like`, { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          const target = state.communityPosts.find((p) => p.id === btn.dataset.cid);
          if (target) target.likes = data.likes;
          renderCommunity();
        }
      });
    });

    container.querySelectorAll('.toggle-reply-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const form = container.querySelector(`.reply-form[data-cid="${btn.dataset.cid}"]`);
        form.style.display = form.style.display === 'none' ? 'block' : 'none';
      });
    });

    container.querySelectorAll('.reply-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const cid = form.dataset.cid;
        const author = form.author.value.trim();
        const content = form.content.value.trim();
        const res = await fetch(`/api/community/posts/${cid}/replies`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ author, content })
        });
        if (res.ok) {
          const data = await res.json();
          const target = state.communityPosts.find((p) => p.id === cid);
          if (target) {
            target.replies = target.replies || [];
            target.replies.push(data.reply);
          }
          renderCommunity();
          showToast('Đã gửi phản hồi của bạn!');
        }
      });
    });
  }

  async function runSearch(query) {
    const q = query.trim();
    const panel = $('#searchResultsPanel');
    if (!q) {
      panel.hidden = true;
      return;
    }
    const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    const total = (data.posts?.length || 0) + (data.videos?.length || 0);
    panel.hidden = false;

    if (total === 0) {
      panel.innerHTML = `
        <div style="text-align:center; padding:12px;">
          <h4 style="margin:0 0 6px;">Chưa thấy bài viết nào khớp với "${escapeHtml(q)}"</h4>
          <p style="margin:0 0 12px; font-size:0.9rem; color:var(--text-body);">
            Đừng lo, có thể đây là chủ đề cộng đồng đang cần! Hãy thử từ khóa ngắn hơn (ví dụ: "cầm vợt", "chọn giày") hoặc gửi câu hỏi ngay cho Neo và cộng đồng.
          </p>
          <a href="#communityBoardBox" class="btn btn--teal btn--sm" onclick="document.getElementById('searchResultsPanel').hidden=true;">Gửi câu hỏi cho cộng đồng</a>
        </div>
      `;
      return;
    }

    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <strong>Tìm thấy ${total} kết quả cho "${escapeHtml(q)}"</strong>
        <button type="button" id="closeSearchBtn" class="btn btn--outline-navy btn--sm">Đóng</button>
      </div>
      <div style="display:grid; gap:10px;">
        ${(data.posts || [])
          .map(
            (p) => `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 12px; background:var(--cream); border-radius:8px;">
            <div>
              <span class="badge badge--teal">${escapeHtml(p.category)}</span>
              <strong style="margin-left:6px;">${escapeHtml(p.title)}</strong>
            </div>
            <button type="button" class="btn btn--navy btn--sm search-open-post" data-id="${escapeHtml(p.id)}">Đọc</button>
          </div>
        `
          )
          .join('')}
        ${(data.videos || [])
          .map(
            (v) => `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:10px 12px; background:var(--cream); border-radius:8px;">
            <div>
              <span class="badge badge--gold">Video • ${escapeHtml(v.sourceLabel)}</span>
              <strong style="margin-left:6px;">${escapeHtml(v.title)}</strong>
            </div>
            <button type="button" class="btn btn--teal btn--sm search-open-vid" data-id="${escapeHtml(v.id)}">Xem</button>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    $('#closeSearchBtn').addEventListener('click', () => (panel.hidden = true));
    panel.querySelectorAll('.search-open-post').forEach((b) => {
      b.addEventListener('click', () => {
        const post = state.posts.find((p) => p.id === b.dataset.id);
        if (post) openPostModal(post);
      });
    });
    panel.querySelectorAll('.search-open-vid').forEach((b) => {
      b.addEventListener('click', () => {
        const video = state.videos.find((v) => v.id === b.dataset.id);
        if (video) openVideoModal(video);
      });
    });
  }

  function bindEvents() {
    // Mobile menu
    $('#mobileMenuBtn').addEventListener('click', () => {
      $('#navLinks').classList.toggle('is-open');
    });
    $$('#navLinks a').forEach((a) => {
      a.addEventListener('click', () => $('#navLinks').classList.remove('is-open'));
    });

    // Search
    $('#searchForm').addEventListener('submit', (e) => {
      e.preventDefault();
      runSearch($('#searchInput').value);
    });
    $$('.tag-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $('#searchInput').value = chip.dataset.tag;
        runSearch(chip.dataset.tag);
      });
    });

    // Roadmap step filter
    $$('.roadmap-step').forEach((step) => {
      step.addEventListener('click', () => {
        $$('.roadmap-step').forEach((s) => s.classList.remove('is-active'));
        step.classList.add('is-active');
        state.knowledgeStage = step.dataset.stage;
        renderKnowledge();
      });
    });

    // Video filters
    $$('#videoFilters .filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('#videoFilters .filter-pill').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        state.videoFilter = btn.dataset.vfilter;
        renderVideos();
      });
    });

    // Suggest Community Video Modal
    $('#openSuggestVideoBtn').addEventListener('click', () => {
      openModal(`
        <h2 id="modalTitle" style="margin:0 0 8px;">Đề xuất link video cầu lông hay cho cộng đồng</h2>
        <p style="margin:0 0 16px; color:var(--text-body); font-size:0.92rem;">
          Bạn vừa xem được một video hướng dẫn kỹ thuật hay trên TikTok? Gửi link tại đây để Admin duyệt và hiển thị lên thư viện chung nhé!
        </p>
        <form id="suggestVideoForm">
          <div class="field">
            <label for="svUrl">Link Video TikTok *</label>
            <input id="svUrl" type="url" required placeholder="https://www.tiktok.com/@neoneocutewa/video/..." />
          </div>
          <div class="field">
            <label for="svTitle">Tiêu đề dễ hiểu cho người mới *</label>
            <input id="svTitle" type="text" required placeholder="Ví dụ: Mẹo vẩy cổ tay trái tay không tốn sức" />
          </div>
          <div class="field">
            <label for="svDesc">Điểm hay bạn muốn chia sẻ</label>
            <textarea id="svDesc" rows="2" placeholder="Video này chỉ rất rõ cách đặt ngón cái khi thủ cầu..."></textarea>
          </div>
          <div class="field">
            <label for="svContributor">Tên của bạn (để ghi nhận đóng góp)</label>
            <input id="svContributor" type="text" placeholder="Ví dụ: Anh Khoa" />
          </div>
          <button type="submit" class="btn btn--teal" style="width:100%;">Gửi đề xuất tới Admin</button>
        </form>
      `);

      $('#suggestVideoForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const res = await fetch('/api/videos/suggest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: $('#svUrl').value,
            title: $('#svTitle').value,
            description: $('#svDesc').value,
            contributor: $('#svContributor').value
          })
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Không thể gửi video.');
          return;
        }
        closeModal();
        showToast(data.message);
      });
    });

    // Community Post Form
    $('#communityPostForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/community/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: $('#commAuthor').value,
          level: $('#commLevel').value,
          topic: $('#commTopic').value,
          title: $('#commTitle').value,
          content: $('#commContent').value
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Vui lòng kiểm tra lại thông tin.');
        return;
      }
      state.communityPosts.unshift(data.post);
      e.target.reset();
      renderCommunity();
      showToast('Đã đăng câu hỏi của bạn lên cộng đồng!');
    });

    // FAQ Accordion
    $$('.faq-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        item.classList.toggle('is-open');
      });
    });

    // Modal close
    $('#modalCloseBtn').addEventListener('click', closeModal);
    $('#appModal').addEventListener('click', (e) => {
      if (e.target === $('#appModal')) closeModal();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    bootstrap();
  });
})();
