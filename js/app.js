// =====================================================================
// LOGIC TƯƠNG TÁC CHÍNH
// - Đọc cấu hình từ window.CHRISTMAS_CONFIG (config.js)
// - Cây thông treo ảnh kỷ niệm (tự cân đối vị trí theo số lượng ảnh)
// - Album Polaroid có lọc, thả tim (localStorage) & phóng to (Lightbox)
// - Phong bì thư Giáng sinh đóng dấu sáp vàng
// - Chọn ảnh từ máy xem thử (lưu tạm IndexedDB) + Tạo mã config.js
// =====================================================================

(function () {
  const cfg = window.CHRISTMAS_CONFIG || {};
  const LIKES_KEY = "noel_likes_v1";
  const DB_NAME = "noel_preview_photos_db";
  const DB_STORE = "photos";

  // Vị trí cân đối trên tán thông (tính theo % SVG viewBox 600x720)
  // Hàng 1 (đỉnh): 1 ảnh | Hàng 2 (giữa): 2 ảnh | Hàng 3 (tán rộng): 3 ảnh -> không chồng chéo
  const TREE_SLOTS_6 = [
    { x: "50%", y: "19%", ribbon: "2.2cqw", angle: "2.2deg", dur: "5.2s", width: "13.6cqw" },
    { x: "35%", y: "41%", ribbon: "2.4cqw", angle: "2.0deg", dur: "4.8s", width: "13.6cqw" },
    { x: "65%", y: "40%", ribbon: "2.4cqw", angle: "2.4deg", dur: "5.6s", width: "13.6cqw" },
    { x: "23%", y: "62%", ribbon: "2.6cqw", angle: "1.9deg", dur: "5.1s", width: "13.6cqw" },
    { x: "50%", y: "60%", ribbon: "2.4cqw", angle: "2.3deg", dur: "4.6s", width: "13.6cqw" },
    { x: "77%", y: "62%", ribbon: "2.6cqw", angle: "2.1deg", dur: "5.4s", width: "13.6cqw" }
  ];

  const TREE_SLOTS_7 = [
    { x: "50%", y: "18%", ribbon: "2.1cqw", angle: "2.0deg", dur: "5.2s", width: "11.4cqw" },
    { x: "35%", y: "39%", ribbon: "2.2cqw", angle: "1.9deg", dur: "4.8s", width: "11.4cqw" },
    { x: "65%", y: "39%", ribbon: "2.2cqw", angle: "2.2deg", dur: "5.6s", width: "11.4cqw" },
    { x: "21%", y: "62%", ribbon: "2.4cqw", angle: "1.8deg", dur: "5.1s", width: "11.4cqw" },
    { x: "40%", y: "59%", ribbon: "2.2cqw", angle: "2.1deg", dur: "4.6s", width: "11.4cqw" },
    { x: "60%", y: "59%", ribbon: "2.2cqw", angle: "2.0deg", dur: "5.4s", width: "11.4cqw" },
    { x: "79%", y: "62%", ribbon: "2.4cqw", angle: "1.9deg", dur: "4.9s", width: "11.4cqw" }
  ];

  const TREE_SLOTS_8 = [
    { x: "50%", y: "17%", ribbon: "2.0cqw", angle: "2.0deg", dur: "5.2s", width: "11.4cqw" },
    { x: "36%", y: "36%", ribbon: "2.1cqw", angle: "1.9deg", dur: "4.8s", width: "11.4cqw" },
    { x: "64%", y: "36%", ribbon: "2.1cqw", angle: "2.2deg", dur: "5.6s", width: "11.4cqw" },
    { x: "26%", y: "53%", ribbon: "2.2cqw", angle: "1.8deg", dur: "5.1s", width: "11.4cqw" },
    { x: "50%", y: "51%", ribbon: "2.1cqw", angle: "2.1deg", dur: "4.6s", width: "11.4cqw" },
    { x: "74%", y: "53%", ribbon: "2.2cqw", angle: "2.0deg", dur: "5.4s", width: "11.4cqw" },
    { x: "33%", y: "69%", ribbon: "2.0cqw", angle: "1.7deg", dur: "5.8s", width: "11.4cqw" },
    { x: "67%", y: "69%", ribbon: "2.0cqw", angle: "2.1deg", dur: "4.9s", width: "11.4cqw" }
  ];

  // Vị trí bóng đèn LED nhấp nháy dọc theo dây đèn
  const LIGHT_POINTS = [
    [40, 26], [46, 29], [53, 29], [59, 25],
    [32, 42], [39, 46], [47, 48], [55, 47], [63, 45], [69, 41],
    [24, 59], [31, 63], [40, 66], [49, 67], [58, 66], [67, 63], [75, 58],
    [18, 75], [27, 79], [37, 81], [48, 82], [59, 81], [70, 79], [81, 74]
  ];

  // Góc nghiêng tự nhiên cho từng tấm Polaroid
  const TILTS = [-2.4, 1.8, -1.5, 2.5, -2.0, 1.4, -1.8, 2.2];

  const PAGES = ["home", "memories", "letter"];
  const HASH_ALIASES = {
    home: "home",
    hero: "home",
    memories: "memories",
    "tree-section": "memories",
    "album-section": "memories",
    letter: "letter",
    "letter-section": "letter"
  };

  // Trạng thái ứng dụng
  let currentPage = "home";
  let previewPhotos = [];
  let activeFilter = "all";
  let likedIds = loadLikes();
  let currentLightboxList = [];
  let currentLightboxIndex = 0;
  let pendingFiles = [];
  let toastTimer = null;
  let lastFocusedEl = null;

  // Helpers DOM
  const $ = (id) => document.getElementById(id);

  // -------------------- KHỞI TẠO NỘI DUNG TỪ CONFIG --------------------
  function initContent() {
    if (cfg.heroTitle) {
      document.title = `${cfg.heroTitle} • ${cfg.recipientName || "Gửi em"}`;
    }
    setText("hero-badge", cfg.heroBadge || "Giáng Sinh An Lành");
    setText("hero-title", cfg.heroTitle || "Merry Christmas");
    setText("hero-subtitle", cfg.heroSubtitle || "Gửi người anh thương");
    setText("hero-message", cfg.heroMessage || "");
    setText("footer-script", cfg.heroTitle || "Merry Christmas");

    // Lá thư Giáng sinh
    const letter = cfg.letter || {};
    setText("wax-seal-text", letter.sealText || "Noel");
    setText("letter-date", letter.dateLabel || "");
    setText("letter-heading", letter.heading || "Gửi em,");
    setText("letter-closing", letter.closing || "Thương em thật nhiều,");
    setText("letter-signature", letter.signature || cfg.senderName || "Anh");

    const bodyEl = $("letter-body");
    if (bodyEl) {
      bodyEl.innerHTML = "";
      const paragraphs = Array.isArray(letter.paragraphs) ? letter.paragraphs : [];
      paragraphs.forEach((text, idx) => {
        const p = document.createElement("p");
        p.textContent = text;
        p.style.transitionDelay = `${0.22 + idx * 0.14}s`;
        bodyEl.appendChild(p);
      });
    }

    initMetaPills();
    renderTreeLights();
  }

  function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value;
  }

  function initMetaPills() {
    const countdownPill = $("countdown-pill");
    const countdownLabel = $("countdown-label");
    const countdownValue = $("countdown-value");

    if (cfg.showCountdown && cfg.countdownTarget && countdownPill) {
      const target = new Date(cfg.countdownTarget);
      if (!Number.isNaN(target.getTime())) {
        countdownPill.hidden = false;
        const update = () => {
          const now = new Date();
          const diff = target.getTime() - now.getTime();
          if (diff <= 0) {
            const endOfChristmas = new Date(target.getTime() + 48 * 3600 * 1000);
            if (now <= endOfChristmas) {
              countdownLabel.textContent = "Hôm nay";
              countdownValue.textContent = "Chúc mừng Giáng Sinh!";
            } else {
              countdownLabel.textContent = "Mùa Noel";
              countdownValue.textContent = `Giáng sinh ${target.getFullYear()}`;
            }
            return;
          }
          const days = Math.floor(diff / 86400000);
          const hours = Math.floor((diff % 86400000) / 3600000);
          const mins = Math.floor((diff % 3600000) / 60000);
          countdownLabel.textContent = "Còn tới Giáng sinh";
          countdownValue.textContent =
            days > 0 ? `${days} ngày ${hours} giờ` : `${hours} giờ ${mins} phút`;
        };
        update();
        window.setInterval(update, 60000);
      }
    }

    const annPill = $("anniversary-pill");
    const annVal = $("anniversary-value");
    if (cfg.anniversaryDate && cfg.anniversaryDate.trim() && annPill && annVal) {
      const start = new Date(`${cfg.anniversaryDate.trim()}T00:00:00`);
      if (!Number.isNaN(start.getTime())) {
        const diffDays = Math.floor((Date.now() - start.getTime()) / 86400000);
        if (diffDays >= 0) {
          annPill.hidden = false;
          annVal.textContent = `${diffDays + 1} ngày`;
        }
      }
    }
  }

  // -------------------- QUẢN LÝ DỮ LIỆU ẢNH --------------------
  function getBasePhotos() {
    const list = Array.isArray(cfg.photos) ? cfg.photos : [];
    return list.map((p, index) => ({
      id: p.id || `cfg-${index + 1}`,
      src: p.src || "",
      fileName: extractFileName(p.src || ""),
      title: p.title || `Kỷ niệm ${index + 1}`,
      caption: p.caption || "",
      date: p.date || "",
      tag: p.tag || "Kỷ niệm",
      pinnedOnTree: p.pinnedOnTree !== false,
      isPreview: false
    }));
  }

  function getAllPhotos() {
    return [...getBasePhotos(), ...previewPhotos];
  }

  function getFilteredPhotos(all) {
    if (activeFilter === "all") return all;
    if (activeFilter === "liked") return all.filter((p) => likedIds.has(p.id));
    return all.filter((p) => p.tag === activeFilter);
  }

  function extractFileName(src) {
    if (!src) return "ten-anh.jpg";
    const clean = src.split("?")[0].split("#")[0];
    return clean.split("/").pop() || "ten-anh.jpg";
  }

  function loadLikes() {
    try {
      const raw = localStorage.getItem(LIKES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveLikes() {
    try {
      localStorage.setItem(LIKES_KEY, JSON.stringify([...likedIds]));
    } catch (_) {}
  }

  function toggleLike(photoId) {
    if (likedIds.has(photoId)) {
      likedIds.delete(photoId);
    } else {
      likedIds.add(photoId);
    }
    saveLikes();
    renderFilters(getAllPhotos());
    renderAlbum(getAllPhotos());
    syncLightboxLike();
  }

  // -------------------- INDEXEDDB CHO ẢNH XEM THỬ --------------------
  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB không khả dụng"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function loadPreviewPhotos() {
    try {
      const db = await openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, "readonly");
        const req = tx.objectStore(DB_STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return [];
    }
  }

  async function savePreviewPhoto(photo) {
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(photo);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {}
  }

  async function deletePreviewPhoto(id) {
    previewPhotos = previewPhotos.filter((p) => p.id !== id);
    likedIds.delete(id);
    saveLikes();
    try {
      const db = await openDb();
      await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {}
    renderAll();
    showToast("Đã xóa ảnh xem thử.");
  }

  async function clearAllPreviews() {
    previewPhotos.forEach((p) => likedIds.delete(p.id));
    saveLikes();
    previewPhotos = [];
    try {
      const db = await openDb();
      await new Promise((resolve) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (_) {}
    if (activeFilter === "Xem thử") activeFilter = "all";
    renderAll();
    showToast("Đã xóa toàn bộ ảnh xem thử.");
  }

  // -------------------- RENDER GIAO DIỆN --------------------
  function renderAll() {
    const all = getAllPhotos();
    renderHeroStrip(all);
    renderTreeOrnaments(all);
    renderFilters(all);
    renderAlbum(all);
    renderPreviewBanner();
  }

  function renderHeroStrip(all) {
    const strip = $("hero-preview-strip");
    if (!strip) return;
    strip.innerHTML = "";
    const subset = all.slice(0, 5);
    const rotations = [-8, -3.5, 0, 3.5, 8];
    const offsets = [14, 4, -4, 4, 14];

    subset.forEach((photo, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hero-mini-card";
      btn.style.setProperty("--mini-rot", `${rotations[idx] || 0}deg`);
      btn.style.setProperty("--mini-y", `${offsets[idx] || 0}px`);
      btn.setAttribute("aria-label", `Xem ảnh ${photo.title}`);

      const img = document.createElement("img");
      img.src = photo.src;
      img.alt = photo.title;
      img.loading = "eager";
      img.onerror = () => {
        img.style.opacity = "0";
      };

      btn.appendChild(img);
      btn.addEventListener("click", () => openLightbox(all, idx, btn));
      strip.appendChild(btn);
    });
  }

  function renderTreeLights() {
    const container = $("tree-lights");
    if (!container) return;
    container.innerHTML = "";
    LIGHT_POINTS.forEach(([x, y], idx) => {
      const dot = document.createElement("span");
      dot.className = idx % 5 === 2 ? "fairy-light fairy-light--warm-red" : "fairy-light";
      dot.style.left = `${x}%`;
      dot.style.top = `${y}%`;
      dot.style.setProperty("--twinkle-dur", `${2.2 + (idx % 5) * 0.45}s`);
      dot.style.setProperty("--twinkle-delay", `${(idx * 0.27) % 2.5}s`);
      container.appendChild(dot);
    });
  }

  function renderTreeOrnaments(all) {
    const container = $("tree-ornaments");
    if (!container) return;
    container.innerHTML = "";

    // Ưu tiên ảnh có pinnedOnTree, tối đa 8 khung đẹp nhất trên tán thông
    const pinned = all.filter((p) => p.pinnedOnTree);
    const chosen = pinned.slice(-TREE_SLOTS_8.length);
    const slots =
      chosen.length <= 6
        ? TREE_SLOTS_6
        : chosen.length === 7
          ? TREE_SLOTS_7
          : TREE_SLOTS_8;

    chosen.forEach((photo, idx) => {
      const slot = slots[idx];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tree-ornament";
      btn.title = photo.title;
      btn.style.setProperty("--x", slot.x);
      btn.style.setProperty("--y", slot.y);
      btn.style.setProperty("--ribbon-h", slot.ribbon);
      btn.style.setProperty("--frame-w", slot.width);
      btn.style.setProperty("--sway-angle", slot.angle);
      btn.style.setProperty("--sway-dur", slot.dur);
      btn.style.setProperty("--sway-delay", `${idx * 0.45}s`);
      btn.setAttribute("aria-label", `Mở kỷ niệm: ${photo.title}`);

      const ribbon = document.createElement("span");
      ribbon.className = "ornament-ribbon";
      ribbon.setAttribute("aria-hidden", "true");

      const frame = document.createElement("span");
      frame.className = "ornament-frame";

      const img = document.createElement("img");
      img.src = photo.src;
      img.alt = photo.title;
      img.loading = "lazy";
      img.onerror = () => {
        img.style.display = "none";
      };

      const label = document.createElement("span");
      label.className = "ornament-label";
      label.textContent = photo.title;

      frame.appendChild(img);
      frame.appendChild(label);
      btn.appendChild(ribbon);
      btn.appendChild(frame);

      btn.addEventListener("click", () => {
        const idxInAll = all.findIndex((p) => p.id === photo.id);
        openLightbox(all, idxInAll >= 0 ? idxInAll : 0, btn);
      });

      container.appendChild(btn);
    });
  }

  function renderFilters(all) {
    const container = $("filter-tabs");
    if (!container) return;
    container.innerHTML = "";

    const tagSet = new Set();
    all.forEach((p) => {
      if (p.tag) tagSet.add(p.tag);
    });

    const tabs = [
      { key: "all", label: `Tất cả (${all.length})` },
      ...[...tagSet].map((tag) => ({
        key: tag,
        label: tag
      })),
      { key: "liked", label: `Yêu thích (${[...likedIds].filter((id) => all.some((p) => p.id === id)).length})` }
    ];

    tabs.forEach((tab) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-tab${activeFilter === tab.key ? " is-active" : ""}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(activeFilter === tab.key));
      btn.textContent = tab.label;
      btn.addEventListener("click", () => {
        activeFilter = tab.key;
        renderFilters(all);
        renderAlbum(all);
      });
      container.appendChild(btn);
    });
  }

  function renderAlbum(all) {
    const grid = $("polaroid-grid");
    const emptyState = $("empty-state");
    const emptyText = $("empty-state-text");
    if (!grid) return;

    const list = getFilteredPhotos(all);
    grid.innerHTML = "";

    if (list.length === 0) {
      if (emptyState) {
        emptyState.hidden = false;
        if (emptyText) {
          emptyText.textContent =
            activeFilter === "liked"
              ? "Em chưa thả tim tấm ảnh nào. Chạm vào biểu tượng trái tim trên ảnh để lưu lại nhé."
              : "Chưa có ảnh nào trong mục này.";
        }
      }
      return;
    }

    if (emptyState) emptyState.hidden = true;

    list.forEach((photo, idx) => {
      const card = document.createElement("article");
      card.className = "polaroid-card";
      card.style.setProperty("--tilt", `${TILTS[idx % TILTS.length]}deg`);
      card.style.setProperty("--tape-rot", `${idx % 2 === 0 ? -2.2 : 2.1}deg`);

      const imgBtn = document.createElement("button");
      imgBtn.type = "button";
      imgBtn.className = "polaroid-photo-btn";
      imgBtn.setAttribute("aria-label", `Phóng to ảnh ${photo.title}`);

      const img = document.createElement("img");
      img.src = photo.src;
      img.alt = photo.title;
      img.loading = "lazy";
      img.onerror = () => {
        imgBtn.innerHTML = "";
        const fallback = document.createElement("div");
        fallback.className = "polaroid-fallback";
        fallback.innerHTML = `<span>✦</span><strong>Không tìm thấy ảnh</strong><span>${escapeHtml(photo.src)}</span>`;
        imgBtn.appendChild(fallback);
      };
      imgBtn.appendChild(img);
      imgBtn.addEventListener("click", () => openLightbox(list, idx, imgBtn));

      if (photo.isPreview) {
        const badge = document.createElement("span");
        badge.className = "polaroid-badge";
        badge.textContent = "Xem thử";
        imgBtn.appendChild(badge);
      }

      const likeBtn = document.createElement("button");
      likeBtn.type = "button";
      const liked = likedIds.has(photo.id);
      likeBtn.className = `polaroid-like-btn${liked ? " is-liked" : ""}`;
      likeBtn.setAttribute("aria-pressed", String(liked));
      likeBtn.setAttribute("aria-label", liked ? "Bỏ yêu thích" : "Thả tim ảnh");
      likeBtn.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';
      likeBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        toggleLike(photo.id);
      });

      const meta = document.createElement("div");
      meta.className = "polaroid-meta";

      const title = document.createElement("h3");
      title.className = "polaroid-title";
      title.textContent = photo.title;
      meta.appendChild(title);

      if (photo.date) {
        const date = document.createElement("p");
        date.className = "polaroid-date";
        date.textContent = photo.date;
        meta.appendChild(date);
      }

      if (photo.isPreview) {
        const actions = document.createElement("div");
        actions.className = "polaroid-card-actions";
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "polaroid-remove-btn";
        removeBtn.textContent = "Xóa ảnh";
        removeBtn.addEventListener("click", () => deletePreviewPhoto(photo.id));
        actions.appendChild(removeBtn);
        meta.appendChild(actions);
      }

      card.appendChild(imgBtn);
      card.appendChild(likeBtn);
      card.appendChild(meta);
      grid.appendChild(card);
    });
  }

  function renderPreviewBanner() {
    const banner = $("preview-banner");
    const count = $("preview-count");
    if (!banner || !count) return;
    if (previewPhotos.length > 0) {
      count.textContent = String(previewPhotos.length);
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  // -------------------- LIGHTBOX XEM PHÓNG TO --------------------
  function openLightbox(list, index, triggerEl) {
    if (!list || list.length === 0) return;
    lastFocusedEl = triggerEl || document.activeElement;
    currentLightboxList = [...list];
    currentLightboxIndex = Math.max(0, Math.min(index, list.length - 1));
    $("lightbox").hidden = false;
    document.body.classList.add("modal-open");
    renderLightboxSlide();
    $("lightbox-close").focus();
  }

  function closeLightbox() {
    const box = $("lightbox");
    if (box.hidden) return;
    box.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocusedEl && lastFocusedEl.isConnected && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  function stepLightbox(delta) {
    if (currentLightboxList.length <= 1) return;
    currentLightboxIndex =
      (currentLightboxIndex + delta + currentLightboxList.length) % currentLightboxList.length;
    renderLightboxSlide();
  }

  function renderLightboxSlide() {
    const photo = currentLightboxList[currentLightboxIndex];
    if (!photo) return;

    setText("lightbox-counter", `${currentLightboxIndex + 1} / ${currentLightboxList.length}`);
    const img = $("lightbox-img");
    img.src = photo.src;
    img.alt = photo.title;
    setText("lightbox-title", photo.title);
    setText("lightbox-desc", photo.caption || "Một kỷ niệm thật đẹp trong mùa Giáng sinh này.");
    setText("lightbox-date", photo.date || "Mùa Noel");
    setText("lightbox-tag", photo.tag || "Kỷ niệm");

    $("lightbox-preview-badge").hidden = !photo.isPreview;
    $("lightbox-delete").hidden = !photo.isPreview;
    $("lightbox-prev").style.visibility = currentLightboxList.length > 1 ? "visible" : "hidden";
    $("lightbox-next").style.visibility = currentLightboxList.length > 1 ? "visible" : "hidden";

    syncLightboxLike();

    const thumbs = $("lightbox-thumbs");
    thumbs.innerHTML = "";
    currentLightboxList.forEach((p, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `lightbox-thumb${idx === currentLightboxIndex ? " is-active" : ""}`;
      btn.setAttribute("aria-label", `Chọn ảnh ${idx + 1}: ${p.title}`);
      const ti = document.createElement("img");
      ti.src = p.src;
      ti.alt = p.title;
      btn.appendChild(ti);
      btn.addEventListener("click", () => {
        currentLightboxIndex = idx;
        renderLightboxSlide();
      });
      thumbs.appendChild(btn);
    });

    const activeThumb = thumbs.children[currentLightboxIndex];
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }

  function syncLightboxLike() {
    const photo = currentLightboxList[currentLightboxIndex];
    const likeBtn = $("lightbox-like");
    if (!photo || !likeBtn) return;
    const liked = likedIds.has(photo.id);
    likeBtn.classList.toggle("is-liked", liked);
    likeBtn.setAttribute("aria-pressed", String(liked));
  }

  // -------------------- PHONG BÌ THƯ GIÁNG SINH --------------------
  function initEnvelope() {
    const wrapper = $("envelope-wrapper");
    const seal = $("wax-seal");
    const toggleBtn = $("btn-toggle-letter");
    if (!wrapper || !seal || !toggleBtn) return;

    const setOpen = (open) => {
      wrapper.classList.toggle("is-open", open);
      seal.setAttribute("aria-expanded", String(open));
      toggleBtn.textContent = open ? "Gấp lá thư lại" : "Mở lá thư";
    };

    seal.addEventListener("click", () => setOpen(true));
    toggleBtn.addEventListener("click", () => {
      setOpen(!wrapper.classList.contains("is-open"));
    });
  }

  // -------------------- THÊM ẢNH TỪ MÁY (XEM THỬ) --------------------
  function openUploadModal(triggerEl) {
    lastFocusedEl = triggerEl || document.activeElement;
    pendingFiles = [];
    $("photo-file-input").value = "";
    $("upload-title").value = "";
    $("upload-date").value = "";
    $("upload-caption").value = "";
    $("upload-pin-tree").checked = true;
    updatePendingFilesUI();
    $("upload-modal").hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeUploadModal() {
    const modal = $("upload-modal");
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  }

  function handleSelectedFiles(fileList) {
    const imgs = [...fileList].filter((f) => f.type.startsWith("image/"));
    if (imgs.length === 0) {
      showToast("Vui lòng chọn file ảnh (JPG, PNG, WebP).");
      return;
    }
    pendingFiles = imgs;
    updatePendingFilesUI();
  }

  function updatePendingFilesUI() {
    const countEl = $("upload-selected-count");
    const saveBtn = $("btn-save-upload");
    const dropLabel = $("dropzone-label");
    if (pendingFiles.length === 0) {
      countEl.textContent = "Chưa chọn ảnh nào";
      dropLabel.textContent = "Kéo thả ảnh vào đây hoặc nhấn để chọn";
      saveBtn.disabled = true;
    } else if (pendingFiles.length === 1) {
      countEl.textContent = `Đã chọn: ${pendingFiles[0].name}`;
      dropLabel.textContent = pendingFiles[0].name;
      saveBtn.disabled = false;
    } else {
      countEl.textContent = `Đã chọn ${pendingFiles.length} ảnh`;
      dropLabel.textContent = `Sẵn sàng thêm ${pendingFiles.length} ảnh`;
      saveBtn.disabled = false;
    }
  }

  // Thu nhỏ ảnh lớn nhẹ nhàng trước khi lưu IndexedDB để trang mượt trên điện thoại
  function fileToOptimizedDataUrl(file, maxSide = 1600, quality = 0.86) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(String(reader.result));
        img.onload = () => {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (Math.max(w, h) <= maxSide && file.size < 1.5 * 1024 * 1024) {
            resolve(String(reader.result));
            return;
          }
          const scale = Math.min(1, maxSide / Math.max(w, h));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(w * scale);
          canvas.height = Math.round(h * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveUploadedPhotos() {
    if (pendingFiles.length === 0) return;
    const saveBtn = $("btn-save-upload");
    saveBtn.disabled = true;
    saveBtn.textContent = "Đang thêm ảnh...";

    const titleInput = $("upload-title").value.trim();
    const dateInput = $("upload-date").value.trim();
    const captionInput = $("upload-caption").value.trim();
    const pinTree = $("upload-pin-tree").checked;
    const fallbackDate = new Date().toLocaleDateString("vi-VN");

    let addedCount = 0;
    for (let i = 0; i < pendingFiles.length; i++) {
      const file = pendingFiles[i];
      let dataUrl;
      try {
        dataUrl = await fileToOptimizedDataUrl(file);
      } catch (_) {
        continue;
      }
      const baseTitle = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      const photo = {
        id: `preview-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        src: dataUrl,
        fileName: file.name,
        title:
          titleInput
            ? pendingFiles.length > 1
              ? `${titleInput} (${i + 1})`
              : titleInput
            : baseTitle || `Kỷ niệm mới ${i + 1}`,
        caption: captionInput || "Khoảnh khắc anh vừa gắn thêm để cùng em ngắm lại.",
        date: dateInput || fallbackDate,
        tag: "Xem thử",
        pinnedOnTree: pinTree,
        isPreview: true
      };
      previewPhotos.push(photo);
      await savePreviewPhoto(photo);
      addedCount += 1;
    }

    saveBtn.textContent = "Thêm vào album";
    closeUploadModal();
    activeFilter = "all";
    renderAll();
    if (addedCount > 0) {
      showToast(`Đã thêm ${addedCount} ảnh vào cây thông & album!`);
    } else {
      showToast("Không thể đọc được file ảnh đã chọn. Hãy thử file JPG/PNG khác.");
    }
    pendingFiles = [];

    goToPage("memories", { updateHash: true, scrollTop: false });
    const albumEl = $("album-section");
    if (albumEl) albumEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // -------------------- XUẤT MÃ CONFIG.JS --------------------
  function openExportModal(triggerEl) {
    lastFocusedEl = triggerEl || document.activeElement;
    const all = getAllPhotos();
    const items = all.map((p) => ({
      id: p.id,
      src: `images/${p.fileName || "ten-anh.jpg"}`,
      title: p.title,
      caption: p.caption,
      date: p.date,
      tag: p.isPreview ? "Kỷ niệm" : p.tag,
      pinnedOnTree: p.pinnedOnTree
    }));

    const snippet = `photos: ${JSON.stringify(items, null, 2)}`;
    $("export-code-content").textContent = snippet;
    $("copy-status").textContent = "";
    $("export-modal").hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeExportModal() {
    const modal = $("export-modal");
    if (modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  }

  async function copyExportCode() {
    const text = $("export-code-content").textContent;
    const status = $("copy-status");
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "Đã sao chép vào khay nhớ tạm!";
    } catch (_) {
      status.textContent = "Không tự sao chép được — bạn hãy bôi đen và nhấn Ctrl+C nhé.";
    }
  }

  // -------------------- TOAST & SCROLL REVEAL --------------------
  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.dataset.source = "app";
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (el.dataset.source === "app") {
        el.hidden = true;
        delete el.dataset.source;
      }
    }, 3400);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function initScrollReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    els.forEach((el) => observer.observe(el));
  }

  // -------------------- ĐIỀU HƯỚNG 3 TRANG --------------------
  function resolvePageFromHash() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim();
    return HASH_ALIASES[raw] || "home";
  }

  function goToPage(pageName, { updateHash = true, scrollTop = true } = {}) {
    const target = PAGES.includes(pageName) ? pageName : "home";
    currentPage = target;

    document.querySelectorAll(".page-view[data-page]").forEach((el) => {
      const active = el.dataset.page === target;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
      if (active) {
        el.querySelectorAll(".reveal").forEach((r) => r.classList.add("is-visible"));
      }
    });

    if (updateHash && window.location.hash !== `#${target}`) {
      history.pushState(null, "", `#${target}`);
    }

    if (scrollTop) {
      const prev = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      document.documentElement.style.scrollBehavior = prev;
    }
  }

  // -------------------- GẮN SỰ KIỆN --------------------
  function bindEvents() {
    // Chuyển trang qua các nút điều hướng trong trang
    document.querySelectorAll("[data-go-page]").forEach((el) => {
      el.addEventListener("click", (ev) => {
        ev.preventDefault();
        goToPage(el.dataset.goPage);
      });
    });
    window.addEventListener("hashchange", () => {
      const next = resolvePageFromHash();
      if (next !== currentPage) {
        goToPage(next, { updateHash: false });
      }
    });

    // Mở modal chọn ảnh
    const uploadBtn = $("btn-open-upload");
    if (uploadBtn) uploadBtn.addEventListener("click", () => openUploadModal(uploadBtn));

    // Export config.js
    const exportBtn = $("btn-export-config");
    if (exportBtn) exportBtn.addEventListener("click", () => openExportModal(exportBtn));
    $("btn-copy-config").addEventListener("click", copyExportCode);
    $("btn-close-export").addEventListener("click", closeExportModal);
    document.querySelectorAll("[data-close-export]").forEach((el) => el.addEventListener("click", closeExportModal));

    // Upload modal
    $("btn-close-upload").addEventListener("click", closeUploadModal);
    document.querySelectorAll("[data-close-upload]").forEach((el) => el.addEventListener("click", closeUploadModal));
    $("photo-file-input").addEventListener("change", (ev) => handleSelectedFiles(ev.target.files));
    $("btn-save-upload").addEventListener("click", saveUploadedPhotos);

    // Kéo thả ảnh
    const dropzone = $("upload-dropzone");
    ["dragenter", "dragover"].forEach((evt) => {
      dropzone.addEventListener(evt, (ev) => {
        ev.preventDefault();
        dropzone.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      dropzone.addEventListener(evt, (ev) => {
        ev.preventDefault();
        dropzone.classList.remove("is-dragover");
      });
    });
    dropzone.addEventListener("drop", (ev) => {
      if (ev.dataTransfer && ev.dataTransfer.files) {
        handleSelectedFiles(ev.dataTransfer.files);
      }
    });

    // Xóa ảnh xem thử & reset lọc
    $("btn-clear-previews").addEventListener("click", clearAllPreviews);
    $("btn-reset-filter").addEventListener("click", () => {
      activeFilter = "all";
      const all = getAllPhotos();
      renderFilters(all);
      renderAlbum(all);
    });

    // Lightbox events
    $("lightbox-close").addEventListener("click", closeLightbox);
    document.querySelectorAll("[data-close-lightbox]").forEach((el) => el.addEventListener("click", closeLightbox));
    $("lightbox-prev").addEventListener("click", () => stepLightbox(-1));
    $("lightbox-next").addEventListener("click", () => stepLightbox(1));
    $("lightbox-like").addEventListener("click", () => {
      const photo = currentLightboxList[currentLightboxIndex];
      if (photo) toggleLike(photo.id);
    });
    $("lightbox-delete").addEventListener("click", async () => {
      const photo = currentLightboxList[currentLightboxIndex];
      if (!photo || !photo.isPreview) return;
      await deletePreviewPhoto(photo.id);
      currentLightboxList = currentLightboxList.filter((p) => p.id !== photo.id);
      if (currentLightboxList.length === 0) {
        closeLightbox();
      } else {
        currentLightboxIndex = Math.min(currentLightboxIndex, currentLightboxList.length - 1);
        renderLightboxSlide();
      }
    });

    // Vuốt trên điện thoại trong Lightbox
    let touchStartX = null;
    const figure = $("lightbox-figure");
    figure.addEventListener("touchstart", (ev) => {
      touchStartX = ev.changedTouches[0].clientX;
    }, { passive: true });
    figure.addEventListener("touchend", (ev) => {
      if (touchStartX === null) return;
      const dx = ev.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 48) {
        stepLightbox(dx > 0 ? -1 : 1);
      }
    }, { passive: true });

    // Phím tắt bàn phím
    document.addEventListener("keydown", (ev) => {
      if (!$("lightbox").hidden) {
        if (ev.key === "Escape") closeLightbox();
        else if (ev.key === "ArrowLeft") stepLightbox(-1);
        else if (ev.key === "ArrowRight") stepLightbox(1);
        return;
      }
      if (!$("upload-modal").hidden && ev.key === "Escape") closeUploadModal();
      if (!$("export-modal").hidden && ev.key === "Escape") closeExportModal();
    });
  }

  // -------------------- KHỞI CHẠY --------------------
  async function boot() {
    initContent();
    initEnvelope();
    bindEvents();
    previewPhotos = await loadPreviewPhotos();
    renderAll();
    goToPage(resolvePageFromHash(), { updateHash: false, scrollTop: false });
    initScrollReveal();
  }

  boot();
})();
