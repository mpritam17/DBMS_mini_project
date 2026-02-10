import React, { useState, useEffect } from 'react';
import API from '../api';

export default function AnalystDashboard({ user, onLogout }) {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState({});
  const [enrollPerCourse, setEnrollPerCourse] = useState([]);
  const [enrollOverTime, setEnrollOverTime] = useState([]);
  const [coursesPerUni, setCoursesPerUni] = useState([]);
  const [gradeDist, setGradeDist] = useState([]);
  const [topStudents, setTopStudents] = useState([]);
  const [instrLoad, setInstrLoad] = useState([]);
  const [courses, setCourses] = useState([]);
  const [filterCourse, setFilterCourse] = useState('');

  useEffect(() => { loadAll(); }, []); // eslint-disable-line

  const loadAll = async () => {
    try {
      const [o, epc, eot, cpu, gd, ts, il, c] = await Promise.all([
        API.get('/stats/overview'),
        API.get('/stats/enrollments_per_course'),
        API.get('/stats/enrollments_over_time'),
        API.get('/stats/courses_per_university'),
        API.get('/stats/grade_distribution'),
        API.get('/stats/top_students'),
        API.get('/stats/instructor_load'),
        API.get('/courses'),
      ]);
      setOverview(o.data); setEnrollPerCourse(epc.data); setEnrollOverTime(eot.data);
      setCoursesPerUni(cpu.data); setGradeDist(gd.data); setTopStudents(ts.data);
      setInstrLoad(il.data); setCourses(c.data);
    } catch {}
  };

  const applyFilter = async (courseId) => {
    setFilterCourse(courseId);
    const params = courseId ? { course_id: courseId } : {};
    try {
      const [gd, ts, epc] = await Promise.all([
        API.get('/stats/grade_distribution', { params }),
        API.get('/stats/top_students', { params }),
        API.get('/stats/enrollments_per_course', { params }),
      ]);
      setGradeDist(gd.data); setTopStudents(ts.data); setEnrollPerCourse(epc.data);
    } catch {}
  };

  const maxEnroll = Math.max(...enrollPerCourse.map(e => e.enrollment_count), 1);
  const maxCourseUni = Math.max(...coursesPerUni.map(c => c.course_count), 1);
  const maxGrade = Math.max(...gradeDist.map(g => g.count), 1);

  const CourseFilter = () => (
    <div className="inline-form" style={{ marginBottom: 16 }}>
      <label style={{ color: '#9ca3af', marginRight: 8 }}>Filter by Course:</label>
      <select value={filterCourse} onChange={e => applyFilter(e.target.value)} style={{ minWidth: 200 }}>
        <option value="">All Courses</option>
        {courses.map(c => <option key={c.Course_ID} value={c.Course_ID}>{c.Title}</option>)}
      </select>
      {filterCourse && <button className="btn-sm" onClick={() => applyFilter('')}>Clear</button>}
    </div>
  );

  return (
    <div className="dashboard">
      <nav className="sidebar">
        <div className="sidebar-header">
          <h2>Data Analyst</h2>
          <p>Welcome, {user.Name}</p>
        </div>
        <ul>
          <li className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>📊 Overview</li>
          <li className={tab === 'enrollments' ? 'active' : ''} onClick={() => setTab('enrollments')}>📈 Enrollments</li>
          <li className={tab === 'universities' ? 'active' : ''} onClick={() => setTab('universities')}>🏛 Universities</li>
          <li className={tab === 'grades' ? 'active' : ''} onClick={() => setTab('grades')}>📋 Grades</li>
          <li className={tab === 'students' ? 'active' : ''} onClick={() => setTab('students')}>🎓 Top Students</li>
          <li className={tab === 'instructors' ? 'active' : ''} onClick={() => setTab('instructors')}>👨‍🏫 Instructor Load</li>
        </ul>
        <button className="btn-logout" onClick={onLogout}>Logout</button>
      </nav>
      <main className="main-content">

        {tab === 'overview' && (
          <div>
            <h2>Platform Overview</h2>
            <div className="stat-grid">
              <div className="stat-card"><h3>{overview.total_courses || 0}</h3><p>Courses</p></div>
              <div className="stat-card"><h3>{overview.total_students || 0}</h3><p>Students</p></div>
              <div className="stat-card"><h3>{overview.total_instructors || 0}</h3><p>Instructors</p></div>
              <div className="stat-card"><h3>{overview.total_enrollments || 0}</h3><p>Enrollments</p></div>
              <div className="stat-card"><h3>{overview.total_universities || 0}</h3><p>Universities</p></div>
              <div className="stat-card"><h3>{overview.total_programs || 0}</h3><p>Programs</p></div>
            </div>
          </div>
        )}

        {tab === 'enrollments' && (
          <div>
            <h2>Enrollments per Course</h2>
            <CourseFilter />
            <div className="chart-bars">
              {enrollPerCourse.map(e => (
                <div className="bar-row" key={e.Course_ID}>
                  <span className="bar-label">{e.Title}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(e.enrollment_count / maxEnroll) * 100}%` }}>
                      {e.enrollment_count}
                    </div>
                  </div>
                </div>
              ))}
              {enrollPerCourse.length === 0 && <p>No data available.</p>}
            </div>
            <h2>Enrollments Over Time</h2>
            <table className="data-table">
              <thead><tr><th>Date</th><th>New Enrollments</th></tr></thead>
              <tbody>
                {enrollOverTime.map((e, i) => (
                  <tr key={i}><td>{e.date}</td><td>{e.count}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'universities' && (
          <div>
            <h2>Courses per University</h2>
            <div className="chart-bars">
              {coursesPerUni.map((c, i) => (
                <div className="bar-row" key={i}>
                  <span className="bar-label">{c.university}</span>
                  <div className="bar-track">
                    <div className="bar-fill bar-blue" style={{ width: `${(c.course_count / maxCourseUni) * 100}%` }}>
                      {c.course_count}
                    </div>
                  </div>
                </div>
              ))}
              {coursesPerUni.length === 0 && <p>No data available.</p>}
            </div>
          </div>
        )}

        {tab === 'grades' && (
          <div>
            <h2>Grade Distribution</h2>
            <CourseFilter />
            {gradeDist.length ? (
              <>
                <div className="chart-bars">
                  {gradeDist.map((g, i) => (
                    <div className="bar-row" key={i}>
                      <span className="bar-label">{g.Grade}</span>
                      <div className="bar-track">
                        <div className="bar-fill bar-green" style={{ width: `${(g.count / maxGrade) * 100}%` }}>
                          {g.count}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <table className="data-table" style={{ marginTop: 20 }}>
                  <thead><tr><th>Grade</th><th>Count</th></tr></thead>
                  <tbody>
                    {gradeDist.map((g, i) => <tr key={i}><td>{g.Grade}</td><td>{g.count}</td></tr>)}
                  </tbody>
                </table>
              </>
            ) : <p>No grade data available yet.</p>}
          </div>
        )}

        {tab === 'students' && (
          <div>
            <h2>Top Students by CGPA</h2>
            <CourseFilter />
            {topStudents.length ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th><th>CGPA</th><th>Courses Enrolled</th>
                    {filterCourse && <><th>Marks</th><th>Grade</th></>}
                  </tr>
                </thead>
                <tbody>
                  {topStudents.map((s, i) => (
                    <tr key={i}>
                      <td>{s.Name}</td><td>{s.CGPA}</td><td>{s.courses_enrolled}</td>
                      {filterCourse && <><td>{s.Marks}</td><td>{s.Grade || '-'}</td></>}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p>No student data available.</p>}
          </div>
        )}

        {tab === 'instructors' && (
          <div>
            <h2>Instructor Teaching Load</h2>
            {instrLoad.length ? (
              <table className="data-table">
                <thead><tr><th>Instructor</th><th>Department</th><th>Courses Teaching</th></tr></thead>
                <tbody>
                  {instrLoad.map((il, i) => (
                    <tr key={i}><td>{il.Name}</td><td>{il.Department || '-'}</td><td>{il.courses_teaching}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : <p>No instructor data available.</p>}
          </div>
        )}
      </main>
    </div>
  );
}
