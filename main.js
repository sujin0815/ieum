document.addEventListener("DOMContentLoaded", () => {
  // 1. Explore 페이지 검색 기능 실행 (기존 코드)
  initExploreSearch();

  // 2. Home 페이지 베스트셀러 실행
  const bestsellerContainer = document.getElementById("bestsellerContainer");
  if (bestsellerContainer) {
    loadRealtimeBestsellers();
  }

  // 3. 모달 닫기 이벤트 등록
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
  const apiKey = "yk_live_24bdb88d6806626a0446442d400e30a2aa486111f6177069"; // 본인 API Key 입력
  const resultContainer = document.getElementById("exploreResultContainer");
  const url = `https://apis.yes24.com/v1/goods/itemList?query=${encodeURIComponent(keyword)}&pageSize=10&detail=Y`;

  try {
    resultContainer.innerHTML =
      '<p class="placeholder-text">검색 중입니다...</p>';
    const response = await fetch(url, { headers: { "X-Api-Key": apiKey } }); //
    const result = await response.json();

    if (result.success && result.data.items && result.data.items.length > 0) {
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

function displayResults(books) {
  const resultContainer = document.getElementById("exploreResultContainer");
  resultContainer.innerHTML = "";

  const listWrapper = document.createElement("div");
  listWrapper.className = "results-wrapper";

  books.forEach((book) => {
    const card = document.createElement("div");
    card.className = "book-card";
    card.innerHTML = `
      <img class="book-cover-img" src="${book.cover}" alt="${book.title}" />
      <div class="book-info">
        <h3 class="book-title">${book.title}</h3>
        <p class="book-author">저자: ${book.author} | 출판사: ${book.publisher}</p>
        <p class="book-price">판매가: ${book.salePrice.toLocaleString()}원</p>
      </div>
    `;
    listWrapper.appendChild(card);
  });

  resultContainer.appendChild(listWrapper);
}

// ----------------------------------------------------
// Home 실시간 베스트셀러 API 조회
// ----------------------------------------------------
let selectedBook = null; // 선택된 책 임시 저장용

async function loadRealtimeBestsellers() {
  const apiKey = "yk_live_24bdb88d6806626a0446442d400e30a2aa486111f6177069"; // 본인 API Key 입력
  const container = document.getElementById("bestsellerContainer");

  // categoryId=001: 종합 국내도서 카테고리 기본값
  const url = `https://apis.yes24.com/v1/category/bestsellerRealtime?categoryId=001&detail=N`; //

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { "X-Api-Key": apiKey }, //
    });

    const result = await response.json();

    if (result.success && result.data.items && result.data.items.length > 0) {
      // 상위 5개 책만 가져와서 출력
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

    // 마우스 오버 후 "+ 내 서재에 추가" 버튼 클릭 시 모달 팝업 열기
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

  // 서재 상태 선택 버튼들에 이벤트 바인딩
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

// 선택한 책을 내 서재에 저장 (localStorage 활용)
function saveToMyLibrary(book, status) {
  let myLibrary = JSON.parse(localStorage.getItem("myLibrary")) || [];

  // 이미 추가된 책인지 확인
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
    sideCover: book.sideCover || "", // 👈 YES24 JSON의 data.items[].sideCover 저장
    status: status, // 'wish', 'reading', 'completed'
    addedAt: new Date().toLocaleDateString(),
  };

  myLibrary.push(newBook);
  localStorage.setItem("myLibrary", JSON.stringify(myLibrary));

  const statusName =
    status === "wish"
      ? "읽고 싶은 책"
      : status === "reading"
        ? "읽는 중인 책"
        : "다 읽은 책";
  alert(`'${book.title}'이(가) 내 서재 [${statusName}]에 추가되었습니다!`);
}

const YES24_API_KEY =
  "yk_live_24bdb88d6806626a0446442d400e30a2aa486111f6177069";

document.addEventListener("DOMContentLoaded", () => {
  initExploreSearch();
  initBookActionAndDetailModals();

  const bestsellerContainer = document.getElementById("bestsellerContainer");
  if (bestsellerContainer) {
    loadRealtimeBestsellers();
  }

  const closeModalBtn = document.getElementById("closeModalBtn");
  if (closeModalBtn) {
    closeModalBtn.addEventListener("click", closeModal);
  }
});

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

// 1단계 선택 팝업 (상세정보 / 내 서재에 추가)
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

// 2단계 상세정보 모달 조회 및 렌더링 (itemDetail API)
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
    const url = `https://apis.yes24.com/v1/goods/itemDetail?searchType=${encodeURIComponent(
      searchType,
    )}&query=${encodeURIComponent(queryValue)}&detail=Y`;

    const response = await fetch(url, {
      method: "GET",
      headers: { "X-Api-Key": YES24_API_KEY },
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

    // 책 정보 업데이트 (sideCover 포함)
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

    // 작가 정보 (itemDetail 응답에 별도 작가 바이오 필드가 없을 때 기본/시리즈 정보로 정리)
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

    // 줄거리 / 책 소개
    const content = item.contentDetail || {};
    const summaryText =
      content.bookSummary ||
      content.bookIntroduction ||
      "등록된 줄거리 또는 책 소개 정보가 없습니다.";
    document.getElementById("detailSummaryText").textContent = summaryText;

    // 목차
    const tocText = content.tableOfContents || "등록된 목차 정보가 없습니다.";
    document.getElementById("detailTocText").textContent = tocText;

    if (loadingEl) loadingEl.style.display = "none";
    if (sectionsEl) sectionsEl.style.display = "flex";
  } catch (error) {
    console.error("상세 정보 조회 오류:", error);
    if (loadingEl) {
      loadingEl.innerHTML =
        "상세 정보를 불러오지 못했습니다. (브라우저 직접 호출 시 CORS 제한이나 네트워크 상태를 확인해 주세요.)";
    }
  }
}
