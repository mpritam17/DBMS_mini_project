from flask import Flask, request, jsonify
from flask_cors import CORS
import psycopg2
from psycopg2.extras import RealDictCursor
from datetime import datetime

app = Flask(__name__)
CORS(app)

# PostgreSQL connection settings
DB_CONFIG = {
    'host': '10.5.18.103',
    'dbname': '23CS30041',
    'user': '23CS30041',
    'password': '5123'
}

# ─────────────────────────── helpers ───────────────────────────

# Map lowercase PostgreSQL keys → original casing expected by the React frontend
_KEY_MAP = {
    'user_id': 'User_ID', 'name': 'Name', 'email': 'Email',
    'password': 'Password', 'role': 'Role',
    'cgpa': 'CGPA', 'skill_level': 'Skill_Level',
    'qualification': 'Qualification', 'department': 'Department',
    'course_id': 'Course_ID', 'title': 'Title',
    'uni_id': 'Uni_ID', 'university_name': 'University_Name',
    'enrollment_id': 'Enrollment_ID', 'student_id': 'Student_ID',
    'registration_date': 'Registration_Date',
    'marks': 'Marks', 'grade': 'Grade',
    'student_name': 'Student_Name', 'course_title': 'Course_Title',
    'content_id': 'Content_ID', 'type': 'Type', 'body': 'Body',
    'topic_id': 'Topic_ID', 'isbn': 'ISBN',
    'prog_id': 'Prog_ID', 'instructor_id': 'Instructor_ID',
    'enrollment_open': 'Enrollment_Open',
}

def _norm(row):
    """Normalize a single RealDictRow so keys match frontend expectations."""
    if row is None:
        return None
    return {_KEY_MAP.get(k, k): v for k, v in row.items()}

def _norm_list(rows):
    return [_norm(r) for r in rows]


def get_db():
    conn = psycopg2.connect(**DB_CONFIG)
    return conn


def dict_rows(cursor):
    return _norm_list(cursor.fetchall())

# ─────────────────────────── schema ────────────────────────────

