const YES24_WORKER_BASE_URL = "https://floral-dust-1439.susan1325.workers.dev";
const YES24_API_KEY =
  "yk_live_24bdb88d6806626a0446442d400e30a2aa486111f6177069";

let selectedBook = null; // 선택된 책 임시 저장용

function buildWorkerApiUrl(endpoint, paramsObj = {}) {
  const base = YES24_WORKER_BASE_URL.replace(/\/+$/, "");
  const cleanEndpoint = endpoint.replace(/^\/+/, "");
  const url = new URL(`${base}/${cleanEndpoint}`);

  Object.entries(paramsObj).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  return url.toString();
}

document.addEventListener("DOMContentLoaded", () => {
  // 1. Explore 페이지 검색 기능 실행
  initExploreSearch();

  // 2. 상세/액션 모달 이벤트 등록
  initBookActionAndDetailModals();

  // 3. Home 페이지 베스트셀러 실행
  const bestsellerContainer = document.getElementById("bestsellerContainer");
  if (bestsellerContainer) {
    loadRealtimeBestsellers();
  }

  // 4. 내 서재 모달 닫기 이벤트 등록
  const closeModalBtn = document.getElementById("closeModalBtn");
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", closeModal);
  }
});

// ----------------------------------------------------
// Explore 검색 기능
// ----------------------------------------------------
function initExploreSearch() {
  const searchForm = document.getElementById("exploreForm");
  const searchInput = document.getElementById("exploreInput");

  if (searchForm) {
    searchForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const keyword = searchInput.value.trim();
      if (!keyword) {
        alert("검색어를 입력해 주세요!");
        return;
      }
      searchYes24API(keyword);
    });
  }
}

async function searchYes24API(keyword) {
  const resultContainer = document.getElementById("exploreResultContainer");
  const url = buildWorkerApiUrl("itemList", {
    query: keyword,
    pageSize: 10,
    detail: "Y",
  });

  try {
    resultContainer.innerHTML =
      '<p class="placeholder-text">검색 중입니다...</p>';

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-Api-Key": YES24_API_KEY,
        Accept: "application/json, text/plain, */*",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json();

    if (result.success && result.data?.items && result.data.items.length > 0) {
      displayResults(result.data.items);
    } else {
      resultContainer.innerHTML =
        '<p class="placeholder-text">검색 결과가 없습니다.</p>';
    }
  } catch (error) {
    console.error("API 연동 오류:", error);
    resultContainer.innerHTML =
      '<p class="placeholder-text" style="color: red;">오류가 발생했습니다.</p>';
  }
}

// 검색 결과 카드 클릭 시 선택 팝업 열기
function displayResults(books) {
  const resultContainer = document.getElementById("exploreResultContainer");
  resultContainer.innerHTML = "";

  const listWrapper = document.createElement("div");
  listWrapper.className = "results-wrapper";

  books.forEach((book) => {
    const card = document.createElement("div");
    card.className = "book-card";
    card.innerHTML = `
      <img class="book-cover-img" src="${book.cover || ""}" alt="${book.title}" />
      <div class="book-info">
        <h3 class="book-title">${book.title}</h3>
        <p class="book-author">저자: ${book.author || "정보 없음"} | 출판사: ${book.publisher || "정보 없음"}</p>
        <p class="book-price">판매가: ${Number(book.salePrice || 0).toLocaleString()}원</p>
      </div>
    `;

    card.addEventListener("click", () => {
      openBookActionModal(book);
    });

    listWrapper.appendChild(card);
  });

  resultContainer.appendChild(listWrapper);
}

// ----------------------------------------------------
// Home 실시간 베스트셀러 API 조회
// ----------------------------------------------------
async function loadRealtimeBestsellers() {
  const container = document.getElementById("bestsellerContainer");
  const url = buildWorkerApiUrl("bestsellerRealtime", {
    categoryId: "001",
    detail: "N",
  });

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-Api-Key": YES24_API_KEY,
        Accept: "application/json, text/plain, */*",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json();

    if (result.success && result.data?.items && result.data.items.length > 0) {
      const topBooks = result.data.items.slice(0, 5);
      displayBestsellers(topBooks);
    } else {
      container.innerHTML =
        '<p class="placeholder-text">베스트셀러 정보를 불러올 수 없습니다.</p>';
    }
  } catch (error) {
    console.error("베스트셀러 로드 에러:", error);
    container.innerHTML =
      '<p class="placeholder-text">데이터 로드 중 에러가 발생했습니다.</p>';
  }
}

