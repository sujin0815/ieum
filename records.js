document.addEventListener("DOMContentLoaded", () => {
  const listEl = document.getElementById("recordsList");
  const searchInput = document.getElementById("recordSearchInput");
  const searchBtn = document.getElementById("recordSearchBtn");
  const filterChips = document.querySelectorAll(".records-filter-chip");

  // 작성/수정 모달 요소
  const writeBtn = document.getElementById("recordWriteBtn");
  const modalBackdrop = document.getElementById("recordModalBackdrop");
  const modalTitleEl = document.getElementById("recordModalTitle");
  const modalClose = document.getElementById("recordModalClose");
  const modalCancel = document.getElementById("recordModalCancel");
  const modalForm = document.getElementById("recordModalForm");
  const bookSelect = document.getElementById("recordBookSelect");
  const addFieldBtn = document.getElementById("addRecordFieldBtn");
  const fieldsListEl = document.getElementById("recordFieldsList");

  // 상세 보기 모달 요소
  const detailBackdrop = document.getElementById("recordDetailBackdrop");
  const detailModalClose = document.getElementById("detailModalClose");
  const detailCloseBtn = document.getElementById("detailCloseBtn");
  const detailEditBtn = document.getElementById("detailEditBtn");
  const detailDeleteBtn = document.getElementById("detailDeleteBtn");
  const detailCompleteBtn = document.getElementById("detailCompleteBtn");
  const detailRecordType = document.getElementById("detailRecordType");
  const detailRecordDate = document.getElementById("detailRecordDate");
  const detailBookTitle = document.getElementById("detailBookTitle");
  const detailRecordContent = document.getElementById("detailRecordContent");

  const DEFAULT_FIELDS = [
    { label: "간단한 줄거리", value: "" },
    { label: "한줄평", value: "" },
    { label: "기억에 남은 문장", value: "" },
  ];

  let activeFilter = "all";
  let searchKeyword = "";
  let selectedRecordId = null;
  let editingRecordId = null;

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
      return JSON.parse(localStorage.getItem("myRecords")) || [];
    } catch (err) {
      console.error("myRecords 로드 오류:", err);
      return [];
    }
  }

  function saveRecords(records) {
    localStorage.setItem("myRecords", JSON.stringify(records));
    window.dispatchEvent(new Event("結DataUpdated"));
    if (typeof saveUserDataToSupabase === "function") {
      saveUserDataToSupabase({ records });
    }
  }

  function formatToday() {
    if (typeof formatTodayDotDate === "function") {
      return formatTodayDotDate();
    }
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}.${m}.${d}`;
  }

  function getBookKey(book) {
    return String(
      book.id ||
        book.bookKey ||
        book.isbn ||
        `${book.title || ""}__${book.author || ""}`,
    );
  }

  function isRecordCompleted(record, completedBookKeys = new Set()) {
    if (!record) return false;
    if (record.status === "completed") return true;
    const key = record.bookKey || getBookKey(record);
    return Boolean(key && completedBookKeys.has(key));
  }

  function updateDetailCompleteButtonUI(record, completedBookKeys = new Set()) {
    if (!detailCompleteBtn || !record) return;
    const alreadyCompleted = isRecordCompleted(record, completedBookKeys);
    detailCompleteBtn.disabled = alreadyCompleted;
    detailCompleteBtn.textContent = alreadyCompleted
      ? "완독 완료됨"
      : "완독으로 표시";
  }

  function createDefaultFieldRows(initialFields = null) {
    const source =
      Array.isArray(initialFields) && initialFields.length > 0
        ? initialFields
        : DEFAULT_FIELDS;

    fieldsListEl.innerHTML = "";
    source.forEach((field) => {
      appendFieldRow(field.label || "", field.value || "");
    });
  }

  function appendFieldRow(label = "", value = "") {
    const row = document.createElement("div");
    row.className = "record-field-row";
    row.innerHTML = `
      <div class="record-field-top">
        <input
          type="text"
          class="record-field-name-input"
          placeholder="항목명 (예: 간단한 줄거리, 한줄평, 기억에 남은 문장)"
          value="${escapeHtml(label)}"
        />
        <button
          type="button"
          class="record-field-remove-btn"
          title="항목 삭제"
        >
          삭제
        </button>
      </div>
      <textarea
        class="record-field-value-input"
        rows="2"
        placeholder="내용을 입력하세요."
      >${escapeHtml(value)}</textarea>
    `;

    const removeBtn = row.querySelector(".record-field-remove-btn");
    removeBtn.addEventListener("click", () => {
      if (fieldsListEl.children.length <= 1) {
        row.querySelector(".record-field-name-input").value = "";
        row.querySelector(".record-field-value-input").value = "";
        return;
      }
      row.remove();
    });

    fieldsListEl.appendChild(row);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function collectFieldsFromModal() {
    const rows = Array.from(fieldsListEl.querySelectorAll(".record-field-row"));
    const collected = [];

    rows.forEach((row, index) => {
      const labelInput = row.querySelector(".record-field-name-input");
      const valueInput = row.querySelector(".record-field-value-input");
      const label = labelInput ? labelInput.value.trim() : "";
      const value = valueInput ? valueInput.value.trim() : "";

      if (label || value) {
        collected.push({
          id: `fld_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
          label: label || `항목 ${index + 1}`,
          value,
        });
      }
    });

    return collected;
  }

  // 기존 단일 content 데이터 호환 변환
  function normalizeRecordFields(rec) {
    if (Array.isArray(rec.fields) && rec.fields.length > 0) {
      return rec.fields;
    }
    if (rec.content && rec.content.trim()) {
      return [
        {
          id: "legacy_1",
          label: rec.type || "기록",
          value: rec.content.trim(),
        },
      ];
    }
    return [];
  }

  // myLibrary에서 '읽는 중(reading)' 상태인 책을 레코드에 자동 추가
  function syncReadingBooksToRecords() {
    const libraryBooks = getLibraryBooks();
    const readingBooks = libraryBooks.filter(
      (book) => book.status === "reading",
    );
    const records = getSavedRecords();
    const user = getCurrentUserSafe();
    let changed = false;

    readingBooks.forEach((book) => {
      const bookKey = getBookKey(book);
      const exists = records.some(
        (rec) =>
          rec.bookKey === bookKey &&
          (!user || !rec.userEmail || rec.userEmail === user.email),
      );

      if (!exists) {
        records.unshift({
          id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          bookKey,
          userEmail: user ? user.email : null,
          title: book.title || "제목 없음",
          author: book.author || "저자 미상",
          cover: book.cover || "",
          date: book.readingStartedAt || formatToday(),
          status: book.status || "reading",
          fields: [],
          autoSyncedFromReading: true,
        });
        changed = true;
      }
    });

    if (changed) {
      saveRecords(records);
    }

    return records;
  }

  function getCompletedBookKeys(libraryBooks = getLibraryBooks()) {
    return new Set(
      libraryBooks
        .filter((book) => book.status === "completed")
        .map((book) => getBookKey(book)),
    );
  }

  function renderRecords() {
    const allRecords = syncReadingBooksToRecords();
    const libraryBooks = getLibraryBooks();
    const readingKeys = new Set(
      libraryBooks
        .filter((book) => book.status === "reading")
        .map((book) => getBookKey(book)),
    );
    const completedKeys = getCompletedBookKeys(libraryBooks);

    const user = getCurrentUserSafe();
    const keyword = searchKeyword.trim().toLowerCase();

    const filtered = allRecords.filter((rec) => {
      const matchesUser =
        !user || !rec.userEmail || rec.userEmail === user.email;
      const fields = normalizeRecordFields(rec);

      const matchesFilter =
        activeFilter === "all" ||
        fields.some(
          (f) =>
            (f.label && f.label.includes(activeFilter)) ||
            (rec.type && rec.type.includes(activeFilter)),
        );

      const fieldsText = fields
        .map((f) => `${f.label || ""} ${f.value || ""}`)
        .join(" ")
        .toLowerCase();

      const matchesKeyword =
        !keyword ||
        (rec.title && rec.title.toLowerCase().includes(keyword)) ||
        (rec.author && rec.author.toLowerCase().includes(keyword)) ||
        fieldsText.includes(keyword);

      return matchesUser && matchesFilter && matchesKeyword;
    });

    listEl.innerHTML = "";

    if (filtered.length === 0) {
      const emptyEl = document.createElement("p");
      emptyEl.className = "records-empty-message";
      emptyEl.textContent =
        "표시할 독서 기록이 없습니다. 내 서재에서 책을 '읽는 중'으로 변경하거나 기록을 작성해 보세요.";
      listEl.appendChild(emptyEl);
      return;
    }

    filtered.forEach((rec) => {
      const card = document.createElement("article");
      card.className = "record-item-card";

      const isCompleted = isRecordCompleted(rec, completedKeys);
      const isReadingBook = !isCompleted && readingKeys.has(rec.bookKey);
      const statusBadge = isCompleted
        ? " · 완독"
        : isReadingBook
          ? " · 읽는 중"
          : "";
      const titleDisplay = `${rec.title || "도서명"} - ${rec.author || "저자"}`;
      const metaDisplay = `${rec.date || formatToday()}${statusBadge}`;
      const fields = normalizeRecordFields(rec).filter((f) => f.value);

      const previewHtml =
        fields.length > 0
          ? `<div class="record-item-fields-preview">${fields
              .slice(0, 3)
              .map(
                (f) =>
                  `<p class="record-item-field-line"><strong>${escapeHtml(f.label)}:</strong> ${escapeHtml(f.value)}</p>`,
              )
              .join("")}</div>`
          : "";

      card.innerHTML = `
        <span class="record-item-badge">책</span>
        <h3 class="record-item-title">${escapeHtml(titleDisplay)}</h3>
        <p class="record-item-meta">${escapeHtml(metaDisplay)}</p>
        ${previewHtml}
      `;

      card.addEventListener("click", () => {
        openDetailModal(rec.id);
      });

      listEl.appendChild(card);
    });
  }

  function populateBookSelect(selectedBookKey = "", fallbackRecord = null) {
    const books = getLibraryBooks();
    bookSelect.innerHTML = "";

    books.forEach((book) => {
      const opt = document.createElement("option");
      opt.value = getBookKey(book);
      opt.textContent = `${book.title} - ${book.author || "저자 미상"}`;
      opt.dataset.title = book.title || "제목 없음";
      opt.dataset.author = book.author || "저자 미상";
      bookSelect.appendChild(opt);
    });

    if (
      fallbackRecord &&
      !Array.from(bookSelect.options).some((o) => o.value === selectedBookKey)
    ) {
      const opt = document.createElement("option");
      opt.value =
        selectedBookKey || `${fallbackRecord.title}__${fallbackRecord.author}`;
      opt.textContent = `${fallbackRecord.title} - ${fallbackRecord.author || "저자 미상"}`;
      opt.dataset.title = fallbackRecord.title || "제목 없음";
      opt.dataset.author = fallbackRecord.author || "저자 미상";
      bookSelect.appendChild(opt);
    }

    if (bookSelect.options.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "내 서재에 등록된 책이 없습니다";
      bookSelect.appendChild(opt);
      return;
    }

    if (selectedBookKey) {
      bookSelect.value = selectedBookKey;
    }
  }

  function openCreateModal() {
    editingRecordId = null;
    if (modalTitleEl) modalTitleEl.textContent = "독서 기록 작성";
    populateBookSelect();
    createDefaultFieldRows(DEFAULT_FIELDS);
    modalBackdrop.classList.remove("is-hidden");
  }

  function openEditModal(record) {
    editingRecordId = record.id;
    if (modalTitleEl) modalTitleEl.textContent = "독서 기록 수정";
    populateBookSelect(record.bookKey, record);

    const existingFields = normalizeRecordFields(record);
    createDefaultFieldRows(
      existingFields.length > 0 ? existingFields : DEFAULT_FIELDS,
    );
    modalBackdrop.classList.remove("is-hidden");
  }

  function closeFormModal() {
    modalBackdrop.classList.add("is-hidden");
    editingRecordId = null;
    modalForm.reset();
    fieldsListEl.innerHTML = "";
  }

  function openDetailModal(recordId) {
    const records = getSavedRecords();
    const record = records.find((r) => r.id === recordId);
    if (!record) return;

    const completedKeys = getCompletedBookKeys();

    selectedRecordId = record.id;
    detailRecordType.textContent = isRecordCompleted(record, completedKeys)
      ? "독서 기록 · 완독"
      : "독서 기록";
    detailRecordDate.textContent = record.date || formatToday();
    detailBookTitle.textContent = `${record.title || "도서명"} - ${record.author || "저자"}`;

    const fields = normalizeRecordFields(record).filter((f) => f.value);
    if (fields.length > 0) {
      detailRecordContent.className = "records-detail-sections";
      detailRecordContent.innerHTML = fields
        .map(
          (f) => `
          <div class="records-detail-section-box">
            <div class="records-detail-section-label">${escapeHtml(f.label)}</div>
            <div class="records-detail-section-text">${escapeHtml(f.value)}</div>
          </div>
        `,
        )
        .join("");
    } else {
      detailRecordContent.className = "records-detail-content is-empty";
      detailRecordContent.textContent =
        "아직 작성된 항목 내용이 없습니다. 아래 '수정' 버튼을 눌러 원하는 항목과 내용을 입력해 보세요.";
    }

    updateDetailCompleteButtonUI(record, completedKeys);
    detailBackdrop.classList.remove("is-hidden");
  }

  function closeDetailModal() {
    detailBackdrop.classList.add("is-hidden");
    selectedRecordId = null;
  }

  // 필터 칩 이벤트
  filterChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      filterChips.forEach((el) => el.classList.remove("is-active"));
      chip.classList.add("is-active");
      activeFilter = chip.dataset.type || "all";
      renderRecords();
    });
  });

  // 검색 이벤트
  function handleSearch() {
    searchKeyword = searchInput.value;
    renderRecords();
  }

  searchBtn.addEventListener("click", handleSearch);
  searchInput.addEventListener("input", handleSearch);

  // 항목 추가 버튼
  addFieldBtn.addEventListener("click", () => {
    appendFieldRow("", "");
  });

  // 작성/수정 모달 이벤트
  writeBtn.addEventListener("click", openCreateModal);
  modalClose.addEventListener("click", closeFormModal);
  modalCancel.addEventListener("click", closeFormModal);
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeFormModal();
  });

  // 상세 모달 이벤트
  detailModalClose.addEventListener("click", closeDetailModal);
  detailCloseBtn.addEventListener("click", closeDetailModal);
  detailBackdrop.addEventListener("click", (e) => {
    if (e.target === detailBackdrop) closeDetailModal();
  });

  // 완독으로 표시 버튼 핸들러
  if (detailCompleteBtn) {
    detailCompleteBtn.addEventListener("click", () => {
      if (!selectedRecordId) return;
      const records = getSavedRecords();
      const target = records.find((r) => r.id === selectedRecordId);
      if (!target) return;

      if (typeof markBookAsCompleted === "function") {
        const { completedAt } = markBookAsCompleted(target);
        const latestRecords = getSavedRecords().map((r) =>
          r.id === target.id ||
          (r.bookKey && target.bookKey && r.bookKey === target.bookKey)
            ? { ...r, status: "completed", completedAt }
            : r,
        );
        localStorage.setItem("myRecords", JSON.stringify(latestRecords));
        window.dispatchEvent(new Event("結DataUpdated"));
      }

      renderRecords();
      openDetailModal(target.id);
    });
  }

  detailEditBtn.addEventListener("click", () => {
    if (!selectedRecordId) return;
    const records = getSavedRecords();
    const target = records.find((r) => r.id === selectedRecordId);
    if (!target) return;

    closeDetailModal();
    openEditModal(target);
  });

  detailDeleteBtn.addEventListener("click", () => {
    if (!selectedRecordId) return;
    const records = getSavedRecords().filter((r) => r.id !== selectedRecordId);
    saveRecords(records);
    closeDetailModal();
    renderRecords();
  });

  // 작성 또는 수정 저장
  modalForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const selectedOpt = bookSelect.options[bookSelect.selectedIndex];
    const title = selectedOpt?.dataset.title || "도서명";
    const author = selectedOpt?.dataset.author || "저자";
    const bookKey = bookSelect.value || `${title}__${author}`;
    const fields = collectFieldsFromModal();
    const user = getCurrentUserSafe();

    const records = getSavedRecords();

    if (editingRecordId) {
      const idx = records.findIndex((r) => r.id === editingRecordId);
      if (idx !== -1) {
        records[idx] = {
          ...records[idx],
          bookKey,
          title,
          author,
          fields,
          updatedAt: formatToday(),
        };
      }
      saveRecords(records);
      const updatedId = editingRecordId;
      closeFormModal();
      renderRecords();
      openDetailModal(updatedId);
      return;
    }

    records.unshift({
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      bookKey,
      userEmail: user ? user.email : null,
      title,
      author,
      date: formatToday(),
      fields,
    });

    saveRecords(records);
    closeFormModal();
    renderRecords();
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "myLibrary" || e.key === "myRecords") {
      renderRecords();
    }
  });

  window.addEventListener("結DataUpdated", renderRecords);
  window.addEventListener("focus", renderRecords);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) renderRecords();
  });

  renderRecords();
});
