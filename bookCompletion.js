// bookCompletion.js
(function () {
  function formatTodayDotDate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}.${m}.${d}`;
  }

  function getCurrentUserEmailSafe() {
    if (typeof getCurrentUser === "function") {
      return getCurrentUser()?.email || null;
    }
    return null;
  }

  function isSameBook(a, b) {
    if (!a || !b) return false;
    if (a.id && b.id && String(a.id) === String(b.id)) return true;
    if (a.isbn && b.isbn && String(a.isbn) === String(b.isbn)) return true;

    const titleA = String(a.title || "")
      .trim()
      .toLowerCase();
    const titleB = String(b.title || "")
      .trim()
      .toLowerCase();
    const authorA = String(a.author || "")
      .trim()
      .toLowerCase();
    const authorB = String(b.author || "")
      .trim()
      .toLowerCase();

    if (!titleA || !titleB) return false;
    if (titleA === titleB && (!authorA || !authorB || authorA === authorB)) {
      return true;
    }
    return false;
  }

  function markBookAsCompleted(targetBook, completedAtInput) {
    const userEmail = getCurrentUserEmailSafe();
    const finalCompletedAt = completedAtInput
      ? String(completedAtInput).trim().replace(/-/g, ".")
      : formatTodayDotDate();

    // 1. myLibrary 업데이트
    let library = [];
    try {
      library = JSON.parse(localStorage.getItem("myLibrary")) || [];
    } catch (err) {
      console.error("myLibrary 파싱 오류:", err);
    }

    let matchedInLibrary = false;
    const updatedLibrary = library.map((book) => {
      const sameOwner =
        !userEmail || !book.userEmail || book.userEmail === userEmail;
      if (sameOwner && isSameBook(book, targetBook)) {
        matchedInLibrary = true;
        return {
          ...book,
          status: "completed",
          completedAt: finalCompletedAt,
          readingStartedAt:
            book.readingStartedAt || targetBook?.readingStartedAt || "",
        };
      }
      return book;
    });

    if (!matchedInLibrary && targetBook?.title) {
      updatedLibrary.push({
        id: targetBook.id || `book_${Date.now()}`,
        title: targetBook.title,
        author: targetBook.author || "",
        cover: targetBook.cover || "",
        sideCover: targetBook.sideCover || "",
        status: "completed",
        readingStartedAt: targetBook.readingStartedAt || "",
        completedAt: finalCompletedAt,
        ...(userEmail ? { userEmail } : {}),
      });
    }

    localStorage.setItem("myLibrary", JSON.stringify(updatedLibrary));

    // 2. myRecords 동기화 (같은 책 기록이 있으면 완독 상태/날짜 반영)
    let records = [];
    try {
      records = JSON.parse(localStorage.getItem("myRecords")) || [];
    } catch (err) {
      console.error("myRecords 파싱 오류:", err);
    }

    const updatedRecords = records.map((rec) => {
      const sameOwner =
        !userEmail || !rec.userEmail || rec.userEmail === userEmail;
      if (sameOwner && isSameBook(rec, targetBook)) {
        return {
          ...rec,
          status: "completed",
          completedAt: finalCompletedAt,
        };
      }
      return rec;
    });

    localStorage.setItem("myRecords", JSON.stringify(updatedRecords));

    if (typeof saveUserDataToSupabase === "function") {
      saveUserDataToSupabase({
        books: updatedLibrary,
        records: updatedRecords,
      });
    }

    // 3. 같은 페이지 내 리스너에 즉시 알림
    window.dispatchEvent(
      new CustomEvent("結DataUpdated", {
        detail: {
          status: "completed",
          completedAt: finalCompletedAt,
          book: targetBook,
        },
      }),
    );

    return {
      updatedLibrary,
      updatedRecords,
      completedAt: finalCompletedAt,
    };
  }

  window.formatTodayDotDate = formatTodayDotDate;
  window.markBookAsCompleted = markBookAsCompleted;
})();