function displayBestsellers(books) {
  const container = document.getElementById("bestsellerContainer");
  container.innerHTML = "";

  books.forEach((book) => {
    const card = document.createElement("div");
    card.className = "bestseller-card";

    card.innerHTML = `
      <img class="bestseller-img" src="${book.cover}" alt="${book.title}" />
      <div class="bestseller-info">
        <h3 class="bestseller-title">${book.title}</h3>
        <p class="bestseller-author">${book.author}</p>
      </div>
      <div class="bestseller-hover-overlay">
        <button class="add-library-btn">+ 내 서재에 추가</button>
      </div>
    `;

    const addBtn = card.querySelector(".add-library-btn");
    addBtn.addEventListener("click", () => {
      openLibraryModal(book);
    });

    container.appendChild(card);
  });
}

// ----------------------------------------------------
// 내 서재 추가 모달 조작 로직
// ----------------------------------------------------
function openLibraryModal(book) {
  selectedBook = book;
  document.getElementById("modalBookTitle").innerText = book.title;
  document.getElementById("modalBookAuthor").innerText = `저자: ${book.author}`;

  const modal = document.getElementById("libraryModal");
  modal.classList.add("active");

  const optionBtns = document.querySelectorAll(".modal-option-btn");
  optionBtns.forEach((btn) => {
    btn.onclick = () => {
      const status = btn.getAttribute("data-status");
      saveToMyLibrary(selectedBook, status);
      closeModal();
    };
  });
}

function closeModal() {
  const modal = document.getElementById("libraryModal");
  modal.classList.remove("active");
  selectedBook = null;
}

function saveToMyLibrary(book, status) {
  let myLibrary = JSON.parse(localStorage.getItem("myLibrary")) || [];

  const isAlreadyAdded = myLibrary.some((item) => item.itemId === book.itemId);
  if (isAlreadyAdded) {
    alert("이미 내 서재에 등록된 책입니다!");
    return;
  }

  const newBook = {
    itemId: book.itemId,
    title: book.title,
    author: book.author,
    cover: book.cover,
    sideCover: book.sideCover || "",
    status: status,
    addedAt: new Date().toLocaleDateString(),
  };

  myLibrary.push(newBook);
  localStorage.setItem("myLibrary", JSON.stringify(myLibrary));

  if (typeof saveUserDataToSupabase === "function") {
    saveUserDataToSupabase({ books: myLibrary });
  }

  const statusName =
    status === "wish"
      ? "읽고 싶은 책"
      : status === "reading"
        ? "읽는 중인 책"
        : "다 읽은 책";
  alert(`'${book.title}'이(가) 내 서재 [${statusName}]에 추가되었습니다!`);
}

// ----------------------------------------------------
// 1단계 선택 팝업 & 2단계 상세정보 모달
// ----------------------------------------------------
function initBookActionAndDetailModals() {
  const actionModal = document.getElementById("bookActionModal");
  const closeActionBtn = document.getElementById("closeActionModalBtn");
  const openDetailBtn = document.getElementById("openDetailBtn");
  const openAddLibraryBtn = document.getElementById("openAddLibraryBtn");

  const detailModal = document.getElementById("bookDetailModal");
  const closeDetailBtn = document.getElementById("closeDetailModalBtn");
  const detailAddLibraryBtn = document.getElementById("detailAddLibraryBtn");

  if (closeActionBtn && actionModal) {
    closeActionBtn.addEventListener("click", () => {
      actionModal.classList.remove("active");
    });
    actionModal.addEventListener("click", (e) => {
      if (e.target === actionModal) actionModal.classList.remove("active");
    });
  }

  if (openDetailBtn) {
    openDetailBtn.addEventListener("click", () => {
      const targetBook = selectedBook;
      if (actionModal) actionModal.classList.remove("active");
      if (targetBook) openBookDetailModal(targetBook);
    });
  }

  if (openAddLibraryBtn) {
    openAddLibraryBtn.addEventListener("click", () => {
      const targetBook = selectedBook;
      if (actionModal) actionModal.classList.remove("active");
      if (targetBook) openLibraryModal(targetBook);
    });
  }

  if (closeDetailBtn && detailModal) {
    closeDetailBtn.addEventListener("click", () => {
      detailModal.classList.remove("active");
    });
    detailModal.addEventListener("click", (e) => {
      if (e.target === detailModal) detailModal.classList.remove("active");
    });
  }

  if (detailAddLibraryBtn) {
    detailAddLibraryBtn.addEventListener("click", () => {
      const targetBook = selectedBook;
      if (detailModal) detailModal.classList.remove("active");
      if (targetBook) openLibraryModal(targetBook);
    });
  }
}

function openBookActionModal(book) {
  selectedBook = book;
  const actionModal = document.getElementById("bookActionModal");
  if (!actionModal) return;

  const coverEl = document.getElementById("actionBookCover");
  const titleEl = document.getElementById("actionBookTitle");
  const authorEl = document.getElementById("actionBookAuthor");

  if (coverEl) {
    coverEl.src = book.cover || "";
    coverEl.alt = book.title || "도서 표지";
    coverEl.style.display = book.cover ? "block" : "none";
  }
  if (titleEl) titleEl.innerText = book.title || "제목 없음";
  if (authorEl) authorEl.innerText = `저자: ${book.author || "정보 없음"}`;

  actionModal.classList.add("active");
}

