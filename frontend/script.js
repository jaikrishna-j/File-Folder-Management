let selectedFiles = [];
let currentFolderId = null;
const API_BASE = "http://127.0.0.1:5000";

window.onload = () => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
    fetchFolders();
};

// --- Theme Management ---
function toggleTheme() {
    const theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    updateThemeIcon(theme);
}

function updateThemeIcon(theme) {
    const icon = document.querySelector('#themeToggle i');
    if (icon) {
        icon.className = theme === 'dark' ? 'ph-bold ph-moon' : 'ph-bold ph-sun';
    }
}

// --- Folder Operations ---
async function fetchFolders() {
    try {
        const response = await fetch(`${API_BASE}/folders`);
        const folders = await response.json();
        const grid = document.getElementById('folderGrid');
        
        grid.innerHTML = folders.map(f => `
            <div class="folder-card" onclick="openFolder(${f.id}, '${f.name.replace(/'/g, "\\'")}')">
                <i class="ph-fill ph-folder" style="font-size: 3.5rem; color: var(--folder-icon);"></i>
                <p style="font-weight:700; margin-top:10px;">${f.name}</p>
            </div>
        `).join('');
    } catch (err) {
        console.error("Failed to fetch folders:", err);
    }
}

async function renameCurrentFolder() {
    const titleEl = document.getElementById('openedFolderName');
    const oldName = titleEl.innerText;
    const newName = prompt("Enter new folder name:", oldName);
    if (!newName || newName === oldName) return;

    try {
        const res = await fetch(`${API_BASE}/folders/${currentFolderId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newName })
        });
        if (res.ok) {
            titleEl.innerText = newName;
            fetchFolders();
        }
    } catch (err) { alert("Rename failed."); }
}

// --- File Operations ---
async function renameFile(event, fileId, oldName) {
    event.stopPropagation();
    const newName = prompt("Enter new filename:", oldName);
    if (!newName || newName === oldName) return;

    try {
        const res = await fetch(`${API_BASE}/files/${fileId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filename: newName })
        });
        if (res.ok) {
            openFolder(currentFolderId, document.getElementById('openedFolderName').innerText);
        }
    } catch (err) { alert("File rename failed."); }
}

// --- Delete File Function ---
async function deleteFile(event, fileId) {
    event.stopPropagation(); // Prevents opening the file
    if (!confirm("Are you sure you want to delete this file?")) return;

    try {
        const res = await fetch(`${API_BASE}/files/${fileId}`, { 
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' }
        });

        if (res.ok) {
            // Re-render the current folder files
            const folderName = document.getElementById('openedFolderName').innerText;
            openFolder(currentFolderId, folderName);
        } else {
            const errorData = await res.json();
            console.error("Server Error:", errorData);
            alert("Delete failed: " + (errorData.error || "Unknown error"));
        }
    } catch (err) { 
        console.error("Network Error:", err); 
        alert("Delete failed. Check server connection.");
    }
}

async function openFolder(id, name) {
    currentFolderId = id;
    try {
        const response = await fetch(`${API_BASE}/folders/${id}/files`);
        const files = await response.json();
        
        document.getElementById('folderGrid').style.display = 'none';
        document.getElementById('actionBar').style.display = 'none';
        document.getElementById('fileView').style.display = 'block';
        document.getElementById('openedFolderName').innerText = name;
        
        const list = document.getElementById('fileList');
        list.innerHTML = files.map(file => {
            const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.filename);
            const url = `${API_BASE}/download/${file.id}`;
            const cleanFileName = file.filename.replace(/'/g, "\\'");

            return `
                <div class="file-item">
                    <div class="file-actions">
                        <button class="icon-btn" onclick="renameFile(event, ${file.id}, '${cleanFileName}')" title="Rename">
                            <i class="ph ph-pencil"></i>
                        </button>
                        <button class="icon-btn delete-btn" onclick="deleteFile(event, ${file.id})" title="Delete">
                            <i class="ph ph-trash"></i>
                        </button>
                    </div>
                    <div onclick="${isImage ? `openLightbox('${url}', '${cleanFileName}')` : `window.open('${url}')`}">
                        ${isImage ? 
                            `<img src="${url}" class="file-preview-img" alt="${file.filename}">` : 
                            `<div class="file-preview-icon"><i class="ph ph-file"></i></div>`
                        }
                    </div>
                    <span class="file-name-text" title="${file.filename}">${file.filename}</span>
                </div>
            `;
        }).join('');
    } catch (err) { console.error("Error opening folder:", err); }
}