def init_db():
    conn = get_db()
    cur = conn.cursor()

    # Create tables (PostgreSQL syntax)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS University (
        Uni_ID      SERIAL PRIMARY KEY,
        Name        TEXT NOT NULL
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS "User" (
        User_ID     SERIAL PRIMARY KEY,
        Name        TEXT NOT NULL,
        Email       TEXT NOT NULL UNIQUE,
        Password    TEXT NOT NULL,
        Role        TEXT NOT NULL CHECK(Role IN ('Admin','Analyst','Student','Instructor'))
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Student (
        User_ID     INTEGER PRIMARY KEY REFERENCES "User"(User_ID) ON DELETE CASCADE,
        CGPA        REAL DEFAULT 0.0,
        Skill_Level TEXT DEFAULT 'Beginner'
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Instructor (
        User_ID         INTEGER PRIMARY KEY REFERENCES "User"(User_ID) ON DELETE CASCADE,
        Qualification   TEXT DEFAULT '',
        Department      TEXT DEFAULT ''
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Course (
        Course_ID       SERIAL PRIMARY KEY,
        Title           TEXT NOT NULL,
        Uni_ID          INTEGER REFERENCES University(Uni_ID) ON DELETE SET NULL,
        Enrollment_Open BOOLEAN DEFAULT TRUE
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Enrollment (
        Enrollment_ID       SERIAL PRIMARY KEY,
        Student_ID          INTEGER NOT NULL,
        Course_ID           INTEGER NOT NULL,
        Marks               INTEGER DEFAULT 0,
        Grade               TEXT DEFAULT '',
        Registration_Date   TEXT NOT NULL,
        UNIQUE(Student_ID, Course_ID),
        FOREIGN KEY (Student_ID) REFERENCES Student(User_ID) ON DELETE CASCADE,
        FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID) ON DELETE CASCADE
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Program (
        Prog_ID     SERIAL PRIMARY KEY,
        Name        TEXT NOT NULL
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Course_Content (
        Content_ID  SERIAL PRIMARY KEY,
        Course_ID   INTEGER NOT NULL REFERENCES Course(Course_ID) ON DELETE CASCADE,
        Type        TEXT NOT NULL,
        Body        TEXT DEFAULT ''
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Topic (
        Topic_ID    SERIAL PRIMARY KEY,
        Name        TEXT NOT NULL
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Textbook (
        ISBN        TEXT PRIMARY KEY,
        Title       TEXT NOT NULL
    )
    """)

    # M:N junction tables
    cur.execute("""
    CREATE TABLE IF NOT EXISTS Teaches (
        Instructor_ID   INTEGER NOT NULL,
        Course_ID       INTEGER NOT NULL,
        PRIMARY KEY (Instructor_ID, Course_ID),
        FOREIGN KEY (Instructor_ID) REFERENCES Instructor(User_ID) ON DELETE CASCADE,
        FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID) ON DELETE CASCADE
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Course_Program (
        Course_ID   INTEGER NOT NULL,
        Prog_ID     INTEGER NOT NULL,
        PRIMARY KEY (Course_ID, Prog_ID),
        FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID) ON DELETE CASCADE,
        FOREIGN KEY (Prog_ID) REFERENCES Program(Prog_ID) ON DELETE CASCADE
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Course_Topic (
        Course_ID   INTEGER NOT NULL,
        Topic_ID    INTEGER NOT NULL,
        PRIMARY KEY (Course_ID, Topic_ID),
        FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID) ON DELETE CASCADE,
        FOREIGN KEY (Topic_ID) REFERENCES Topic(Topic_ID) ON DELETE CASCADE
    )
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS Course_Textbook (
        Course_ID   INTEGER NOT NULL,
        ISBN        TEXT NOT NULL,
        PRIMARY KEY (Course_ID, ISBN),
        FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID) ON DELETE CASCADE,
        FOREIGN KEY (ISBN) REFERENCES Textbook(ISBN) ON DELETE CASCADE
    )
    """)

    conn.commit()

    # Seed default admin if not exists
    cur.execute('SELECT * FROM "User" WHERE Email = %s', ('admin1',))
    existing = cur.fetchone()
    if not existing:
        cur.execute('INSERT INTO "User" (Name, Email, Password, Role) VALUES (%s, %s, %s, %s)',
                    ('Administrator', 'admin1', '5123', 'Admin'))
        conn.commit()

    # Migration: add Enrollment_Open column if missing
    cur.execute("""
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'course' AND column_name = 'enrollment_open'
    """)
    if not cur.fetchone():
        cur.execute("ALTER TABLE Course ADD COLUMN Enrollment_Open BOOLEAN DEFAULT TRUE")
        conn.commit()

    cur.close()
    conn.close()

# ─────────────────────────── AUTH ──────────────────────────────

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    email = data.get('email', '')
    password = data.get('password', '')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute('SELECT * FROM "User" WHERE Email = %s AND Password = %s', (email, password))
    user = cur.fetchone()
    cur.close()
    conn.close()
    if user:
        u = _norm(user)
        # Attach role-specific info
        conn2 = get_db()
        cur2 = conn2.cursor(cursor_factory=RealDictCursor)
        if u['Role'] == 'Student':
            cur2.execute("SELECT * FROM Student WHERE User_ID = %s", (u['User_ID'],))
            s = _norm(cur2.fetchone())
            if s:
                u['CGPA'] = s['CGPA']
                u['Skill_Level'] = s['Skill_Level']
        elif u['Role'] == 'Instructor':
            cur2.execute("SELECT * FROM Instructor WHERE User_ID = %s", (u['User_ID'],))
            i = _norm(cur2.fetchone())
            if i:
                u['Qualification'] = i['Qualification']
                u['Department'] = i['Department']
        cur2.close()
        conn2.close()
        return jsonify({'success': True, 'user': u})
    return jsonify({'success': False, 'message': 'Invalid credentials'}), 401


@app.route('/api/signup', methods=['POST'])
def signup():
    """Only students can self-register."""
    data = request.json
    name = data.get('name', '')
    email = data.get('email', '')
    password = data.get('password', '')
    skill_level = data.get('skill_level', 'Beginner')

    if not name or not email or not password:
        return jsonify({'success': False, 'message': 'All fields required'}), 400

    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute('SELECT * FROM "User" WHERE Email = %s', (email,))
    existing = cur.fetchone()
    if existing:
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Email already exists'}), 400

    try:
        cur.execute('INSERT INTO "User" (Name, Email, Password, Role) VALUES (%s, %s, %s, %s) RETURNING User_ID',
                    (name, email, password, 'Student'))
        user_id = _norm(cur.fetchone())['User_ID']
        cur.execute("INSERT INTO Student (User_ID, CGPA, Skill_Level) VALUES (%s, 0.0, %s)",
                    (user_id, skill_level))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True, 'message': 'Student registered successfully'})
    except Exception as e:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': str(e)}), 500

# ─────────────────────────── USERS (Admin) ─────────────────────

@app.route('/api/users', methods=['GET'])
def get_users():
    role = request.args.get('role')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    if role:
        cur.execute('SELECT * FROM "User" WHERE Role = %s', (role,))
    else:
        cur.execute('SELECT * FROM "User"')
    users = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(users)


@app.route('/api/users', methods=['POST'])
def create_user():
    """Admin creates instructors / analysts / students."""
    data = request.json
    name = data.get('name', '')
    email = data.get('email', '')
    password = data.get('password', '')
    role = data.get('role', 'Student')

    if role not in ('Instructor', 'Analyst', 'Student'):
        return jsonify({'success': False, 'message': 'Invalid role'}), 400

    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute('SELECT * FROM "User" WHERE Email = %s', (email,))
    existing = cur.fetchone()
    if existing:
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Email already exists'}), 400

    try:
        cur.execute('INSERT INTO "User" (Name, Email, Password, Role) VALUES (%s, %s, %s, %s) RETURNING User_ID',
                    (name, email, password, role))
        user_id = _norm(cur.fetchone())['User_ID']

        if role == 'Student':
            cur.execute("INSERT INTO Student (User_ID, CGPA, Skill_Level) VALUES (%s, 0.0, 'Beginner')",
                        (user_id,))
        elif role == 'Instructor':
            qualification = data.get('qualification', '')
            department = data.get('department', '')
            cur.execute("INSERT INTO Instructor (User_ID, Qualification, Department) VALUES (%s, %s, %s)",
                        (user_id, qualification, department))

        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True, 'user_id': user_id})
    except Exception as e:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    conn = get_db()
    cur = conn.cursor()
    cur.execute('DELETE FROM "User" WHERE User_ID = %s', (user_id,))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── UNIVERSITIES ──────────────────────

@app.route('/api/universities', methods=['GET'])
def get_universities():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT * FROM University")
    unis = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(unis)


@app.route('/api/universities', methods=['POST'])
def create_university():
    data = request.json
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("INSERT INTO University (Name) VALUES (%s) RETURNING Uni_ID", (data['name'],))
    uni_id = _norm(cur.fetchone())['Uni_ID']
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'Uni_ID': uni_id})

# ─────────────────────────── COURSES ───────────────────────────

@app.route('/api/courses', methods=['GET'])
def get_courses():
    search = request.args.get('search', '')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    if search:
        cur.execute(
            """SELECT c.*, u.Name as university_name
               FROM Course c LEFT JOIN University u ON c.Uni_ID = u.Uni_ID
               WHERE c.Title ILIKE %s""", (f'%{search}%',))
    else:
        cur.execute(
            """SELECT c.*, u.Name as university_name
               FROM Course c LEFT JOIN University u ON c.Uni_ID = u.Uni_ID""")
    courses = _norm_list(cur.fetchall())
    # Attach topics to each course
    for course in courses:
        cur.execute(
            """SELECT t.Topic_ID, t.Name FROM Topic t
               JOIN Course_Topic ct ON t.Topic_ID = ct.Topic_ID
               WHERE ct.Course_ID = %s""", (course['Course_ID'],))
        course['topics'] = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(courses)


@app.route('/api/courses', methods=['POST'])
def create_course():
    data = request.json
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("INSERT INTO Course (Title, Uni_ID) VALUES (%s, %s) RETURNING Course_ID",
                (data['title'], data.get('uni_id')))
    course_id = _norm(cur.fetchone())['Course_ID']
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'Course_ID': course_id})


@app.route('/api/courses/<int:course_id>', methods=['DELETE'])
def delete_course(course_id):
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Course WHERE Course_ID = %s", (course_id,))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})


@app.route('/api/courses/<int:course_id>', methods=['PUT'])
def update_course(course_id):
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    uni_id = data.get('uni_id')
    title = data.get('title')
    if title:
        cur.execute("UPDATE Course SET Title = %s, Uni_ID = %s WHERE Course_ID = %s",
                    (title, uni_id, course_id))
    else:
        cur.execute("UPDATE Course SET Uni_ID = %s WHERE Course_ID = %s",
                    (uni_id, course_id))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})


@app.route('/api/courses/<int:course_id>', methods=['GET'])
def get_course_detail(course_id):
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        """SELECT c.*, u.Name as university_name
           FROM Course c LEFT JOIN University u ON c.Uni_ID = u.Uni_ID
           WHERE c.Course_ID = %s""", (course_id,))
    row = cur.fetchone()
    if not row:
        cur.close()
        conn.close()
        return jsonify({'error': 'Not found'}), 404

    course = _norm(row)

    # instructors
    cur.execute(
        """SELECT u.User_ID, u.Name, i.Department, i.Qualification
           FROM Teaches t
           JOIN "User" u ON t.Instructor_ID = u.User_ID
           JOIN Instructor i ON i.User_ID = u.User_ID
           WHERE t.Course_ID = %s""", (course_id,))
    course['instructors'] = _norm_list(cur.fetchall())

    # content
    cur.execute("SELECT * FROM Course_Content WHERE Course_ID = %s", (course_id,))
    course['content'] = _norm_list(cur.fetchall())

    # topics
    cur.execute(
        """SELECT t.* FROM Topic t
           JOIN Course_Topic ct ON t.Topic_ID = ct.Topic_ID
           WHERE ct.Course_ID = %s""", (course_id,))
    course['topics'] = _norm_list(cur.fetchall())

    # textbooks
    cur.execute(
        """SELECT tb.* FROM Textbook tb
           JOIN Course_Textbook ctb ON tb.ISBN = ctb.ISBN
           WHERE ctb.Course_ID = %s""", (course_id,))
    course['textbooks'] = _norm_list(cur.fetchall())

    # programs
    cur.execute(
        """SELECT p.* FROM Program p
           JOIN Course_Program cp ON p.Prog_ID = cp.Prog_ID
           WHERE cp.Course_ID = %s""", (course_id,))
    course['programs'] = _norm_list(cur.fetchall())

    # enrolled students
    cur.execute(
        """SELECT e.*, u.Name as student_name
           FROM Enrollment e
           JOIN "User" u ON e.Student_ID = u.User_ID
           WHERE e.Course_ID = %s""", (course_id,))
    course['enrollments'] = _norm_list(cur.fetchall())

    cur.close()
    conn.close()
    return jsonify(course)

# ─────────────────────────── ENROLLMENT ────────────────────────

@app.route('/api/enroll', methods=['POST'])
def enroll():
    data = request.json
    student_id = data['student_id']
    course_id = data['course_id']
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    # check enrollment_open
    cur.execute("SELECT Enrollment_Open FROM Course WHERE Course_ID = %s", (course_id,))
    course = cur.fetchone()
    if course and not course.get('enrollment_open', True):
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Enrollment is closed for this course'}), 400
    cur.execute("SELECT * FROM Enrollment WHERE Student_ID = %s AND Course_ID = %s",
                (student_id, course_id))
    existing = cur.fetchone()
    if existing:
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Already enrolled'}), 400
    cur.execute(
        "INSERT INTO Enrollment (Student_ID, Course_ID, Registration_Date) VALUES (%s, %s, %s)",
        (student_id, course_id, datetime.now().strftime('%Y-%m-%d')))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})


@app.route('/api/enrollments/<int:student_id>', methods=['GET'])
def get_student_enrollments(student_id):
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        """SELECT e.*, c.Title as course_title, u.Name as university_name
           FROM Enrollment e
           JOIN Course c ON e.Course_ID = c.Course_ID
           LEFT JOIN University u ON c.Uni_ID = u.Uni_ID
           WHERE e.Student_ID = %s""", (student_id,))
    enrollments = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(enrollments)


@app.route('/api/unenroll', methods=['POST'])
def unenroll():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Enrollment WHERE Student_ID = %s AND Course_ID = %s",
                (data['student_id'], data['course_id']))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})


@app.route('/api/enrollment/grade', methods=['PUT'])
def update_grade():
    data = request.json
    enrollment_id = data.get('enrollment_id')
    marks = data.get('marks')
    grade = data.get('grade', '')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("UPDATE Enrollment SET Marks = %s, Grade = %s WHERE Enrollment_ID = %s",
                (marks, grade, enrollment_id))
    # recalculate CGPA for the student
    cur.execute("SELECT Student_ID FROM Enrollment WHERE Enrollment_ID = %s", (enrollment_id,))
    row = cur.fetchone()
    if row:
        _recalc_cgpa(cur, conn, row['student_id'])
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── CGPA helpers ─────────────────────

_GRADE_POINTS = {
    'A+': 10.0, 'A': 9.0, 'A-': 8.5,
    'B+': 8.0,  'B': 7.0, 'B-': 6.5,
    'C+': 6.0,  'C': 5.0, 'C-': 4.5,
    'D': 4.0,   'F': 0.0,
}

def _recalc_cgpa(cur, conn, student_id):
    cur.execute("SELECT Grade FROM Enrollment WHERE Student_ID = %s AND Grade != ''", (student_id,))
    rows = cur.fetchall()
    if rows:
        points = [_GRADE_POINTS.get(r['grade'], 0) for r in rows]
        cgpa = round(sum(points) / len(points), 2)
    else:
        cgpa = 0.0
    cur.execute("UPDATE Student SET CGPA = %s WHERE User_ID = %s", (cgpa, student_id))


@app.route('/api/cgpa/<int:student_id>', methods=['GET'])
def get_cgpa(student_id):
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT CGPA FROM Student WHERE User_ID = %s", (student_id,))
    row = cur.fetchone()
    if not row:
        cur.close()
        conn.close()
        return jsonify({'CGPA': 0.0})
    cur.close()
    conn.close()
    return jsonify({'CGPA': row['cgpa']})


@app.route('/api/cgpa/recalculate', methods=['POST'])
def recalculate_all_cgpa():
    """Recalculate CGPA for all students."""
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT User_ID FROM Student")
    students = cur.fetchall()
    for s in students:
        _recalc_cgpa(cur, conn, s['user_id'])
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'message': f'Recalculated CGPA for {len(students)} students'})


# ─────────────────────────── COURSE enrollment toggle ─────────

@app.route('/api/courses/<int:course_id>/toggle_enrollment', methods=['POST'])
def toggle_enrollment(course_id):
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("UPDATE Course SET Enrollment_Open = NOT Enrollment_Open WHERE Course_ID = %s RETURNING Enrollment_Open", (course_id,))
    row = cur.fetchone()
    conn.commit()
    cur.close()
    conn.close()
    if row:
        return jsonify({'success': True, 'enrollment_open': row['enrollment_open']})
    return jsonify({'success': False}), 404

# ─────────────────────────── TEACHES (assign instructor) ───────

@app.route('/api/teaches/<int:instructor_id>', methods=['GET'])
def get_instructor_courses(instructor_id):
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("""
        SELECT c.Course_ID, c.Title, u.Name AS University_Name, c.Uni_ID
        FROM Course c
        JOIN Teaches t ON t.Course_ID = c.Course_ID
        LEFT JOIN University u ON u.Uni_ID = c.Uni_ID
        WHERE t.Instructor_ID = %s
    """, (instructor_id,))
    courses = _norm_list(cur.fetchall())
    for c in courses:
        cur.execute("""
            SELECT t.Topic_ID, t.Name FROM Topic t
            JOIN Course_Topic ct ON ct.Topic_ID = t.Topic_ID
            WHERE ct.Course_ID = %s
        """, (c['Course_ID'],))
        c['topics'] = _norm_list(cur.fetchall())
        cur.execute("""
            SELECT e.Enrollment_ID, e.Registration_Date, e.Grade, e.Marks,
                   e.Course_ID, u.Name AS Student_Name
            FROM Enrollment e
            JOIN "User" u ON u.User_ID = e.Student_ID
            WHERE e.Course_ID = %s
        """, (c['Course_ID'],))
        c['enrollments'] = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(courses)

@app.route('/api/teaches', methods=['POST'])
def assign_instructor():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO Teaches (Instructor_ID, Course_ID) VALUES (%s, %s)",
                    (data['instructor_id'], data['course_id']))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True})
    except Exception as e:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': str(e)}), 400


@app.route('/api/teaches', methods=['DELETE'])
def remove_instructor():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Teaches WHERE Instructor_ID = %s AND Course_ID = %s",
                (data['instructor_id'], data['course_id']))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── COURSE CONTENT (Instructor) ───────

@app.route('/api/content', methods=['POST'])
def add_content():
    data = request.json
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("INSERT INTO Course_Content (Course_ID, Type, Body) VALUES (%s, %s, %s) RETURNING Content_ID",
                (data['course_id'], data['type'], data.get('body', '')))
    content_id = _norm(cur.fetchone())['Content_ID']
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'Content_ID': content_id})


@app.route('/api/content/<int:content_id>', methods=['DELETE'])
def delete_content(content_id):
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Course_Content WHERE Content_ID = %s", (content_id,))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── PROGRAMS ──────────────────────────

@app.route('/api/programs', methods=['GET'])
def get_programs():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT * FROM Program")
    programs = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(programs)


@app.route('/api/programs', methods=['POST'])
def create_program():
    data = request.json
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("INSERT INTO Program (Name) VALUES (%s) RETURNING Prog_ID", (data['name'],))
    prog_id = _norm(cur.fetchone())['Prog_ID']
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'Prog_ID': prog_id})


@app.route('/api/course_program', methods=['POST'])
def link_course_program():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO Course_Program (Course_ID, Prog_ID) VALUES (%s, %s)",
                    (data['course_id'], data['prog_id']))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True})
    except:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Already linked'}), 400


@app.route('/api/course_program', methods=['DELETE'])
def unlink_course_program():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Course_Program WHERE Course_ID = %s AND Prog_ID = %s",
                (data['course_id'], data['prog_id']))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── TOPICS ────────────────────────────

@app.route('/api/topics', methods=['GET'])
def get_topics():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT * FROM Topic")
    topics = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(topics)


@app.route('/api/topics', methods=['POST'])
def create_topic():
    data = request.json
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("INSERT INTO Topic (Name) VALUES (%s) RETURNING Topic_ID", (data['name'],))
    topic_id = _norm(cur.fetchone())['Topic_ID']
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True, 'Topic_ID': topic_id})


@app.route('/api/course_topic', methods=['POST'])
def link_course_topic():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO Course_Topic (Course_ID, Topic_ID) VALUES (%s, %s)",
                    (data['course_id'], data['topic_id']))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True})
    except:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Already linked'}), 400


@app.route('/api/course_topic', methods=['DELETE'])
def unlink_course_topic():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Course_Topic WHERE Course_ID = %s AND Topic_ID = %s",
                (data['course_id'], data['topic_id']))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── TEXTBOOKS ─────────────────────────

@app.route('/api/textbooks', methods=['GET'])
def get_textbooks():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT * FROM Textbook")
    textbooks = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(textbooks)


@app.route('/api/textbooks', methods=['POST'])
def create_textbook():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO Textbook (ISBN, Title) VALUES (%s, %s)",
                    (data['isbn'], data['title']))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True})
    except:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'ISBN already exists'}), 400


@app.route('/api/course_textbook', methods=['POST'])
def link_course_textbook():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    try:
        cur.execute("INSERT INTO Course_Textbook (Course_ID, ISBN) VALUES (%s, %s)",
                    (data['course_id'], data['isbn']))
        conn.commit()
        cur.close()
        conn.close()
        return jsonify({'success': True})
    except:
        conn.rollback()
        cur.close()
        conn.close()
        return jsonify({'success': False, 'message': 'Already linked'}), 400


@app.route('/api/course_textbook', methods=['DELETE'])
def unlink_course_textbook():
    data = request.json
    conn = get_db()
    cur = conn.cursor()
    cur.execute("DELETE FROM Course_Textbook WHERE Course_ID = %s AND ISBN = %s",
                (data['course_id'], data['isbn']))
    conn.commit()
    cur.close()
    conn.close()
    return jsonify({'success': True})

# ─────────────────────────── STATISTICS (Analyst) ──────────────

@app.route('/api/stats/overview', methods=['GET'])
def stats_overview():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("SELECT COUNT(*) as c FROM Course")
    total_courses = cur.fetchone()['c']
    cur.execute("SELECT COUNT(*) as c FROM Student")
    total_students = cur.fetchone()['c']
    cur.execute("SELECT COUNT(*) as c FROM Instructor")
    total_instructors = cur.fetchone()['c']
    cur.execute("SELECT COUNT(*) as c FROM Enrollment")
    total_enrollments = cur.fetchone()['c']
    cur.execute("SELECT COUNT(*) as c FROM University")
    total_universities = cur.fetchone()['c']
    cur.execute("SELECT COUNT(*) as c FROM Program")
    total_programs = cur.fetchone()['c']
    cur.close()
    conn.close()
    return jsonify({
        'total_courses': total_courses,
        'total_students': total_students,
        'total_instructors': total_instructors,
        'total_enrollments': total_enrollments,
        'total_universities': total_universities,
        'total_programs': total_programs,
    })


@app.route('/api/stats/enrollments_per_course', methods=['GET'])
def stats_enrollments_per_course():
    course_id = request.args.get('course_id')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    if course_id:
        cur.execute(
            """SELECT c.Course_ID, c.Title, COUNT(e.Enrollment_ID) as enrollment_count
               FROM Course c
               LEFT JOIN Enrollment e ON c.Course_ID = e.Course_ID
               WHERE c.Course_ID = %s
               GROUP BY c.Course_ID, c.Title""", (course_id,))
    else:
        cur.execute(
            """SELECT c.Course_ID, c.Title, COUNT(e.Enrollment_ID) as enrollment_count
               FROM Course c
               LEFT JOIN Enrollment e ON c.Course_ID = e.Course_ID
               GROUP BY c.Course_ID, c.Title
               ORDER BY enrollment_count DESC""")
    data = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(data)


@app.route('/api/stats/enrollments_over_time', methods=['GET'])
def stats_enrollments_over_time():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        """SELECT Registration_Date as date, COUNT(*) as count
           FROM Enrollment
           GROUP BY Registration_Date
           ORDER BY Registration_Date""")
    data = cur.fetchall()
    cur.close()
    conn.close()
    return jsonify(data)


@app.route('/api/stats/courses_per_university', methods=['GET'])
def stats_courses_per_university():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        """SELECT u.Name as university, COUNT(c.Course_ID) as course_count
           FROM University u
           LEFT JOIN Course c ON u.Uni_ID = c.Uni_ID
           GROUP BY u.Uni_ID, u.Name
           ORDER BY course_count DESC""")
    data = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(data)


@app.route('/api/stats/grade_distribution', methods=['GET'])
def stats_grade_distribution():
    course_id = request.args.get('course_id')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    if course_id:
        cur.execute(
            """SELECT Grade, COUNT(*) as count
               FROM Enrollment
               WHERE Grade != '' AND Course_ID = %s
               GROUP BY Grade
               ORDER BY Grade""", (course_id,))
    else:
        cur.execute(
            """SELECT Grade, COUNT(*) as count
               FROM Enrollment
               WHERE Grade != ''
               GROUP BY Grade
               ORDER BY Grade""")
    data = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(data)


@app.route('/api/stats/top_students', methods=['GET'])
def stats_top_students():
    course_id = request.args.get('course_id')
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    if course_id:
        cur.execute(
            """SELECT u.Name, s.CGPA, COUNT(e.Enrollment_ID) as courses_enrolled,
                      e2.Marks, e2.Grade
               FROM Student s
               JOIN "User" u ON s.User_ID = u.User_ID
               LEFT JOIN Enrollment e ON s.User_ID = e.Student_ID
               JOIN Enrollment e2 ON e2.Student_ID = s.User_ID AND e2.Course_ID = %s
               GROUP BY s.User_ID, u.Name, s.CGPA, e2.Marks, e2.Grade
               ORDER BY e2.Marks DESC
               LIMIT 10""", (course_id,))
    else:
        cur.execute(
            """SELECT u.Name, s.CGPA, COUNT(e.Enrollment_ID) as courses_enrolled
               FROM Student s
               JOIN "User" u ON s.User_ID = u.User_ID
               LEFT JOIN Enrollment e ON s.User_ID = e.Student_ID
               GROUP BY s.User_ID, u.Name, s.CGPA
               ORDER BY s.CGPA DESC
               LIMIT 10""")
    data = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(data)


@app.route('/api/stats/instructor_load', methods=['GET'])
def stats_instructor_load():
    conn = get_db()
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        """SELECT u.Name, i.Department, COUNT(t.Course_ID) as courses_teaching
           FROM Instructor i
           JOIN "User" u ON i.User_ID = u.User_ID
           LEFT JOIN Teaches t ON i.User_ID = t.Instructor_ID
           GROUP BY i.User_ID, u.Name, i.Department
           ORDER BY courses_teaching DESC""")
    data = _norm_list(cur.fetchall())
    cur.close()
    conn.close()
    return jsonify(data)

# ─────────────────────────── MAIN ──────────────────────────────

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
