document.addEventListener("DOMContentLoaded", () => {
  const boardEl = document.getElementById("bookshelfBoard");

  const filterBtn = document.getElementById("categoryFilterBtn");
  const memoPanel = document.getElementById("categoryMemoPanel");
  const minimizeMemoBtn = document.getElementById("minimizeMemoBtn");
  const closeMemoBtn = document.getElementById("closeMemoBtn");
  const filterCaptionEl = document.getElementById("currentFilterCaption");

  const searchInput = document.getElementById("librarySearchInput");
  const searchBtn = document.getElementById("librarySearchBtn");

  const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
  const sidebarMenu = document.getElementById("sidebarMenu");

  // 책 상태 변경 모달 요소
  const bookModalBackdrop = document.getElementById("libraryBookModalBackdrop");
  const bookModalClose = document.getElementById("libraryModalClose");
  const bookModalCancel = document.getElementById("libraryModalCancel");
  const bookModalForm = document.getElementById("libraryBookModalForm");
  const modalBookCover = document.getElementById("libraryModalBookCover");
  const modalBookName = document.getElementById("libraryModalBookName");
  const modalBookAuthor = document.getElementById("libraryModalBookAuthor");
  const statusOptionBtns = document.querySelectorAll(
    ".library-status-option-btn",
  );
  const readingStartDateGroup = document.getElementById(
    "readingStartDateGroup",
  );
  const readingStartDateInput = document.getElementById(
    "readingStartDateInput",
  );
  const readingStartDateHint = document.getElementById("readingStartDateHint");

  let selectedCategory = "all"; // 'all' | 'wish' | 'reading' | 'completed'
  let searchKeyword = "";
  let activeModalBookKey = null;
  let draftStatus = "wish";

  const CATEGORY_LABELS = {
    all: "전체",
    wish: "위시",
    reading: "읽는 중",
    completed: "읽은 책",
  };

  function getCurrentUserSafe() {
    return typeof getCurrentUser === "function" ? getCurrentUser() : null;
  }

  function getBookKey(book) {
    return String(
      book.id ||
        book.itemId ||
        book.isbn ||
        `${book.title || ""}__${book.author || ""}`,
    );
  }

  function getTodayDotString() {
    if (typeof formatTodayDotDate === "function") {
      return formatTodayDotDate();
    }
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}.${m}.${d}`;
  }

  function getTodayInputString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // "YYYY.MM.DD" 또는 "YYYY-MM-DD"를 <input type="date"> 형식("YYYY-MM-DD")으로 변환
  function toDateInputValue(dateStr) {
    if (!dateStr) return getTodayInputString();
    const normalized = String(dateStr).trim().replace(/\./g, "-");
    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      return normalized;
    }
    return getTodayInputString();
  }

  // <input type="date"> 값("YYYY-MM-DD")을 기록용 "YYYY.MM.DD" 문자열로 변환
  function formatDotDateFromInput(inputVal) {
    if (!inputVal) return getTodayDotString();
    const parts = inputVal.split("-");
    if (parts.length === 3) {
      return `${parts[0]}.${parts[1]}.${parts[2]}`;
    }
    return getTodayDotString();
  }

  function getAllStoredBooks() {
    try {
      return JSON.parse(localStorage.getItem("myLibrary")) || [];
    } catch (err) {
      console.error("서재 데이터 불러오기 오류:", err);
      return [];
    }
  }

  function saveAllStoredBooks(books) {
    localStorage.setItem("myLibrary", JSON.stringify(books));
    window.dispatchEvent(new Event("結DataUpdated"));
    if (typeof saveUserDataToSupabase === "function") {
      saveUserDataToSupabase({ books });
    }
  }

  function getSavedBooks() {
    const raw = getAllStoredBooks();
    const currentUser = getCurrentUserSafe();
    if (!currentUser) return raw;
    return raw.filter(
      (book) => !book.userEmail || book.userEmail === currentUser.email,
    );
  }

  function updateStats(allBooks) {
    const total = allBooks.length;
    const completed = allBooks.filter((b) => b.status === "completed").length;
    const reading = allBooks.filter((b) => b.status === "reading").length;
    const wish = allBooks.filter((b) => b.status === "wish").length;

    const statTotal = document.getElementById("statTotal");
    const statCompleted = document.getElementById("statCompleted");
    const statReading = document.getElementById("statReading");
    const statWish = document.getElementById("statWish");

    if (statTotal) statTotal.textContent = `전체 도서: ${total}권`;
    if (statCompleted) statCompleted.textContent = `완독: ${completed}권`;
    if (statReading) statReading.textContent = `읽는 중: ${reading}권`;
    if (statWish) statWish.textContent = `위시: ${wish}권`;
  }

  function getFilteredBooks(allBooks) {
    return allBooks.filter((book) => {
      const matchesCategory =
        selectedCategory === "all" || book.status === selectedCategory;

      const keyword = searchKeyword.trim().toLowerCase();
      const matchesKeyword =
        !keyword ||
        (book.title && book.title.toLowerCase().includes(keyword)) ||
        (book.author && book.author.toLowerCase().includes(keyword));

      return matchesCategory && matchesKeyword;
    });
  }

  function syncDraftStatusUI(book) {
    statusOptionBtns.forEach((btn) => {
      const isSelected = btn.dataset.status === draftStatus;
      btn.classList.toggle("is-selected", isSelected);
    });

    if (draftStatus === "reading") {
      readingStartDateGroup.classList.remove("is-hidden");
      if (!readingStartDateInput.value) {
        readingStartDateInput.value = toDateInputValue(book?.readingStartedAt);
      }
      readingStartDateHint.textContent = book?.readingStartedAt
        ? `현재 기록된 시작일: ${book.readingStartedAt}`
        : "읽기 시작한 날짜가 독서 기록에도 함께 반영됩니다.";
    } else {
      readingStartDateGroup.classList.add("is-hidden");
      readingStartDateHint.textContent = "";
    }
  }

  function openBookStatusModal(book) {
    if (!book || !bookModalBackdrop) return;

    activeModalBookKey = getBookKey(book);
    draftStatus = book.status || "wish";

    modalBookName.textContent = book.title || "제목 없음";
    modalBookAuthor.textContent = book.author || "저자 미상";

    if (book.cover) {
      modalBookCover.src = book.cover;
      modalBookCover.style.display = "block";
    } else {
      modalBookCover.removeAttribute("src");
      modalBookCover.style.display = "none";
    }

    readingStartDateInput.value = toDateInputValue(book.readingStartedAt);
    syncDraftStatusUI(book);
    bookModalBackdrop.classList.remove("is-hidden");
  }

  function closeBookStatusModal() {
    if (!bookModalBackdrop) return;
    bookModalBackdrop.classList.add("is-hidden");
    activeModalBookKey = null;
  }

  statusOptionBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      draftStatus = btn.dataset.status || "wish";
      const allBooks = getAllStoredBooks();
      const targetBook = allBooks.find(
        (b) => getBookKey(b) === activeModalBookKey,
      );
      syncDraftStatusUI(targetBook);
    });
  });

  if (bookModalClose) {
    bookModalClose.addEventListener("click", closeBookStatusModal);
  }
  if (bookModalCancel) {
    bookModalCancel.addEventListener("click", closeBookStatusModal);
  }
  if (bookModalBackdrop) {
    bookModalBackdrop.addEventListener("click", (e) => {
      if (e.target === bookModalBackdrop) closeBookStatusModal();
    });
  }

  if (bookModalForm) {
    bookModalForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!activeModalBookKey) return;

      const allBooks = getAllStoredBooks();
      const targetIndex = allBooks.findIndex(
        (b) => getBookKey(b) === activeModalBookKey,
      );
      if (targetIndex === -1) {
        closeBookStatusModal();
        return;
      }

      const currentBook = allBooks[targetIndex];

      // 완독('completed')으로 저장할 때 bookCompletion.js 공통 함수로 완독일 및 기록 동기화
      if (
        draftStatus === "completed" &&
        typeof markBookAsCompleted === "function"
      ) {
        const completedDateStr = getTodayDotString();
        markBookAsCompleted(
          {
            ...currentBook,
            completedAt: currentBook.completedAt || completedDateStr,
          },
          currentBook.completedAt || completedDateStr,
        );
        closeBookStatusModal();
        renderBookshelf();
        return;
      }

      const updatedBook = {
        ...currentBook,
        status: draftStatus,
      };

      if (draftStatus === "completed") {
        updatedBook.completedAt =
          currentBook.completedAt || getTodayDotString();
      }

      if (draftStatus === "reading") {
        updatedBook.readingStartedAt = formatDotDateFromInput(
          readingStartDateInput.value,
        );
      }

      allBooks[targetIndex] = updatedBook;
      saveAllStoredBooks(allBooks);
      closeBookStatusModal();
      renderBookshelf();
    });
  }

  function createBookElement(book) {
    const statusText = CATEGORY_LABELS[book.status] || "내 서재";

    const item = document.createElement("div");
    item.className = "shelf-book-item";
    item.innerHTML = `
      <div class="book-3d-stage">
        <div class="book-3d-object">
          <div class="book-3d-front">
            <img
              src="${book.cover || ""}"
              alt="${book.title || "도서 표지"}"
              onerror="this.style.display='none'"
            />
          </div>
          <canvas class="book-3d-canvas"></canvas>
        </div>
      </div>
      <div class="shelf-book-title" title="${book.title || ""}">${book.title || "제목 없음"}</div>
      <div class="shelf-book-author" title="${book.author || ""}">${book.author || "저자 미상"}</div>
      <span class="shelf-status-tag">${statusText}</span>
    `;

    // 책 카드 클릭 시 상태 변경 모달 오픈
    item.addEventListener("click", () => {
      const latestBooks = getSavedBooks();
      const latestBook =
        latestBooks.find((b) => getBookKey(b) === getBookKey(book)) || book;
      openBookStatusModal(latestBook);
    });

    const stageEl = item.querySelector(".book-3d-stage");
    const canvas = item.querySelector(".book-3d-canvas");

    if (!book.sideCover || !canvas || !stageEl) {
      return item;
    }

    const coverImg = new Image();
    const spineImg = new Image();
    coverImg.crossOrigin = "anonymous";
    spineImg.crossOrigin = "anonymous";

    let coverReady = false;
    let spineReady = false;
    let isValidSpine = false;

    function drawSkewedPanel(
      ctx,
      img,
      x,
      w,
      leftTopY,
      rightTopY,
      leftBotY,
      rightBotY,
    ) {
      if (w <= 0) return;

      const slices = 32;
      for (let i = 0; i < slices; i++) {
        const t0 = i / slices;
        const t1 = (i + 1) / slices;
        const tm = (t0 + t1) * 0.5;

        const sx = t0 * img.naturalWidth;
        const sw = Math.max(1, (t1 - t0) * img.naturalWidth);

        const dx0 = x + w * t0;
        const dx1 = x + w * t1;
        const dw = Math.max(0.5, dx1 - dx0 + 0.35);

        const topY = leftTopY + (rightTopY - leftTopY) * tm;
        const botY = leftBotY + (rightBotY - leftBotY) * tm;
        const dh = Math.max(1, botY - topY);

        ctx.drawImage(img, sx, 0, sw, img.naturalHeight, dx0, topY, dw, dh);
      }
    }

    function render3dCanvas() {
      if (!coverReady || !spineReady || !isValidSpine) return;

      const rect = stageEl.getBoundingClientRect();
      const w = Math.max(60, Math.round(rect.width));
      const h = Math.max(90, Math.round(rect.height));
      const dpr = window.devicePixelRatio || 1;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const outerPad = Math.max(2, Math.round(w * 0.03));
      const usableW = Math.max(24, w - outerPad * 2);

      const spineRatio = spineImg.naturalWidth / spineImg.naturalHeight;
      const rawSpineW = Math.round(h * spineRatio * 0.85);
      const spineW = Math.min(
        Math.max(10, Math.round(usableW * 0.24)),
        Math.max(10, rawSpineW),
      );
      const frontW = Math.max(14, usableW - spineW);

      const spineX = outerPad;
      const foldX = spineX + spineW;
      const frontX = foldX;
      const frontRightX = frontX + frontW;

      const foldTop = h * 0.03;
      const foldBot = h * 0.97;

      const spineLeftTop = h * 0.08;
      const spineLeftBot = h * 0.92;

      const frontRightTop = h * 0.09;
      const frontRightBot = h * 0.91;

      ctx.save();
      ctx.fillStyle = "rgba(47, 62, 70, 0.16)";
      ctx.beginPath();
      ctx.moveTo(spineX + 2, spineLeftBot);
      ctx.lineTo(foldX, foldBot + 2);
      ctx.lineTo(frontRightX, frontRightBot + 2);
      ctx.lineTo(frontRightX - 6, frontRightBot + 6);
      ctx.lineTo(spineX + 6, spineLeftBot + 5);
      ctx.closePath();
      ctx.filter = "blur(4px)";
      ctx.fill();
      ctx.restore();

      drawSkewedPanel(
        ctx,
        spineImg,
        spineX,
        spineW,
        spineLeftTop,
        foldTop,
        spineLeftBot,
        foldBot,
      );

      drawSkewedPanel(
        ctx,
        coverImg,
        frontX,
        frontW,
        foldTop,
        frontRightTop,
        foldBot,
        frontRightBot,
      );
    }

    coverImg.onload = () => {
      coverReady = true;
      render3dCanvas();
    };

    spineImg.onload = () => {
      const natW = spineImg.naturalWidth || 0;
      const natH = spineImg.naturalHeight || 0;
      isValidSpine = Boolean(natW && natH && natH >= 80 && natW / natH <= 0.62);
      spineReady = true;
      if (isValidSpine) {
        item.classList.add("has-valid-spine");
        render3dCanvas();
      }
    };

    coverImg.src = book.cover || "";
    spineImg.src = book.sideCover;

    window.addEventListener("resize", render3dCanvas);

    return item;
  }

  function renderBookshelf() {
    const allBooks = getSavedBooks();
    updateStats(allBooks);

    const filtered = getFilteredBooks(allBooks);
    boardEl.innerHTML = "";

    if (filtered.length === 0) {
      const shelfRow = document.createElement("div");
      shelfRow.className = "shelf-row";
      shelfRow.innerHTML = `
        <div class="shelf-slots">
          <p class="empty-shelf-hint">
            [${CATEGORY_LABELS[selectedCategory]}] 조건에 해당하는 책이 아직 없어요. 선반이 비어 있습니다.
          </p>
        </div>
        <div class="shelf-plank"></div>
      `;
      boardEl.appendChild(shelfRow);
      return;
    }

    const perShelf = 5;
    for (let i = 0; i < filtered.length; i += perShelf) {
      const chunk = filtered.slice(i, i + perShelf);
      const shelfRow = document.createElement("div");
      shelfRow.className = "shelf-row";

      const slotsEl = document.createElement("div");
      slotsEl.className = "shelf-slots";
      chunk.forEach((book) => slotsEl.appendChild(createBookElement(book)));

      const plankEl = document.createElement("div");
      plankEl.className = "shelf-plank";

      shelfRow.appendChild(slotsEl);
      shelfRow.appendChild(plankEl);
      boardEl.appendChild(shelfRow);
    }
  }

  // 분류 메모장 열기 / 최소화 / 닫기
  filterBtn.addEventListener("click", () => {
    memoPanel.classList.remove("is-hidden");
    memoPanel.classList.remove("is-minimized");
  });

  minimizeMemoBtn.addEventListener("click", () => {
    memoPanel.classList.toggle("is-minimized");
  });

  closeMemoBtn.addEventListener("click", () => {
    memoPanel.classList.add("is-hidden");
    memoPanel.classList.remove("is-minimized");
  });

  // 카테고리 칩 선택
  document.querySelectorAll(".category-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document
        .querySelectorAll(".category-chip")
        .forEach((el) => el.classList.remove("is-selected"));
      chip.classList.add("is-selected");

      selectedCategory = chip.getAttribute("data-category") || "all";
      filterCaptionEl.textContent = `현재 선택: ${CATEGORY_LABELS[selectedCategory]}`;
      renderBookshelf();
    });
  });

  // 내 서재 검색
  function applySearch() {
    searchKeyword = searchInput.value;
    renderBookshelf();
  }

  searchBtn.addEventListener("click", applySearch);
  searchInput.addEventListener("input", applySearch);

  // 사이드바 통계 접기/펼치기
  if (sidebarToggleBtn && sidebarMenu) {
    sidebarToggleBtn.addEventListener("click", () => {
      const collapsed = sidebarMenu.classList.toggle("is-collapsed");
      sidebarToggleBtn.textContent = collapsed ? "+" : "-";
    });
  }

  window.addEventListener("storage", (e) => {
    if (e.key === "myLibrary" || e.key === "myRecords") {
      renderBookshelf();
    }
  });

  window.addEventListener("結DataUpdated", renderBookshelf);

  renderBookshelf();
});
