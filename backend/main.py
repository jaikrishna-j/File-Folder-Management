from flask import Flask, request, jsonify, send_file
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import mimetypes
import io
import os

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
    folder.name = request.json.get('name')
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



if __name__ == '__main__':
    app.run(debug=True, port=5000)