import React, { useState, useEffect } from 'react';
import API from '../api';

export default function InstructorDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('my-courses');
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [contentType, setContentType] = useState('Lecture');
  const [contentBody, setContentBody] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => { loadCourses(); }, []);

  const loadCourses = async () => {
    const res = await API.get(`/teaches/${user.User_ID}`);
    setCourses(res.data);
  };

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const selectCourse = (c) => { setSelectedCourse(c); setTab('course-detail'); };

  const addContent = async (e) => {
    e.preventDefault();
    if (!selectedCourse) return;
    try {
      await API.post('/content', {
        course_id: selectedCourse.Course_ID,
        type: contentType,
        body: contentBody,
      });
      setContentBody('');
      flash('Content added');
      // Refresh detail
      const res = await API.get(`/courses/${selectedCourse.Course_ID}`);
      setSelectedCourse(res.data);
    } catch (err) {
      flash('Error adding content');
    }
  };

  const deleteContent = async (contentId) => {
    await API.delete(`/content/${contentId}`);
    flash('Content deleted');
    const res = await API.get(`/courses/${selectedCourse.Course_ID}`);
    setSelectedCourse(res.data);
  };

  const updateGrade = async (enrollment) => {
    try {
      await API.put('/enrollment/grade', {
        enrollment_id: enrollment.Enrollment_ID,
        marks: enrollment.Marks,
        grade: enrollment.Grade,
      });
      flash('Grade updated');
      const res = await API.get(`/courses/${selectedCourse.Course_ID}`);
      setSelectedCourse(res.data);
    } catch {
      flash('Error updating grade');
    }
  };

  const handleEnrollmentEdit = (enrollmentId, field, value) => {
    setSelectedCourse(prev => ({
      ...prev,
      enrollments: prev.enrollments.map(e =>
        e.Enrollment_ID === enrollmentId ? { ...e, [field]: value } : e
      ),
    }));
  };

  return (
    <div className="dashboard">
      <nav className="sidebar">
        <div className="sidebar-header">
          <h2>Instructor</h2>
          <p>Welcome, {user.Name}</p>
        </div>
        <ul>
          <li className={tab === 'my-courses' ? 'active' : ''} onClick={() => setTab('my-courses')}>📚 My Courses</li>
          {selectedCourse && (
            <li className={tab === 'course-detail' ? 'active' : ''} onClick={() => setTab('course-detail')}>
              📝 {selectedCourse.Title}
            </li>
          )}
        </ul>
        <button className="btn-logout" onClick={onLogout}>Logout</button>
      </nav>
      <main className="main-content">
        {msg && <div className="flash-msg">{msg}</div>}

        {tab === 'my-courses' && (
          <div>
            <h2>My Courses</h2>
            {courses.length === 0 ? (
              <p>You are not assigned to any courses yet. Please contact an administrator.</p>
            ) : (
              <div className="card-grid">
                {courses.map(c => (
                  <div className="course-card" key={c.Course_ID}>
                    <h3>{c.Title}</h3>
                    <p className="subtitle">{c.University_Name || 'Independent'}</p>
                    {c.topics && c.topics.length > 0 && (
                      <div className="tag-list" style={{ marginBottom: 12 }}>
                        {c.topics.map(t => <span className="tag" key={t.Topic_ID}>{t.Name}</span>)}
                      </div>
                    )}
                    <p>{c.enrollments?.length || 0} students enrolled</p>
                    <button className="btn-sm btn-primary" onClick={() => selectCourse(c)}>Manage Content</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'course-detail' && selectedCourse && (
          <div>
            <h2>{selectedCourse.Title} — Course Content</h2>
            <form className="form-card" onSubmit={addContent}>
              <h3>Add New Content</h3>
              <select value={contentType} onChange={e => setContentType(e.target.value)}>
                <option value="Lecture">Lecture</option>
                <option value="Video">Video</option>
                <option value="Assignment">Assignment</option>
                <option value="Quiz">Quiz</option>
                <option value="Reading">Reading</option>
                <option value="Note">Note</option>
              </select>
              <textarea placeholder="Content body/description..." value={contentBody}
                onChange={e => setContentBody(e.target.value)} rows={4} required />
              <button className="btn-primary">Add Content</button>
            </form>
            <h3>Existing Content</h3>
            {selectedCourse.content?.length ? (
              <table className="data-table">
                <thead><tr><th>ID</th><th>Type</th><th>Body</th><th>Actions</th></tr></thead>
                <tbody>
                  {selectedCourse.content.map(c => (
                    <tr key={c.Content_ID}>
                      <td>{c.Content_ID}</td>
                      <td><span className="badge">{c.Type}</span></td>
                      <td>{c.Body}</td>
                      <td><button className="btn-sm btn-danger" onClick={() => deleteContent(c.Content_ID)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p>No content yet. Add some above!</p>}
            <div className="detail-section">
              <h3>Enrolled Students ({selectedCourse.enrollments?.length || 0})</h3>
              {selectedCourse.enrollments?.length ? (
                <table className="data-table">
                  <thead><tr><th>Student</th><th>Registration Date</th><th>Grade</th><th>Marks</th><th>Actions</th></tr></thead>
                  <tbody>
                    {selectedCourse.enrollments.map(e => (
                      <tr key={e.Enrollment_ID}>
                        <td>{e.Student_Name}</td>
                        <td>{e.Registration_Date}</td>
                        <td>
                          <select value={e.Grade || ''} onChange={ev => handleEnrollmentEdit(e.Enrollment_ID, 'Grade', ev.target.value)}>
                            <option value="">—</option>
                            <option value="A+">A+</option>
                            <option value="A">A</option>
                            <option value="A-">A-</option>
                            <option value="B+">B+</option>
                            <option value="B">B</option>
                            <option value="B-">B-</option>
                            <option value="C+">C+</option>
                            <option value="C">C</option>
                            <option value="C-">C-</option>
                            <option value="D">D</option>
                            <option value="F">F</option>
                          </select>
                        </td>
                        <td>
                          <input type="number" min="0" max="100" value={e.Marks}
                            onChange={ev => handleEnrollmentEdit(e.Enrollment_ID, 'Marks', parseInt(ev.target.value) || 0)}
                            style={{width: '70px'}} />
                        </td>
                        <td>
                          <button className="btn-sm btn-success" onClick={() => updateGrade(e)}>Save</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p>No students enrolled yet.</p>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
