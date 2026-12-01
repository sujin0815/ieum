document.addEventListener("DOMContentLoaded", () => {
  const tabLoginBtn = document.getElementById("tabLoginBtn");
  const tabSignupBtn = document.getElementById("tabSignupBtn");
  const authTitle = document.getElementById("authTitle");
  const authSubtitle = document.getElementById("authSubtitle");
  const nicknameGroup = document.getElementById("nicknameFieldGroup");
  const nicknameInput = document.getElementById("authNicknameInput");
  const emailInput = document.getElementById("authEmailInput");
  const passwordInput = document.getElementById("authPasswordInput");
  const messageEl = document.getElementById("authMessage");
  const submitBtn = document.getElementById("authSubmitBtn");
  const authForm = document.getElementById("authForm");

  let mode = "login"; // 'login' | 'signup'

  function setMode(nextMode) {
    mode = nextMode;
    const isSignup = mode === "signup";

    tabLoginBtn.classList.toggle("is-active", !isSignup);
    tabSignupBtn.classList.toggle("is-active", isSignup);
    nicknameGroup.classList.toggle("is-hidden", !isSignup);

    authTitle.textContent = isSignup
      ? "나만의 독서 기록 시작하기"
      : "다시 만나서 반가워요";
    authSubtitle.textContent = isSignup
      ? "이메일과 비밀번호로 계정을 만들고 서재를 채워보세요."
      : "로그인하면 내 서재와 독서 기록이 안전하게 동기화됩니다.";
    submitBtn.textContent = isSignup ? "회원가입하기" : "로그인하기";
    messageEl.textContent = "";
  }

  tabLoginBtn.addEventListener("click", () => setMode("login"));
  tabSignupBtn.addEventListener("click", () => setMode("signup"));

  async function ensureProfileRow(user, accessToken, fallbackNickname) {
    if (!user?.id || !accessToken || typeof SUPABASE_REST_URL === "undefined") {
      return;
    }

    const nickname =
      fallbackNickname ||
      user.user_metadata?.nickname ||
      user.email?.split("@")[0] ||
      "독서가";

    try {
      await fetch(`${SUPABASE_REST_URL}/profiles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_API_KEY,
          Authorization: `Bearer ${accessToken}`,
          Prefer: "resolution=ignore-duplicates,return=minimal",
        },
        body: JSON.stringify({
          id: user.id,
          email: user.email,
          nickname,
          bio: "천천히 깊게 읽고, 문장과 여운을 기록하는 중입니다.",
        }),
      });
    } catch (err) {
      console.error("프로필 초기 생성 오류:", err);
    }
  }

  function saveSessionFromAuth(data, fallbackNickname = "") {
    const supaUser = data.user;
    if (!supaUser || !data.access_token) return null;

    const nickname =
      fallbackNickname ||
      supaUser.user_metadata?.nickname ||
      supaUser.email?.split("@")[0] ||
      "독서가";

    const currentUser = {
      id: supaUser.id,
      email: supaUser.email,
      name: nickname,
      nickname,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
    };

    localStorage.setItem("currentUser", JSON.stringify(currentUser));
    localStorage.setItem(
      "結Profile",
      JSON.stringify({
        name: nickname,
        email: supaUser.email,
        bio: "천천히 깊게 읽고, 문장과 여운을 기록하는 중입니다.",
      }),
    );

    return currentUser;
  }

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    messageEl.textContent = "";

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const nickname = nicknameInput.value.trim();

    if (!email || !password) {
      messageEl.textContent = "이메일과 비밀번호를 모두 입력해 주세요.";
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = mode === "signup" ? "가입 중..." : "로그인 중...";

    try {
      const endpoint =
        mode === "signup"
          ? `${SUPABASE_AUTH_URL}/signup`
          : `${SUPABASE_AUTH_URL}/token?grant_type=password`;

      const payload =
        mode === "signup"
          ? {
              email,
              password,
              data: { nickname: nickname || email.split("@")[0] },
            }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_API_KEY,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.msg ||
            data.error_description ||
            "이메일 또는 비밀번호를 다시 확인해 주세요.",
        );
      }

      // 회원가입 시 이메일 인증이 켜져 있어 세션(access_token)이 바로 안 내려오는 경우 안내
      if (mode === "signup" && !data.access_token) {
        messageEl.textContent =
          "가입 완료! 메일함에서 인증 링크를 확인한 뒤 로그인해 주세요.";
        setMode("login");
        return;
      }

      const sessionUser = saveSessionFromAuth(data, nickname);
      if (sessionUser) {
        await ensureProfileRow(data.user, data.access_token, nickname);
      }

      window.location.href = "home.html";
    } catch (err) {
      messageEl.textContent = err.message || "처리 중 오류가 발생했습니다.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = mode === "signup" ? "회원가입하기" : "로그인하기";
    }
  });
});
