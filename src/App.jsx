
import { useEffect, useRef, useState } from "react";
import "./App.css";
import Admin from "./Admin.jsx";
import {
  readCampusComplaints,
  saveCampusComplaints,
} from "./complaints.js";

// -------------------- STORAGE HELPERS --------------------

const PROFILE_KEY = "campuscopilot_student_profile";
const SETTINGS_KEY = "campuscopilot_user_settings";

const defaultProfile = {
  name: "Anurag Raghuwanshi",
  studentId: "",
  course: "",
  year: "",
  email: "",
  phone: "",
};

const defaultSettings = {
  emailNotifications: true,
  noticeNotifications: true,
  eventNotifications: true,
  complaintNotifications: true,
  compactMode: false,
};

function readSavedData(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");

    if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
      return { ...fallback };
    }

    return { ...fallback, ...saved };
  } catch {
    return { ...fallback };
  }
}

function getInitials(name) {
  return String(name || "Student")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

// -------------------- DEFAULT CAMPUS DATA --------------------

const defaultNotices = [
  {
    category: "ACADEMIC",
    title: "End Semester Examination Schedule",
    description: "The examination timetable for the upcoming semester has been released.",
    date: "16 Nov 2026",
    color: "blue",
  },
  {
    category: "GENERAL",
    title: "Library Timings Updated",
    description: "The central library will remain open until 8:00 PM on weekdays.",
    date: "15 Nov 2026",
    color: "purple",
  },
  {
    category: "EVENT",
    title: "Annual Technical Fest 2026",
    description: "Registrations are now open for technical and cultural competitions.",
    date: "14 Nov 2026",
    color: "orange",
  },
];

function getCampusNotices() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("campuscopilot_notices") || "[]"
    );

    if (!Array.isArray(saved)) return defaultNotices;

    const formatted = saved.map((notice) => ({
      category: notice.category || "GENERAL",
      title: notice.title || "Campus Notice",
      description: notice.text || notice.description || "",
      date: notice.date || "Recently added",
      color: notice.color || "purple",
    }));

    return [...formatted, ...defaultNotices];
  } catch {
    return defaultNotices;
  }
}

function getCampusFAQs() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("campuscopilot_faqs") || "[]"
    );

    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

const events = [
  {
    id: "tech-innovation-summit",
    name: "Tech Innovation Summit",
    type: "Technology",
    date: "22 Nov",
    icon: "💡",
  },
  {
    id: "campus-cultural-fest",
    name: "Campus Cultural Fest",
    type: "Cultural",
    date: "28 Nov",
    icon: "🎭",
  },
  {
    id: "ai-machine-learning-workshop",
    name: "AI & Machine Learning Workshop",
    type: "Workshop",
    date: "03 Dec",
    icon: "🤖",
  },
];

const REGISTRATION_KEY = "campuscopilot_event_registrations";

function readEventRegistrations() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(REGISTRATION_KEY) || "[]"
    );

    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveEventRegistrations(registrations) {
  try {
    localStorage.setItem(
      REGISTRATION_KEY,
      JSON.stringify(registrations)
    );

    window.dispatchEvent(
      new Event("campusEventRegistrationsUpdated")
    );

    return true;
  } catch {
    return false;
  }
}

// -------------------- ASSISTANT HELPERS --------------------

function normaliseText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^\w\s%]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsAny(text, words) {
  return words.some((word) => text.includes(word));
}

function getFAQQuestion(item) {
  return item.question || item.title || item.faq || item.name || "";
}

function getFAQAnswer(item) {
  return item.answer || item.response || item.description || item.text || "";
}

function searchCampusFAQs(question, faqs) {
  const query = normaliseText(question);

  const stopWords = [
    "what", "when", "where", "which", "who", "why",
    "how", "can", "could", "would", "should", "tell",
    "me", "about", "please", "the", "is", "are",
    "do", "does", "my", "i", "for", "of", "in",
    "to", "and", "a", "an", "on", "at", "from",
    "college", "campus", "information",
  ];

  const queryWords = query
    .split(" ")
    .filter((word) => word.length > 2 && !stopWords.includes(word));

  if (!queryWords.length) return null;

  let bestMatch = null;
  let bestScore = 0;

  faqs.forEach((faq) => {
    const faqQuestion = normaliseText(getFAQQuestion(faq));
    const faqAnswer = normaliseText(getFAQAnswer(faq));
    const combined = `${faqQuestion} ${faqAnswer}`;

    let score = 0;

    queryWords.forEach((word) => {
      if (faqQuestion.includes(word)) score += 3;
      else if (faqAnswer.includes(word)) score += 1;
    });

    if (faqQuestion && query.includes(faqQuestion)) score += 5;

    if (combined && score > bestScore) {
      bestScore = score;
      bestMatch = faq;
    }
  });

  return bestScore >= 2 ? bestMatch : null;
}

