
import { useEffect, useState } from "react";
import "./Admin.css";

import {
  readCampusComplaints,
  saveCampusComplaints,
} from "./complaints.js";

const NOTICE_KEY = "campuscopilot_notices";
const DOCUMENT_KEY = "campuscopilot_documents";
const FAQ_KEY = "campuscopilot_faqs";

const readSavedData = (key) => {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

function Admin() {
  const [activeTab, setActiveTab] = useState("Dashboard");

  const [documents, setDocuments] = useState(() =>
    readSavedData(DOCUMENT_KEY)
  );

  const [complaints, setComplaints] = useState(() =>
    readCampusComplaints()
  );

  const [notices, setNotices] = useState(() =>
    readSavedData(NOTICE_KEY)
  );

  const [faqs, setFaqs] = useState(() =>
    readSavedData(FAQ_KEY)
  );

  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeText, setNoticeText] = useState("");
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [search, setSearch] = useState("");
  const [aiSearch, setAiSearch] = useState("");

  const navigation = [
    { name: "Dashboard", icon: "▦" },
    { name: "Documents", icon: "▤" },
    { name: "Complaints", icon: "▧" },
    { name: "Notices", icon: "▣" },
    { name: "FAQs", icon: "?" },
  ];

  const persistData = (key, data, setter) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      setter(data);
      return true;
    } catch (error) {
      console.error("Storage error:", error);
      alert("Could not save data. Browser storage may be full.");
      return false;
    }
  };

  useEffect(() => {
    const refreshComplaints = () => {
      setComplaints(readCampusComplaints());
    };

    const refreshNotices = () => {
      setNotices(readSavedData(NOTICE_KEY));
    };

    const refreshDocuments = () => {
      setDocuments(readSavedData(DOCUMENT_KEY));
    };

    const refreshFaqs = () => {
      setFaqs(readSavedData(FAQ_KEY));
    };

    window.addEventListener("campusComplaintsUpdated", refreshComplaints);
    window.addEventListener("campusNoticesUpdated", refreshNotices);
    window.addEventListener("campusDocumentsUpdated", refreshDocuments);
    window.addEventListener("campusFaqsUpdated", refreshFaqs);

    window.addEventListener("storage", refreshComplaints);
    window.addEventListener("storage", refreshNotices);
    window.addEventListener("storage", refreshDocuments);
    window.addEventListener("storage", refreshFaqs);

    return () => {
      window.removeEventListener("campusComplaintsUpdated", refreshComplaints);
      window.removeEventListener("campusNoticesUpdated", refreshNotices);
      window.removeEventListener("campusDocumentsUpdated", refreshDocuments);
      window.removeEventListener("campusFaqsUpdated", refreshFaqs);

      window.removeEventListener("storage", refreshComplaints);
      window.removeEventListener("storage", refreshNotices);
      window.removeEventListener("storage", refreshDocuments);
      window.removeEventListener("storage", refreshFaqs);
    };
  }, []);

  const changeTab = (tab) => {
    setActiveTab(tab);
    setSearch("");

    if (tab === "Complaints") {
      setComplaints(readCampusComplaints());
    }

    if (tab === "Notices") {
      setNotices(readSavedData(NOTICE_KEY));
    }

    if (tab === "Documents") {
      setDocuments(readSavedData(DOCUMENT_KEY));
    }

    if (tab === "FAQs") {
      setFaqs(readSavedData(FAQ_KEY));
    }
  };

  const updateComplaint = (id, newStatus) => {
    const current = readCampusComplaints();

    const updated = current.map((complaint) =>
      complaint.id === id
        ? { ...complaint, status: newStatus }
        : complaint
    );

    if (saveCampusComplaints(updated)) {
      setComplaints(updated);
    } else {
      alert("Could not update complaint status.");
    }
  };

  const addDocument = (event) => {
    const files = Array.from(event.target.files || []);

    if (!files.length) return;

    const current = readSavedData(DOCUMENT_KEY);

    const newDocuments = files.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      name: file.name,
      type: file.type || "Document",
      size: (file.size / 1024).toFixed(1) + " KB",
      date: new Date().toLocaleDateString("en-IN"),
    }));

    const updated = [...newDocuments, ...current];

    if (persistData(DOCUMENT_KEY, updated, setDocuments)) {
      window.dispatchEvent(new Event("campusDocumentsUpdated"));
      event.target.value = "";
    }
  };

  const deleteDocument = (id) => {
    const current = readSavedData(DOCUMENT_KEY);
    const updated = current.filter((doc) => doc.id !== id);

    if (persistData(DOCUMENT_KEY, updated, setDocuments)) {
      window.dispatchEvent(new Event("campusDocumentsUpdated"));
    }
  };

  // PUBLISH NOTICE - READS LATEST STORAGE BEFORE SAVING.
  const addNotice = (event) => {
    event.preventDefault();

    const title = noticeTitle.trim();
    const description = noticeText.trim();

    if (!title || !description) {
      alert("Please fill in all notice details.");
      return;
    }

    try {
      const current = readSavedData(NOTICE_KEY);

      const newNotice = {
        id: `${Date.now()}-${Math.random()}`,
        title,
        text: description,
        category: "GENERAL",
        date: new Date().toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      };

      const updated = [newNotice, ...current];

      localStorage.setItem(NOTICE_KEY, JSON.stringify(updated));

      const verified = readSavedData(NOTICE_KEY);

      if (!verified.some((notice) => notice.id === newNotice.id)) {
        throw new Error("Saved notice could not be verified.");
      }

      setNotices(verified);
      window.dispatchEvent(new Event("campusNoticesUpdated"));

      setNoticeTitle("");
      setNoticeText("");

      alert("Notice published and saved successfully!");
    } catch (error) {
      console.error("Notice saving error:", error);
      alert("Notice could not be saved. Check browser storage.");
    }
  };

  const deleteNotice = (id) => {
    const current = readSavedData(NOTICE_KEY);
    const updated = current.filter((notice) => notice.id !== id);

    if (persistData(NOTICE_KEY, updated, setNotices)) {
      window.dispatchEvent(new Event("campusNoticesUpdated"));
    }
  };

  const addFaq = (event) => {
    event.preventDefault();

    if (!faqQuestion.trim() || !faqAnswer.trim()) {
      alert("Please enter both the question and answer.");
      return;
    }

    const current = readSavedData(FAQ_KEY);

    const newFaq = {
      id: `${Date.now()}-${Math.random()}`,
      question: faqQuestion.trim(),
      answer: faqAnswer.trim(),
    };

    const updated = [newFaq, ...current];

    if (persistData(FAQ_KEY, updated, setFaqs)) {
      window.dispatchEvent(new Event("campusFaqsUpdated"));
      setFaqQuestion("");
      setFaqAnswer("");
      alert("FAQ added successfully!");
    }
  };

  const deleteFaq = (id) => {
    const current = readSavedData(FAQ_KEY);
    const updated = current.filter((faq) => faq.id !== id);

    if (persistData(FAQ_KEY, updated, setFaqs)) {
      window.dispatchEvent(new Event("campusFaqsUpdated"));
    }
  };

  const filteredComplaints = complaints.filter((complaint) =>
    `${complaint.student || ""} ${complaint.subject || ""} ${
      complaint.category || ""
    } ${complaint.status || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredDocuments = documents.filter((document) =>
    (document.name || "").toLowerCase().includes(search.toLowerCase())
  );

  const filteredNotices = notices.filter((notice) =>
    `${notice.title || ""} ${notice.text || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredFaqs = faqs.filter((faq) =>
    `${faq.question || ""} ${faq.answer || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const handleAiSearch = (event) => {
    event.preventDefault();

    const value = aiSearch.trim();
    if (!value) return;

    const query = value.toLowerCase();

    if (query.includes("complaint")) {
      changeTab("Complaints");
    } else if (query.includes("notice")) {
      changeTab("Notices");
    } else if (query.includes("document")) {
      changeTab("Documents");
    } else if (query.includes("faq")) {
      changeTab("FAQs");
    } else {
      changeTab("Dashboard");
    }

    setSearch(value);
  };

  const renderDashboard = () => (
    <>
      <section className="welcome-section">
        <div>
          <div className="welcome-date">ADMINISTRATION OVERVIEW</div>
          <h1>Welcome to your <span>workspace</span> 👋</h1>
          <p>
            Manage campus information, student concerns and knowledge resources.
          </p>
        </div>

        <div className="welcome-decoration">
          <div className="decoration-circle circle-one" />
          <div className="decoration-circle circle-two" />
          <div className="decoration-star">✦</div>
        </div>
      </section>

      <section className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon stat-purple">📄</div>
          <div className="stat-label">TOTAL DOCUMENTS</div>
          <h2>{documents.length}</h2>
          <p>Uploaded resources</p>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-blue">📢</div>
          <div className="stat-label">PUBLISHED NOTICES</div>
          <h2>{notices.length}</h2>
          <p>Campus announcements</p>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-orange">☷</div>
          <div className="stat-label">TOTAL COMPLAINTS</div>
          <h2>{complaints.length}</h2>
          <p>Student concerns</p>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-green">❔</div>
          <div className="stat-label">FAQ RESOURCES</div>
          <h2>{faqs.length}</h2>
          <p>Student knowledge resources</p>
        </div>
      </section>

      <section className="ai-section">
        <div className="ai-heading">
          <div className="ai-sparkle">✦</div>
          <div>
            <h2>CampusCopilot Assistant</h2>
            <p>Search your campus dashboard using keywords.</p>
          </div>
        </div>

        <form className="ai-search-box" onSubmit={handleAiSearch}>
          <span>⌕</span>
          <input
            value={aiSearch}
            onChange={(event) => setAiSearch(event.target.value)}
            placeholder="Try searching complaints, notices, documents or FAQs..."
          />
          <button type="submit">Search →</button>
        </form>

        <div className="suggestions">
          <span>TRY:</span>
          {["Complaints", "Notices", "Documents", "FAQs"].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setAiSearch(item);
                changeTab(item);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section className="dashboard-columns">
        <div className="content-card">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">CAMPUS UPDATES</div>
              <h2>Recent Notices</h2>
            </div>
            <button className="view-all" onClick={() => changeTab("Notices")}>
              View all →
            </button>
          </div>

          {notices.length === 0 ? (
            <p className="empty-message">No notices published yet.</p>
          ) : (
            notices.slice(0, 5).map((notice) => (
              <article className="notice-item" key={notice.id}>
                <div className="notice-icon">📢</div>
                <div>
                  <strong>{notice.title}</strong>
                  <p>{notice.text}</p>
                  <small>{notice.date}</small>
                </div>
              </article>
            ))
          )}
        </div>

        <div className="content-card">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">QUICK ACTIONS</div>
              <h2>Manage Workspace</h2>
            </div>
          </div>

          <div className="quick-actions">
            {navigation.slice(1).map((item) => (
              <button key={item.name} onClick={() => changeTab(item.name)}>
                <span>{item.icon}</span>
                Manage {item.name}
                <b>→</b>
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );

  const renderDocuments = () => (
    <section className="content-card full-page-card">
      <div className="section-heading">
        <div>
          <div className="section-eyebrow">RESOURCE LIBRARY</div>
          <h2>Document Management</h2>
        </div>
        <span className="count-badge">{documents.length} Files</span>
      </div>

      <p className="section-description">
        Add and manage campus documents.
      </p>

      <div className="upload-area">
        <div className="upload-icon">☁</div>
        <h3>Upload your documents</h3>
        <p>Supported formats: PDF, DOC, DOCX and TXT</p>

        <label className="primary-button" htmlFor="document-upload">
          Choose Files
        </label>

        <input
          id="document-upload"
          type="file"
          accept=".pdf,.doc,.docx,.txt"
          multiple
          onChange={addDocument}
          hidden
        />
      </div>

      <div className="section-heading list-heading">
        <h2>Uploaded Documents</h2>
        <input
          className="search-input"
          placeholder="Search documents..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <div className="resource-list">
        {filteredDocuments.map((document) => (
          <article className="resource-item" key={document.id}>
            <div className="resource-icon">📄</div>
            <div className="resource-info">
              <strong>{document.name}</strong>
              <span>{document.size} · {document.date}</span>
            </div>
            <button
              className="delete-button"
              onClick={() => deleteDocument(document.id)}
            >
              Delete
            </button>
          </article>
        ))}

        {filteredDocuments.length === 0 && (
          <p className="empty-message">No documents found.</p>
        )}
      </div>
    </section>
  );

  const renderComplaints = () => (
    <section className="content-card full-page-card">
      <div className="section-heading">
        <div>
          <div className="section-eyebrow">STUDENT SUPPORT</div>
          <h2>Student Complaints</h2>
        </div>
        <span className="count-badge">{complaints.length} Total</span>
      </div>

      <p className="section-description">
        Review student concerns and update their status.
      </p>

      <input
        className="search-input complaint-search"
        placeholder="Search by student, subject, category or status..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Complaint</th>
              <th>Category</th>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {filteredComplaints.map((complaint) => (
              <tr key={complaint.id}>
                <td><strong>{complaint.student || "Student"}</strong></td>
                <td>
                  <strong>{complaint.subject || "No subject"}</strong>
                  <p className="table-description">
                    {complaint.description || ""}
                  </p>
                </td>
                <td>{complaint.category || "General"}</td>
                <td>{complaint.date || "—"}</td>
                <td>
                  <select
                    className={`status-select ${(complaint.status || "Pending")
                      .toLowerCase()
                      .replace(/\s+/g, "-")}`}
                    value={complaint.status || "Pending"}
                    onChange={(event) =>
                      updateComplaint(complaint.id, event.target.value)
                    }
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredComplaints.length === 0 && (
          <p className="empty-message">No matching complaints found.</p>
        )}
      </div>
    </section>
  );

  const renderNotices = () => (
    <>
      <section className="content-card full-page-card">
        <div className="section-eyebrow">CAMPUS COMMUNICATION</div>
        <h2>Publish a Notice</h2>
        <p className="section-description">
          Create an announcement for students.
        </p>

        <form className="admin-form" onSubmit={addNotice}>
          <label htmlFor="notice-title">Notice Title</label>
          <input
            id="notice-title"
            value={noticeTitle}
            onChange={(event) => setNoticeTitle(event.target.value)}
            placeholder="Enter notice title"
            required
          />

          <label htmlFor="notice-text">Notice Description</label>
          <textarea
            id="notice-text"
            rows="5"
            value={noticeText}
            onChange={(event) => setNoticeText(event.target.value)}
            placeholder="Enter notice details"
            required
          />

          <button className="primary-button" type="submit">
            Publish Notice →
          </button>
        </form>
      </section>

      <section className="content-card full-page-card">
        <div className="section-heading">
          <h2>Published Notices ({notices.length})</h2>
          <input
            className="search-input"
            placeholder="Search notices..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="created-list">
          {filteredNotices.map((notice) => (
            <article className="created-item" key={notice.id}>
              <div>
                <strong>{notice.title}</strong>
                <p>{notice.text}</p>
                <small>{notice.date}</small>
              </div>
              <button
                className="delete-button"
                onClick={() => deleteNotice(notice.id)}
              >
                Delete
              </button>
            </article>
          ))}

          {filteredNotices.length === 0 && (
            <p className="empty-message">No notices found.</p>
          )}
        </div>
      </section>
    </>
  );

  const renderFaqs = () => (
    <>
      <section className="content-card full-page-card">
        <div className="section-eyebrow">KNOWLEDGE CENTRE</div>
        <h2>Add a Frequently Asked Question</h2>
        <p className="section-description">
          Create useful question-and-answer resources for students.
        </p>

        <form className="admin-form" onSubmit={addFaq}>
          <label htmlFor="faq-question">Question</label>
          <input
            id="faq-question"
            value={faqQuestion}
            onChange={(event) => setFaqQuestion(event.target.value)}
            placeholder="Enter a question"
            required
          />

          <label htmlFor="faq-answer">Answer</label>
          <textarea
            id="faq-answer"
            rows="4"
            value={faqAnswer}
            onChange={(event) => setFaqAnswer(event.target.value)}
            placeholder="Enter the answer"
            required
          />

          <button className="primary-button" type="submit">
            Add FAQ →
          </button>
        </form>
      </section>

      <section className="content-card full-page-card">
        <div className="section-heading">
          <h2>Available FAQs ({faqs.length})</h2>
          <input
            className="search-input"
            placeholder="Search FAQs..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="created-list">
          {filteredFaqs.map((faq) => (
            <article className="created-item" key={faq.id}>
              <div>
                <strong>{faq.question}</strong>
                <p>{faq.answer}</p>
              </div>
              <button
                className="delete-button"
                onClick={() => deleteFaq(faq.id)}
              >
                Delete
              </button>
            </article>
          ))}

          {filteredFaqs.length === 0 && (
            <p className="empty-message">No FAQs found.</p>
          )}
        </div>
      </section>
    </>
  );

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="brand">
          <div className="brand-icon">✦</div>
          <div>
            <h2>Campus<span>Copilot</span></h2>
            <p>ADMIN CONSOLE</p>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${activeTab === item.name ? "active" : ""}`}
              onClick={() => changeTab(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">✦</div>
            <h3>CampusCopilot</h3>
            <p>Your central workspace for managing campus resources.</p>
          </div>

          <div className="sidebar-profile">
            <div className="avatar">AD</div>
            <div className="profile-info">
              <strong>Administrator</strong>
              <span>Admin demo mode</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            CampusCopilot <span>/</span> {activeTab}
          </div>

          <div className="topbar-actions">
            <div className="campus-status">
              <span className="status-dot" />
              System Online
            </div>
            <div className="top-avatar">AD</div>
          </div>
        </header>

        <div className="page-content">
          {activeTab === "Dashboard" && renderDashboard()}
          {activeTab === "Documents" && renderDocuments()}
          {activeTab === "Complaints" && renderComplaints()}
          {activeTab === "Notices" && renderNotices()}
          {activeTab === "FAQs" && renderFaqs()}

          <footer className="admin-footer">
            © 2026 CampusCopilot · Admin Workspace
          </footer>
        </div>
      </main>
    </div>
  );
}

export default Admin;
