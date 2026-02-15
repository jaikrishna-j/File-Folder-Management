# Nexus File-Folder Management

File and folder management with AI writing assistant: grammar check, formatting, and one-click creation of PDF + Document from passages.

## Project structure

```
File-Folder-Management/
├── backend/
│   ├── main.py              # Flask app, routes, DB models
│   ├── config.py            # Env vars (OPENROUTER_API_KEY)
│   ├── requirements.txt
│   ├── .env.example         # Copy to .env and add your API key
│   ├── services/
│   │   └── ai_service.py    # OpenRouter: analyze, suggest names
│   └── utils/
│       └── pdf_doc.py       # PDF/DOCX generation from text
├── frontend/
│   ├── index.html           # Single-page app shell
│   ├── style.css            # Global + page styles
│   ├── js/
│   │   ├── config.js        # API base URL
│   │   ├── api.js           # All backend API calls
│   │   ├── app.js           # Hash routing (#/, #/folder/1, #/ai)
│   │   └── pages/
│   │       ├── dashboard.js # Folder grid, search, upload
│   │       ├── folderView.js# File list, rename/delete folder & files
│   │       └── aiChat.js    # AI analyze, name choice, create folder
│   └── (legacy: script.js kept for reference; app uses js/*.js)
└── README.md
```

## Backend setup

1. **Create virtual environment (recommended)**

   ```bash
   cd backend
   python -m venv .venv
   .venv\Scripts\activate   # Windows
   # source .venv/bin/activate   # macOS/Linux
   ```

2. **Install dependencies**

   ```bash
   pip install -r requirements.txt
   ```

3. **Environment (API key)**

   - Copy `backend/.env.example` to `backend/.env`.
   - In `backend/.env` set your OpenRouter API key:
     - `OPENROUTER_API_KEY=your_key_here`
   - Do not commit `.env` (it is in `.gitignore`).

4. **Run the server**

   From the `backend` directory:

   ```bash
   python main.py
   ```

   Server runs at `http://127.0.0.1:5000`.

## Frontend

- Open `frontend/index.html` in a browser, or serve the `frontend` folder with any static server (e.g. Live Server).
- Ensure `frontend/js/config.js` has `API_BASE: "http://127.0.0.1:5000"` (or your backend URL).

## Features

- **Dashboard:** Folder grid, search, “Add Data” (folder name + upload files).
- **Folder view:** Open folder → list files, download, rename/delete files, rename/delete folder, add more files.
- **AI Assistant:** Paste passage → Analyze (grammar + plagiarism note + formatted text) → suggested folder and file names → choose “Use AI names” or “Set names myself” → Create folder with PDF and DOCX stored in DB.

## API (summary)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/folders` | List folders |
| GET | `/folders/<id>/files` | List files in folder |
| POST | `/upload` | Upload files (form: folder_name, files) |
| GET | `/download/<file_id>` | Download file |
| PUT | `/folders/<id>` | Rename folder (body: `{ "name": "..." }`) |
| DELETE | `/folders/<id>` | Delete folder and its files |
| PUT | `/files/<id>` | Rename file (body: `{ "filename": "..." }`) |
| DELETE | `/files/<id>` | Delete file |
| POST | `/ai/analyze` | Analyze passage (body: `{ "passage": "..." }`) |
| POST | `/ai/suggest-folder-name` | Suggest folder name (body: `{ "passage": "..." }`) |
| POST | `/ai/create-from-passage` | Create folder + PDF + DOCX (body: `{ "passage", "folder_name?", "file_name?" }`) |