function generateAssistantResponse(question, data) {
  const query = normaliseText(question);

  const {
    notices = [],
    complaints = [],
    registrations = [],
    faqs = [],
    previousQuestion = "",
  } = data;

  if (!query) {
    return "Please type a question so I can help you.";
  }

  const isFollowUp = containsAny(query, [
    "tell me more",
    "more details",
    "explain more",
    "what about that",
    "and then",
    "continue",
    "elaborate",
    "more information",
  ]);

  if (isFollowUp && previousQuestion) {
    return generateAssistantResponse(previousQuestion, {
      ...data,
      previousQuestion: "",
    });
  }

  if (
    /^(hi|hello|hey|hii|good morning|good afternoon|good evening|namaste)\b/.test(
      query
    )
  ) {
    return "Hello! 👋 Welcome to CampusCopilot.\n\nI can help you explore campus notices, examinations, events, registrations, complaints, library updates and other campus information.\n\nWhat would you like to know today?";
  }

  if (containsAny(query, ["thank", "thanks", "thank you"])) {
    return "You're welcome! 😊 Happy to help. Feel free to ask me another campus-related question.";
  }

  if (
    containsAny(query, [
      "who are you",
      "your name",
      "what can you do",
      "help me",
      "what do you do",
      "your features",
    ])
  ) {
    return "I'm CampusCopilot, your campus information assistant. ✨\n\nI can help you with:\n\n• Campus notices and announcements\n• Examination updates and schedules\n• Events and workshops\n• Event registrations\n• Complaint status\n• Library information\n• Academic information available in the portal\n• Frequently asked questions\n• Fees, scholarships and placements when verified information is available\n\nAsk me a question in your own words!";
  }

  const faqMatch = searchCampusFAQs(question, faqs);

  if (faqMatch) {
    const faqQuestion = getFAQQuestion(faqMatch);
    const faqAnswer = getFAQAnswer(faqMatch);

    if (faqAnswer) {
      return `I found a relevant campus FAQ:\n\nQ: ${faqQuestion}\n\nA: ${faqAnswer}`;
    }
  }

  // Complaints
  if (
    containsAny(query, [
      "complaint",
      "grievance",
      "issue status",
      "my request",
      "problem reported",
      "complaint status",
      "complaints",
    ])
  ) {
    if (!complaints.length) {
      return "You haven't submitted any complaints yet.\n\nYou can submit a complaint from the Complaints section of your Student Portal.";
    }

    const pending = complaints.filter(
      (item) => normaliseText(item.status) === "pending"
    );

    const resolved = complaints.filter(
      (item) => normaliseText(item.status) === "resolved"
    );

    const other = complaints.length - pending.length - resolved.length;

    const details = complaints
      .slice(0, 10)
      .map(
        (item) =>
          `• ${item.subject || "Untitled complaint"} — ${
            item.status || "Status unavailable"
          }`
      )
      .join("\n");

    return `Here is your complaint summary:\n\nTotal complaints: ${complaints.length}\nPending: ${pending.length}\nResolved: ${resolved.length}${
      other > 0 ? `\nOther statuses: ${other}` : ""
    }\n\nYour recent complaints:\n${details}\n\nOpen the Complaints section to see your complete complaint details.`;
  }

  // Event registrations
  if (
    containsAny(query, [
      "registered",
      "registration",
      "register",
      "my events",
      "joined event",
      "enrolled in event",
      "cancel registration",
    ])
  ) {
    if (!registrations.length) {
      return "You haven't registered for any campus events yet.\n\nVisit the Events section to explore available activities and register.";
    }

    const details = registrations
      .map(
        (item) => `• ${item.eventName} (${item.date})`
      )
      .join("\n");

    return `You are registered for ${registrations.length} event(s):\n\n${details}\n\nYou can view or cancel your registrations in the Events section.`;
  }

  // Events
  if (
    containsAny(query, [
      "event",
      "workshop",
      "fest",
      "summit",
      "activity",
      "activities",
      "competition",
      "cultural",
      "technical",
    ])
  ) {
    const matchingEvents = events.filter((event) => {
      const words = query
        .split(" ")
        .filter((word) => word.length > 3);

      const eventText = normaliseText(
        `${event.name} ${event.type}`
      );

      return (
        words.length === 0 ||
        words.some((word) => eventText.includes(word)) ||
        containsAny(query, [
          "upcoming",
          "available",
          "all events",
        ])
      );
    });

    const list = matchingEvents.length ? matchingEvents : events;

    const details = list
      .map((event) => {
        const registered = registrations.some(
          (item) => item.eventId === event.id
        );

        return `• ${event.name} — ${event.type}, ${event.date}${
          registered ? " (You are registered)" : ""
        }`;
      })
      .join("\n");

    return `Here are the campus events currently listed in the portal:\n\n${details}\n\nVisit the Events section to register or manage your registrations.`;
  }

  // Library
  if (
    containsAny(query, [
      "library",
      "books",
      "book issue",
      "reading room",
      "library timing",
      "library hours",
    ])
  ) {
    const libraryNotices = notices.filter((notice) =>
      normaliseText(
        `${notice.title} ${notice.description} ${notice.category}`
      ).includes("library")
    );

    if (libraryNotices.length) {
      const details = libraryNotices
        .map(
          (notice) =>
            `• ${notice.title}\n  ${notice.description}\n  Date: ${notice.date}`
        )
        .join("\n\n");

      return `Here is the library information available in the campus portal:\n\n${details}\n\nFor other library rules or book availability, please contact the library.`;
    }

    return "I couldn't find a library announcement in the currently available campus data.\n\nPlease check the Notices section or contact the library for verified timings, book availability and rules.";
  }

  // Examinations
  if (
    containsAny(query, [
      "exam",
      "examination",
      "timetable",
      "time table",
      "date sheet",
      "semester test",
      "internal test",
      "end sem",
      "end semester",
      "result",
      "results",
      "exam date",
    ])
  ) {
    const examNotices = notices.filter((notice) =>
      containsAny(
        normaliseText(
          `${notice.title} ${notice.description} ${notice.category}`
        ),
        [
          "exam",
          "examination",
          "timetable",
          "time table",
          "semester",
          "result",
          "date sheet",
        ]
      )
    );

    if (!examNotices.length) {
      return "I couldn't find a specific examination update in the currently available campus notices.\n\nPlease check the Notices section or contact your department for the official examination timetable and results.";
    }

    const details = examNotices
      .map(
        (notice) =>
          `• ${notice.title}\n  ${notice.description}\n  Date: ${notice.date}`
      )
      .join("\n\n");

    return `Here are the examination-related announcements I found:\n\n${details}\n\nPlease refer to the official notice for the final examination details.`;
  }

  // Notices
  if (
    containsAny(query, [
      "notice",
      "notices",
      "announcement",
      "announcements",
      "update",
      "updates",
      "circular",
      "latest news",
      "campus news",
      "holiday",
      "holidays",
    ])
  ) {
    const matchingNotices = notices.filter((notice) => {
      const text = normaliseText(
        `${notice.title} ${notice.description} ${notice.category}`
      );

      const words = query
        .split(" ")
        .filter((word) => word.length > 3);

      return (
        containsAny(query, [
          "latest",
          "all notices",
          "show notices",
          "campus notices",
          "announcements",
          "updates",
        ]) || words.some((word) => text.includes(word))
      );
    });

    const list = matchingNotices.length
      ? matchingNotices
      : notices;

    if (!list.length) {
      return "There are no notices available in the campus portal right now.";
    }

    const details = list
      .slice(0, 8)
      .map(
        (notice) =>
          `• ${notice.title}\n  ${notice.description}\n  Date: ${notice.date}`
      )
      .join("\n\n");

    return `Here are the relevant campus notices:\n\n${details}\n\nYou can visit the Notices section to search all published announcements.`;
  }

  // Attendance
  if (
    containsAny(query, [
      "attendance",
      "attendance percentage",
      "attendance record",
      "attendance shortage",
      "75 percent",
      "75%",
      "absent",
      "present percentage",
    ])
  ) {
    return "Your personal attendance record is not connected to the current demo.\n\nI don't want to guess your attendance percentage or college attendance rules.\n\nPlease check with your department or faculty coordinator. Your teammates can connect attendance records through the backend later.";
  }

  // Fees
  if (
    containsAny(query, [
      "fee",
      "fees",
      "payment",
      "tuition",
      "due amount",
      "fee structure",
      "fee submission",
      "pay fees",
    ])
  ) {
    return "Verified fee details and payment records are not currently available in the campus data.\n\nPlease contact the accounts department or check the official college website for the fee structure, due dates and payment instructions.";
  }

  // Scholarships
  if (
    containsAny(query, [
      "scholarship",
      "scholarships",
      "financial aid",
      "stipend",
      "scholarship form",
    ])
  ) {
    return "I don't currently have verified scholarship information connected to the portal.\n\nPlease contact your college scholarship section or check the relevant government scholarship portal for eligibility, deadlines and application details.";
  }

  // Academics
  if (
    containsAny(query, [
      "syllabus",
      "subject",
      "subjects",
      "course",
      "courses",
      "academic",
      "academics",
      "semester",
      "curriculum",
      "study material",
      "notes",
      "practical",
      "lab",
    ])
  ) {
    return "I can help with academic announcements that are published in the Notices section, but your personal course syllabus, subject list and study materials are not currently connected.\n\nPlease check with your department or faculty for verified academic documents.";
  }

  // Assignments
  if (
    containsAny(query, [
      "assignment",
      "assignments",
      "homework",
      "project submission",
      "submission date",
      "internal assessment",
    ])
  ) {
    return "Assignment details and submission deadlines are not currently available in my connected campus data.\n\nPlease check with your faculty or department. Once assignment information is added to the portal, I can help retrieve it.";
  }

  // Placements
  if (
    containsAny(query, [
      "placement",
      "placements",
      "internship",
      "internships",
      "job",
      "jobs",
      "company visit",
      "campus drive",
      "recruitment",
      "interview",
    ])
  ) {
    const placementNotices = notices.filter((notice) =>
      containsAny(
        normaliseText(
          `${notice.title} ${notice.description} ${notice.category}`
        ),
        [
          "placement",
          "internship",
          "recruitment",
          "company",
          "interview",
          "job",
        ]
      )
    );

    if (placementNotices.length) {
      const details = placementNotices
        .map(
          (notice) =>
            `• ${notice.title}\n  ${notice.description}\n  Date: ${notice.date}`
        )
        .join("\n\n");

      return `I found these placement-related announcements:\n\n${details}\n\nCheck the official placement cell for further details.`;
    }

    return "I couldn't find any placement or internship announcements in the currently available campus data.\n\nPlease check with your placement cell for company visits, eligibility criteria, internship opportunities and interview schedules.";
  }

  // Hostel
  if (
    containsAny(query, [
      "hostel",
      "room allocation",
      "hostel fee",
      "mess",
      "accommodation",
    ])
  ) {
    const hostelNotices = notices.filter((notice) =>
      normaliseText(
        `${notice.title} ${notice.description}`
      ).includes("hostel")
    );

    if (hostelNotices.length) {
      return hostelNotices
        .map(
          (notice) =>
            `${notice.title}\n${notice.description}\nDate: ${notice.date}`
        )
        .join("\n\n");
    }

    return "Hostel and accommodation information is not currently available in the campus data. Please contact the hostel office for verified details.";
  }

  // Transport
  if (
    containsAny(query, [
      "transport",
      "bus",
      "bus timing",
      "bus route",
      "college bus",
      "vehicle",
    ])
  ) {
    return "College transport routes and bus timings are not currently available in the connected campus data. Please contact the transport office for accurate route and schedule information.";
  }

  // Contact
  if (
    containsAny(query, [
      "contact",
      "administration",
      "admin office",
      "office timing",
      "principal",
      "department office",
      "faculty contact",
    ])
  ) {
    return "I don't currently have verified contact numbers or office timings connected to the portal. Please refer to your college's official website or contact the administration office.";
  }

  // Fallback notice matching
  const queryWords = query
    .split(" ")
    .filter((word) => word.length > 3);

  const possibleNotices = notices
    .map((notice) => {
      const text = normaliseText(
        `${notice.title} ${notice.description} ${notice.category}`
      );

      const score = queryWords.filter((word) =>
        text.includes(word)
      ).length;

      return { notice, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (possibleNotices.length) {
    const details = possibleNotices
      .slice(0, 3)
      .map(
        ({ notice }) =>
          `• ${notice.title}\n  ${notice.description}\n  Date: ${notice.date}`
      )
      .join("\n\n");

    return `I found some campus information that may be relevant:\n\n${details}\n\nIf you meant something else, please rephrase your question.`;
  }

  return "I couldn't find a verified answer to that question in the campus information currently available to me.\n\nYou can ask me about:\n\n• Notices and announcements\n• Examination schedules\n• Events and workshops\n• Your event registrations\n• Complaint updates\n• Library announcements\n• Attendance and academic information\n• Fees and scholarships\n• Assignments and placements\n• Admin-published FAQs\n\nIf the required information is not yet in the portal, I'll tell you rather than make up an answer.";
}

// -------------------- PROFILE AND SETTINGS PANEL --------------------

function ProfileSettings({ panel, onClose, onProfileSave }) {
  const [profile, setProfile] = useState(() =>
    readSavedData(PROFILE_KEY, defaultProfile)
  );

  const [settings, setSettings] = useState(() =>
    readSavedData(SETTINGS_KEY, defaultSettings)
  );

  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!panel) return;

    setProfile(readSavedData(PROFILE_KEY, defaultProfile));
    setSettings(readSavedData(SETTINGS_KEY, defaultSettings));
    setFeedback("");
  }, [panel]);

  const updateProfile = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const saveProfile = (event) => {
    event.preventDefault();

    if (!profile.name.trim()) {
      setFeedback("Please enter your name.");
      return;
    }

    const cleaned = {
      ...profile,
      name: profile.name.trim(),
      email: profile.email.trim(),
      phone: profile.phone.trim(),
    };

    try {
      localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify(cleaned)
      );

      setProfile(cleaned);
      onProfileSave(cleaned);
      setFeedback("Profile saved successfully!");
    } catch {
      setFeedback("Unable to save your profile. Please try again.");
    }
  };

  const updateSetting = (key, value) => {
    const updated = {
      ...settings,
      [key]: value,
    };

    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(updated)
      );

      setSettings(updated);
      setFeedback("Settings saved.");
    } catch {
      setFeedback("Unable to save this setting.");
    }
  };

  if (!panel) return null;

  const profileFields = [
    ["name", "Full name", "text"],
    ["studentId", "Student ID", "text"],
    ["course", "Course / Department", "text"],
    ["year", "Academic year", "text"],
    ["email", "Email address", "email"],
    ["phone", "Phone number", "tel"],
  ];

  const preferences = [
    [
      "emailNotifications",
      "Email notifications",
      "Receive updates through email when connected.",
    ],
    [
      "noticeNotifications",
      "Notice notifications",
      "Stay informed about new campus notices.",
    ],
    [
      "eventNotifications",
      "Event notifications",
      "Receive updates about campus events.",
    ],
    [
      "complaintNotifications",
      "Complaint notifications",
      "Receive updates about complaint progress.",
    ],
    [
      "compactMode",
      "Compact display",
      "Reduce spacing across the portal.",
    ],
  ];

  return (
    <div
      className="profile-settings-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="profile-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-settings-title"
      >
        <div className="profile-settings-header">
          <div>
            <span className="profile-settings-eyebrow">
              CAMPUSCOPILOT ACCOUNT
            </span>

            <h2 id="profile-settings-title">
              {panel === "profile" ? "My Profile" : "Settings"}
            </h2>

            <p>
              {panel === "profile"
                ? "Manage your student information."
                : "Manage your portal preferences."}
            </p>
          </div>

          <button
            type="button"
            className="profile-settings-close"
            onClick={onClose}
            aria-label="Close panel"
          >
            ×
          </button>
        </div>

        {panel === "profile" ? (
          <form onSubmit={saveProfile}>
            <div className="profile-settings-avatar">
              {getInitials(profile.name)}
            </div>

            <div className="profile-settings-fields">
              {profileFields.map(([name, label, type]) => (
                <label key={name}>
                  {label}

                  <input
                    name={name}
                    type={type}
                    value={profile[name] || ""}
                    onChange={updateProfile}
                    placeholder={`Enter ${label.toLowerCase()}`}
                    maxLength={name === "name" ? 100 : 150}
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              className="profile-settings-primary"
            >
              Save Profile
            </button>
          </form>
        ) : (
          <div className="profile-settings-preferences">
            {preferences.map(([key, label, description]) => (
              <div
                className="profile-settings-preference"
                key={key}
              >
                <div>
                  <strong>{label}</strong>
                  <p>{description}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings[key])}
                  aria-label={label}
                  className={`profile-settings-toggle ${
                    settings[key] ? "enabled" : ""
                  }`}
                  onClick={() =>
                    updateSetting(key, !settings[key])
                  }
                >
                  <span />
                </button>
              </div>
            ))}
          </div>
        )}

        {feedback && (
          <p
            className="profile-settings-feedback"
            role="status"
          >
            {feedback}
          </p>
        )}

        <div className="profile-settings-footer">
          <span>Changes are saved in this browser.</span>

          <button
            type="button"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </section>
    </div>
  );
}

