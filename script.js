const DATABASE_NAME = "little-library";
const DATABASE_VERSION = 1;
const HISTORY_LIMIT = 300;

const bookList = document.getElementById("bookList");
const bookCount = document.getElementById("bookCount");
const addBookButton = document.getElementById("addBookButton");
const pdfInput = document.getElementById("pdfInput");
const bookDialog = document.getElementById("bookDialog");
const bookForm = document.getElementById("bookForm");
const bookTitleInput = document.getElementById("bookTitle");
const bookAuthorInput = document.getElementById("bookAuthor");
const selectedFileName = document.getElementById("selectedFileName");
const appStatus = document.getElementById("appStatus");
const libraryView = document.getElementById("libraryView");
const readerView = document.getElementById("readerView");
const pdfViewer = document.getElementById("pdfViewer");
const downloadBook = document.getElementById("downloadBook");
const readerTitle = document.getElementById("readerTitle");
const readerAuthor = document.getElementById("readerAuthor");
const navButtons = document.querySelectorAll(".nav-button");

let database;
let pendingFile;
let activeView = "library";
let returnView = "library";
let currentPdfUrl;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("books")) {
        db.createObjectStore("books", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("history")) {
        db.createObjectStore("history", { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("The library database is blocked by another browser tab."));
  });
}

function getAll(storeName) {
  return new Promise((resolve, reject) => {
    const request = database.transaction(storeName, "readonly").objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function saveBook(book) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("books", "readwrite");
    transaction.objectStore("books").add(book);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error("The book could not be saved."));
  });
}

function deleteBook(bookId) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("books", "readwrite");
    transaction.objectStore("books").delete(bookId);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error("The book could not be removed."));
  });
}

function saveVisit(visit) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction("history", "readwrite");
    const store = transaction.objectStore("history");
    const request = store.getAll();

    request.onsuccess = () => {
      const visits = [...request.result, visit]
        .sort((first, second) => Date.parse(second.openedAt) - Date.parse(first.openedAt));
      for (const oldVisit of visits.slice(HISTORY_LIMIT)) {
        store.delete(oldVisit.id);
      }
      store.add(visit);
    };
    request.onerror = () => transaction.abort();
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error("The reading history could not be saved."));
  });
}

function createBookCard(book, index) {
  const card = document.createElement("article");
  card.className = "book-card";

  const openButton = document.createElement("button");
  openButton.className = "book-open";
  openButton.type = "button";
  openButton.setAttribute("aria-label", `Open ${book.title}`);
  openButton.addEventListener("click", () => openBook(book.id));

  const cover = document.createElement("span");
  cover.className = `book-cover cover-${index % 5}`;
  cover.setAttribute("aria-hidden", "true");
  const coverMark = document.createElement("span");
  coverMark.className = "cover-mark";
  coverMark.textContent = "LL";
  cover.append(coverMark);

  const information = document.createElement("span");
  information.className = "book-information";
  const title = document.createElement("span");
  title.className = "book-title";
  title.textContent = book.title;
  const author = document.createElement("span");
  author.className = "book-author";
  author.textContent = book.author || "Author not listed";
  const filename = document.createElement("span");
  filename.className = "book-filename";
  filename.textContent = book.fileName;
  const size = document.createElement("span");
  size.className = "book-size";
  size.textContent = formatFileSize(book.size);
  information.append(title, author, filename, size);
  openButton.append(cover, information);

  const removeButton = document.createElement("button");
  removeButton.className = "remove-button";
  removeButton.type = "button";
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", `Remove ${book.title} from this library`);
  removeButton.addEventListener("click", async () => {
    if (!window.confirm(`Remove "${book.title}" from this library? The original file on your device will not be deleted.`)) {
      return;
    }

    try {
      await deleteBook(book.id);
      appStatus.textContent = `"${book.title}" was removed from your library. The original file was not deleted.`;
      await render();
    } catch (error) {
      appStatus.textContent = `Couldn't remove this book: ${error.message}`;
    }
  });

  card.append(openButton, removeButton);
  return card;
}

