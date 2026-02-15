/** AI Chat page: passage input, analyze, folder choice (new vs existing), name choice, create. */
(function () {
  const passageArea = document.getElementById("ai-passage");
  const analyzeBtn = document.getElementById("ai-analyze-btn");
  const resultBox = document.getElementById("ai-result-box");
  const grammarEl = document.getElementById("ai-grammar");
  const plagiarismEl = document.getElementById("ai-plagiarism");
  const formattedEl = document.getElementById("ai-formatted");
  const suggestedFolderEl = document.getElementById("ai-suggested-folder");
  const suggestedFileEl = document.getElementById("ai-suggested-file");
  const createFolderRadio = document.getElementById("ai-create-folder");
  const addToExistingRadio = document.getElementById("ai-add-to-existing");
  const existingFolderSection = document.getElementById("ai-existing-folder-section");
  const existingFolderSelect = document.getElementById("ai-existing-folder-select");
  const useAiNameRadio = document.getElementById("ai-use-ai-name");
  const useOwnNameRadio = document.getElementById("ai-use-own-name");
  const customNameSection = document.getElementById("ai-custom-name-section");
  const customFolderInput = document.getElementById("ai-custom-folder-name");
  const customFileInput = document.getElementById("ai-custom-file-name");
  const createBtn = document.getElementById("ai-create-btn");
  const createStatus = document.getElementById("ai-create-status");

  function escapeHtml(s) {
    const div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function showResult(analysis) {
    if (grammarEl) grammarEl.textContent = analysis.grammar_feedback || "";
    if (plagiarismEl) plagiarismEl.textContent = analysis.plagiarism_note || "";
    if (formattedEl) formattedEl.value = analysis.formatted_text || "";
    if (suggestedFileEl) suggestedFileEl.textContent = analysis.suggested_file_name || "—";
    if (suggestedFolderEl && analysis.suggested_folder_name) suggestedFolderEl.textContent = analysis.suggested_folder_name;
    if (resultBox) resultBox.classList.add("result-visible");
  }

  function toggleFolderChoice() {
    const addToExisting = addToExistingRadio && addToExistingRadio.checked;
    if (existingFolderSection) existingFolderSection.classList.toggle("hidden", !addToExisting);
    if (customNameSection) {
      const showCustom = useOwnNameRadio && useOwnNameRadio.checked;
      customNameSection.classList.toggle("hidden", !showCustom);
      if (customFolderInput) customFolderInput.style.display = addToExisting ? "none" : "";
    }
    if (addToExisting) populateFolderSelect();
  }

  async function populateFolderSelect() {
    if (!existingFolderSelect) return;
    try {
      const folders = await API.folders();
      existingFolderSelect.innerHTML = '<option value="">— Choose folder —</option>' +
        folders.map(f => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join("");
    } catch (err) {
      existingFolderSelect.innerHTML = '<option value="">Failed to load folders</option>';
    }
  }

  if (analyzeBtn && passageArea) {
    analyzeBtn.addEventListener("click", function () {
      const passage = passageArea.value.trim();
      if (!passage) {
        alert("Enter some text to analyze.");
        return;
      }
      analyzeBtn.disabled = true;
      analyzeBtn.textContent = "Analyzing…";
      API.aiAnalyze(passage)
        .then((data) => {
          showResult(data);
        })
        .catch((err) => alert(err.message))
        .finally(() => {
          analyzeBtn.disabled = false;
          analyzeBtn.textContent = "Analyze (Grammar & Plagiarism)";
        });
    });
  }

  if (createFolderRadio) createFolderRadio.addEventListener("change", toggleFolderChoice);
  if (addToExistingRadio) addToExistingRadio.addEventListener("change", toggleFolderChoice);
  if (useAiNameRadio) useAiNameRadio.addEventListener("change", () => { if (customNameSection) customNameSection.classList.add("hidden"); });
  if (useOwnNameRadio) useOwnNameRadio.addEventListener("change", () => { if (customNameSection) customNameSection.classList.remove("hidden"); toggleFolderChoice(); });

  if (createBtn) {
    createBtn.addEventListener("click", function () {
      const passage = (formattedEl && formattedEl.value) ? formattedEl.value.trim() : (passageArea && passageArea.value.trim());
      if (!passage) {
        alert("No content to save. Analyze first or paste text.");
        return;
      }
      const addToExisting = addToExistingRadio && addToExistingRadio.checked;
      const useOwn = useOwnNameRadio && useOwnNameRadio.checked;
      let folderId = null;
      let folderName = "";
      let fileName = useOwn && customFileInput ? customFileInput.value.trim() : "";
      if (addToExisting) {
        const val = existingFolderSelect ? existingFolderSelect.value : "";
        if (!val) {
          alert("Please select an existing folder.");
          return;
        }
        folderId = parseInt(val, 10);
      } else {
        folderName = useOwn && customFolderInput ? customFolderInput.value.trim() : "";
      }
      createBtn.disabled = true;
      if (createStatus) createStatus.textContent = addToExisting ? "Adding files to folder…" : "Creating folder and files…";
      API.aiCreateFromPassage(passage, { folderId, folderName, fileName })
        .then((res) => {
          if (createStatus) createStatus.textContent = `Saved to "${res.folder_name}" with ${(res.files || []).join(", ")}.`;
          setTimeout(() => {
            router.go("#/folder/" + res.folder_id);
            if (typeof window.renderDashboard === "function") window.renderDashboard();
            if (typeof window.renderFolderView === "function") window.renderFolderView(res.folder_id);
          }, 1200);
        })
        .catch((err) => {
          if (createStatus) createStatus.textContent = "";
          alert(err.message);
        })
        .finally(() => { createBtn.disabled = false; });
    });
  }

  window.renderAiChat = function () {
    if (resultBox) resultBox.classList.remove("result-visible");
    if (createStatus) createStatus.textContent = "";
    if (customNameSection) customNameSection.classList.add("hidden");
    if (existingFolderSection) existingFolderSection.classList.add("hidden");
    if (useAiNameRadio) useAiNameRadio.checked = true;
    if (createFolderRadio) createFolderRadio.checked = true;
    toggleFolderChoice();
  };
})();
