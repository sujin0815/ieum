const AUTH_STORAGE_KEY = "currentUser";

function getCurrentUser() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("로그인 정보 읽기 오류:", error);
    return null;
  }
}

function isLoggedIn() {
  return Boolean(getCurrentUser());
}

function clearLocalAccountData() {
  const keysToRemove = ["currentUser", "myLibrary", "myRecords", "結Profile"];

  for (let i = localStorage.length - 1; i >= 0; i -= 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith("結MonthlyGoal_")) {
      keysToRemove.push(key);
    }
  }

  new Set(keysToRemove).forEach((key) => {
    localStorage.removeItem(key);
  });

  window.dispatchEvent(new Event("結DataUpdated"));
}

function logoutUser(redirectTo = "home.html") {
  clearLocalAccountData();
  window.location.href = redirectTo;
}

function requireLogin(
  message = "로그인이 필요한 기능입니다. 로그인 페이지로 이동할까요?",
) {
  if (isLoggedIn()) return true;
  if (confirm(message)) {
    window.location.href = "login.html";
  }
  return false;
}

function initProfileIconLink() {
  const profileIcons = document.querySelectorAll(".profile-icon");
  if (!profileIcons.length) return;

  profileIcons.forEach((icon) => {
    icon.style.cursor = "pointer";
    icon.setAttribute("title", isLoggedIn() ? "내 프로필 보기" : "로그인하기");

    icon.addEventListener("click", (event) => {
      const parentLink = icon.closest("a");
      if (parentLink) event.preventDefault();
      window.location.href = isLoggedIn() ? "Profile.html" : "login.html";
    });
  });
}

function getSupabaseHeaders(extra = {}) {
  const user = getCurrentUser();
  const token = user?.accessToken || SUPABASE_API_KEY;
  return {
    "Content-Type": "application/json",
    apikey: SUPABASE_API_KEY,
    Authorization: `Bearer ${token}`,
    ...extra,
  };
}

function canUseSupabaseDb() {
  const user = getCurrentUser();
  return Boolean(
    typeof SUPABASE_REST_URL !== "undefined" &&
    typeof SUPABASE_API_KEY !== "undefined" &&
    user?.id &&
    user?.accessToken,
  );
}

function applyUserToDom() {
  const user = getCurrentUser();
  const usernameEl = document.querySelector(".username");
  const userEmailEl = document.querySelector(".user-email");

  if (user) {
    if (usernameEl) {
      usernameEl.textContent = user.nickname || user.name || "독서가";
    }
    if (userEmailEl) {
      userEmailEl.textContent = user.email || "";
    }
  } else if (usernameEl && userEmailEl) {
    usernameEl.textContent = "로그인이 필요합니다";
    userEmailEl.textContent = "프로필 아이콘을 눌러 로그인해 보세요.";
  }
}

async function syncUserDataFromSupabase() {
  if (!canUseSupabaseDb()) return false;
  const user = getCurrentUser();
  const headers = getSupabaseHeaders();

  try {
    // 1. 프로필
    const profRes = await fetch(
      `${SUPABASE_REST_URL}/profiles?id=eq.${encodeURIComponent(user.id)}&select=*`,
      { headers },
    );
    if (profRes.ok) {
      const rows = await profRes.json();
      if (rows[0]) {
        const p = rows[0];
        const updatedUser = {
          ...user,
          nickname: p.nickname || user.nickname || "독서가",
          name: p.nickname || user.name || "독서가",
        };
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
        localStorage.setItem(
          "結Profile",
          JSON.stringify({
            name: p.nickname || "독서가",
            email: p.email || user.email,
            bio: p.bio || "천천히 깊게 읽고, 문장과 여운을 기록하는 중입니다.",
          }),
        );
      }
    }

    // 2. 내 서재
    const libRes = await fetch(
      `${SUPABASE_REST_URL}/library_books?user_id=eq.${encodeURIComponent(user.id)}&select=*&order=created_at.asc`,
      { headers },
    );
    if (libRes.ok) {
      const rows = await libRes.json();
      const mappedBooks = rows.map((r) => ({
        id: r.id,
        itemId: r.book_key,
        bookKey: r.book_key,
        title: r.title,
        author: r.author || "",
        cover: r.cover || "",
        sideCover: r.side_cover || "",
        status: r.status || "wish",
        readingStartedAt: r.reading_started_at || "",
        completedAt: r.completed_at || "",
        userEmail: user.email,
      }));
      localStorage.setItem("myLibrary", JSON.stringify(mappedBooks));
    }

    // 3. 독서 기록
    const recRes = await fetch(
      `${SUPABASE_REST_URL}/reading_records?user_id=eq.${encodeURIComponent(user.id)}&select=*&order=created_at.desc`,
      { headers },
    );
    if (recRes.ok) {
      const rows = await recRes.json();
      const mappedRecords = rows.map((r) => ({
        id: r.local_id || r.id,
        remoteId: r.id,
        bookKey: r.book_key || "",
        title: r.title,
        author: r.author || "",
        recordDate: r.record_date || "",
        status: r.status || "",
        completedAt: r.completed_at || "",
        fields: Array.isArray(r.fields) ? r.fields : [],
        userEmail: user.email,
      }));
      localStorage.setItem("myRecords", JSON.stringify(mappedRecords));
    }

    // 4. 월간 목표
    const goalRes = await fetch(
      `${SUPABASE_REST_URL}/monthly_goals?user_id=eq.${encodeURIComponent(user.id)}&select=*`,
      { headers },
    );
    if (goalRes.ok) {
      const rows = await goalRes.json();
      rows.forEach((g) => {
        const key = `結MonthlyGoal_${user.email}`;
        localStorage.setItem(
          key,
          JSON.stringify({
            monthKey: g.month_key,
            targetBooks: Number(g.target_books) || 0,
            wasReset: Boolean(g.was_reset),
            wasResetThisMonth: Boolean(g.was_reset),
          }),
        );
      });
    }

    applyUserToDom();
    window.dispatchEvent(new Event("結DataUpdated"));
    return true;
  } catch (err) {
    console.error("Supabase 데이터 동기화 실패:", err);
    return false;
  }
}

