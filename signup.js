document.addEventListener("DOMContentLoaded", () => {
  const signupForm = document.getElementById("signupForm");
  const nicknameInput = document.getElementById("signupNickname");
  const emailInput = document.getElementById("signupEmail");
  const passwordInput = document.getElementById("signupPassword");
  const passwordConfirmInput = document.getElementById("signupPasswordConfirm");
  const messageEl = document.getElementById("signupMessage");

  if (!signupForm) return;

  function showMessage(text, isSuccess = false) {
    messageEl.textContent = text;
    messageEl.classList.toggle("success", isSuccess);
  }

  signupForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const nickname = nicknameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const passwordConfirm = passwordConfirmInput.value;

    if (!nickname) {
      return showMessage("닉네임을 입력해 주세요.");
    }

    if (!email) {
      return showMessage("이메일을 입력해 주세요.");
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showMessage("올바른 이메일 형식을 입력해 주세요.");
    }

    if (password.length < 8) {
      return showMessage("비밀번호는 8자 이상으로 입력해 주세요.");
    }

    if (password !== passwordConfirm) {
      return showMessage("비밀번호 확인이 일치하지 않습니다.");
    }

    const users = JSON.parse(localStorage.getItem("users")) || [];
    const isDuplicate = users.some(
      (user) => user.email.toLowerCase() === email.toLowerCase(),
    );

    if (isDuplicate) {
      return showMessage("이미 가입된 이메일입니다.");
    }

    const newUser = {
      id: Date.now().toString(),
      nickname,
      email,
      password,
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    localStorage.setItem("users", JSON.stringify(users));
    localStorage.setItem(
      "currentUser",
      JSON.stringify({
        id: newUser.id,
        nickname: newUser.nickname,
        email: newUser.email,
      }),
    );

    showMessage(`${nickname}님, 회원가입이 완료되었습니다!`, true);

    setTimeout(() => {
      window.location.href = "home.html";
    }, 600);
  });
});
