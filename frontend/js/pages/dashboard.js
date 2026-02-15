/** Dashboard page: folder grid, search, upload. */
(function () {
  let selectedFiles = [];

  window.renderDashboard = function () {
    const grid = document.getElementById("folder-grid");
    const searchBar = document.getElementById("dashboard-search");
    if (!grid) return;

    API.folders()
      .then((folders) => {
        grid.innerHTML = folders
          .map(
            (f) => `
          <div class="folder-card" data-folder-id="${f.id}" data-folder-name="${escapeAttr(f.name)}">
            <i class="ph-fill ph-folder folder-card-icon"></i>
            <p class="folder-card-name">${escapeHtml(f.name)}</p>
          </div>`
          )
          .join("");

        grid.querySelectorAll(".folder-card").forEach((card) => {
          card.addEventListener("click", function () {
            const id = parseInt(this.dataset.folderId, 10);
            const name = this.dataset.folderName || "Folder";
            router.go("#/folder/" + id);
          });
        });
      })
      .catch((err) => {
        grid.innerHTML = `<p class="error-msg">${escapeHtml(err.message)}</p>`;
      });

    if (searchBar) {
      searchBar.oninput = searchBar.onkeyup = function () {
        const q = this.value.toLowerCase();
        grid.querySelectorAll(".folder-card").forEach((card) => {
          const name = (card.querySelector(".folder-card-name") || {}).textContent || "";
          card.style.display = name.toLowerCase().includes(q) ? "block" : "none";
        });
      };
    }
  };

  function escapeHtml(s) {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }
  function escapeAttr(s) {
    return escapeHtml(s).replace(/"/g, "&quot;");
  }

  // Add Data: folder name + file input
  const folderNameInput = document.getElementById("new-folder-name");
  const fileInput = document.getElementById("file-input");
  const uploadModal = document.getElementById("upload-modal");
  const uploadModalText = document.getElementById("upload-modal-text");
  const confirmUploadBtn = document.getElementById("confirm-upload-btn");

  if (document.getElementById("add-data-btn")) {
    document.getElementById("add-data-btn").addEventListener("click", function () {
      const name = (folderNameInput && folderNameInput.value) ? folderNameInput.value.trim() : "";
      if (!name) {
        alert("Please enter a folder name first.");
        return;
      }
      if (fileInput) fileInput.click();
    });
  }

  if (fileInput) {
    fileInput.addEventListener("change", function () {
      selectedFiles = Array.from(this.files || []);
      if (selectedFiles.length === 0) return;
      const name = (folderNameInput && folderNameInput.value) ? folderNameInput.value.trim() : "New Folder";
      if (uploadModalText) uploadModalText.textContent = `Upload ${selectedFiles.length} file(s) to "${name}"?`;
      if (uploadModal) {
        uploadModal.classList.add("modal-open");
        uploadModal.style.display = "flex";
      }
    });
  }

  if (confirmUploadBtn && uploadModal) {
    confirmUploadBtn.addEventListener("click", function () {
      const name = (folderNameInput && folderNameInput.value) ? folderNameInput.value.trim() : "New Folder";
      if (!name) return;
      API.upload(name, selectedFiles)
        .then(() => {
          uploadModal.style.display = "none";
          uploadModal.classList.remove("modal-open");
          if (folderNameInput) folderNameInput.value = "";
          if (fileInput) fileInput.value = "";
          selectedFiles = [];
          renderDashboard();
        })
        .catch((err) => alert(err.message));
    });
  }

  if (document.getElementById("upload-modal-close")) {
    document.getElementById("upload-modal-close").addEventListener("click", function () {
      if (uploadModal) {
        uploadModal.style.display = "none";
        uploadModal.classList.remove("modal-open");
      }
    });
  }

  document.getElementById("theme-toggle") &&
    document.getElementById("theme-toggle").addEventListener("click", function () {
      const theme = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", theme);
      localStorage.setItem("theme", theme);
      const icon = this.querySelector("i");
      if (icon) icon.className = theme === "dark" ? "ph-bold ph-moon" : "ph-bold ph-sun";
    });
})();