// -------------------- NAVIGATION --------------------

const navItems = [
  { name: "Dashboard", icon: "⌂" },
  { name: "AI Assistant", icon: "✧" },
  { name: "Notices", icon: "▤" },
  { name: "Events", icon: "▦" },
  { name: "Complaints", icon: "☷" },
];

// -------------------- MAIN APP --------------------

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [portal, setPortal] = useState("student");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [showProfile, setShowProfile] = useState(false);
  const [activePanel, setActivePanel] = useState(null);

  const [studentProfile, setStudentProfile] = useState(() =>
    readSavedData(PROFILE_KEY, defaultProfile)
  );

  const [notices, setNotices] = useState(getCampusNotices);
  const [complaints, setComplaints] = useState(readCampusComplaints);
  const [registrations, setRegistrations] = useState(readEventRegistrations);
  const [faqs, setFaqs] = useState(getCampusFAQs);
  const [eventMessage, setEventMessage] = useState("");

  const chatMessagesEndRef = useRef(null);
  const previousQuestionRef = useRef("");

  const studentName = studentProfile.name || "Student";
  const studentInitials = getInitials(studentName);

  // Scroll inside the chat container, not the entire webpage.
  useEffect(() => {
    const container =
      chatMessagesEndRef.current?.parentElement;

    if (activePage === "AI Assistant" && container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [chatMessages, activePage]);

  // Apply compact display preference.
  useEffect(() => {
    const settings = readSavedData(
      SETTINGS_KEY,
      defaultSettings
    );

    document.body.classList.toggle(
      "campus-compact-mode",
      Boolean(settings.compactMode)
    );
  }, [activePanel]);

  const currentDate = new Date();

  const formattedWelcomeDate = currentDate
    .toLocaleDateString("en-IN", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();

  const currentHour = currentDate.getHours();

  const greeting =
    currentHour < 12
      ? "Good morning"
      : currentHour < 17
      ? "Good afternoon"
      : "Good evening";

  // Refresh data when the Admin Portal changes it.
  useEffect(() => {
    const refreshNotices = () =>
      setNotices(getCampusNotices());

    const refreshComplaints = () =>
      setComplaints(readCampusComplaints());

    const refreshRegistrations = () =>
      setRegistrations(readEventRegistrations());

    const refreshFAQs = () =>
      setFaqs(getCampusFAQs());

    window.addEventListener("storage", refreshNotices);
    window.addEventListener("campusNoticesUpdated", refreshNotices);

    window.addEventListener("storage", refreshComplaints);
    window.addEventListener("campusComplaintsUpdated", refreshComplaints);

    window.addEventListener("storage", refreshRegistrations);
    window.addEventListener(
      "campusEventRegistrationsUpdated",
      refreshRegistrations
    );

    window.addEventListener("storage", refreshFAQs);
    window.addEventListener("campusFAQsUpdated", refreshFAQs);

    return () => {
      window.removeEventListener("storage", refreshNotices);
      window.removeEventListener("campusNoticesUpdated", refreshNotices);

      window.removeEventListener("storage", refreshComplaints);
      window.removeEventListener("campusComplaintsUpdated", refreshComplaints);

      window.removeEventListener("storage", refreshRegistrations);
      window.removeEventListener(
        "campusEventRegistrationsUpdated",
        refreshRegistrations
      );

      window.removeEventListener("storage", refreshFAQs);
      window.removeEventListener("campusFAQsUpdated", refreshFAQs);
    };
  }, []);

  useEffect(() => {
    if (portal === "student") {
      setNotices(getCampusNotices());
      setComplaints(readCampusComplaints());
      setRegistrations(readEventRegistrations());
      setFaqs(getCampusFAQs());
    }
  }, [portal]);

  // -------------------- EVENT REGISTRATION --------------------

  const handleEventRegistration = (event) => {
    const alreadyRegistered = registrations.some(
      (item) => item.eventId === event.id
    );

    if (alreadyRegistered) {
      setEventMessage(
        "You are already registered for this event."
      );
      return;
    }

    const newRegistration = {
      eventId: event.id,
      eventName: event.name,
      type: event.type,
      date: event.date,
      registeredAt: new Date().toISOString(),
    };

    const updatedRegistrations = [
      ...registrations,
      newRegistration,
    ];

    if (!saveEventRegistrations(updatedRegistrations)) {
      setEventMessage(
        "Could not save your registration. Please try again."
      );
      return;
    }

    setRegistrations(updatedRegistrations);
    setEventMessage(
      `Successfully registered for ${event.name}!`
    );
  };

  const handleCancelRegistration = (eventId, eventName) => {
    const confirmed = window.confirm(
      `Are you sure you want to cancel your registration for "${eventName}"?`
    );

    if (!confirmed) return;

    const updatedRegistrations = registrations.filter(
      (item) => item.eventId !== eventId
    );

    if (!saveEventRegistrations(updatedRegistrations)) {
      setEventMessage(
        "Could not cancel your registration. Please try again."
      );
      return;
    }

    setRegistrations(updatedRegistrations);
    setEventMessage(
      `Registration cancelled for ${eventName}.`
    );
  };

  // -------------------- AI ASSISTANT --------------------

  const sendMessage = (customMessage) => {
    const question = (customMessage ?? message).trim();

    if (!question) return;

    const answer = generateAssistantResponse(question, {
      notices,
      complaints,
      registrations,
      faqs,
      previousQuestion: previousQuestionRef.current,
    });

    setChatMessages((previous) => [
      ...previous,
      { role: "You", text: question },
      { role: "CampusCopilot", text: answer },
    ]);

    previousQuestionRef.current = question;
    setMessage("");
  };

  const handleDashboardAsk = () => {
    const question = message.trim();

    if (!question) return;

    sendMessage(question);
    setActivePage("AI Assistant");
  };

  // -------------------- COMPLAINT SUBMISSION --------------------

  const handleComplaintSubmit = (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    const subject = String(
      formData.get("subject") || ""
    ).trim();

    const category = String(
      formData.get("category") || ""
    );

    const description = String(
      formData.get("description") || ""
    ).trim();

    if (!subject || !category || !description) {
      alert("Please complete all complaint fields.");
      return;
    }

    const newComplaint = {
      id: Date.now(),
      student: studentName,
      subject,
      category,
      description,
      status: "Pending",
      date: new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };

    const updatedComplaints = [
      newComplaint,
      ...readCampusComplaints(),
    ];

    if (!saveCampusComplaints(updatedComplaints)) {
      alert("Could not save your complaint. Please try again.");
      return;
    }

    setComplaints(updatedComplaints);
    form.reset();

    alert(
      `Complaint submitted successfully!\nComplaint ID: ${newComplaint.id}`
    );
  };

  const filteredNotices = notices.filter((notice) =>
    `${notice.title} ${notice.description} ${notice.category}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const pageDescriptions = {
    Dashboard: "Here's what's happening around your campus today.",
    "AI Assistant": "Your intelligent campus companion is ready to help.",
    Notices: "Stay updated with the latest campus announcements.",
    Events: "Discover activities and experiences happening on campus.",
    Complaints: "Raise concerns and keep track of your requests.",
  };

  const registeredEventIds = registrations.map(
    (registration) => registration.eventId
  );

  // -------------------- ADMIN PORTAL --------------------

  if (portal === "admin") {
    return (
      <div>
        <button
          onClick={() => {
            setPortal("student");
            setActivePage("Dashboard");
            setNotices(getCampusNotices());
            setComplaints(readCampusComplaints());
            setRegistrations(readEventRegistrations());
            setFaqs(getCampusFAQs());
          }}
          style={{
            position: "fixed",
            top: "15px",
            right: "20px",
            zIndex: 9999,
            padding: "11px 18px",
            background: "#ffffff",
            color: "#6653c7",
            border: "1px solid #ded8fa",
            borderRadius: "9px",
            fontWeight: "700",
            cursor: "pointer",
            boxShadow: "0 3px 12px rgba(0,0,0,0.08)",
          }}
        >
          ← Return to Student Portal
        </button>

        <Admin />
      </div>
    );
  }

  // -------------------- STUDENT PORTAL --------------------

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">✳</div>
          <div>
            <h2>
              Campus<span>Copilot</span>
            </h2>
            <p>YOUR CAMPUS COMPANION</p>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navItems.map((item) => (
            <button
              key={item.name}
              className={`nav-item ${
                activePage === item.name ? "active" : ""
              }`}
              onClick={() => setActivePage(item.name)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.name}</span>

              {item.name === "AI Assistant" && (
                <span className="new-badge">AI</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">✦</div>
            <h3>Need a hand?</h3>
            <p>
              Your campus assistant is always ready to help.
            </p>
            <button
              onClick={() => setActivePage("AI Assistant")}
            >
              Ask CampusCopilot →
            </button>
          </div>

          <div className="sidebar-profile">
            <div className="avatar">{studentInitials}</div>

            <div className="profile-info">
              <strong>{studentName}</strong>
              <span>Student Account</span>
            </div>

            <button
              className="profile-menu"
              onClick={() => setShowProfile(!showProfile)}
              aria-label="Open profile menu"
            >
              ⋮
            </button>

            {showProfile && (
              <div className="profile-popup">
                <button
                  onClick={() => {
                    setShowProfile(false);
                    setActivePanel("profile");
                  }}
                >
                  My Profile
                </button>

                <button
                  onClick={() => {
                    setShowProfile(false);
                    setActivePanel("settings");
                  }}
                >
                  Settings
                </button>

                <button
                  onClick={() => {
                    setShowProfile(false);
                    setPortal("admin");
                  }}
                >
                  Admin Panel
                </button>

                <button
                  onClick={() => setShowProfile(false)}
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Student Portal <span>/</span> {activePage}
          </div>

          <div className="topbar-actions">
            <div className="campus-status">
              <span className="status-dot"></span>
              Campus Portal
            </div>

            <button
              className="notification-button"
              aria-label="Notifications"
              onClick={() => setActivePanel("settings")}
              title="Notification preferences"
            >
              ♧<span></span>
            </button>

            <div className="top-avatar">
              {studentInitials}
            </div>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-section">
            <div>
              <div className="welcome-date">
                {formattedWelcomeDate}
              </div>

              <h1>
                {activePage === "Dashboard" ? (
                  <>
                    {greeting}, {studentName.split(" ")[0]}{" "}
                    <span>✦</span>
                  </>
                ) : (
                  activePage
                )}
              </h1>

              <p>{pageDescriptions[activePage]}</p>
            </div>

            <div className="welcome-decoration">
              <div className="decoration-circle circle-one"></div>
              <div className="decoration-circle circle-two"></div>
              <div className="decoration-star">✳</div>
            </div>
          </section>

          {/* DASHBOARD */}

          {activePage === "Dashboard" && (
            <>
              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon stat-purple">✧</div>
                  <div className="stat-label">AI ASSISTANT</div>
                  <h2>24/7</h2>
                  <p>Always here to help</p>
                </div>

                <div className="stat-card">
                  <div className="stat-icon stat-blue">▤</div>
                  <div className="stat-label">NEW NOTICES</div>
                  <h2>
                    {String(notices.length).padStart(2, "0")}
                  </h2>
                  <p>Latest announcements</p>
                </div>

                <div className="stat-card">
                  <div className="stat-icon stat-orange">▦</div>
                  <div className="stat-label">UPCOMING EVENTS</div>
                  <h2>
                    {String(events.length).padStart(2, "0")}
                  </h2>
                  <p>Explore campus activities</p>
                </div>

                <div className="stat-card">
                  <div className="stat-icon stat-green">✓</div>
                  <div className="stat-label">MY COMPLAINTS</div>
                  <h2>
                    {String(complaints.length).padStart(2, "0")}
                  </h2>
                  <p>Track your campus requests</p>
                </div>
              </section>

              <section className="ai-section">
                <div className="ai-heading">
                  <div className="ai-sparkle">✳</div>
                  <div>
                    <h2>Your campus, one question away.</h2>
                    <p>
                      Ask anything. Find everything. Let AI do the searching.
                    </p>
                  </div>
                </div>

                <div className="ai-search-box">
                  <span>✧</span>

                  <input
                    type="text"
                    placeholder="Ask about attendance, exams, fees, events..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleDashboardAsk();
                      }
                    }}
                  />

                  <button
                    type="button"
                    onClick={handleDashboardAsk}
                  >
                    Ask Copilot ↗
                  </button>
                </div>

                <div className="suggestions">
                  <span>TRY ASKING</span>

                  {[
                    "Exam schedule",
                    "Attendance rules",
                    "Fee details",
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setMessage(item);
                        setActivePage("AI Assistant");
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </section>

              <div className="dashboard-columns">
                <section className="content-card notices-card">
                  <div className="section-heading">
                    <div>
                      <span className="section-eyebrow">
                        CAMPUS UPDATES
                      </span>
                      <h2>Latest Notices</h2>
                    </div>

                    <button
                      className="view-all"
                      onClick={() => setActivePage("Notices")}
                    >
                      View all →
                    </button>
                  </div>

                  <div className="notice-list">
                    {notices.slice(0, 3).map((notice, index) => (
                      <article
                        className="notice-item"
                        key={`${notice.title}-${index}`}
                      >
                        <div
                          className={`notice-marker ${notice.color}`}
                        ></div>

                        <div className="notice-details">
                          <span
                            className={`notice-category ${notice.color}`}
                          >
                            {notice.category}
                          </span>

                          <h3>{notice.title}</h3>
                          <p>{notice.description}</p>

                          <span className="notice-date">
                            ◷ {notice.date}
                          </span>
                        </div>

                        <span className="notice-arrow">↗</span>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="content-card events-card">
                  <div className="section-heading">
                    <div>
                      <span className="section-eyebrow">
                        DON'T MISS OUT
                      </span>
                      <h2>Upcoming Events</h2>
                    </div>

                    <button
                      className="view-all"
                      onClick={() => setActivePage("Events")}
                    >
                      View all →
                    </button>
                  </div>

                  <div className="event-list">
                    {events.map((event) => (
                      <article
                        className="event-item"
                        key={event.id}
                      >
                        <div className="event-icon">
                          {event.icon}
                        </div>

                        <div className="event-details">
                          <h3>{event.name}</h3>
                          <p>{event.type}</p>
                        </div>

                        <div className="event-date">
                          {event.date}
                        </div>
                      </article>
                    ))}
                  </div>

                  <button
                    className="event-button"
                    onClick={() => setActivePage("Events")}
                  >
                    Explore all events →
                  </button>
                </section>
              </div>
            </>
          )}

          {/* AI ASSISTANT */}

          {activePage === "AI Assistant" && (
            <section className="content-card chat-card">
              <div className="chat-welcome">
                <div className="ai-sparkle">✳</div>
                <h2>Hi! I'm CampusCopilot.</h2>
                <p>
                  Ask me about campus information, notices, exams, events,
                  complaints and more.
                </p>
              </div>

              <div className="chat-messages">
                {chatMessages.length === 0 && (
                  <div className="empty-chat">
                    Try asking:
                    <br />
                    • What is the library timing?
                    <br />
                    • Tell me about upcoming events.
                    <br />
                    • Show my complaint status.
                    <br />
                    • Are there any placement notices?
                  </div>
                )}

                {chatMessages.map((chat, index) => (
                  <div
                    className={`chat-message ${
                      chat.role === "You"
                        ? "user-message"
                        : "assistant-message"
                    }`}
                    key={index}
                  >
                    <strong>{chat.role}</strong>
                    <p>{chat.text}</p>
                  </div>
                ))}

                <div ref={chatMessagesEndRef} />
              </div>

              <div className="chat-input">
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask your campus anything..."
                />

                <button
                  type="button"
                  onClick={() => sendMessage()}
                >
                  Send ↗
                </button>
              </div>

              <p className="demo-note">
                Frontend demo assistant · Answers use currently available
                campus data and admin FAQs. Live AI integration will be
                connected through the backend.
              </p>
            </section>
          )}

          {/* NOTICES */}

          {activePage === "Notices" && (
            <section className="content-card full-page-card">
              <div className="section-heading">
                <div>
                  <span className="section-eyebrow">
                    CAMPUS UPDATES
                  </span>
                  <h2>All Notices</h2>
                </div>
              </div>

              <input
                className="notice-search"
                placeholder="Search notices..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              {filteredNotices.map((notice, index) => (
                <article
                  className="notice-item"
                  key={`${notice.title}-${index}`}
                >
                  <div
                    className={`notice-marker ${notice.color}`}
                  ></div>

                  <div className="notice-details">
                    <span
                      className={`notice-category ${notice.color}`}
                    >
                      {notice.category}
                    </span>

                    <h3>{notice.title}</h3>
                    <p>{notice.description}</p>

                    <span className="notice-date">
                      ◷ {notice.date}
                    </span>
                  </div>
                </article>
              ))}

              {filteredNotices.length === 0 && (
                <p>No matching notices found.</p>
              )}
            </section>
          )}

          {/* EVENTS */}

          {activePage === "Events" && (
            <>
              <section className="content-card full-page-card">
                <span className="section-eyebrow">
                  CAMPUS ACTIVITIES
                </span>

                <h2>Explore Events</h2>

                <p className="form-description">
                  Discover campus activities and register for the events you want to attend.
                </p>

                {eventMessage && (
                  <div role="status" className="event-feedback">
                    {eventMessage}
                  </div>
                )}

                <div className="events-page-grid">
                  {events.map((event) => {
                    const isRegistered =
                      registeredEventIds.includes(event.id);

                    return (
                      <article
                        className="event-page-item"
                        key={event.id}
                      >
                        <div className="event-icon">
                          {event.icon}
                        </div>

                        <h3>{event.name}</h3>
                        <p>
                          {event.type} · {event.date}
                        </p>

                        {isRegistered ? (
                          <button
                            type="button"
                            disabled
                            className="registered-button"
                          >
                            ✓ Registered
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleEventRegistration(event)
                            }
                          >
                            Register Now →
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="content-card full-page-card">
                <span className="section-eyebrow">
                  YOUR ACTIVITIES
                </span>

                <h2>
                  My Registered Events ({registrations.length})
                </h2>

                {registrations.length === 0 ? (
                  <p>
                    You haven't registered for any events yet.
                    Explore the events above to get started.
                  </p>
                ) : (
                  <div className="notice-list">
                    {registrations.map((registration) => (
                      <article
                        className="notice-item"
                        key={registration.eventId}
                      >
                        <div className="notice-marker purple"></div>

                        <div className="notice-details">
                          <span className="notice-category purple">
                            {registration.type}
                          </span>

                          <h3>{registration.eventName}</h3>

                          <p>
                            Event date: {registration.date}
                          </p>

                          <span className="notice-date">
                            ✓ Registration confirmed
                          </span>

                          <button
                            type="button"
                            className="cancel-registration-button"
                            onClick={() =>
                              handleCancelRegistration(
                                registration.eventId,
                                registration.eventName
                              )
                            }
                          >
                            Cancel Registration
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* COMPLAINTS */}

          {activePage === "Complaints" && (
            <>
              <section className="content-card full-page-card">
                <span className="section-eyebrow">
                  STUDENT SUPPORT
                </span>

                <h2>Submit a Complaint</h2>

                <p className="form-description">
                  Let us know about an issue on campus. Your request will be routed to the appropriate department.
                </p>

                <form
                  className="complaint-form"
                  onSubmit={handleComplaintSubmit}
                >
                  <label htmlFor="complaint-subject">
                    Complaint subject
                  </label>

                  <input
                    id="complaint-subject"
                    name="subject"
                    type="text"
                    maxLength="100"
                    placeholder="Enter a short subject"
                    required
                  />

                  <label htmlFor="complaint-category">
                    Complaint category
                  </label>

                  <select
                    id="complaint-category"
                    name="category"
                    defaultValue=""
                    required
                  >
                    <option value="" disabled>
                      Select a category
                    </option>
                    <option value="Academic">Academic</option>
                    <option value="Infrastructure">Infrastructure</option>
                    <option value="Library">Library</option>
                    <option value="Hostel">Hostel</option>
                    <option value="Other">Other</option>
                  </select>

                  <label htmlFor="complaint-description">
                    Describe your issue
                  </label>

                  <textarea
                    id="complaint-description"
                    name="description"
                    rows="5"
                    maxLength="1000"
                    placeholder="Explain your complaint here..."
                    required
                  />

                  <button type="submit">
                    Submit Complaint ↗
                  </button>
                </form>
              </section>

              <section className="content-card full-page-card">
                <span className="section-eyebrow">
                  YOUR REQUESTS
                </span>

                <h2>
                  My Complaints ({complaints.length})
                </h2>

                {complaints.length === 0 ? (
                  <p>
                    You haven't submitted any complaints yet.
                  </p>
                ) : (
                  <div className="notice-list">
                    {complaints.map((complaint) => (
                      <article
                        className="notice-item"
                        key={complaint.id}
                      >
                        <div className="notice-marker purple"></div>

                        <div className="notice-details">
                          <span className="notice-category purple">
                            {complaint.category}
                          </span>

                          <h3>{complaint.subject}</h3>
                          <p>{complaint.description}</p>

                          <span className="notice-date">
                            Complaint ID: {complaint.id}
                          </span>

                          <span className="notice-date">
                            Submitted: {complaint.date}
                          </span>

                          <p>
                            <strong>Status: </strong>
                            <span>{complaint.status}</span>
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          <footer className="footer">
            <span>© 2026 CampusCopilot</span>
            <span>
              Made for a smarter campus{" "}
              <span className="footer-heart">♥</span>
            </span>
          </footer>
        </div>
      </main>

      {/* PROFILE AND SETTINGS MODAL */}

      <ProfileSettings
        panel={activePanel}
        onClose={() => setActivePanel(null)}
        onProfileSave={setStudentProfile}
      />

      {/* MODAL AND COMPACT DISPLAY STYLES */}

      <style>{`
        .profile-settings-backdrop {
          position: fixed;
          inset: 0;
          z-index: 10000;
          background: rgba(25, 20, 45, 0.48);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          overflow-y: auto;
        }

        .profile-settings-modal {
          background: #fff;
          width: 100%;
          max-width: 560px;
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 18px;
          padding: 26px;
          box-shadow: 0 20px 70px rgba(20, 10, 50, 0.2);
          color: #29263c;
        }

        .profile-settings-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 22px;
        }

        .profile-settings-eyebrow {
          font-size: 10px;
          letter-spacing: 1.5px;
          color: #7655e8;
          font-weight: 800;
        }

        .profile-settings-header h2 {
          font-size: 25px;
          margin: 7px 0;
        }

        .profile-settings-header p {
          color: #89869a;
          font-size: 13px;
          margin: 0;
        }

        .profile-settings-close {
          border: 0;
          background: #f3f0fa;
          color: #7655e8;
          border-radius: 9px;
          width: 36px;
          height: 36px;
          font-size: 25px;
          cursor: pointer;
        }

        .profile-settings-avatar {
          width: 58px;
          height: 58px;
          border-radius: 50%;
          background: #eee9ff;
          color: #7655e8;
          display: grid;
          place-items: center;
          font-weight: 800;
          font-size: 19px;
          margin-bottom: 20px;
        }

        .profile-settings-fields {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 15px;
        }

        .profile-settings-fields label {
          display: flex;
          flex-direction: column;
          gap: 7px;
          font-size: 12px;
          font-weight: 700;
          color: #555168;
        }

        .profile-settings-fields input {
          box-sizing: border-box;
          width: 100%;
          padding: 12px;
          border: 1px solid #e6e2ef;
          border-radius: 9px;
          outline-color: #7655e8;
          font-size: 13px;
          color: #29263c;
        }

        .profile-settings-primary {
          width: 100%;
          border: 0;
          background: #7655e8;
          color: #fff;
          border-radius: 9px;
          padding: 13px;
          margin-top: 22px;
          font-weight: 700;
          cursor: pointer;
        }

        .profile-settings-primary:hover {
          background: #6242d1;
        }

        .profile-settings-preferences {
          display: flex;
          flex-direction: column;
        }

        .profile-settings-preference {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          padding: 17px 0;
          border-bottom: 1px solid #efedf4;
        }

        .profile-settings-preference strong {
          font-size: 13px;
        }

        .profile-settings-preference p {
          font-size: 11px;
          color: #89869a;
          margin: 5px 0 0;
          line-height: 1.5;
        }

        .profile-settings-toggle {
          border: 0;
          border-radius: 20px;
          width: 44px;
          height: 24px;
          padding: 2px;
          flex-shrink: 0;
          cursor: pointer;
          background: #d7d5df;
          transition: background .2s;
        }

        .profile-settings-toggle.enabled {
          background: #7655e8;
        }

        .profile-settings-toggle span {
          display: block;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #fff;
          transition: transform .2s;
        }

        .profile-settings-toggle.enabled span {
          transform: translateX(20px);
        }

        .profile-settings-feedback {
          color: #7655e8;
          background: #f5f1ff;
          padding: 10px;
          border-radius: 8px;
          font-size: 12px;
          margin-top: 15px;
        }

        .profile-settings-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-top: 22px;
          padding-top: 15px;
          border-top: 1px solid #efedf4;
          color: #9995a8;
          font-size: 10px;
        }

        .profile-settings-footer button {
          border: 1px solid #e6e2ef;
          background: #fff;
          border-radius: 8px;
          padding: 9px 16px;
          color: #625a78;
          cursor: pointer;
          font-weight: 700;
        }

        body.campus-compact-mode .content-card,
        body.campus-compact-mode .stat-card {
          padding-top: 16px !important;
          padding-bottom: 16px !important;
        }

        body.campus-compact-mode .notice-item,
        body.campus-compact-mode .event-item {
          padding-top: 10px !important;
          padding-bottom: 10px !important;
        }

        @media (max-width: 520px) {
          .profile-settings-modal {
            padding: 19px;
          }

          .profile-settings-fields {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}

export default App;
