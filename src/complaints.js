
const STORAGE_KEY = "campuscopilot_complaints";

export const readCampusComplaints = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
};

export const saveCampusComplaints = (complaints) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(complaints));

  // Notify other parts of the application immediately.
  window.dispatchEvent(new Event("campusComplaintsUpdated"));
};
