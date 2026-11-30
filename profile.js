document.addEventListener("DOMContentLoaded", () => {
  const nameEl = document.getElementById("profileDisplayName");
  const emailEl = document.getElementById("profileDisplayEmail");
  const bioEl = document.getElementById("profileDisplayBio");
  const avatarEl = document.getElementById("profileAvatarCircle");

  const editToggleBtn = document.getElementById("profileEditToggleBtn");
  const editForm = document.getElementById("profileEditForm");
  const nameInput = document.getElementById("profileNameInput");
  const bioInput = document.getElementById("profileBioInput");
  const cancelBtn = document.getElementById("profileCancelBtn");

  const statReadThisYearEl = document.getElementById("statReadThisYear");
  const statTotalHoursEl = document.getElementById("statTotalHours");
  const statRecordCountEl = document.getElementById("statRecordCount");

  const readingListEl = document.getElementById("profileReadingList");
  const recentRecordsListEl = document.getElementById(
    "profileRecentRecordsList",
  );

  const DEFAULT_PROFILE = {
    name: "sujin",
    email: "a@naver.com",
    bio: "천천히 깊게 읽고, 문장과 여운을 기록하는 중입니다.",
  };

  function getCurrentUserSafe() {
    return typeof getCurrentUser === "function" ? getCurrentUser() : null;
  }

  function loadProfileData() {
    const user = getCurrentUserSafe();
    let customProfile = {};
    try {
      customProfile = JSON.parse(localStorage.getItem("結Profile")) || {};
    } catch (err) {
      console.error("프로필 데이터 로드 오류:", err);
    }

    return {
      name: customProfile.name || user?.name || DEFAULT_PROFILE.name,
      email: user?.email || customProfile.email || DEFAULT_PROFILE.email,
      bio:
        typeof customProfile.bio === "string"
          ? customProfile.bio
          : DEFAULT_PROFILE.bio,
    };
  }

  function saveProfileData(nextProfile) {
    localStorage.setItem("結Profile", JSON.stringify(nextProfile));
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

  function renderProfileInfo() {
    const profile = loadProfileData();
    if (nameEl) nameEl.textContent = profile.name;
    if (emailEl) emailEl.textContent = profile.email;
    if (bioEl) bioEl.textContent = profile.bio || "한줄 소개가 아직 없습니다.";
    if (avatarEl) {
      const initial = (profile.name || "S").trim().charAt(0).toUpperCase();
      avatarEl.textContent = initial || "S";
    }
  }

  function renderStatsAndSummaries() {
    const books = getLibraryBooks();
    const records = getSavedRecords();
    const currentYear = String(new Date().getFullYear());

    // 올해 읽은 책(완독 기준)
    const completedBooks = books.filter((b) => b.status === "completed");
    const readThisYearCount = completedBooks.filter((b) => {
      const dateRef = b.completedAt || b.readingStartedAt || "";
      if (!dateRef) return true; // 날짜 미기재 완독 도서도 올해 완독에 포함
      return String(dateRef).startsWith(currentYear);
    }).length;

    // 내용이 채워진 실제 기록 수
    const meaningfulRecords = records.filter((rec) => {
      if (Array.isArray(rec.fields) && rec.fields.length > 0) {
        return rec.fields.some((f) => f.value && String(f.value).trim());
      }
      return Boolean(rec.content && String(rec.content).trim());
    });

    // 총 독서 시간 (책/기록 기반 추정치: 완독 권수 * 4h + 기록 수 * 0.5h)
    const estimatedHours = Math.round(
      completedBooks.length * 4 + meaningfulRecords.length * 0.5,
    );

    if (statReadThisYearEl) {
      statReadThisYearEl.textContent = `${readThisYearCount}권`;
    }
    if (statTotalHoursEl) {
      statTotalHoursEl.textContent = `${estimatedHours}시간`;
    }
    if (statRecordCountEl) {
      statRecordCountEl.textContent = `${meaningfulRecords.length}개`;
    }

    // 읽는 중인 책 목록 (최대 4권)
    const readingBooks = books
      .filter((b) => b.status === "reading")
      .slice(0, 4);
    if (readingListEl) {
      readingListEl.innerHTML = "";
      if (readingBooks.length === 0) {
        readingListEl.innerHTML = `<li class="profile-summary-empty">현재 '읽는 중'인 책이 없습니다.</li>`;
      } else {
        readingBooks.forEach((book) => {
          const li = document.createElement("li");
          li.className = "profile-summary-item";
          const startInfo = book.readingStartedAt
            ? ` · ${book.readingStartedAt} 시작`
            : "";
          li.innerHTML = `
            <span class="profile-summary-item-title">${book.title || "제목 없음"}</span>
            <span class="profile-summary-item-sub">${book.author || "저자 미상"}${startInfo}</span>
          `;
          readingListEl.appendChild(li);
        });
      }
    }

    // 최근 독서 기록 (최대 4개)
    if (recentRecordsListEl) {
      recentRecordsListEl.innerHTML = "";
      const displayRecords = (
        meaningfulRecords.length > 0 ? meaningfulRecords : records
      ).slice(0, 4);

      if (displayRecords.length === 0) {
        recentRecordsListEl.innerHTML = `<li class="profile-summary-empty">아직 작성된 독서 기록이 없습니다.</li>`;
      } else {
        displayRecords.forEach((rec) => {
          const li = document.createElement("li");
          li.className = "profile-summary-item";
          const firstField =
            Array.isArray(rec.fields) && rec.fields.length > 0
              ? rec.fields.find((f) => f.value)
              : null;
          const previewText = firstField
            ? `${firstField.label}: ${firstField.value}`
            : rec.content || rec.date || "";

          li.innerHTML = `
            <span class="profile-summary-item-title">${rec.title || "도서명"} - ${rec.author || "저자"}</span>
            <span class="profile-summary-item-sub">${previewText}</span>
          `;
          recentRecordsListEl.appendChild(li);
        });
      }
    }
  }

  function openEditForm() {
    const profile = loadProfileData();
    nameInput.value = profile.name;
    bioInput.value = profile.bio;
    editForm.classList.remove("is-hidden");
    nameInput.focus();
  }

  function closeEditForm() {
    editForm.classList.add("is-hidden");
  }

  if (editToggleBtn) {
    editToggleBtn.addEventListener("click", () => {
      if (editForm.classList.contains("is-hidden")) {
        openEditForm();
      } else {
        closeEditForm();
      }
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener("click", closeEditForm);
  }

  if (editForm) {
    editForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const current = loadProfileData();
      const updated = {
        ...current,
        name: nameInput.value.trim() || DEFAULT_PROFILE.name,
        bio: bioInput.value.trim(),
      };
      saveProfileData(updated);
      renderProfileInfo();
      closeEditForm();
    });
  }

  window.addEventListener("storage", (e) => {
    if (
      e.key === "myLibrary" ||
      e.key === "myRecords" ||
      e.key === "結Profile"
    ) {
      renderProfileInfo();
      renderStatsAndSummaries();
    }
  });

  window.addEventListener("focus", () => {
    renderProfileInfo();
    renderStatsAndSummaries();
  });

  renderProfileInfo();
  renderStatsAndSummaries();
});