// --- Upload Logic ---
function triggerFileInput() {
    const name = document.getElementById('folderName').value.trim();
    if (!name && !currentFolderId) return alert("Please enter a folder name first.");
    document.getElementById('fileInput').click();
}

function handleFileSelect() {
    selectedFiles = document.getElementById('fileInput').files;
    if (selectedFiles.length > 0) {
        const targetName = currentFolderId ? 
            document.getElementById('openedFolderName').innerText : 
            document.getElementById('folderName').value;
            
        document.getElementById('fileCountText').innerText = `Upload ${selectedFiles.length} file(s) to "${targetName}"?`;
        document.getElementById('uploadModal').style.display = 'flex';
        document.body.classList.add('modal-open');
    }
}

async function saveFolder() {
    const folderName = currentFolderId ? 
        document.getElementById('openedFolderName').innerText : 
        document.getElementById('folderName').value;

    const formData = new FormData();
    formData.append('folder_name', folderName);
    for (let f of selectedFiles) formData.append('files', f);

    try {
        const response = await fetch(`${API_BASE}/upload`, { method: 'POST', body: formData });
        if (response.ok) {
            closeModal();
            document.getElementById('folderName').value = '';
            if (currentFolderId) {
                openFolder(currentFolderId, folderName);
            } else {
                fetchFolders();
            }
        }
    } catch (error) { alert("Upload failed."); }
}

async function deleteCurrentFolder() {
    if (!currentFolderId) return;
    
    const folderName = document.getElementById('openedFolderName').innerText;
    if (!confirm(`Are you sure you want to delete the folder "${folderName}"? This will delete all files inside it.`)) return;

    try {
        const res = await fetch(`${API_BASE}/folders/${currentFolderId}`, {
            method: 'DELETE'
        });

        if (res.ok) {
            showFolderGrid(); // Go back to the main view
            fetchFolders();   // Refresh the list
        } else {
            alert("Failed to delete folder.");
        }
    } catch (err) {
        console.error("Error deleting folder:", err);
    }
}

// Locate the 'folder-title-area' inside your openFolder function and update its HTML:
document.getElementById('folderTitleArea').innerHTML = `
    <button class="back-btn" onclick="showFolderGrid()">
        <i class="ph ph-arrow-left"></i> Back
    </button>
    <h2 id="openedFolderName" onclick="renameCurrentFolder()" style="cursor:pointer">${name}</h2>
    <button class="icon-btn delete-btn" onclick="deleteCurrentFolder()" title="Delete Entire Folder" style="margin-left: 10px;">
        <i class="ph ph-trash"></i>
    </button>
`;

function triggerAddFilesToFolder() {
    document.getElementById('fileInput').click();
}

// --- UI Helpers ---
function showFolderGrid() {
    currentFolderId = null;
    document.getElementById('folderGrid').style.display = 'grid';
    document.getElementById('actionBar').style.display = 'block';
    document.getElementById('fileView').style.display = 'none';
}

function searchFolders() {
    const q = document.getElementById('searchFolder').value.toLowerCase();
    document.querySelectorAll('.folder-card').forEach(card => {
        const name = card.querySelector('p').innerText.toLowerCase();
        card.style.display = name.includes(q) ? 'block' : 'none';
    });
}

function closeModal() { 
    document.getElementById('uploadModal').style.display = 'none'; 
    document.body.classList.remove('modal-open');
}

function openLightbox(src, cap) { 
    document.getElementById('lightboxImg').src = src; 
    document.getElementById('lightboxCaption').innerText = cap;
    document.getElementById('lightbox').style.display = 'flex'; 
    document.body.classList.add('modal-open');
}

function closeLightbox() { 
    document.getElementById('lightbox').style.display = 'none'; 
    document.body.classList.remove('modal-open');
}