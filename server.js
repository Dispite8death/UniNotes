import express from 'express';
import sqlite3 from 'sqlite3';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import cors from 'cors';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const dir = './uploads';
        if (!fs.existsSync(dir)) fs.mkdirSync(dir);
        cb(null, dir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('.'));
app.use('/uploads', express.static('uploads'));

const db = new sqlite3.Database('./database.sqlite');

db.serialize(() => {
    // Предметы - только название и преподаватель
    db.run(`CREATE TABLE IF NOT EXISTS subjects (
                                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                    name TEXT,
                                                    teacher TEXT
            )`);

    // Расписание - вся информация о парах
    db.run(`CREATE TABLE IF NOT EXISTS schedule (
                                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                    subject_id INTEGER,
                                                    day_of_week INTEGER,
                                                    bell_number INTEGER,
                                                    week_type TEXT,
                                                    subgroup TEXT,
                                                    room TEXT,
                                                    lesson_type TEXT,
                                                    FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE
        )`);

    db.run(`CREATE TABLE IF NOT EXISTS notes (
                                                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                 subject_id INTEGER,
                                                 date TEXT,
                                                 content TEXT,
                                                 FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE
        )`);

    db.run(`CREATE TABLE IF NOT EXISTS homework (
                                                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                                                    subject_id INTEGER,
                                                    task TEXT,
                                                    due_date TEXT,
                                                    completed INTEGER DEFAULT 0,
                                                    created_at TEXT,
                                                    FOREIGN KEY(subject_id) REFERENCES subjects(id) ON DELETE CASCADE
        )`);

    db.run(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT
    )`);

    // Тестовые данные
    db.get("SELECT count(*) as count FROM subjects", (err, row) => {
        if (row.count === 0) {
            console.log("✅ Предметы добавлены");
        }
    });

    db.get("SELECT count(*) as count FROM schedule", (err, row) => {
        if (row.count === 0) {

        }
    });

    db.get("SELECT count(*) as count FROM settings", (err, row) => {
        if (row.count === 0) {
            db.run("INSERT INTO settings (key, value) VALUES ('subgroup', '1')");
        }
    });
});

// --- API ---

app.get('/api/settings/subgroup', (req, res) => {
    db.get("SELECT value FROM settings WHERE key = 'subgroup'", (err, row) => {
        res.json({ subgroup: row?.value || '1' });
    });
});

app.post('/api/settings/subgroup', (req, res) => {
    const { subgroup } = req.body;
    db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('subgroup', ?)", [subgroup], (err) => {
        res.json({ success: true });
    });
});

app.get('/api/schedule/today', (req, res) => {
    const day = new Date().getDay();
    const subgroup = req.query.subgroup || '1';

    db.all(`SELECT s.*, sub.name as subject_name, sub.teacher as teacher_name
            FROM schedule s
                     JOIN subjects sub ON s.subject_id = sub.id
            WHERE s.day_of_week = ? AND (s.subgroup = 'all' OR s.subgroup = ?)
            ORDER BY s.bell_number`,
        [day, subgroup],
        (err, rows) => {
            res.json(rows || []);
        }
    );
});

app.get('/api/homework/upcoming', (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    db.all(`SELECT h.*, s.name as subject_name, s.teacher
            FROM homework h
                     JOIN subjects s ON h.subject_id = s.id
            WHERE h.due_date >= ?
            ORDER BY h.completed ASC, h.due_date ASC
                LIMIT 10`,
        [today],
        (err, rows) => {
            res.json(rows || []);
        }
    );
});

app.put('/api/homework/:id', (req, res) => {
    const { id } = req.params;
    const { completed } = req.body;
    db.run("UPDATE homework SET completed = ? WHERE id = ?", [completed ? 1 : 0, id], (err) => {
        res.json({ success: true });
    });
});

app.get('/api/subjects', (req, res) => {
    db.all("SELECT * FROM subjects ORDER BY name", (err, rows) => {
        res.json(rows || []);
    });
});

app.post('/api/subjects', (req, res) => {
    const { name, teacher } = req.body;
    db.run("INSERT INTO subjects (name, teacher) VALUES (?, ?)",
        [name, teacher],
        function(err) {
            if (err) return res.status(400).json({ error: err.message });
            res.json({ id: this.lastID, name, teacher });
        }
    );
});

app.put('/api/subjects/:id', (req, res) => {
    const { id } = req.params;
    const { name, teacher } = req.body;
    db.run("UPDATE subjects SET name = ?, teacher = ? WHERE id = ?",
        [name, teacher, id],
        function(err) {
            if (err) return res.status(400).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

app.delete('/api/subjects/:id', (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM notes WHERE subject_id = ?", [id]);
    db.run("DELETE FROM homework WHERE subject_id = ?", [id]);
    db.run("DELETE FROM schedule WHERE subject_id = ?", [id]);
    db.run("DELETE FROM subjects WHERE id = ?", [id], function(err) {
        if (err) return res.status(400).json({ error: err.message });
        res.json({ success: true });
    });
});

app.get('/api/notes/:subjectId/:date', (req, res) => {
    const { subjectId, date } = req.params;
    db.get("SELECT * FROM notes WHERE subject_id = ? AND date = ?",
        [subjectId, date],
        (err, row) => {
            res.json(row || { content: '' });
        }
    );
});

app.post('/api/notes', (req, res) => {
    const { subjectId, date, content } = req.body;
    db.run(`INSERT INTO notes (subject_id, date, content) 
            VALUES (?, ?, ?)
            ON CONFLICT(subject_id, date) 
            DO UPDATE SET content = excluded.content`,
        [subjectId, date, content],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        }
    );
});

app.post('/api/upload', upload.single('image'), (req, res) => {
    if (!req.file) return res.status(400).send('Нет файла');
    res.json({ path: `/uploads/${req.file.filename}` });
});

app.listen(PORT, () => {
    console.log(`✅ Сервер запущен: http://localhost:${PORT}`);
});