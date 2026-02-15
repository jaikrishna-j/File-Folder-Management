/** Folder view page: file list, rename/delete file, rename/delete folder, add files. */
(function () {
  let currentFolderId = null;
  let currentFolderName = "";

  window.renderFolderView = function (folderId) {
    currentFolderId = folderId;
    const backBtn = document.getElementById("folder-view-back");
    const titleEl = document.getElementById("folder-view-title");
    const deleteFolderBtn = document.getElementById("folder-view-delete");
    const addFilesBtn = document.getElementById("folder-view-add-files");
    const fileList = document.getElementById("folder-file-list");
    const fileInput = document.getElementById("file-input-folder");

    if (backBtn) backBtn.addEventListener("click", function () { router.go("#/"); });

    function loadFolder() {
      API.folders()
        .then((folders) => {
          const folder = folders.find((f) => f.id === folderId);
          if (!folder) {
            router.go("#/");
            return;
          }
          currentFolderName = folder.name;
          if (titleEl) titleEl.textContent = folder.name;
        })
        .catch(() => {});
    }

    function loadFiles() {
      if (!fileList) return;
      API.folderFiles(folderId)
        .then((files) => {
          fileList.innerHTML = files
            .map((file) => {
              const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.filename);
              const url = `${API.base}/download/${file.id}`;
              return `
                <div class="file-item" data-file-id="${file.id}" data-file-name="${escapeAttr(file.filename)}">
                  <div class="file-actions">
                    <button class="icon-btn rename-file-btn" title="Rename"><i class="ph ph-pencil"></i></button>
                    <button class="icon-btn delete-btn delete-file-btn" title="Delete"><i class="ph ph-trash"></i></button>
                  </div>
                  <div class="file-preview-wrap">
                    ${isImage ? `<img src="${url}" class="file-preview-img" alt="">` : `<div class="file-preview-icon"><i class="ph ph-file"></i></div>`}
                  </div>
                  <span class="file-name-text" title="${escapeAttr(file.filename)}">${escapeHtml(file.filename)}</span>
                </div>`;
            })
            .join("");

          fileList.querySelectorAll(".file-item").forEach((item) => {
            const fileId = parseInt(item.dataset.fileId, 10);
            const fileName = item.dataset.fileName || "";
            const previewWrap = item.querySelector(".file-preview-wrap");
            const isImage = item.querySelector(".file-preview-img");
            const url = `${API.base}/download/${fileId}`;
            if (previewWrap) {
              previewWrap.onclick = () => (isImage ? openLightbox(url, fileName) : window.open(url));
            }
            item.querySelector(".rename-file-btn")?.addEventListener("click", (e) => {
              e.stopPropagation();
              renameFile(fileId, fileName);
            });
            item.querySelector(".delete-file-btn")?.addEventListener("click", (e) => {
              e.stopPropagation();
              deleteFile(fileId);
            });
          });
        })
        .catch((err) => {
          fileList.innerHTML = `<p class="error-msg">${escapeHtml(err.message)}</p>`;
        });
    }

    function renameFile(fileId, oldName) {
      const newName = prompt("Enter new filename:", oldName);
      if (newName == null || newName.trim() === "" || newName === oldName) return;
      API.renameFile(fileId, newName.trim())
        .then(() => loadFiles())
        .catch((err) => alert(err.message));
    }

    function deleteFile(fileId) {
      if (!confirm("Delete this file?")) return;
      API.deleteFile(fileId)
        .then(() => loadFiles())
        .catch((err) => alert(err.message));
    }

    loadFolder();
    loadFiles();

    if (titleEl) {
      titleEl.onclick = function () {
        const newName = prompt("Rename folder:", currentFolderName);
        if (newName == null || newName.trim() === "" || newName === currentFolderName) return;
        API.renameFolder(folderId, newName.trim())
          .then(() => {
            currentFolderName = newName.trim();
            titleEl.textContent = currentFolderName;
            renderDashboard();
          })
          .catch((err) => alert(err.message));
      };
    }

    if (deleteFolderBtn) {
      deleteFolderBtn.onclick = function () {
        if (!confirm(`Delete folder "${currentFolderName}" and all its files?`)) return;
        API.deleteFolder(folderId)
          .then(() => router.go("#/"))
          .catch((err) => alert(err.message));
      };
    }

    if (addFilesBtn && fileInput) {
      addFilesBtn.onclick = () => fileInput.click();
      fileInput.onchange = function () {
        const files = Array.from(this.files || []);
        if (files.length === 0) return;
        API.upload(currentFolderName, files)
          .then(() => {
            fileInput.value = "";
            loadFiles();
            renderDashboard();
          })
          .catch((err) => alert(err.message));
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

  window.openLightbox = function (src, cap) {
    const lb = document.getElementById("lightbox");
    const img = document.getElementById("lightbox-img");
    const caption = document.getElementById("lightbox-caption");
    if (img) img.src = src;
    if (caption) caption.textContent = cap || "";
    if (lb) {
      lb.style.display = "flex";
      document.body.classList.add("modal-open");
    }
  };
})();

function closeLightbox() {
  const lb = document.getElementById("lightbox");
  if (lb) lb.style.display = "none";
  document.body.classList.remove("modal-open");
}