async function openBookDetailModal(book) {
  selectedBook = book;
  const detailModal = document.getElementById("bookDetailModal");
  if (!detailModal) return;

  const loadingEl = document.getElementById("detailLoadingState");
  const sectionsEl = document.getElementById("detailSections");

  document.getElementById("detailBookCover").src = book.cover || "";
  document.getElementById("detailBookTitle").textContent = book.title || "";
  document.getElementById("detailBookSubtitle").textContent = "";
  document.getElementById("detailBookAuthor").textContent =
    `저자: ${book.author || "정보 없음"}`;
  document.getElementById("detailBookPub").textContent =
    `출판사: ${book.publisher || "정보 없음"}`;
  document.getElementById("detailBookPrice").textContent = book.salePrice
    ? `판매가: ${Number(book.salePrice).toLocaleString()}원`
    : "";

  const yes24LinkEl = document.getElementById("detailYes24Link");
  if (yes24LinkEl) {
    yes24LinkEl.href =
      book.link ||
      (book.itemId
        ? `https://www.yes24.com/product/goods/${book.itemId}`
        : "#");
  }

  if (loadingEl) {
    loadingEl.style.display = "block";
    loadingEl.textContent = "상세 정보를 불러오는 중입니다...";
  }
  if (sectionsEl) sectionsEl.style.display = "none";

  detailModal.classList.add("active");

  const searchType = book.isbn13 ? "ISBN13" : "ItemId";
  const queryValue = book.isbn13 || book.itemId;

  if (!queryValue) {
    if (loadingEl) {
      loadingEl.textContent =
        "상품 식별자(ISBN13 / ItemId)가 없어 상세 정보를 조회할 수 없습니다.";
    }
    return;
  }

  try {
    const url = buildWorkerApiUrl("itemDetail", {
      searchType,
      query: queryValue,
      detail: "Y",
    });

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-Api-Key": YES24_API_KEY,
        Accept: "application/json, text/plain, */*",
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const result = await response.json();
    const item =
      result.success && result.data?.items?.[0] ? result.data.items[0] : null;

    if (!item) {
      throw new Error("상세 항목 없음");
    }

    selectedBook = {
      ...book,
      ...item,
      sideCover: item.sideCover || book.sideCover || "",
    };

    document.getElementById("detailBookCover").src =
      item.cover || book.cover || "";
    document.getElementById("detailBookTitle").textContent =
      item.title || book.title || "";
    document.getElementById("detailBookSubtitle").textContent =
      item.subTitle || "";
    document.getElementById("detailBookAuthor").textContent =
      `저자: ${item.author || book.author || "정보 없음"}`;

    const metaParts = [
      item.publisher || book.publisher || "",
      item.publishDate ? `출간: ${item.publishDate}` : "",
      item.pages ? `${item.pages}쪽` : "",
      item.starScore ? `평점 ${item.starScore}` : "",
    ].filter(Boolean);
    document.getElementById("detailBookPub").textContent =
      metaParts.join(" · ");

    const priceParts = [];
    if (item.salePrice)
      priceParts.push(`판매가 ${Number(item.salePrice).toLocaleString()}원`);
    if (item.shopPrice)
      priceParts.push(`정가 ${Number(item.shopPrice).toLocaleString()}원`);
    document.getElementById("detailBookPrice").textContent =
      priceParts.join(" / ");

    if (yes24LinkEl && (item.link || item.itemId)) {
      yes24LinkEl.href =
        item.link || `https://www.yes24.com/product/goods/${item.itemId}`;
    }

    const authorLines = [`저자명: ${item.author || "정보 없음"}`];
    if (Array.isArray(item.series) && item.series.length > 0) {
      authorLines.push(
        `시리즈: ${item.series
          .map((s) => s.seriesName)
          .filter(Boolean)
          .join(", ")}`,
      );
    }
    if (item.isbn13) {
      authorLines.push(`ISBN13: ${item.isbn13}`);
    }
    document.getElementById("detailAuthorInfo").textContent =
      authorLines.join("\n");

    const content = item.contentDetail || {};
    const summaryText =
      content.bookSummary ||
      content.bookIntroduction ||
      "등록된 줄거리 또는 책 소개 정보가 없습니다.";
    document.getElementById("detailSummaryText").textContent = summaryText;

    const tocText = content.tableOfContents || "등록된 목차 정보가 없습니다.";
    document.getElementById("detailTocText").textContent = tocText;

    if (loadingEl) loadingEl.style.display = "none";
    if (sectionsEl) sectionsEl.style.display = "flex";
  } catch (error) {
    console.error("상세 정보 조회 오류:", error);
    if (loadingEl) {
      loadingEl.innerHTML =
        "상세 정보를 불러오지 못했습니다. 네트워크 상태나 워커 연결을 확인해 주세요.";
    }
  }
}
