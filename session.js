const AUTH_STORAGE_KEY = "currentUser";

// 현재 로그인한 사용자 정보 조회 (비로그인이면 null)
function getCurrentUser() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.error("로그인 정보 읽기 오류:", error);
    return null;
  }
}

// 로그인 여부 확인
function isLoggedIn() {
  return Boolean(getCurrentUser());
}

// 로그아웃 처리
function logoutUser(redirectTo = "login.html") {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  window.location.href = redirectTo;
}

// 로그인이 필요한 동작 앞단에서 호출하는 가드 함수
function requireLogin(
  message = "로그인이 필요한 기능입니다. 로그인 페이지로 이동할까요?",
) {
  if (isLoggedIn()) {
    return true;
  }

  const moveToLogin = confirm(message);
  if (moveToLogin) {
    window.location.href = "login.html";
  }
  return false;
}

// 프로필 아이콘 클릭 시 로그인 여부에 따라 이동
function initProfileIconLink() {
  const profileIcons = document.querySelectorAll(".profile-icon");
  if (!profileIcons.length) return;

  profileIcons.forEach((icon) => {
    icon.style.cursor = "pointer";
    icon.setAttribute("title", isLoggedIn() ? "내 프로필 보기" : "로그인하기");

    icon.addEventListener("click", (event) => {
      // 만약 <a> 태그 안에 감싸져 있다면 기본 링크 이동을 제어
      const parentLink = icon.closest("a");
      if (parentLink) {
        event.preventDefault();
      }

      window.location.href = isLoggedIn() ? "Profile.html" : "login.html";
    });
  });
}

// 페이지 로드 시 프로필/헤더 상태 반영
document.addEventListener("DOMContentLoaded", () => {
  initProfileIconLink();

  const user = getCurrentUser();

  // Profile.html에 사용자 정보 표시 요소가 있는 경우 반영
  const usernameEl = document.querySelector(".username");
  const userEmailEl = document.querySelector(".user-email");

  if (user) {
    if (usernameEl) usernameEl.textContent = user.nickname || "독서가";
    if (userEmailEl) userEmailEl.textContent = user.email || "";
  } else if (usernameEl && userEmailEl) {
    usernameEl.textContent = "로그인이 필요합니다";
    userEmailEl.textContent = "프로필 아이콘을 눌러 로그인해 보세요.";
  }
});
