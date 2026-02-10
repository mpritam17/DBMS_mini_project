import React, { useState, useEffect } from 'react';
import API from '../api';

export default function AdminDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('home');
  const [courses, setCourses] = useState([]);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseUniId, setCourseUniId] = useState('');
  const [search, setSearch] = useState('');
  const [universities, setUniversities] = useState([]);
  const [uniName, setUniName] = useState('');
  const [users, setUsers] = useState([]);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'Instructor', qualification: '', department: '' });
  const [programs, setPrograms] = useState([]);
  const [progName, setProgName] = useState('');
  const [instructors, setInstructors] = useState([]);
  const [assignInstr, setAssignInstr] = useState('');
  const [assignCourse, setAssignCourse] = useState('');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [topics, setTopics] = useState([]);
  const [topicName, setTopicName] = useState('');
  const [assignTopic, setAssignTopic] = useState('');
  const [assignTopicCourse, setAssignTopicCourse] = useState('');
  const [textbooks, setTextbooks] = useState([]);
  const [newTextbook, setNewTextbook] = useState({ isbn: '', title: '' });
  const [assignTextbook, setAssignTextbook] = useState('');
  const [assignTextbookCourse, setAssignTextbookCourse] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    try {
      const [cRes, uRes, usRes, pRes, iRes, tRes, tbRes] = await Promise.all([
        API.get('/courses'), API.get('/universities'), API.get('/users'),
        API.get('/programs'), API.get('/users?role=Instructor'),
        API.get('/topics'), API.get('/textbooks'),
      ]);
      setCourses(cRes.data); setUniversities(uRes.data); setUsers(usRes.data);
      setPrograms(pRes.data); setInstructors(iRes.data);
      setTopics(tRes.data); setTextbooks(tbRes.data);
    } catch {}
  };

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const addCourse = async (e) => {
    e.preventDefault();
    await API.post('/courses', { title: courseTitle, uni_id: courseUniId || null });
    setCourseTitle(''); setCourseUniId(''); loadAll(); flash('Course created');
  };
  const deleteCourse = async (id) => {
    if (!window.confirm('Delete this course?')) return;
    await API.delete(`/courses/${id}`);
    if (selectedCourse && selectedCourse.Course_ID === id) setSelectedCourse(null);
    loadAll(); flash('Course deleted');
  };
  const updateCourseUni = async (courseId, uniId) => {
    await API.put(`/courses/${courseId}`, { uni_id: uniId || null });
    loadAll(); flash('University updated');
  };
  const addUniversity = async (e) => {
    e.preventDefault();
    await API.post('/universities', { name: uniName });
    setUniName(''); loadAll(); flash('University added');
  };
  const addUser = async (e) => {
    e.preventDefault();
    try {
      await API.post('/users', newUser);
      setNewUser({ name: '', email: '', password: '', role: 'Instructor', qualification: '', department: '' });
      loadAll(); flash('User created');
    } catch (err) { flash(err.response?.data?.message || 'Error'); }
  };
  const deleteUser = async (id) => {
    if (!window.confirm('Delete this user?')) return;
    await API.delete(`/users/${id}`);
    loadAll(); flash('User deleted');
  };
  const addProgram = async (e) => {
    e.preventDefault();
    await API.post('/programs', { name: progName });
    setProgName(''); loadAll(); flash('Program created');
  };
  const assignInstructor = async (e) => {
    e.preventDefault();
    try {
      await API.post('/teaches', { instructor_id: assignInstr, course_id: assignCourse });
      flash('Instructor assigned'); loadAll();
    } catch (err) { flash(err.response?.data?.message || 'Error'); }
  };
  const viewCourse = async (id) => {
    const res = await API.get(`/courses/${id}`);
    setSelectedCourse(res.data);
    setTab('course-detail');
  };
  const linkProgram = async (courseId, progId) => {
    try {
      await API.post('/course_program', { course_id: courseId, prog_id: progId });
      flash('Program linked'); viewCourse(courseId);
    } catch { flash('Already linked'); }
  };
  const unlinkProgram = async (courseId, progId) => {
    await API.delete('/course_program', { data: { course_id: courseId, prog_id: progId } });
    flash('Program removed'); viewCourse(courseId);
  };
  const linkTopicToCourse = async (courseId, topicId) => {
    try {
      await API.post('/course_topic', { course_id: courseId, topic_id: topicId });
      flash('Topic linked'); viewCourse(courseId);
    } catch { flash('Already linked'); }
  };
  const unlinkTopic = async (courseId, topicId) => {
    await API.delete('/course_topic', { data: { course_id: courseId, topic_id: topicId } });
    flash('Topic removed'); viewCourse(courseId);
  };
  const assignInstrToCourse = async (courseId, instrId) => {
    try {
      await API.post('/teaches', { instructor_id: instrId, course_id: courseId });
      flash('Instructor assigned'); viewCourse(courseId);
    } catch (err) { flash(err.response?.data?.message || 'Error'); }
  };
  const removeInstrFromCourse = async (courseId, instrId) => {
    await API.delete('/teaches', { data: { instructor_id: instrId, course_id: courseId } });
    flash('Instructor removed'); viewCourse(courseId);
  };
  const linkTextbookToCourse = async (courseId, isbn) => {
    try {
      await API.post('/course_textbook', { course_id: courseId, isbn });
      flash('Textbook linked'); viewCourse(courseId);
    } catch { flash('Already linked'); }
  };
  const unlinkTextbook = async (courseId, isbn) => {
    await API.delete('/course_textbook', { data: { course_id: courseId, isbn } });
    flash('Textbook removed'); viewCourse(courseId);
  };
  const toggleEnrollment = async (courseId) => {
    const res = await API.post(`/courses/${courseId}/toggle_enrollment`);
    flash(res.data.enrollment_open ? 'Enrollment opened' : 'Enrollment closed');
    viewCourse(courseId);
    loadAll();
  };
  const addTopic = async (e) => {
    e.preventDefault();
    await API.post('/topics', { name: topicName });
    setTopicName(''); loadAll(); flash('Topic created');
  };
  const linkTopic = async (e) => {
    e.preventDefault();
    try {
      await API.post('/course_topic', { course_id: assignTopicCourse, topic_id: assignTopic });
      flash('Topic linked'); loadAll();
    } catch { flash('Already linked'); }
  };
  const addTextbook = async (e) => {
    e.preventDefault();
    try {
      await API.post('/textbooks', newTextbook);
      setNewTextbook({ isbn: '', title: '' }); loadAll(); flash('Textbook added');
    } catch (err) { flash(err.response?.data?.message || 'Error'); }
  };
  const linkTextbook = async (e) => {
    e.preventDefault();
    try {
      await API.post('/course_textbook', { course_id: assignTextbookCourse, isbn: assignTextbook });
      flash('Textbook linked'); loadAll();
    } catch { flash('Already linked'); }
  };

  const filteredCourses = courses.filter(c =>
    c.Title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="dashboard">
      <nav className="sidebar">
        <div className="sidebar-header">
          <h2>Admin Panel</h2>
          <p>Welcome, {user.Name}</p>
        </div>
        <ul>
          <li className={tab === 'home' ? 'active' : ''} onClick={() => { setTab('home'); setSelectedCourse(null); }}>🏠 Home</li>
          <li className={tab === 'manage-courses' ? 'active' : ''} onClick={() => setTab('manage-courses')}>📚 Manage Courses</li>
          <li className={tab === 'users' ? 'active' : ''} onClick={() => setTab('users')}>👥 Users</li>
          <li className={tab === 'universities' ? 'active' : ''} onClick={() => setTab('universities')}>🏛 Universities</li>
          <li className={tab === 'programs' ? 'active' : ''} onClick={() => setTab('programs')}>📋 Programs</li>
          <li className={tab === 'assign' ? 'active' : ''} onClick={() => setTab('assign')}>🔗 Assign Teachers</li>
          <li className={tab === 'topics' ? 'active' : ''} onClick={() => setTab('topics')}>📌 Topics</li>
          <li className={tab === 'textbooks' ? 'active' : ''} onClick={() => setTab('textbooks')}>📖 Textbooks</li>
          {selectedCourse && (
            <li className={tab === 'course-detail' ? 'active' : ''} onClick={() => setTab('course-detail')}>📝 {selectedCourse.Title}</li>
          )}
        </ul>
        <button className="btn-logout" onClick={onLogout}>Logout</button>
      </nav>
      <main className="main-content">
        {msg && <div className="flash-msg">{msg}</div>}

        {tab === 'home' && (
          <div>
            <h2>All Courses</h2>
            <div className="inline-form">
              <input placeholder="Search courses..." value={search} onChange={e => setSearch(e.target.value)} />
              {search && <button type="button" className="btn-sm" onClick={() => setSearch('')}>Clear</button>}
            </div>
            <div className="card-grid">
              {filteredCourses.map(c => (
                <div className="course-card" key={c.Course_ID}>
                  <h3>{c.Title}</h3>
                  <p className="subtitle">{c.University_Name || 'Independent'}</p>
                  {c.Enrollment_Open === false && (
                    <span className="badge badge-closed" style={{ marginBottom: 8, display: 'inline-block' }}>Enrollment Closed</span>
                  )}
                  {c.topics && c.topics.length > 0 && (
                    <div className="tag-list" style={{ marginBottom: 12 }}>
                      {c.topics.map(t => <span className="tag" key={t.Topic_ID}>{t.Name}</span>)}
                    </div>
                  )}
                  <div className="card-actions">
                    <button className="btn-sm btn-primary" onClick={() => viewCourse(c.Course_ID)}>View</button>
                    <button className="btn-sm btn-danger" onClick={() => deleteCourse(c.Course_ID)}>Delete</button>
                  </div>
                </div>
              ))}
              {filteredCourses.length === 0 && <p>No courses found.</p>}
            </div>
          </div>
        )}

        {tab === 'course-detail' && selectedCourse && (
          <div>
            <button className="btn-sm" onClick={() => setTab('home')} style={{ marginBottom: 16 }}>← Back to Courses</button>
            <div className="detail-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h2 style={{ margin: 0 }}>{selectedCourse.Title}</h2>
                  <p className="subtitle" style={{ marginBottom: 0 }}>{selectedCourse.University_Name || 'Independent'}</p>
                </div>
                <button
                  className={`btn-sm ${selectedCourse.Enrollment_Open === false ? 'btn-success' : 'btn-danger'}`}
                  onClick={() => toggleEnrollment(selectedCourse.Course_ID)}
                >
                  {selectedCourse.Enrollment_Open === false ? '🔓 Open Enrollment' : '🔒 Close Enrollment'}
                </button>
              </div>
              {selectedCourse.Enrollment_Open === false && (
                <div style={{ background: '#7f1d1d', color: '#fecaca', padding: '8px 14px', borderRadius: 8, marginTop: 12, fontSize: '0.9rem' }}>
                  ⚠ Enrollment is currently <strong>closed</strong> for this course.
                </div>
              )}

              <div className="detail-section">
                <h4>Instructors</h4>
                {selectedCourse.instructors?.length ? (
                  <ul>{selectedCourse.instructors.map(i => (
                    <li key={i.User_ID} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {i.Name} ({i.Department})
                      <button className="btn-sm btn-danger" style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                        onClick={() => removeInstrFromCourse(selectedCourse.Course_ID, i.User_ID)}>✕</button>
                    </li>
                  ))}</ul>
                ) : <p className="text-muted">None assigned</p>}
                <div className="inline-form" style={{ marginTop: 8 }}>
                  <select id="addInstr" defaultValue="">
                    <option value="">Add Instructor…</option>
                    {instructors.filter(i => !selectedCourse.instructors?.some(si => si.User_ID === i.User_ID))
                      .map(i => <option key={i.User_ID} value={i.User_ID}>{i.Name}</option>)}
                  </select>
                  <button className="btn-sm btn-primary" onClick={() => {
                    const v = document.getElementById('addInstr').value;
                    if (v) assignInstrToCourse(selectedCourse.Course_ID, v);
                  }}>Add</button>
                </div>
              </div>

              <div className="detail-section">
                <h4>Course Content</h4>
                {selectedCourse.content?.length ? (
                  <table className="data-table">
                    <thead><tr><th>Type</th><th>Description</th></tr></thead>
                    <tbody>
                      {selectedCourse.content.map(c => (
                        <tr key={c.Content_ID}><td><span className="badge">{c.Type}</span></td><td>{c.Body}</td></tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className="text-muted">No content</p>}
              </div>

              <div className="detail-section">
                <h4>Enrollments ({selectedCourse.enrollments?.length || 0})</h4>
                {selectedCourse.enrollments?.length ? (
                  <ul>{selectedCourse.enrollments.map(e => <li key={e.Enrollment_ID}>{e.Student_Name} — {e.Registration_Date}</li>)}</ul>
                ) : <p className="text-muted">No students enrolled</p>}
              </div>

              <div className="detail-section">
                <h4>Topics</h4>
                {selectedCourse.topics?.length ? (
                  <div className="tag-list">{selectedCourse.topics.map(t => (
                    <span className="tag" key={t.Topic_ID} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {t.Name}
                      <span style={{ cursor: 'pointer', fontWeight: 'bold' }} onClick={() => unlinkTopic(selectedCourse.Course_ID, t.Topic_ID)}>✕</span>
                    </span>
                  ))}</div>
                ) : <p className="text-muted">No topics</p>}
                <div className="inline-form" style={{ marginTop: 8 }}>
                  <select id="addTopic" defaultValue="">
                    <option value="">Add Topic…</option>
                    {topics.filter(t => !selectedCourse.topics?.some(st => st.Topic_ID === t.Topic_ID))
                      .map(t => <option key={t.Topic_ID} value={t.Topic_ID}>{t.Name}</option>)}
                  </select>
                  <button className="btn-sm btn-primary" onClick={() => {
                    const v = document.getElementById('addTopic').value;
                    if (v) linkTopicToCourse(selectedCourse.Course_ID, v);
                  }}>Add</button>
                </div>
              </div>

              <div className="detail-section">
                <h4>Textbooks</h4>
                {selectedCourse.textbooks?.length ? (
                  <ul>{selectedCourse.textbooks.map(t => (
                    <li key={t.ISBN} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {t.Title} (ISBN: {t.ISBN})
                      <button className="btn-sm btn-danger" style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                        onClick={() => unlinkTextbook(selectedCourse.Course_ID, t.ISBN)}>✕</button>
                    </li>
                  ))}</ul>
                ) : <p className="text-muted">No textbooks</p>}
                <div className="inline-form" style={{ marginTop: 8 }}>
                  <select id="addTextbook" defaultValue="">
                    <option value="">Add Textbook…</option>
                    {textbooks.filter(t => !selectedCourse.textbooks?.some(st => st.ISBN === t.ISBN))
                      .map(t => <option key={t.ISBN} value={t.ISBN}>{t.Title}</option>)}
                  </select>
                  <button className="btn-sm btn-primary" onClick={() => {
                    const v = document.getElementById('addTextbook').value;
                    if (v) linkTextbookToCourse(selectedCourse.Course_ID, v);
                  }}>Add</button>
                </div>
              </div>

              <div className="detail-section">
                <h4>Programs</h4>
                {selectedCourse.programs?.length ? (
                  <ul>{selectedCourse.programs.map(p => (
                    <li key={p.Prog_ID} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {p.Name}
                      <button className="btn-sm btn-danger" style={{ padding: '2px 8px', fontSize: '0.75rem' }}
                        onClick={() => unlinkProgram(selectedCourse.Course_ID, p.Prog_ID)}>✕</button>
                    </li>
                  ))}</ul>
                ) : <p className="text-muted">No programs linked</p>}
                <div className="inline-form" style={{ marginTop: 8 }}>
                  <select id="linkProg" defaultValue="">
                    <option value="">Add Program…</option>
                    {programs.filter(p => !selectedCourse.programs?.some(sp => sp.Prog_ID === p.Prog_ID))
                      .map(p => <option key={p.Prog_ID} value={p.Prog_ID}>{p.Name}</option>)}
                  </select>
                  <button className="btn-sm btn-primary" onClick={() => {
                    const v = document.getElementById('linkProg').value;
                    if (v) linkProgram(selectedCourse.Course_ID, v);
                  }}>Add</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'manage-courses' && (
          <div>
            <h2>Manage Courses</h2>
            <form className="inline-form" onSubmit={addCourse}>
              <input placeholder="Course Title" value={courseTitle} onChange={e => setCourseTitle(e.target.value)} required />
              <select value={courseUniId} onChange={e => setCourseUniId(e.target.value)}>
                <option value="">No University</option>
                {universities.map(u => <option key={u.Uni_ID} value={u.Uni_ID}>{u.Name}</option>)}
              </select>
              <button className="btn-primary">Add Course</button>
            </form>
            <table className="data-table">
              <thead><tr><th>ID</th><th>Title</th><th>University</th><th>Topics</th><th>Actions</th></tr></thead>
              <tbody>
                {courses.map(c => (
                  <tr key={c.Course_ID}>
                    <td>{c.Course_ID}</td>
                    <td>{c.Title}</td>
                    <td>
                      <select value={c.Uni_ID || ''} onChange={e => updateCourseUni(c.Course_ID, e.target.value)}>
                        <option value="">— None —</option>
                        {universities.map(u => <option key={u.Uni_ID} value={u.Uni_ID}>{u.Name}</option>)}
                      </select>
                    </td>
                    <td>
                      <div className="tag-list">{c.topics?.map(t => <span className="tag tag-sm" key={t.Topic_ID}>{t.Name}</span>)}</div>
                    </td>
                    <td>
                      <button className="btn-sm btn-primary" onClick={() => viewCourse(c.Course_ID)}>View</button>
                      <button className="btn-sm btn-danger" onClick={() => deleteCourse(c.Course_ID)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'users' && (
          <div>
            <h2>Manage Users</h2>
            <form className="form-card" onSubmit={addUser}>
              <h3>Create New User</h3>
              <input placeholder="Name" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} required />
              <input placeholder="Email / Username" value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} required />
              <input placeholder="Password" type="password" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} required />
              <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value})}>
                <option value="Instructor">Instructor</option>
                <option value="Analyst">Analyst</option>
                <option value="Student">Student</option>
              </select>
              {newUser.role === 'Instructor' && (
                <>
                  <input placeholder="Qualification" value={newUser.qualification} onChange={e => setNewUser({...newUser, qualification: e.target.value})} />
                  <input placeholder="Department" value={newUser.department} onChange={e => setNewUser({...newUser, department: e.target.value})} />
                </>
              )}
              <button className="btn-primary">Create User</button>
            </form>
            <table className="data-table">
              <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead>
              <tbody>
                {users.filter(u => u.Role !== 'Admin').map(u => (
                  <tr key={u.User_ID}>
                    <td>{u.User_ID}</td><td>{u.Name}</td><td>{u.Email}</td>
                    <td><span className={`badge badge-${u.Role.toLowerCase()}`}>{u.Role}</span></td>
                    <td><button className="btn-sm btn-danger" onClick={() => deleteUser(u.User_ID)}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'universities' && (
          <div>
            <h2>Manage Universities</h2>
            <form className="inline-form" onSubmit={addUniversity}>
              <input placeholder="University Name" value={uniName} onChange={e => setUniName(e.target.value)} required />
              <button className="btn-primary">Add University</button>
            </form>
            <table className="data-table">
              <thead><tr><th>ID</th><th>Name</th></tr></thead>
              <tbody>
                {universities.map(u => <tr key={u.Uni_ID}><td>{u.Uni_ID}</td><td>{u.Name}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'programs' && (
          <div>
            <h2>Manage Programs</h2>
            <form className="inline-form" onSubmit={addProgram}>
              <input placeholder="Program Name" value={progName} onChange={e => setProgName(e.target.value)} required />
              <button className="btn-primary">Add Program</button>
            </form>
            <table className="data-table">
              <thead><tr><th>ID</th><th>Name</th></tr></thead>
              <tbody>
                {programs.map(p => <tr key={p.Prog_ID}><td>{p.Prog_ID}</td><td>{p.Name}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'assign' && (
          <div>
            <h2>Assign Instructors to Courses</h2>
            <form className="inline-form" onSubmit={assignInstructor}>
              <select value={assignInstr} onChange={e => setAssignInstr(e.target.value)} required>
                <option value="">Select Instructor</option>
                {instructors.map(i => <option key={i.User_ID} value={i.User_ID}>{i.Name}</option>)}
              </select>
              <select value={assignCourse} onChange={e => setAssignCourse(e.target.value)} required>
                <option value="">Select Course</option>
                {courses.map(c => <option key={c.Course_ID} value={c.Course_ID}>{c.Title}</option>)}
              </select>
              <button className="btn-primary">Assign</button>
            </form>
          </div>
        )}

        {tab === 'topics' && (
          <div>
            <h2>Manage Topics</h2>
            <form className="inline-form" onSubmit={addTopic}>
              <input placeholder="Topic Name" value={topicName} onChange={e => setTopicName(e.target.value)} required />
              <button className="btn-primary">Add Topic</button>
            </form>
            <table className="data-table">
              <thead><tr><th>ID</th><th>Name</th></tr></thead>
              <tbody>
                {topics.map(t => <tr key={t.Topic_ID}><td>{t.Topic_ID}</td><td>{t.Name}</td></tr>)}
              </tbody>
            </table>
            <h3>Link Topic to Course</h3>
            <form className="inline-form" onSubmit={linkTopic}>
              <select value={assignTopic} onChange={e => setAssignTopic(e.target.value)} required>
                <option value="">Select Topic</option>
                {topics.map(t => <option key={t.Topic_ID} value={t.Topic_ID}>{t.Name}</option>)}
              </select>
              <select value={assignTopicCourse} onChange={e => setAssignTopicCourse(e.target.value)} required>
                <option value="">Select Course</option>
                {courses.map(c => <option key={c.Course_ID} value={c.Course_ID}>{c.Title}</option>)}
              </select>
              <button className="btn-primary">Link</button>
            </form>
          </div>
        )}

        {tab === 'textbooks' && (
          <div>
            <h2>Manage Textbooks</h2>
            <form className="inline-form" onSubmit={addTextbook}>
              <input placeholder="ISBN" value={newTextbook.isbn} onChange={e => setNewTextbook({...newTextbook, isbn: e.target.value})} required />
              <input placeholder="Title" value={newTextbook.title} onChange={e => setNewTextbook({...newTextbook, title: e.target.value})} required />
              <button className="btn-primary">Add Textbook</button>
            </form>
            <table className="data-table">
              <thead><tr><th>ISBN</th><th>Title</th></tr></thead>
              <tbody>
                {textbooks.map(t => <tr key={t.ISBN}><td>{t.ISBN}</td><td>{t.Title}</td></tr>)}
              </tbody>
            </table>
            <h3>Link Textbook to Course</h3>
            <form className="inline-form" onSubmit={linkTextbook}>
              <select value={assignTextbook} onChange={e => setAssignTextbook(e.target.value)} required>
                <option value="">Select Textbook</option>
                {textbooks.map(t => <option key={t.ISBN} value={t.ISBN}>{t.Title}</option>)}
              </select>
              <select value={assignTextbookCourse} onChange={e => setAssignTextbookCourse(e.target.value)} required>
                <option value="">Select Course</option>
                {courses.map(c => <option key={c.Course_ID} value={c.Course_ID}>{c.Title}</option>)}
              </select>
              <button className="btn-primary">Link</button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}