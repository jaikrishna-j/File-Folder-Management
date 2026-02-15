from flask import Flask, request, jsonify, send_file
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import mimetypes
import io
import os

# Load .env before other local imports
import config  # noqa: F401

from services.ai_service import analyze_passage, suggest_folder_name, suggest_short_filename
from utils.pdf_doc import text_to_pdf_bytes, text_to_docx_bytes

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}}, methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"])

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///storage.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

class Folder(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False, unique=True)
    files = db.relationship('File', backref='folder', cascade="all, delete-orphan", lazy=True)

class File(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(150), nullable=False)
    data = db.Column(db.LargeBinary, nullable=False) # Stored in DB
    folder_id = db.Column(db.Integer, db.ForeignKey('folder.id'))

with app.app_context():
    db.create_all()


@app.route('/upload', methods=['POST'])
def upload():
    folder_name = request.form.get('folder_name')
    files = request.files.getlist('files')
    folder = Folder.query.filter_by(name=folder_name).first()
    if not folder:
        folder = Folder(name=folder_name)
        db.session.add(folder)
        db.session.commit()
    for file in files:
        new_file = File(filename=file.filename, data=file.read(), folder_id=folder.id)
        db.session.add(new_file)
    db.session.commit()
    return jsonify({"message": "Upload successful"}), 201

@app.route('/folders', methods=['GET'])
def get_folders():
    folders = Folder.query.all()
    return jsonify([{"id": f.id, "name": f.name} for f in folders])

@app.route('/folders/<int:folder_id>/files', methods=['GET'])
def get_files(folder_id):
    files = File.query.filter_by(folder_id=folder_id).all()
    return jsonify([{"id": f.id, "filename": f.filename} for f in files])

@app.route('/download/<int:file_id>', methods=['GET'])
def download_file(file_id):
    file_record = File.query.get_or_404(file_id)
    mime_type, _ = mimetypes.guess_type(file_record.filename)
    return send_file(
        io.BytesIO(file_record.data), 
        mimetype=mime_type or 'application/octet-stream', 
        as_attachment=False, 
        download_name=file_record.filename
    )

@app.route('/folders/<int:folder_id>', methods=['PUT'])
def rename_folder(folder_id):
    folder = Folder.query.get_or_404(folder_id)
    new_name = (request.json.get('name') or '').strip()
    if not new_name:
        return jsonify({"error": "Folder name is required"}), 400
    existing = Folder.query.filter_by(name=new_name).first()
    if existing and existing.id != folder_id:
        return jsonify({"error": "A folder with this name already exists"}), 400
    folder.name = new_name
    db.session.commit()
    return jsonify({"message": "Folder renamed"})

@app.route('/files/<int:file_id>', methods=['PUT'])
def rename_file(file_id):
    file_record = File.query.get_or_404(file_id)
    file_record.filename = request.json.get('filename')
    db.session.commit()
    return jsonify({"message": "File renamed"})


@app.route('/files/<int:file_id>', methods=['DELETE'])
def delete_file(file_id):
    try:
        file_record = File.query.get(file_id)
        if file_record:
            db.session.delete(file_record)
            db.session.commit()
            return jsonify({"message": "File deleted from database"}), 200
        else:
            return jsonify({"error": "File not found"}), 404
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


@app.route('/folders/<int:folder_id>', methods=['DELETE'])
def delete_folder(folder_id):
    try:
        folder = Folder.query.get(folder_id)
        if not folder:
            return jsonify({"error": "Folder not found"}), 404
        db.session.delete(folder)
        db.session.commit()
        return jsonify({"message": "Folder deleted"}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500


# ----- AI endpoints -----

@app.route('/ai/analyze', methods=['POST'])
def ai_analyze():
    data = request.get_json() or {}
    passage = (data.get("passage") or "").strip()
    if not passage:
        return jsonify({"error": "passage is required"}), 400
    result = analyze_passage(passage)
    return jsonify(result)


@app.route('/ai/suggest-folder-name', methods=['POST'])
def ai_suggest_folder_name():
    data = request.get_json() or {}
    passage = (data.get("passage") or "").strip()
    name = suggest_folder_name(passage)
    return jsonify({"suggested_folder_name": name})


def _unique_folder_name(base: str) -> str:
    name = base.strip() or "New Folder"
    candidate = name
    n = 1
    while Folder.query.filter_by(name=candidate).first():
        n += 1
        candidate = f"{name} ({n})"
    return candidate


@app.route('/ai/create-from-passage', methods=['POST'])
def ai_create_from_passage():
    """Add PDF + DOCX to folder. Option A: add to existing folder (folder_id). Option B: create new folder (folder_name). File name: file_name or AI suggested."""
    data = request.get_json() or {}
    passage = (data.get("passage") or "").strip()
    if not passage:
        return jsonify({"error": "passage is required"}), 400

    analysis = analyze_passage(passage)
    formatted_text = analysis.get("formatted_text", passage)
    suggested_folder = suggest_folder_name(passage)
    suggested_file = analysis.get("suggested_file_name", suggest_short_filename(passage))

    folder_id = data.get("folder_id")
    folder_name_override = (data.get("folder_name") or "").strip()
    file_name_override = (data.get("file_name") or "").strip()

    base_file_name = (file_name_override or suggested_file).strip() or "document"
    base_file_name = "".join(c for c in base_file_name if c.isalnum() or c in " -_")[:60].strip() or "document"

    pdf_bytes = text_to_pdf_bytes(formatted_text, title=base_file_name)
    docx_bytes = text_to_docx_bytes(formatted_text, title=base_file_name)
    pdf_filename = f"{base_file_name}.pdf"
    doc_filename = f"{base_file_name}.docx"

    if folder_id is not None:
        folder = Folder.query.get(folder_id)
        if not folder:
            return jsonify({"error": "Folder not found"}), 404
    else:
        folder_name = _unique_folder_name(folder_name_override or suggested_folder)
        folder = Folder(name=folder_name)
        db.session.add(folder)
        db.session.commit()

    db.session.add(File(filename=pdf_filename, data=pdf_bytes, folder_id=folder.id))
    db.session.add(File(filename=doc_filename, data=docx_bytes, folder_id=folder.id))
    db.session.commit()

    return jsonify({
        "message": "Files added" if folder_id is not None else "Folder and files created",
        "folder_id": folder.id,
        "folder_name": folder.name,
        "files": [pdf_filename, doc_filename],
        "analysis": {
            "grammar_feedback": analysis.get("grammar_feedback"),
            "plagiarism_note": analysis.get("plagiarism_note"),
        },
    }), 201


if __name__ == '__main__':
    app.run(debug=True, port=5000)