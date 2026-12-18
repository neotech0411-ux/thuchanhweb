(function () {
  const state = {
    tab: 'overview',
    categories: [],
    videos: [],
    posts: [],
    communityPosts: [],
    stats: {},
    videoFilter: 'all',
    postFilter: 'all'
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function showToast(msg) {
    const t = $('#adminToast');
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove('is-show'), 3600);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openModal(html) {
    $('#adminModalBody').innerHTML = html;
    $('#adminModal').classList.add('is-open');
    $('#adminModal').setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    $('#adminModal').classList.remove('is-open');
    $('#adminModal').setAttribute('aria-hidden', 'true');
    $('#adminModalBody').innerHTML = '';
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Thao tác thất bại.');
    }
    return data;
  }

  async function checkSession() {
    try {
      await api('/api/auth/me');
      $('#loginView').style.display = 'none';
      $('#adminShell').style.display = 'grid';
      await loadOverview();
    } catch {
      $('#loginView').style.display = 'flex';
      $('#adminShell').style.display = 'none';
    }
  }

  async function loadOverview() {
    const data = await api('/api/admin/overview');
    state.categories = data.categories || [];
    state.videos = data.videos || [];
    state.posts = data.posts || [];
    state.communityPosts = data.communityPosts || [];
    state.stats = data.stats || {};

    const pendingCount = state.videos.filter((v) => v.status === 'pending').length;
    const badge = $('#pendingBadge');
    if (pendingCount > 0) {
      badge.textContent = pendingCount;
      badge.style.display = 'inline-flex';
    } else {
      badge.style.display = 'none';
    }

    renderTab();
  }

  function renderTab() {
    const container = $('#adminContent');
    if (state.tab === 'overview') {
      $('#tabHeading').textContent = 'Xin chào Neo / Admin!';
      $('#tabSubheading').textContent = 'Hôm nay chúng ta cập nhật nội dung gì cho cộng đồng?';
      renderOverview(container);
    } else if (state.tab === 'categories') {
      $('#tabHeading').textContent = 'Quản lý Danh mục nội dung';
      $('#tabSubheading').textContent = 'Phân loại rõ ràng giúp người mới dễ tìm đúng kiến thức, video và bài review phù hợp.';
      renderCategories(container);
    } else if (state.tab === 'videos') {
      $('#tabHeading').textContent = 'Quản lý Video TikTok (@neoneocutewa & Cộng đồng)';
      $('#tabSubheading').textContent = 'Dán link video TikTok để hiển thị trực quan trên thư viện học tập của người dùng.';
      renderVideos(container);
    } else if (state.tab === 'articles') {
      $('#tabHeading').textContent = 'Quản lý Bài viết Kiến thức & Tin tức';
      $('#tabSubheading').textContent = 'Cập nhật tài liệu nhập môn, kỹ thuật nền tảng và tin tức phong trào cầu lông.';
      renderPosts(container, 'articles');
    } else if (state.tab === 'reviews') {
      $('#tabHeading').textContent = 'Quản lý Bài Review Dụng cụ';
      $('#tabSubheading').textContent = 'Đánh giá vợt, giày, cước thực tế giúp người mới chọn đồ vừa túi tiền.';
      renderPosts(container, 'reviews');
    } else if (state.tab === 'submissions') {
      $('#tabHeading').textContent = 'Đề xuất & Thảo luận từ Cộng đồng';
      $('#tabSubheading').textContent = 'Duyệt link video hay do thành viên gửi lên và quản lý chủ đề hỏi đáp.';
      renderSubmissions(container);
    }
  }

  function renderOverview(container) {
    const pendingVideos = state.videos.filter((v) => v.status === 'pending');
    container.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <span class="badge badge--teal">Video đã đăng</span>
          <div class="stat-num">${state.stats.totalVideos || 0}</div>
          <span style="font-size:0.82rem; color:var(--text-muted);">Nguồn @neoneocutewa &amp; Cộng đồng</span>
        </div>
        <div class="stat-card">
          <span class="badge badge--navy">Bài viết công khai</span>
          <div class="stat-num">${state.stats.publishedPosts || 0}</div>
          <span style="font-size:0.82rem; color:var(--text-muted);">Bản nháp: ${state.stats.draftPosts || 0}</span>
        </div>
        <div class="stat-card">
          <span class="badge badge--gold">Danh mục hoạt động</span>
          <div class="stat-num">${state.stats.activeCategories || 0}</div>
          <span style="font-size:0.82rem; color:var(--text-muted);">Tổng: ${state.categories.length} danh mục</span>
        </div>
        <div class="stat-card">
          <span class="badge badge--teal">Video chờ duyệt</span>
          <div class="stat-num">${pendingVideos.length}</div>
          <button type="button" class="btn btn--outline-navy btn--sm" id="goPendingBtn" style="margin-top:6px;">Xem ngay</button>
        </div>
      </div>

      <div class="admin-panel">
        <h3 style="margin:0 0 12px;">Video mới nhất trong thư viện</h3>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Tiêu đề video</th>
                <th>Nguồn</th>
                <th>Danh mục</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              ${state.videos
                .slice(0, 5)
                .map(
                  (v) => `
                <tr>
                  <td><strong>${escapeHtml(v.title)}</strong></td>
                  <td><span class="badge ${v.source === 'neo' ? 'badge--gold' : 'badge--teal'}">${escapeHtml(v.sourceLabel)}</span></td>
                  <td>${escapeHtml(v.category)}</td>
                  <td>${v.status === 'approved' ? '<span class="badge badge--teal">Đang hiển thị</span>' : '<span class="badge badge--gold">Chờ duyệt</span>'}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
    $('#goPendingBtn').addEventListener('click', () => switchTab('submissions'));
  }

  function renderCategories(container) {
    container.innerHTML = `
      <div class="admin-panel">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <h3 style="margin:0;">Danh sách Danh mục (${state.categories.length})</h3>
          <button type="button" class="btn btn--teal btn--sm" id="addCategoryBtn">+ Thêm danh mục</button>
        </div>

        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Tên danh mục</th>
                <th>Nhóm chính</th>
                <th>Slug</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${state.categories
                .map(
                  (c) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(c.name)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(c.description)}</div>
                  </td>
                  <td><span class="badge badge--navy">${escapeHtml(c.group)}</span></td>
                  <td><code>${escapeHtml(c.slug)}</code></td>
                  <td>${c.visible !== false ? '<span class="badge badge--teal">Hiển thị</span>' : '<span class="badge badge--gold">Ẩn tạm thời</span>'}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn--outline-navy btn--sm edit-cat-btn" data-id="${escapeHtml(c.id)}">Sửa</button>
                      <button type="button" class="btn btn--danger btn--sm del-cat-btn" data-id="${escapeHtml(c.id)}">Xóa</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    $('#addCategoryBtn').addEventListener('click', () => openCategoryForm(null));
    container.querySelectorAll('.edit-cat-btn').forEach((b) => {
      b.addEventListener('click', () => openCategoryForm(state.categories.find((c) => c.id === b.dataset.id)));
    });
    container.querySelectorAll('.del-cat-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const cat = state.categories.find((c) => c.id === b.dataset.id);
        const count =
          state.posts.filter((p) => p.category === cat.name).length +
          state.videos.filter((v) => v.category === cat.name).length;
        openModal(`
          <h3 style="margin:0 0 10px;">Xác nhận xóa danh mục</h3>
          <p style="margin:0 0 18px; color:var(--text-body);">
            Danh mục <strong>"${escapeHtml(cat.name)}"</strong> hiện đang có <strong>${count}</strong> bài viết/video.
            Nếu xóa, các nội dung này sẽ chuyển về mục "Chưa phân loại". Bạn chắc chắn muốn tiếp tục?
          </p>
          <div style="display:flex; gap:10px; justify-content:flex-end;">
            <button type="button" class="btn btn--outline-navy btn--sm" id="cancelDelCat">Hủy</button>
            <button type="button" class="btn btn--danger btn--sm" id="confirmDelCat">Xác nhận xóa</button>
          </div>
        `);
        $('#cancelDelCat').addEventListener('click', closeModal);
        $('#confirmDelCat').addEventListener('click', async () => {
          await api(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
          closeModal();
          showToast('Đã xóa danh mục thành công.');
          await loadOverview();
        });
      });
    });
  }

  function openCategoryForm(cat) {
    const isEdit = Boolean(cat);
    openModal(`
      <h2 style="margin:0 0 14px;">${isEdit ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}</h2>
      <form id="catForm">
        <div class="field">
          <label for="catName">Tên danh mục *</label>
          <input id="catName" type="text" required value="${escapeHtml(cat?.name || '')}" placeholder="Ví dụ: Nhập môn cầm vợt, Vợt dưới 1 triệu..." />
        </div>
        <div class="field">
          <label for="catGroup">Thuộc nhóm chính</label>
          <select id="catGroup">
            ${['Kiến thức', 'Video', 'Review dụng cụ', 'Tin tức']
              .map((g) => `<option value="${g}" ${cat?.group === g ? 'selected' : ''}>${g}</option>`)
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="catSlug">Đường dẫn thân thiện (Slug)</label>
          <input id="catSlug" type="text" value="${escapeHtml(cat?.slug || '')}" placeholder="tu-dong-tao-hoac-nhap-slug" />
        </div>
        <div class="field">
          <label for="catDesc">Mô tả ngắn hiển thị ngoài trang chủ</label>
          <textarea id="catDesc" rows="2" placeholder="1–2 câu mô tả ngắn gọn để người mới hiểu danh mục này có gì...">${escapeHtml(cat?.description || '')}</textarea>
        </div>
        <div class="field" style="display:flex; align-items:center; gap:8px;">
          <input id="catVisible" type="checkbox" style="width:auto;" ${cat?.visible !== false ? 'checked' : ''} />
          <label for="catVisible" style="margin:0;">Hiển thị công khai cho người dùng</label>
        </div>
        <button type="submit" class="btn btn--teal" style="width:100%;">${isEdit ? 'Lưu thay đổi' : 'Tạo danh mục'}</button>
      </form>
    `);

    $('#catForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: $('#catName').value,
        group: $('#catGroup').value,
        slug: $('#catSlug').value,
        description: $('#catDesc').value,
        visible: $('#catVisible').checked
      };
      if (isEdit) {
        await api(`/api/admin/categories/${cat.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Đã cập nhật danh mục!');
      } else {
        await api('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Đã thêm danh mục mới!');
      }
      closeModal();
      await loadOverview();
    });
  }

  function renderVideos(container) {
    let list = state.videos;
    if (state.videoFilter === 'neo') list = list.filter((v) => v.source === 'neo');
    if (state.videoFilter === 'community') list = list.filter((v) => v.source === 'community');

    container.innerHTML = `
      <div class="admin-panel">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="filter-pill ${state.videoFilter === 'all' ? 'is-active' : ''}" data-vf="all">Tất cả (${state.videos.length})</button>
            <button type="button" class="filter-pill ${state.videoFilter === 'neo' ? 'is-active' : ''}" data-vf="neo">Neo @neoneocutewa</button>
            <button type="button" class="filter-pill ${state.videoFilter === 'community' ? 'is-active' : ''}" data-vf="community">Cộng đồng</button>
          </div>
          <button type="button" class="btn btn--teal btn--sm" id="addVideoBtn">+ Thêm video TikTok</button>
        </div>

        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Tiêu đề &amp; Link TikTok</th>
                <th>Nguồn</th>
                <th>Danh mục &amp; Cấp độ</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map(
                  (v) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(v.title)}</strong>
                    <div style="font-size:0.78rem; color:var(--teal); word-break:break-all;">${escapeHtml(v.url)}</div>
                  </td>
                  <td><span class="badge ${v.source === 'neo' ? 'badge--gold' : 'badge--teal'}">${escapeHtml(v.sourceLabel)}</span></td>
                  <td>
                    <div>${escapeHtml(v.category)}</div>
                    <small style="color:var(--text-muted);">${escapeHtml(v.level)}</small>
                  </td>
                  <td>
                    ${v.status === 'approved' ? '<span class="badge badge--teal">Đang hiển thị</span>' : '<span class="badge badge--gold">Chờ duyệt</span>'}
                    ${v.featured ? '<div style="margin-top:4px;"><span class="badge badge--navy">Ghim trang chủ</span></div>' : ''}
                  </td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn--outline-navy btn--sm edit-vid-btn" data-id="${escapeHtml(v.id)}">Sửa</button>
                      <button type="button" class="btn btn--danger btn--sm del-vid-btn" data-id="${escapeHtml(v.id)}">Xóa</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-vf]').forEach((b) => {
      b.addEventListener('click', () => {
        state.videoFilter = b.dataset.vf;
        renderVideos(container);
      });
    });

    $('#addVideoBtn').addEventListener('click', () => openVideoForm(null));
    container.querySelectorAll('.edit-vid-btn').forEach((b) => {
      b.addEventListener('click', () => openVideoForm(state.videos.find((v) => v.id === b.dataset.id)));
    });
    container.querySelectorAll('.del-vid-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const vid = state.videos.find((v) => v.id === b.dataset.id);
        openModal(`
          <h3 style="margin:0 0 10px;">Xác nhận gỡ video</h3>
          <p style="margin:0 0 18px;">Bạn có chắc muốn gỡ video <strong>"${escapeHtml(vid.title)}"</strong> khỏi website? Thao tác này không thể hoàn tác.</p>
          <div style="display:flex; gap:10px; justify-content:flex-end;">
            <button type="button" class="btn btn--outline-navy btn--sm" id="cancelDelVid">Hủy</button>
            <button type="button" class="btn btn--danger btn--sm" id="confirmDelVid">Xóa video</button>
          </div>
        `);
        $('#cancelDelVid').addEventListener('click', closeModal);
        $('#confirmDelVid').addEventListener('click', async () => {
          await api(`/api/admin/videos/${vid.id}`, { method: 'DELETE' });
          closeModal();
          showToast('Đã gỡ video khỏi thư viện.');
          await loadOverview();
        });
      });
    });
  }

  function openVideoForm(vid) {
    const isEdit = Boolean(vid);
    openModal(`
      <h2 style="margin:0 0 14px;">${isEdit ? 'Chỉnh sửa Video TikTok' : 'Thêm link Video TikTok mới'}</h2>
      <form id="videoForm">
        <div class="field">
          <label for="vidUrl">Link Video TikTok *</label>
          <input id="vidUrl" type="url" required value="${escapeHtml(vid?.url || '')}" placeholder="Dán URL dạng https://www.tiktok.com/@neoneocutewa/video/..." />
          <small style="color:var(--text-muted);">Hỗ trợ link từ kênh chính thức @neoneocutewa hoặc link video hay được cộng đồng chia sẻ.</small>
        </div>
        <div class="field">
          <label for="vidSource">Nguồn Video</label>
          <select id="vidSource">
            <option value="neo" ${vid?.source !== 'community' ? 'selected' : ''}>Chính chủ Neo (@neoneocutewa)</option>
            <option value="community" ${vid?.source === 'community' ? 'selected' : ''}>Video hay từ Cộng đồng</option>
          </select>
        </div>
        <div class="field">
          <label for="vidTitle">Tiêu đề video (Dễ hiểu cho người mới) *</label>
          <input id="vidTitle" type="text" required value="${escapeHtml(vid?.title || '')}" placeholder="Ví dụ: Sửa lỗi cầm vợt kiểu 'cầm chảo' trong 30 giây" />
        </div>
        <div class="field">
          <label for="vidDesc">Mô tả ngắn / Điểm cần chú ý khi xem</label>
          <textarea id="vidDesc" rows="2" placeholder="Nhắc người xem chú ý động tác cổ tay hoặc bước chân ở giây thứ mấy...">${escapeHtml(vid?.description || '')}</textarea>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div class="field">
            <label for="vidCat">Danh mục</label>
            <select id="vidCat">
              ${['Kỹ thuật cơ bản', 'Sửa lỗi hay gặp', 'Review nhanh', 'Video hay từ cộng đồng']
                .map((c) => `<option value="${c}" ${vid?.category === c ? 'selected' : ''}>${c}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="vidLevel">Cấp độ</label>
            <select id="vidLevel">
              ${['Số 0 tuyệt đối', 'Đã biết đánh cơ bản', 'Mọi trình độ']
                .map((l) => `<option value="${l}" ${vid?.level === l ? 'selected' : ''}>${l}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="field" style="display:flex; align-items:center; gap:8px;">
          <input id="vidFeatured" type="checkbox" style="width:auto;" ${vid?.featured ? 'checked' : ''} />
          <label for="vidFeatured" style="margin:0;">Hiển thị ở khu vực Video nổi bật trên Trang chủ</label>
        </div>
        <button type="submit" class="btn btn--teal" style="width:100%;">${isEdit ? 'Lưu thay đổi thông tin video' : 'Thêm video vào thư viện'}</button>
      </form>
    `);

    $('#videoForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const payload = {
          url: $('#vidUrl').value,
          source: $('#vidSource').value,
          title: $('#vidTitle').value,
          description: $('#vidDesc').value,
          category: $('#vidCat').value,
          level: $('#vidLevel').value,
          featured: $('#vidFeatured').checked,
          status: 'approved'
        };
        if (isEdit) {
          await api(`/api/admin/videos/${vid.id}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('Đã lưu thay đổi thông tin video.');
        } else {
          await api('/api/admin/videos', { method: 'POST', body: JSON.stringify(payload) });
          showToast('Đã thêm video mới vào thư viện! Video hiện đã hiển thị cho cộng đồng.');
        }
        closeModal();
        await loadOverview();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function renderPosts(container, mode) {
    const allowedTypes = mode === 'reviews' ? ['review'] : ['knowledge', 'news'];
    let list = state.posts.filter((p) => allowedTypes.includes(p.type));
    if (state.postFilter === 'published') list = list.filter((p) => p.status === 'published');
    if (state.postFilter === 'draft') list = list.filter((p) => p.status === 'draft');

    container.innerHTML = `
      <div class="admin-panel">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="filter-pill ${state.postFilter === 'all' ? 'is-active' : ''}" data-pf="all">Tất cả (${list.length})</button>
            <button type="button" class="filter-pill ${state.postFilter === 'published' ? 'is-active' : ''}" data-pf="published">Đã xuất bản</button>
            <button type="button" class="filter-pill ${state.postFilter === 'draft' ? 'is-active' : ''}" data-pf="draft">Bản nháp</button>
          </div>
          <button type="button" class="btn btn--navy btn--sm" id="addPostBtn">
            ${mode === 'reviews' ? '+ Tạo bài Review Dụng cụ' : '+ Viết bài Kiến thức / Tin tức'}
          </button>
        </div>

        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Tiêu đề bài viết</th>
                <th>Loại &amp; Danh mục</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${list
                .map(
                  (p) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(p.title)}</strong>
                    <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(p.excerpt)}</div>
                  </td>
                  <td>
                    <span class="badge badge--navy">${p.type === 'review' ? 'Review Dụng cụ' : p.type === 'news' ? 'Tin tức' : 'Kiến thức'}</span>
                    <div style="font-size:0.82rem; margin-top:4px;">${escapeHtml(p.category)}</div>
                  </td>
                  <td>${p.status === 'published' ? '<span class="badge badge--teal">Đã xuất bản</span>' : '<span class="badge badge--gold">Bản nháp</span>'}</td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="btn btn--outline-navy btn--sm edit-post-btn" data-id="${escapeHtml(p.id)}">Sửa</button>
                      <button type="button" class="btn btn--danger btn--sm del-post-btn" data-id="${escapeHtml(p.id)}">Xóa</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-pf]').forEach((b) => {
      b.addEventListener('click', () => {
        state.postFilter = b.dataset.pf;
        renderPosts(container, mode);
      });
    });

    $('#addPostBtn').addEventListener('click', () => openPostForm(null, mode === 'reviews' ? 'review' : 'knowledge'));
    container.querySelectorAll('.edit-post-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const post = state.posts.find((p) => p.id === b.dataset.id);
        openPostForm(post, post.type);
      });
    });
    container.querySelectorAll('.del-post-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Bạn có chắc muốn xóa bài viết này?')) return;
        await api(`/api/admin/posts/${b.dataset.id}`, { method: 'DELETE' });
        showToast('Đã xóa bài viết.');
        await loadOverview();
      });
    });
  }

  function openPostForm(post, defaultType = 'knowledge') {
    const isEdit = Boolean(post);
    const type = post?.type || defaultType;
    const categoryOptions = state.categories.map((c) => `<option value="${escapeHtml(c.name)}" ${post?.category === c.name ? 'selected' : ''}>${escapeHtml(c.name)}</option>`).join('');
    const videoOptions =
      `<option value="">-- Không gắn video --</option>` +
      state.videos.map((v) => `<option value="${escapeHtml(v.id)}" ${post?.linkedVideoId === v.id ? 'selected' : ''}>${escapeHtml(v.title)}</option>`).join('');

    openModal(`
      <h2 style="margin:0 0 14px;">${isEdit ? 'Chỉnh sửa bài viết' : 'Tạo bài viết mới'}</h2>
      <form id="postEditorForm">
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div class="field">
            <label for="postType">Loại nội dung</label>
            <select id="postType">
              <option value="knowledge" ${type === 'knowledge' ? 'selected' : ''}>Bài Kiến thức</option>
              <option value="review" ${type === 'review' ? 'selected' : ''}>Review Dụng cụ</option>
              <option value="news" ${type === 'news' ? 'selected' : ''}>Tin tức</option>
            </select>
          </div>
          <div class="field">
            <label for="postCategory">Danh mục</label>
            <select id="postCategory">${categoryOptions}</select>
          </div>
        </div>
        <div class="field">
          <label for="postTitle">Tiêu đề bài viết *</label>
          <input id="postTitle" type="text" required value="${escapeHtml(post?.title || '')}" placeholder="Viết tiêu đề rõ lợi ích cho người mới..." />
        </div>
        <div class="field">
          <label for="postExcerpt">Tóm tắt ngắn (Excerpt)</label>
          <textarea id="postExcerpt" rows="2" placeholder="2–3 dòng tóm tắt hiển thị trên thẻ bài viết ngoài trang chủ...">${escapeHtml(post?.excerpt || '')}</textarea>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div class="field">
            <label for="postImage">Ảnh bìa (URL hoặc đường dẫn)</label>
            <select id="postImage">
              <option value="/images/coach-grip.jpg" ${post?.image === '/images/coach-grip.jpg' ? 'selected' : ''}>Ảnh hướng dẫn cầm vợt (/images/coach-grip.jpg)</option>
              <option value="/images/gear-racket.jpg" ${post?.image === '/images/gear-racket.jpg' ? 'selected' : ''}>Ảnh dụng cụ cầu lông (/images/gear-racket.jpg)</option>
              <option value="/images/hero-badminton.jpg" ${post?.image === '/images/hero-badminton.jpg' ? 'selected' : ''}>Ảnh thi đấu trên sân (/images/hero-badminton.jpg)</option>
              <option value="/images/community-court.jpg" ${post?.image === '/images/community-court.jpg' ? 'selected' : ''}>Ảnh cộng đồng trên sân (/images/community-court.jpg)</option>
            </select>
          </div>
          <div class="field">
            <label for="postLinkedVideo">Gắn Video TikTok minh họa đi kèm</label>
            <select id="postLinkedVideo">${videoOptions}</select>
          </div>
        </div>

        <div id="reviewOnlyFields" style="display:${type === 'review' ? 'block' : 'none'}; background:var(--cream); padding:14px; border-radius:10px; margin-bottom:14px;">
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div class="field">
              <label for="postPriceTier">Phân khúc giá</label>
              <select id="postPriceTier">
                ${['Dưới 500k', '500k – 1 triệu', '1 – 2 triệu', 'Trên 2 triệu']
                  .map((p) => `<option value="${p}" ${post?.priceTier === p ? 'selected' : ''}>${p}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="postRating">Độ phù hợp người mới (1–5 sao)</label>
              <select id="postRating">
                ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${Number(post?.beginnerRating || 5) === n ? 'selected' : ''}>${n} sao</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="postPros">Ưu điểm nổi bật (mỗi dòng 1 ý)</label>
            <textarea id="postPros" rows="2">${escapeHtml((post?.pros || []).join('\n'))}</textarea>
          </div>
          <div class="field" style="margin-bottom:0;">
            <label for="postCons">Điểm cần lưu ý (mỗi dòng 1 ý)</label>
            <textarea id="postCons" rows="2">${escapeHtml((post?.cons || []).join('\n'))}</textarea>
          </div>
        </div>

        <div class="field">
          <label for="postContent">Nội dung chi tiết (hỗ trợ ### tiêu đề phụ &amp; **in đậm**) *</label>
          <textarea id="postContent" rows="6" required>${escapeHtml(post?.content || '')}</textarea>
        </div>

        <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn btn--outline-navy btn--sm" id="saveDraftBtn">Lưu bản nháp</button>
          <button type="submit" class="btn btn--teal btn--sm">Xuất bản ngay</button>
        </div>
      </form>
    `);

    $('#postType').addEventListener('change', () => {
      $('#reviewOnlyFields').style.display = $('#postType').value === 'review' ? 'block' : 'none';
    });

    async function submitPost(status) {
      const payload = {
        type: $('#postType').value,
        category: $('#postCategory').value,
        title: $('#postTitle').value,
        excerpt: $('#postExcerpt').value,
        image: $('#postImage').value,
        linkedVideoId: $('#postLinkedVideo').value,
        content: $('#postContent').value,
        priceTier: $('#postType').value === 'review' ? $('#postPriceTier').value : '',
        beginnerRating: $('#postType').value === 'review' ? Number($('#postRating').value) : 5,
        pros: $('#postType').value === 'review' ? $('#postPros').value.split('\n').map((s) => s.trim()).filter(Boolean) : [],
        cons: $('#postType').value === 'review' ? $('#postCons').value.split('\n').map((s) => s.trim()).filter(Boolean) : [],
        status
      };

      if (isEdit) {
        await api(`/api/admin/posts/${post.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast(status === 'published' ? 'Đã cập nhật và xuất bản bài viết!' : 'Đã lưu bản nháp.');
      } else {
        await api('/api/admin/posts', { method: 'POST', body: JSON.stringify(payload) });
        showToast(status === 'published' ? 'Bài viết đã được xuất bản! Người dùng có thể tìm kiếm và đọc ngay bây giờ.' : 'Đã lưu bản nháp.');
      }
      closeModal();
      await loadOverview();
    }

    $('#saveDraftBtn').addEventListener('click', () => submitPost('draft'));
    $('#postEditorForm').addEventListener('submit', (e) => {
      e.preventDefault();
      submitPost('published');
    });
  }

  function renderSubmissions(container) {
    const pending = state.videos.filter((v) => v.status === 'pending');
    container.innerHTML = `
      <div class="admin-panel" style="margin-bottom:24px;">
        <h3 style="margin:0 0 12px;">Link Video Cộng đồng chờ duyệt (${pending.length})</h3>
        ${
          !pending.length
            ? '<p style="margin:0; color:var(--text-muted);">Hiện chưa có đề xuất video mới nào đang chờ duyệt.</p>'
            : `<div class="admin-table-wrap"><table class="admin-table">
                <thead><tr><th>Tiêu đề &amp; Link</th><th>Người gửi</th><th>Thao tác</th></tr></thead>
                <tbody>
                  ${pending
                    .map(
                      (v) => `
                    <tr>
                      <td>
                        <strong>${escapeHtml(v.title)}</strong>
                        <div style="font-size:0.8rem; color:var(--teal);">${escapeHtml(v.url)}</div>
                      </td>
                      <td>${escapeHtml(v.sourceLabel)}</td>
                      <td>
                        <div class="row-actions">
                          <button type="button" class="btn btn--teal btn--sm approve-vid-btn" data-id="${escapeHtml(v.id)}">Duyệt đăng</button>
                          <button type="button" class="btn btn--danger btn--sm reject-vid-btn" data-id="${escapeHtml(v.id)}">Từ chối</button>
                        </div>
                      </td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table></div>`
        }
      </div>

      <div class="admin-panel">
        <h3 style="margin:0 0 12px;">Quản lý thảo luận Cộng đồng (${state.communityPosts.length})</h3>
        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead><tr><th>Người đăng</th><th>Tiêu đề câu hỏi</th><th>Trả lời</th><th>Thao tác</th></tr></thead>
            <tbody>
              ${state.communityPosts
                .map(
                  (c) => `
                <tr>
                  <td><strong>${escapeHtml(c.author)}</strong><br/><small>${escapeHtml(c.level)}</small></td>
                  <td>${escapeHtml(c.title)}</td>
                  <td>${(c.replies || []).length}</td>
                  <td><button type="button" class="btn btn--danger btn--sm del-comm-btn" data-id="${escapeHtml(c.id)}">Gỡ bài</button></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('.approve-vid-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        await api(`/api/admin/videos/${b.dataset.id}`, { method: 'PUT', body: JSON.stringify({ status: 'approved' }) });
        showToast('Đã duyệt video! Video hiện đã hiển thị trên trang chủ.');
        await loadOverview();
      });
    });

    container.querySelectorAll('.reject-vid-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        await api(`/api/admin/videos/${b.dataset.id}`, { method: 'DELETE' });
        showToast('Đã xóa video đề xuất.');
        await loadOverview();
      });
    });

    container.querySelectorAll('.del-comm-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        await api(`/api/admin/community/${b.dataset.id}`, { method: 'DELETE' });
        showToast('Đã gỡ bài thảo luận.');
        await loadOverview();
      });
    });
  }

  function switchTab(tab) {
    state.tab = tab;
    $$('#adminNav button').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === tab));
    renderTab();
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('#loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#loginError').style.display = 'none';
      try {
        await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            email: $('#loginEmail').value,
            password: $('#loginPassword').value
          })
        });
        await checkSession();
      } catch (err) {
        $('#loginError').textContent = err.message;
        $('#loginError').style.display = 'block';
      }
    });

    $('#logoutBtn').addEventListener('click', async () => {
      await api('/api/auth/logout', { method: 'POST' });
      checkSession();
    });

    $$('#adminNav button').forEach((b) => {
      b.addEventListener('click', () => switchTab(b.dataset.tab));
    });

    $('#quickAddVideoBtn').addEventListener('click', () => openVideoForm(null));
    $('#quickAddKnowledgeBtn').addEventListener('click', () => openPostForm(null, 'knowledge'));
    $('#quickAddReviewBtn').addEventListener('click', () => openPostForm(null, 'review'));

    $('#adminModalClose').addEventListener('click', closeModal);
    $('#adminModal').addEventListener('click', (e) => {
      if (e.target === $('#adminModal')) closeModal();
    });

    checkSession();
  });
})();