function createEmptyState(message) {
  const empty = document.createElement("div");
  empty.className = "empty-state";
  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = "＋";
  const text = document.createElement("p");
  text.textContent = message;
  empty.append(icon, text);
  return empty;
}

function formatFileSize(size) {
  if (!Number.isFinite(size) || size < 0) {
    return "PDF";
  }
  if (size < 1024 * 1024) {
    return `${Math.max(1, Math.round(size / 1024))} KB`;
  }
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function updateNavigation() {
  const selectedView = activeView === "reader" ? returnView : activeView;
  for (const button of navButtons) {
    if (button.dataset.view === selectedView) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  }
}

function renderBookShelf(books, history) {
  const historyView = activeView === "history";
  const recentView = activeView === "recent";
  const recentIds = new Set();
  const recentBooks = [];

  if (recentView) {
    const booksById = new Map(books.map((book) => [book.id, book]));
    for (const visit of history) {
      if (booksById.has(visit.bookId) && !recentIds.has(visit.bookId)) {
        recentIds.add(visit.bookId);
        recentBooks.push(booksById.get(visit.bookId));
      }
    }
  }

  const viewTitle = document.getElementById("viewTitle");
  const viewEyebrow = document.getElementById("viewEyebrow");
  addBookButton.hidden = activeView !== "library";
  bookCount.textContent = String(books.length);
  bookCount.hidden = books.length === 0;
  bookList.replaceChildren();

  if (historyView) {
    viewTitle.textContent = "Reading history";
    viewEyebrow.textContent = "The pages you've opened";
    if (history.length === 0) {
      bookList.append(createEmptyState("Books you open will appear here."));
      return;
    }
    for (const visit of history) {
      const item = document.createElement("article");
      item.className = "history-item";
      const bookDetails = document.createElement("div");
      bookDetails.className = "history-book";
      const title = document.createElement("h3");
      title.textContent = visit.title;
      const author = document.createElement("p");
      author.textContent = visit.author || visit.fileName;
      bookDetails.append(title, author);
      const time = document.createElement("time");
      time.dateTime = visit.openedAt;
      time.textContent = formatDate(visit.openedAt);
      item.append(bookDetails, time);

      if (books.some((book) => book.id === visit.bookId)) {
        const openButton = document.createElement("button");
        openButton.className = "history-open-button";
        openButton.type = "button";
        openButton.textContent = "Open";
        openButton.addEventListener("click", () => openBook(visit.bookId));
        item.append(openButton);
      }
      bookList.append(item);
    }
    return;
  }

  const visibleBooks = recentView ? recentBooks : books;
  viewTitle.textContent = recentView ? "Recently opened" : "My books";
  viewEyebrow.textContent = recentView ? "Pick up where you left off" : "Your shelf";

  if (visibleBooks.length === 0) {
    const message = recentView
      ? "Books you read will show up here, ready for your next visit."
      : "Your shelf is waiting. Add a PDF from your device to get started.";
    bookList.append(createEmptyState(message));
    return;
  }

  visibleBooks.forEach((book, index) => {
    bookList.append(createBookCard(book, index));
  });
}

async function render() {
  updateNavigation();
  const isReader = activeView === "reader";
  libraryView.hidden = isReader;
  readerView.hidden = !isReader;
  if (isReader || !database) {
    return;
  }

  const [books, visits] = await Promise.all([getAll("books"), getAll("history")]);
  visits.sort((first, second) => Date.parse(second.openedAt) - Date.parse(first.openedAt));
  renderBookShelf(books, visits);
}

async function openBook(bookId) {
  try {
    const book = await new Promise((resolve, reject) => {
      const request = database.transaction("books", "readonly").objectStore("books").get(bookId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    if (!book) {
      appStatus.textContent = "This book is no longer in your library. Refresh the shelf and try again.";
      await render();
      return;
    }

    const openedAt = new Date().toISOString();
    await saveVisit({
      id: crypto.randomUUID(),
      bookId: book.id,
      title: book.title,
      author: book.author,
      fileName: book.fileName,
      openedAt,
    });

    if (currentPdfUrl) {
      URL.revokeObjectURL(currentPdfUrl);
    }
    currentPdfUrl = URL.createObjectURL(book.file);
    pdfViewer.src = currentPdfUrl;
    readerTitle.textContent = book.title;
    readerAuthor.textContent = book.author || book.fileName;
    downloadBook.href = currentPdfUrl;
    downloadBook.download = book.fileName;
    returnView = activeView === "reader" ? returnView : activeView;
    activeView = "reader";
    appStatus.textContent = `Opened "${book.title}".`;
    await render();
  } catch (error) {
    appStatus.textContent = `Couldn't open this book: ${error.message}`;
  }
}

function resetPendingBook() {
  pendingFile = undefined;
  pdfInput.value = "";
  bookForm.reset();
  if (bookDialog.open) {
    bookDialog.close();
  }
}

addBookButton.addEventListener("click", () => pdfInput.click());

pdfInput.addEventListener("change", async () => {
  const file = pdfInput.files[0];
  if (!file) {
    return;
  }

  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    appStatus.textContent = "Please choose a PDF file.";
    pdfInput.value = "";
    return;
  }
  if (file.size === 0) {
    appStatus.textContent = "That PDF is empty. Choose another file.";
    pdfInput.value = "";
    return;
  }

  try {
    const header = await file.slice(0, 1024).text();
    if (!header.includes("%PDF-")) {
      appStatus.textContent = "This file doesn't appear to be a valid PDF. Choose a PDF document.";
      pdfInput.value = "";
      return;
    }
  } catch (error) {
    appStatus.textContent = `Couldn't read this file: ${error.message}`;
    pdfInput.value = "";
    return;
  }

  pendingFile = file;
  selectedFileName.textContent = `${file.name} · ${formatFileSize(file.size)}`;
  bookTitleInput.value = file.name.replace(/\.pdf$/i, "").trim();
  bookAuthorInput.value = "";
  bookDialog.showModal();
  bookTitleInput.focus();
});

bookForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!pendingFile || !database) {
    appStatus.textContent = "The library isn't ready yet. Please try again.";
    return;
  }

  const title = bookTitleInput.value.trim();
  if (!title) {
    bookTitleInput.setCustomValidity("Enter a book title.");
    bookTitleInput.reportValidity();
    bookTitleInput.addEventListener("input", () => bookTitleInput.setCustomValidity(""), { once: true });
    return;
  }

  const book = {
    id: crypto.randomUUID(),
    title,
    author: bookAuthorInput.value.trim(),
    fileName: pendingFile.name,
    size: pendingFile.size,
    addedAt: new Date().toISOString(),
    file: pendingFile,
  };

  try {
    await saveBook(book);
    resetPendingBook();
    activeView = "library";
    appStatus.textContent = `"${book.title}" was added to your library.`;
    await render();
  } catch (error) {
    appStatus.textContent = `Couldn't save this PDF in your browser: ${error.message}`;
  }
});