async function saveUserDataToSupabase({
  profile = null,
  books = null,
  records = null,
  goal = null,
} = {}) {
  if (!canUseSupabaseDb()) return false;
  const user = getCurrentUser();
  const headers = getSupabaseHeaders({
    Prefer: "resolution=merge-duplicates,return=minimal",
  });

  try {
    if (profile) {
      await fetch(`${SUPABASE_REST_URL}/profiles?on_conflict=id`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          id: user.id,
          email: user.email,
          nickname: profile.name || user.nickname || "독서가",
          bio: profile.bio || "",
          updated_at: new Date().toISOString(),
        }),
      });
    }

    if (Array.isArray(books)) {
      const userBooks = books.filter(
        (b) => !b.userEmail || b.userEmail === user.email,
      );
      const payload = userBooks.map((b) => ({
        user_id: user.id,
        book_key: String(
          b.bookKey || b.itemId || b.id || `${b.title}__${b.author}`,
        ),
        title: b.title || "제목 없음",
        author: b.author || "",
        cover: b.cover || "",
        side_cover: b.sideCover || "",
        status: b.status || "wish",
        reading_started_at: b.readingStartedAt || "",
        completed_at: b.completedAt || "",
        updated_at: new Date().toISOString(),
      }));
      if (payload.length > 0) {
        await fetch(
          `${SUPABASE_REST_URL}/library_books?on_conflict=user_id,book_key`,
          {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          },
        );
      }
    }

    if (Array.isArray(records)) {
      const userRecords = records.filter(
        (r) => !r.userEmail || r.userEmail === user.email,
      );
      const payload = userRecords.map((r) => ({
        user_id: user.id,
        local_id: String(r.id || `rec_${Date.now()}`),
        book_key: String(r.bookKey || r.itemId || ""),
        title: r.title || "제목 없음",
        author: r.author || "",
        record_date: r.recordDate || "",
        status: r.status || "",
        completed_at: r.completedAt || "",
        fields: Array.isArray(r.fields) ? r.fields : [],
        updated_at: new Date().toISOString(),
      }));
      if (payload.length > 0) {
        await fetch(
          `${SUPABASE_REST_URL}/reading_records?on_conflict=user_id,local_id`,
          {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          },
        );
      }
    }

    if (goal && goal.monthKey) {
      await fetch(
        `${SUPABASE_REST_URL}/monthly_goals?on_conflict=user_id,month_key`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            user_id: user.id,
            month_key: goal.monthKey,
            target_books: Number(goal.targetBooks) || 0,
            was_reset: Boolean(goal.wasReset ?? goal.wasResetThisMonth),
            updated_at: new Date().toISOString(),
          }),
        },
      );
    }

    return true;
  } catch (err) {
    console.error("Supabase 저장 실패:", err);
    return false;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  initProfileIconLink();
  applyUserToDom();

  if (isLoggedIn() && canUseSupabaseDb()) {
    await syncUserDataFromSupabase();
  }
});
