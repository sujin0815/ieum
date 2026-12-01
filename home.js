document.addEventListener("DOMContentLoaded", () => {
  // 독서 통계 요소
  const homeGoalMonthLabelEl = document.getElementById("homeGoalMonthLabel");
  const homeGoalPercentEl = document.getElementById("homeGoalPercent");
  const homeGoalBarEl = document.getElementById("homeGoalBar");
  const homeGoalSubTextEl = document.getElementById("homeGoalSubText");
  const homeStatCompletedEl = document.getElementById("homeStatCompleted");
  const homeStatReadingEl = document.getElementById("homeStatReading");
  const homeStatRecordsEl = document.getElementById("homeStatRecords");

  // 지금 읽고 있는 책 요소
  const homeCurrentBookCoverWrapEl = document.getElementById(
    "homeCurrentBookCoverWrap",
  );
  const homeCurrentBookTitleEl = document.getElementById(
    "homeCurrentBookTitle",
  );
  const homeCurrentBookAuthorEl = document.getElementById(
    "homeCurrentBookAuthor",
  );

  // 오늘의 한 줄 문장 요소
  const homeQuoteTextEl = document.getElementById("homeQuoteText");
  const homeQuoteSourceEl = document.getElementById("homeQuoteSource");
  const homeQuoteRefreshBtn = document.getElementById("homeQuoteRefreshBtn");

  let quoteCandidates = [];
  let currentQuoteIndex = 0;

  function getCurrentUserSafe() {
    return typeof getCurrentUser === "function" ? getCurrentUser() : null;
  }

  function getLibraryBooks() {
    try {
      const raw = JSON.parse(localStorage.getItem("myLibrary")) || [];
      const user = getCurrentUserSafe();
      if (!user) return raw;
      return raw.filter(
        (book) => !book.userEmail || book.userEmail === user.email,
      );
    } catch (err) {
      console.error("myLibrary 로드 오류:", err);
      return [];
    }
  }

  function getSavedRecords() {
    try {
      const raw = JSON.parse(localStorage.getItem("myRecords")) || [];
      const user = getCurrentUserSafe();
      if (!user) return raw;
      return raw.filter(
        (rec) => !rec.userEmail || rec.userEmail === user.email,
      );
    } catch (err) {
      console.error("myRecords 로드 오류:", err);
      return [];
    }
  }

  function getCurrentMonthKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }

  function normalizeMonthKey(rawDate) {
    if (!rawDate) return "";
    const cleaned = String(rawDate).trim().replace(/\./g, "-");
    const parsed = new Date(cleaned);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}`;
    }
    return cleaned.slice(0, 7);
  }

  function loadMonthlyGoalTarget() {
    const user = getCurrentUserSafe();
    const storageKey = user?.email
      ? `結MonthlyGoal_${user.email}`
      : "結MonthlyGoal_guest";
    const currentKey = getCurrentMonthKey();

    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved || saved.monthKey !== currentKey) return 0;
      return Number(saved.targetBooks) || 0;
    } catch {
      return 0;
    }
  }

  // 1. 홈 독서 통계 렌더링
  function renderHomeStats(books, records) {
    const now = new Date();
    const currentYear = String(now.getFullYear());
    const currentMonthKey = getCurrentMonthKey(now);

    const completedBooks = books.filter((b) => b.status === "completed");
    const readingBooks = books.filter((b) => b.status === "reading");

    const completedThisYear = completedBooks.filter((b) => {
      const dateRef = b.completedAt || b.readingStartedAt || "";
      if (!dateRef) return true;
      return String(dateRef).startsWith(currentYear);
    }).length;

    const completedThisMonth = completedBooks.filter(
      (b) => normalizeMonthKey(b.completedAt) === currentMonthKey,
    ).length;

    const meaningfulRecords = records.filter((rec) => {
      if (Array.isArray(rec.fields) && rec.fields.length > 0) {
        return rec.fields.some((f) => f.value && String(f.value).trim());
      }
      return Boolean(rec.content && String(rec.content).trim());
    });

    const target = loadMonthlyGoalTarget();
    const percent =
      target > 0
        ? Math.min(100, Math.round((completedThisMonth / target) * 100))
        : 0;

    if (homeGoalMonthLabelEl) {
      homeGoalMonthLabelEl.textContent = `${now.getMonth() + 1}월 독서 목표`;
    }
    if (homeGoalPercentEl) {
      homeGoalPercentEl.textContent = `${percent}%`;
    }
    if (homeGoalBarEl) {
      homeGoalBarEl.style.width = `${percent}%`;
    }
    if (homeGoalSubTextEl) {
      homeGoalSubTextEl.textContent =
        target > 0
          ? `${completedThisMonth} / ${target}권 완독`
          : `${completedThisMonth}권 완독 · 프로필에서 목표를 설정해 보세요`;
    }

    if (homeStatCompletedEl) {
      homeStatCompletedEl.textContent = `${completedThisYear}권`;
    }
    if (homeStatReadingEl) {
      homeStatReadingEl.textContent = `${readingBooks.length}권`;
    }
    if (homeStatRecordsEl) {
      homeStatRecordsEl.textContent = `${meaningfulRecords.length}개`;
    }
  }

  // 2. 지금 읽고 있는 책 렌더링
  function renderCurrentReadingBook(books) {
    const readingBooks = books.filter((b) => b.status === "reading");
    const currentBook = readingBooks[0] || null;

    if (!currentBook) {
      if (homeCurrentBookCoverWrapEl) {
        homeCurrentBookCoverWrapEl.innerHTML = `<span class="home-current-book-empty-icon">📖</span>`;
      }
      if (homeCurrentBookTitleEl) {
        homeCurrentBookTitleEl.textContent = "읽는 중인 책 없음";
      }
      if (homeCurrentBookAuthorEl) {
        homeCurrentBookAuthorEl.textContent = "서재에서 책을 선택해 보세요";
      }
      return;
    }

    if (homeCurrentBookCoverWrapEl) {
      if (currentBook.cover) {
        homeCurrentBookCoverWrapEl.innerHTML = `<img src="${currentBook.cover}" alt="${currentBook.title || "도서 표지"}" />`;
      } else {
        homeCurrentBookCoverWrapEl.innerHTML = `<span class="home-current-book-empty-icon">📘</span>`;
      }
    }

    if (homeCurrentBookTitleEl) {
      homeCurrentBookTitleEl.textContent = currentBook.title || "제목 없음";
    }
    if (homeCurrentBookAuthorEl) {
      const extraCount =
        readingBooks.length > 1 ? ` 외 ${readingBooks.length - 1}권` : "";
      homeCurrentBookAuthorEl.textContent = `${currentBook.author || "저자 미상"}${extraCount}`;
    }
  }

  // 3. 오늘의 한 줄 문장 추출 및 렌더링
  function collectQuoteCandidates(records) {
    const sentenceFields = [];
    const fallbackFields = [];

    records.forEach((rec) => {
      const bookLabel = rec.title
        ? `${rec.title}${rec.author ? ` · ${rec.author}` : ""}`
        : "";

      if (Array.isArray(rec.fields) && rec.fields.length > 0) {
        rec.fields.forEach((f) => {
          const val = f && f.value ? String(f.value).trim() : "";
          if (!val) return;
          const label = String(f.label || "");
          const entry = { text: val, source: bookLabel };

          if (label.includes("문장") || label.includes("구절")) {
            sentenceFields.push(entry);
          } else {
            fallbackFields.push(entry);
          }
        });
      } else if (rec.content && String(rec.content).trim()) {
        fallbackFields.push({
          text: String(rec.content).trim(),
          source: bookLabel,
        });
      }
    });

    return sentenceFields.length > 0 ? sentenceFields : fallbackFields;
  }

  function displayQuoteAt(index) {
    if (!homeQuoteTextEl || !homeQuoteSourceEl) return;

    if (quoteCandidates.length === 0) {
      homeQuoteTextEl.textContent =
        "아직 기록된 문장이 없습니다. 독서 기록에서 기억에 남은 문장을 남겨보세요.";
      homeQuoteSourceEl.textContent = "";
      if (homeQuoteRefreshBtn) homeQuoteRefreshBtn.style.display = "none";
      return;
    }

    const safeIndex =
      ((index % quoteCandidates.length) + quoteCandidates.length) %
      quoteCandidates.length;
    currentQuoteIndex = safeIndex;
    const item = quoteCandidates[safeIndex];

    homeQuoteTextEl.textContent = `“${item.text}”`;
    homeQuoteSourceEl.textContent = item.source ? `— ${item.source}` : "";

    if (homeQuoteRefreshBtn) {
      homeQuoteRefreshBtn.style.display =
        quoteCandidates.length > 1 ? "inline-flex" : "none";
    }
  }

  function renderTodayQuote(records) {
    quoteCandidates = collectQuoteCandidates(records);
    if (quoteCandidates.length === 0) {
      displayQuoteAt(0);
      return;
    }

    // 오늘 날짜(일수)를 시드로 삼아 하루 동안 일관된 첫 문장 선택
    const todaySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    displayQuoteAt(todaySeed % quoteCandidates.length);
  }

  if (homeQuoteRefreshBtn) {
    homeQuoteRefreshBtn.addEventListener("click", () => {
      if (quoteCandidates.length <= 1) return;
      displayQuoteAt(currentQuoteIndex + 1);
    });
  }

  function renderHomeDashboard() {
    const books = getLibraryBooks();
    const records = getSavedRecords();
    renderHomeStats(books, records);
    renderCurrentReadingBook(books);
    renderTodayQuote(records);
  }

  window.addEventListener("storage", (e) => {
    if (
      e.key === "myLibrary" ||
      e.key === "myRecords" ||
      e.key?.startsWith("結MonthlyGoal_")
    ) {
      renderHomeDashboard();
    }
  });

  window.addEventListener("focus", renderHomeDashboard);
  window.addEventListener("pageshow", renderHomeDashboard);
  window.addEventListener("結DataUpdated", renderHomeDashboard);

  renderHomeDashboard();
});