document.getElementById("cancelAddBook").addEventListener("click", resetPendingBook);

bookDialog.addEventListener("cancel", () => {
  pendingFile = undefined;
  pdfInput.value = "";
});

document.getElementById("backToBooks").addEventListener("click", async () => {
  activeView = returnView;
  if (currentPdfUrl) {
    URL.revokeObjectURL(currentPdfUrl);
    currentPdfUrl = undefined;
  }
  pdfViewer.removeAttribute("src");
  await render();
});

for (const button of navButtons) {
  button.addEventListener("click", async () => {
    activeView = button.dataset.view;
    if (currentPdfUrl) {
      URL.revokeObjectURL(currentPdfUrl);
      currentPdfUrl = undefined;
    }
    pdfViewer.removeAttribute("src");
    await render();
  });
}

document.getElementById("homeLink").addEventListener("click", async (event) => {
  event.preventDefault();
  activeView = "library";
  if (currentPdfUrl) {
    URL.revokeObjectURL(currentPdfUrl);
    currentPdfUrl = undefined;
  }
  pdfViewer.removeAttribute("src");
  await render();
});

async function initialize() {
  try {
    database = await openDatabase();
    database.onversionchange = () => database.close();
    await render();
  } catch (error) {
    appStatus.textContent = `The local library couldn't be opened: ${error.message}`;
    addBookButton.disabled = true;
  }
}

initialize();
