import React, { useState, useEffect } from 'react';
import API from '../api';

export default function StudentDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('home');
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [msg, setMsg] = useState('');
  const [prevTab, setPrevTab] = useState('home');
  const [cgpa, setCgpa] = useState(0);

  useEffect(() => {
    loadCourses();
    loadEnrollments();
    loadCgpa();
  }, []); // eslint-disable-line

  const loadCourses = async (q = '') => {
    const res = await API.get('/courses', { params: { search: q } });
    setCourses(res.data);
  };

  const loadEnrollments = async () => {
    const res = await API.get(`/enrollments/${user.User_ID}`);
    setEnrollments(res.data);
  };

  const loadCgpa = async () => {
    try {
      const res = await API.get(`/cgpa/${user.User_ID}`);
      setCgpa(res.data.CGPA || 0);
    } catch {}
  };

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const handleSearch = (e) => {
    e.preventDefault();
    loadCourses(search);
  };

  const enroll = async (courseId) => {
    try {
      await API.post('/enroll', { student_id: user.User_ID, course_id: courseId });
      flash('Enrolled successfully!');
      loadEnrollments();
    } catch (err) {
      flash(err.response?.data?.message || 'Error enrolling');
    }
  };

  const unenroll = async (courseId) => {
    if (!window.confirm('Unenroll from this course?')) return;
    await API.post('/unenroll', { student_id: user.User_ID, course_id: courseId });
    flash('Unenrolled');
    loadEnrollments();
    if (selectedCourse && selectedCourse.Course_ID === courseId) {
      setSelectedCourse(null);
      setTab(prevTab);
    }
  };

  const viewCourse = async (id, fromTab) => {
    const res = await API.get(`/courses/${id}`);
    setSelectedCourse(res.data);
    setPrevTab(fromTab || tab);
    setTab('course-detail');
  };

  const enrolledIds = enrollments.map(e => e.Course_ID);

  const filteredCourses = courses.filter(c =>
    c.Title.toLowerCase().includes(search.toLowerCase())
  );

  const enrolledCourses = courses.filter(c => enrolledIds.includes(c.Course_ID));

  const renderCourseCard = (c, fromTab) => (
    <div className="course-card" key={c.Course_ID}>
      <h3>{c.Title}</h3>
      <p className="subtitle">{c.University_Name || 'Independent'}</p>
      {c.topics && c.topics.length > 0 && (
        <div className="tag-list" style={{ marginBottom: 12 }}>
          {c.topics.map(t => <span className="tag" key={t.Topic_ID}>{t.Name}</span>)}
        </div>
      )}
      <div className="card-actions">
        <button className="btn-sm btn-primary" onClick={() => viewCourse(c.Course_ID, fromTab)}>View</button>
        {enrolledIds.includes(c.Course_ID) ? (
          <span className="badge badge-enrolled">Enrolled</span>
        ) : c.Enrollment_Open === false ? (
          <span className="badge badge-closed">Closed</span>
        ) : (
          <button className="btn-sm btn-success" onClick={() => enroll(c.Course_ID)}>Enroll</button>
        )}
      </div>
    </div>
  );

  return (
    <div className="dashboard">
      <nav className="sidebar">
        <div className="sidebar-header">
          <h2>Student</h2>
          <p>Welcome, {user.Name}</p>
        </div>
        <ul>
          <li className={tab === 'home' ? 'active' : ''} onClick={() => { setTab('home'); setSelectedCourse(null); }}>🏠 Home</li>
          <li className={tab === 'all' ? 'active' : ''} onClick={() => { setTab('all'); setSelectedCourse(null); }}>📚 All Courses</li>
          <li className={tab === 'enrolled' ? 'active' : ''} onClick={() => { setTab('enrolled'); setSelectedCourse(null); }}>📝 My Enrollments</li>
          {selectedCourse && (
            <li className={tab === 'course-detail' ? 'active' : ''} onClick={() => setTab('course-detail')}>📖 {selectedCourse.Title}</li>
          )}
        </ul>
        <button className="btn-logout" onClick={onLogout}>Logout</button>
      </nav>
      <main className="main-content">
        {msg && <div className="flash-msg">{msg}</div>}

        {tab === 'home' && (
          <div>
            <h2>Welcome back, {user.Name}!</h2>
            <div className="stat-grid" style={{ marginBottom: 24 }}>
              <div className="stat-card">
                <h3>{cgpa.toFixed(2)}</h3>
                <p>CGPA</p>
              </div>
              <div className="stat-card">
                <h3>{enrolledCourses.length}</h3>
                <p>Enrolled Courses</p>
              </div>
              <div className="stat-card">
                <h3>{courses.length}</h3>
                <p>Available Courses</p>
              </div>
            </div>
            {enrolledCourses.length > 0 && (
              <>
                <h3>My Courses</h3>
                <div className="card-grid">
                  {enrolledCourses.map(c => renderCourseCard(c, 'home'))}
                </div>
              </>
            )}
            {enrolledCourses.length === 0 && (
              <div style={{ textAlign: 'center', padding: 40 }}>
                <h3>No courses yet!</h3>
                <p>Browse the course catalog to find courses to enroll in.</p>
                <button className="btn-primary" onClick={() => setTab('all')}>Browse Courses</button>
              </div>
            )}
          </div>
        )}

        {tab === 'all' && (
          <div>
            <h2>All Courses</h2>
            <form className="inline-form" onSubmit={handleSearch}>
              <input placeholder="Search courses..." value={search} onChange={e => setSearch(e.target.value)} />
              <button className="btn-primary">Search</button>
              {search && <button type="button" className="btn-sm" onClick={() => { setSearch(''); loadCourses(); }}>Clear</button>}
            </form>
            <div className="card-grid">
              {filteredCourses.map(c => renderCourseCard(c, 'all'))}
              {filteredCourses.length === 0 && <p>No courses found.</p>}
            </div>
          </div>
        )}

        {tab === 'enrolled' && (
          <div>
            <h2>My Enrollments</h2>
            {enrollments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40 }}>
                <p>You are not enrolled in any courses.</p>
                <button className="btn-primary" onClick={() => setTab('all')}>Browse Courses</button>
              </div>
            ) : (
              <table className="data-table">
                <thead><tr><th>Course</th><th>University</th><th>Registered On</th><th>Grade</th><th>Marks</th><th>Actions</th></tr></thead>
                <tbody>
                  {enrollments.map(e => (
                    <tr key={e.Enrollment_ID}>
                      <td><span style={{ cursor: 'pointer', color: '#4f46e5', textDecoration: 'underline' }} onClick={() => viewCourse(e.Course_ID, 'enrolled')}>{e.Course_Title}</span></td>
                      <td>{e.University_Name || '-'}</td>
                      <td>{e.Registration_Date}</td>
                      <td>{e.Grade || '-'}</td>
                      <td>{e.Marks}</td>
                      <td><button className="btn-sm btn-danger" onClick={() => unenroll(e.Course_ID)}>Unenroll</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === 'course-detail' && selectedCourse && (
          <div>
            <button className="btn-sm" onClick={() => { setTab(prevTab); setSelectedCourse(null); }} style={{ marginBottom: 16 }}>← Back</button>
            <div className="detail-card">
              <h2>{selectedCourse.Title}</h2>
              <p className="subtitle" style={{ marginBottom: 16 }}>{selectedCourse.University_Name || 'Independent'}</p>

              {!enrolledIds.includes(selectedCourse.Course_ID) && selectedCourse.Enrollment_Open !== false && (
                <button className="btn-primary" style={{ marginBottom: 16 }} onClick={() => enroll(selectedCourse.Course_ID)}>Enroll in this Course</button>
              )}
              {!enrolledIds.includes(selectedCourse.Course_ID) && selectedCourse.Enrollment_Open === false && (
                <span className="badge badge-closed" style={{ display: 'inline-block', marginBottom: 16 }}>Enrollment Closed</span>
              )}
              {enrolledIds.includes(selectedCourse.Course_ID) && (
                <span className="badge badge-enrolled" style={{ display: 'inline-block', marginBottom: 16 }}>Enrolled</span>
              )}

              <div className="detail-section" style={{ borderTop: 'none', paddingTop: 0 }}>
                <h4>Instructors</h4>
                {selectedCourse.instructors?.length ? (
                  <ul>{selectedCourse.instructors.map(i => <li key={i.User_ID}>{i.Name} — {i.Department}</li>)}</ul>
                ) : <p className="text-muted">No instructors listed</p>}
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
                ) : <p className="text-muted">No content yet</p>}
              </div>
              <div className="detail-section">
                <h4>Topics</h4>
                {selectedCourse.topics?.length ? (
                  <div className="tag-list">{selectedCourse.topics.map(t => <span className="tag" key={t.Topic_ID}>{t.Name}</span>)}</div>
                ) : <p className="text-muted">No topics</p>}
              </div>
              <div className="detail-section">
                <h4>Textbooks</h4>
                {selectedCourse.textbooks?.length ? (
                  <ul>{selectedCourse.textbooks.map(t => <li key={t.ISBN}>{t.Title} (ISBN: {t.ISBN})</li>)}</ul>
                ) : <p className="text-muted">No textbooks</p>}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
