import { useEffect, useMemo, useState } from "react";
import api from "./api.js";

const emptyForm = { name: "", email: "", course: "", year: "1", phone: "" };
const emptyAuth = { name: "", email: "", password: "" };

function readStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => readStoredUser());
  const [authMode, setAuthMode] = useState("login"); // "login" | "register"
  const [authForm, setAuthForm] = useState(emptyAuth);
  const [authLoading, setAuthLoading] = useState(false);

  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function clearAuthState(message = "") {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setStudents([]);
    setEditingId(null);
    setForm(emptyForm);
    if (message) setError(message);
  }

  useEffect(() => {
    function handleLogoutEvent() {
      clearAuthState("Session expired or unauthorized. Please sign in again.");
    }
    window.addEventListener("auth:logout", handleLogoutEvent);
    return () => window.removeEventListener("auth:logout", handleLogoutEvent);
  }, []);

  async function loadStudents(term = search) {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const { data } = await api.get("/students", { params: term ? { search: term } : {} });
      setStudents(data);
    } catch (err) {
      if (err.response?.status !== 401) {
        setError(err.response?.data?.message || "Unable to load students. Check the API URL and backend.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => loadStudents(search), 300);
    return () => clearTimeout(timer);
  }, [token, search]);

  const total = useMemo(() => students.length, [students]);

  function handleAuthChange(event) {
    setAuthForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    setAuthLoading(true);
    setError("");
    setNotice("");
    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        authMode === "login"
          ? { email: authForm.email, password: authForm.password }
          : authForm;
      const { data } = await api.post(endpoint, payload);
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      setAuthForm(emptyAuth);
      setNotice(authMode === "login" ? "Signed in successfully." : "Account created and signed in.");
    } catch (err) {
      setError(err.response?.data?.message || "Authentication failed.");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleChange(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function startEdit(student) {
    setEditingId(student._id);
    setForm({
      name: student.name,
      email: student.email,
      course: student.course,
      year: String(student.year),
      phone: student.phone || ""
    });
    setNotice("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = { ...form, year: Number(form.year) };
      if (editingId) {
        await api.put(`/students/${editingId}`, payload);
        setNotice("Student updated successfully.");
      } else {
        await api.post("/students", payload);
        setNotice("Student added successfully.");
      }
      resetForm();
      await loadStudents(search);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save student.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteStudent(student) {
    if (!window.confirm(`Delete ${student.name}? This cannot be undone.`)) return;
    setError("");
    setNotice("");
    try {
      await api.delete(`/students/${student._id}`);
      setNotice("Student deleted successfully.");
      await loadStudents(search);
      if (editingId === student._id) resetForm();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete student.");
    }
  }

  return (
    <main className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">MERN STACK • CRUD PROJECT</p>
          <h1>Student Management</h1>
          <p className="subtitle">Create, view, update and delete student records.</p>
        </div>
        {token ? (
          <div className="hero-actions">
            <div className="total">
              <strong>{total}</strong>
              <span>Students shown</span>
            </div>
            <div className="user-bar">
              <span>{user?.email || "Authenticated"}</span>
              <button className="button secondary small" type="button" onClick={() => clearAuthState("Signed out.")}>
                Log out
              </button>
            </div>
          </div>
        ) : (
          <div className="total">
            <strong>JWT</strong>
            <span>Auth required</span>
          </div>
        )}
      </header>

      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success" role="status">{notice}</div>}

      {!token ? (
        <section className="panel auth-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">AUTHENTICATION</p>
              <h2>{authMode === "login" ? "Sign in" : "Create account"}</h2>
            </div>
            <button
              className="button secondary"
              type="button"
              onClick={() => {
                setAuthMode((mode) => (mode === "login" ? "register" : "login"));
                setError("");
                setNotice("");
              }}
            >
              {authMode === "login" ? "Need an account? Register" : "Have an account? Sign in"}
            </button>
          </div>
          <form onSubmit={handleAuthSubmit} className="form-grid">
            {authMode === "register" && (
              <label>
                Full name
                <input
                  name="name"
                  value={authForm.name}
                  onChange={handleAuthChange}
                  minLength="2"
                  maxLength="80"
                  required
                  placeholder="e.g. Teja Vardhan"
                />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                value={authForm.email}
                onChange={handleAuthChange}
                required
                placeholder="you@example.com"
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                value={authForm.password}
                onChange={handleAuthChange}
                minLength="8"
                required
                placeholder="At least 8 characters"
              />
            </label>
            <div className="form-actions">
              <button className="button primary" disabled={authLoading}>
                {authLoading ? "Please wait..." : authMode === "login" ? "Sign in" : "Register"}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <>
          <section className="panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">STUDENT DETAILS</p>
                <h2>{editingId ? "Update student" : "Add a student"}</h2>
              </div>
              {editingId && (
                <button className="button secondary" type="button" onClick={resetForm}>
                  Cancel edit
                </button>
              )}
            </div>
            <form onSubmit={handleSubmit} className="form-grid">
              <label>
                Full name
                <input name="name" value={form.name} onChange={handleChange} minLength="2" maxLength="80" required placeholder="e.g. Ananya Rao" />
              </label>
              <label>
                Email address
                <input name="email" type="email" value={form.email} onChange={handleChange} maxLength="120" required placeholder="student@example.com" />
              </label>
              <label>
                Course
                <input name="course" value={form.course} onChange={handleChange} maxLength="80" required placeholder="e.g. Information Technology" />
              </label>
              <label>
                Year of study
                <select name="year" value={form.year} onChange={handleChange} required>
                  {[1, 2, 3, 4, 5, 6].map((year) => (
                    <option key={year} value={year}>Year {year}</option>
                  ))}
                </select>
              </label>
              <label>
                Phone number <span className="muted">(optional)</span>
                <input name="phone" value={form.phone} onChange={handleChange} maxLength="20" placeholder="e.g. 9876543210" />
              </label>
              <div className="form-actions">
                <button className="button primary" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Save changes" : "Add student"}
                </button>
                <button className="button secondary" type="button" onClick={resetForm}>
                  Clear
                </button>
              </div>
            </form>
          </section>

          <section className="panel">
            <div className="section-heading list-heading">
              <div>
                <p className="eyebrow">RECORDS</p>
                <h2>Student list</h2>
              </div>
              <input
                className="search"
                aria-label="Search students"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email or course..."
              />
            </div>
            {loading ? (
              <p className="empty">Loading student records...</p>
            ) : students.length === 0 ? (
              <p className="empty">No students found. Add a student using the form above.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Course</th>
                      <th>Year</th>
                      <th>Phone</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => (
                      <tr key={student._id}>
                        <td data-label="Name"><strong>{student.name}</strong></td>
                        <td data-label="Email">{student.email}</td>
                        <td data-label="Course">{student.course}</td>
                        <td data-label="Year">Year {student.year}</td>
                        <td data-label="Phone">{student.phone || "—"}</td>
                        <td data-label="Actions">
                          <div className="actions">
                            <button className="button small secondary" onClick={() => startEdit(student)}>Edit</button>
                            <button className="button small danger" onClick={() => deleteStudent(student)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <footer>Student Management System · React · Express · MongoDB</footer>
    </main>
  );
}