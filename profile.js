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

  const goalMonthLabelEl = document.getElementById("monthlyGoalMonthLabel");
  const goalEditBtn = document.getElementById("monthlyGoalEditBtn");
  const goalRateEl = document.getElementById("monthlyGoalRate");
  const goalCountTextEl = document.getElementById("monthlyGoalCountText");
  const goalProgressBarEl = document.getElementById("monthlyGoalProgressBar");
  const goalNoticeEl = document.getElementById("monthlyGoalNotice");
  const goalForm = document.getElementById("monthlyGoalForm");
  const goalInput = document.getElementById("monthlyGoalInput");
  const goalCancelBtn = document.getElementById("monthlyGoalCancelBtn");

  const logoutBtn = document.getElementById("profileLogoutBtn");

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

    // 로그아웃된 상태(currentUser 없음)면 기본값 sujin을 띄우지 않음
    if (!user) {
      return {
        name: "로그인이 필요합니다",
        email: "",
        bio: "프로필 아이콘을 눌러 로그인해 보세요.",
        isGuest: true,
      };
    }

    let customProfile = {};
    try {
      customProfile = JSON.parse(localStorage.getItem("結Profile")) || {};
    } catch (err) {
      console.error("프로필 데이터 로드 오류:", err);
    }

    return {
      name: customProfile.name || user.nickname || user.name || "독서가",
      email: user.email || customProfile.email || "",
      bio:
        typeof customProfile.bio === "string"
          ? customProfile.bio
          : "천천히 깊게 읽고, 문장과 여운을 기록하는 중입니다.",
      isGuest: false,
    };
  }

  async function saveProfileData(nextProfile) {
    localStorage.setItem("結Profile", JSON.stringify(nextProfile));
    window.dispatchEvent(new Event("結DataUpdated"));
    if (typeof saveUserDataToSupabase === "function") {
      await saveUserDataToSupabase({ profile: nextProfile });
    }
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
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  }

  function getGoalStorageKey() {
    const user = getCurrentUserSafe();
    return user?.email ? `結MonthlyGoal_${user.email}` : "結MonthlyGoal_guest";
  }

  function loadMonthlyGoalState() {
    const currentKey = getCurrentMonthKey();
    const storageKey = getGoalStorageKey();
    let saved = null;

    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch (err) {
      console.error("월간 목표 로드 오류:", err);
    }

    if (!saved || saved.monthKey !== currentKey) {
      const resetState = {
        monthKey: currentKey,
        targetBooks: 0,
        wasResetThisMonth: Boolean(
          saved && saved.monthKey && saved.monthKey !== currentKey,
        ),
        wasReset: Boolean(
          saved && saved.monthKey && saved.monthKey !== currentKey,
        ),
      };
      localStorage.setItem(storageKey, JSON.stringify(resetState));
      return resetState;
    }

    return {
      monthKey: currentKey,
      targetBooks: Number(saved.targetBooks) || 0,
      wasResetThisMonth: Boolean(saved.wasResetThisMonth),
      wasReset: Boolean(saved.wasReset ?? saved.wasResetThisMonth),
    };
  }

  async function saveMonthlyGoalState(targetBooks, wasResetThisMonth = false) {
    const state = {
      monthKey: getCurrentMonthKey(),
      targetBooks: Math.max(0, parseInt(targetBooks, 10) || 0),
      wasResetThisMonth,
      wasReset: wasResetThisMonth,
    };
    localStorage.setItem(getGoalStorageKey(), JSON.stringify(state));
    window.dispatchEvent(new Event("結DataUpdated"));
    if (typeof saveUserDataToSupabase === "function") {
      await saveUserDataToSupabase({ goal: state });
    }
    return state;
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

  function renderMonthlyGoal(books = getLibraryBooks()) {
    const now = new Date();
    const currentMonthKey = getCurrentMonthKey(now);
    const goalState = loadMonthlyGoalState();

    const completedThisMonth = books.filter(
      (b) =>
        b.status === "completed" &&
        normalizeMonthKey(b.completedAt) === currentMonthKey,
    ).length;

    if (goalMonthLabelEl) {
      goalMonthLabelEl.textContent = `${now.getFullYear()}년 ${now.getMonth() + 1}월 목표`;
    }

    const target = goalState.targetBooks;
    const rate =
      target > 0
        ? Math.min(100, Math.round((completedThisMonth / target) * 100))
        : 0;

    if (goalRateEl) goalRateEl.textContent = `${rate}%`;
    if (goalCountTextEl) {
      goalCountTextEl.textContent =
        target > 0
          ? `${completedThisMonth} / ${target}권 완독`
          : `${completedThisMonth}권 완독 · 목표 미설정`;
    }
    if (goalProgressBarEl) {
      goalProgressBarEl.style.width = `${rate}%`;
    }
    if (goalNoticeEl) {
      if (target === 0 && goalState.wasResetThisMonth) {
        goalNoticeEl.textContent =
          "새 달이 되어 목표가 초기화되었습니다. 이번 달 목표 권수를 설정해 보세요.";
      } else if (target === 0) {
        goalNoticeEl.textContent =
          "'목표 설정' 버튼을 눌러 이번 달 읽을 권수를 정해보세요.";
      } else if (completedThisMonth >= target) {
        goalNoticeEl.textContent = "이번 달 독서 목표를 달성했어요!";
      } else {
        goalNoticeEl.textContent = `목표까지 ${target - completedThisMonth}권 남았습니다.`;
      }
    }
  }

  function renderProfileInfo() {
    const profile = loadProfileData();
    if (nameEl) nameEl.textContent = profile.name;
    if (emailEl) {
      emailEl.textContent = profile.email;
      emailEl.style.display = profile.email ? "" : "none";
    }
    if (bioEl) bioEl.textContent = profile.bio;
    if (avatarEl) {
      avatarEl.textContent = profile.isGuest
        ? "?"
        : (profile.name || "S").trim().charAt(0).toUpperCase();
    }
    if (editToggleBtn) {
      editToggleBtn.style.display = profile.isGuest ? "none" : "";
    }
  }

  function renderStatsAndSummaries() {
    const books = getLibraryBooks();
    const records = getSavedRecords();
    const currentYear = String(new Date().getFullYear());

    const completedBooks = books.filter((b) => b.status === "completed");
    const readThisYearCount = completedBooks.filter((b) => {
      const dateRef = b.completedAt || b.readingStartedAt || "";
      if (!dateRef) return true;
      return String(dateRef).startsWith(currentYear);
    }).length;

    const meaningfulRecords = records.filter((rec) => {
      if (Array.isArray(rec.fields) && rec.fields.length > 0) {
        return rec.fields.some((f) => f.value && String(f.value).trim());
      }
      return Boolean(rec.content && String(rec.content).trim());
    });

    const estimatedHours = Math.round(
      completedBooks.length * 4 + meaningfulRecords.length * 0.5,
    );

    if (statReadThisYearEl)
      statReadThisYearEl.textContent = `${readThisYearCount}권`;
    if (statTotalHoursEl)
      statTotalHoursEl.textContent = `${estimatedHours}시간`;
    if (statRecordCountEl)
      statRecordCountEl.textContent = `${meaningfulRecords.length}개`;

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

    renderMonthlyGoal(books);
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
      if (editForm.classList.contains("is-hidden")) openEditForm();
      else closeEditForm();
    });
  }

  if (cancelBtn) cancelBtn.addEventListener("click", closeEditForm);

  if (editForm) {
    editForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const current = loadProfileData();
      const updated = {
        ...current,
        name: nameInput.value.trim() || DEFAULT_PROFILE.name,
        bio: bioInput.value.trim(),
        isGuest: false,
      };
      await saveProfileData(updated);
      renderProfileInfo();
      closeEditForm();
    });
  }

  if (goalEditBtn && goalForm && goalInput) {
    goalEditBtn.addEventListener("click", () => {
      const currentState = loadMonthlyGoalState();
      goalInput.value =
        currentState.targetBooks > 0 ? currentState.targetBooks : "";
      goalForm.classList.remove("is-hidden");
      goalInput.focus();
    });
  }

  if (goalCancelBtn && goalForm) {
    goalCancelBtn.addEventListener("click", () => {
      goalForm.classList.add("is-hidden");
    });
  }

  if (goalForm && goalInput) {
    goalForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const value = parseInt(goalInput.value, 10);
      if (!value || value < 1) return;
      await saveMonthlyGoalState(value, false);
      goalForm.classList.add("is-hidden");
      renderMonthlyGoal();
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      logoutBtn.disabled = true;
      logoutBtn.textContent = "저장 중...";

      try {
        if (typeof saveUserDataToSupabase === "function") {
          const user = getCurrentUserSafe();
          const profile = user ? loadProfileData() : null;
          const books = getLibraryBooks();
          const records = getSavedRecords();
          const goal = loadMonthlyGoalState();

          await saveUserDataToSupabase({
            profile: profile && !profile.isGuest ? profile : null,
            books,
            records,
            goal: {
              monthKey: goal.monthKey,
              targetBooks: goal.targetBooks,
              wasReset: Boolean(goal.wasResetThisMonth),
            },
          });
        }
      } catch (err) {
        console.error("로그아웃 전 DB 저장 오류:", err);
      } finally {
        if (typeof logoutUser === "function") {
          logoutUser("home.html");
        } else {
          const keysToRemove = [
            "currentUser",
            "myLibrary",
            "myRecords",
            "結Profile",
          ];
          for (let i = localStorage.length - 1; i >= 0; i -= 1) {
            const key = localStorage.key(i);
            if (key && key.startsWith("結MonthlyGoal_")) {
              keysToRemove.push(key);
            }
          }
          new Set(keysToRemove).forEach((key) => localStorage.removeItem(key));
          window.location.href = "home.html";
        }
      }
    });
  }

  function refreshAll() {
    renderProfileInfo();
    renderStatsAndSummaries();
  }

  window.addEventListener("storage", (e) => {
    if (
      e.key === "myLibrary" ||
      e.key === "myRecords" ||
      e.key === "結Profile" ||
      e.key?.startsWith("結MonthlyGoal_")
    ) {
      refreshAll();
    }
  });

  window.addEventListener("focus", refreshAll);
  window.addEventListener("pageshow", refreshAll);
  window.addEventListener("結DataUpdated", refreshAll);

  refreshAll();
});
