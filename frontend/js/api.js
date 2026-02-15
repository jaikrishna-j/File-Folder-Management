/** Backend API calls for file-folder management and AI. */
const API = {
  base: typeof CONFIG !== "undefined" ? CONFIG.API_BASE : "http://127.0.0.1:5000",

  async folders() {
    const r = await fetch(`${this.base}/folders`);
    if (!r.ok) throw new Error("Failed to fetch folders");
    return r.json();
  },

  async folderFiles(folderId) {
    const r = await fetch(`${this.base}/folders/${folderId}/files`);
    if (!r.ok) throw new Error("Failed to fetch files");
    return r.json();
  },

  async upload(folderName, files) {
    const form = new FormData();
    form.append("folder_name", folderName);
    for (const f of files) form.append("files", f);
    const r = await fetch(`${this.base}/upload`, { method: "POST", body: form });
    if (!r.ok) throw new Error("Upload failed");
    return r.json();
  },

  async downloadUrl(fileId) {
    return `${this.base}/download/${fileId}`;
  },

  async renameFolder(folderId, name) {
    const r = await fetch(`${this.base}/folders/${folderId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!r.ok) throw new Error("Rename failed");
    return r.json();
  },

  async deleteFolder(folderId) {
    const r = await fetch(`${this.base}/folders/${folderId}`, { method: "DELETE" });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.error || "Delete failed");
    }
    return r.json();
  },

  async renameFile(fileId, filename) {
    const r = await fetch(`${this.base}/files/${fileId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename }),
    });
    if (!r.ok) throw new Error("Rename failed");
    return r.json();
  },

  async deleteFile(fileId) {
    const r = await fetch(`${this.base}/files/${fileId}`, { method: "DELETE" });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.error || "Delete failed");
    }
    return r.json();
  },

  async aiAnalyze(passage) {
    const r = await fetch(`${this.base}/ai/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passage }),
    });
    if (!r.ok) throw new Error("Analysis failed");
    return r.json();
  },

  async aiSuggestFolderName(passage) {
    const r = await fetch(`${this.base}/ai/suggest-folder-name`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passage }),
    });
    if (!r.ok) throw new Error("Suggestion failed");
    return r.json();
  },

  async aiCreateFromPassage(passage, opts = {}) {
    const { folderId, folderName = "", fileName = "" } = opts;
    const r = await fetch(`${this.base}/ai/create-from-passage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        passage,
        folder_id: folderId != null ? folderId : undefined,
        folder_name: folderName || undefined,
        file_name: fileName || undefined,
      }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.error || "Create failed");
    }
    return r.json();
  },
};
