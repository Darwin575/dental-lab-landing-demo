"use strict";

/* =========================================
   1. CONFIGURATION
========================================= */

const CONFIG = {
  appName: "Dental Lab Demo",

  // Demo mode until Supabase is configured.
  demoMode: true,

  // Reserved for future backend integration.
  supabaseUrl: "",
  supabaseAnonKey: "",

  casePrefix: "DL",

  allowedCaseTypes: [
    "crown",
    "denture",
    "implant",
    "appliance"
  ]
};


/* =========================================
   2. DEMO DATA STORE
========================================= */

/*
  In-memory storage only.

  Cases are removed when the page reloads.

  Do not use this for actual patient records.
*/

const demoCases = new Map();


/* =========================================
   3. SHARED UTILITIES
========================================= */

function getElement(id) {
  return document.getElementById(id);
}


function showResult(element, message, type = "success") {
  if (!element) return;

  element.textContent = message;

  element.classList.remove(
    "is-success",
    "is-error"
  );

  element.classList.add(
    type === "error"
      ? "is-error"
      : "is-success"
  );
}


function setButtonLoading(button, loading, loadingText) {
  if (!button) return;

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
  } else {
    button.textContent =
      button.dataset.originalText || button.textContent;

    button.disabled = false;
  }
}


function normalizeCaseId(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}


function formatStatus(status) {
  const statuses = {
    received: "Received",
    reviewing: "Under Review",
    in_production: "In Production",
    quality_check: "Quality Check",
    completed: "Completed",
    dispatched: "Dispatched"
  };

  return statuses[status] || "Unknown";
}


/* =========================================
   4. FEATURE: THEME TOGGLE
========================================= */

function initThemeToggle() {
  const button = getElement("theme-toggle");
  const root = document.documentElement;

  if (!button) return;

  const storageKey = "dental-lab-theme";

  function getSavedTheme() {
    try {
      const value = localStorage.getItem(storageKey);

      return ["light", "dark"].includes(value)
        ? value
        : null;
    } catch {
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // Storage may be unavailable.
    }
  }

  function getSystemTheme() {
    return window.matchMedia(
      "(prefers-color-scheme: dark)"
    ).matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;

    const isDark = theme === "dark";

    button.textContent = isDark ? "☀️" : "🌙";

    button.setAttribute(
      "aria-label",
      isDark
        ? "Switch to light mode"
        : "Switch to dark mode"
    );

    button.setAttribute(
      "aria-pressed",
      String(isDark)
    );
  }

  const savedTheme = getSavedTheme();

  applyTheme(savedTheme || getSystemTheme());

  button.addEventListener("click", () => {
    const current = root.dataset.theme;

    const next =
      current === "dark" ? "light" : "dark";

    applyTheme(next);
    saveTheme(next);
  });

  // Follow system changes unless manually overridden.
  const mediaQuery = window.matchMedia(
    "(prefers-color-scheme: dark)"
  );

  mediaQuery.addEventListener?.("change", () => {
    if (!getSavedTheme()) {
      applyTheme(getSystemTheme());
    }
  });
}


/* =========================================
   5. FEATURE: CASE ID GENERATION
========================================= */

function generateCaseId() {
  const year = new Date().getFullYear();

  const randomPart = crypto.randomUUID()
    .replaceAll("-", "")
    .slice(0, 8)
    .toUpperCase();

  return `${CONFIG.casePrefix}-${year}-${randomPart}`;
}


/* =========================================
   6. FEATURE: CASE SUBMISSION
========================================= */

function validateCaseData(data) {
  const clinicName = String(
    data.clinic_name || ""
  ).trim();

  const contactEmail = String(
    data.contact_email || ""
  ).trim();

  const caseType = String(
    data.case_type || ""
  ).trim();

  const notes = String(
    data.notes || ""
  ).trim();

  if (!clinicName) {
    throw new Error(
      "Please enter your clinic name."
    );
  }

  if (clinicName.length > 120) {
    throw new Error(
      "Clinic name must be 120 characters or fewer."
    );
  }

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) ||
    contactEmail.length > 254
  ) {
    throw new Error(
      "Please enter a valid contact email."
    );
  }

  if (!CONFIG.allowedCaseTypes.includes(caseType)) {
    throw new Error(
      "Please select a valid restoration type."
    );
  }

  if (notes.length > 1000) {
    throw new Error(
      "Case notes must be 1000 characters or fewer."
    );
  }

  return {
    clinic_name: clinicName,
    contact_email: contactEmail,
    case_type: caseType,
    notes
  };
}


async function submitCase(formData) {
  const validated = validateCaseData(formData);

  if (!CONFIG.demoMode) {
    throw new Error(
      "Live case submission is not configured."
    );
  }

  let caseId;

  do {
    caseId = generateCaseId();
  } while (demoCases.has(caseId));

  const newCase = {
    case_id: caseId,

    clinic_name: validated.clinic_name,
    contact_email: validated.contact_email,
    case_type: validated.case_type,
    notes: validated.notes,

    status: "received",

    created_at: new Date().toISOString()
  };

  demoCases.set(caseId, newCase);

  return {
    case_id: caseId,
    status: newCase.status
  };
}


/* =========================================
   7. FEATURE: CASE FORM
========================================= */

function initCaseForm() {
  const form = getElement("case-form");
  const result = getElement("form-result");

  if (!form || !result) return;

  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (submitButton?.disabled) return;

    const formData = Object.fromEntries(
      new FormData(form)
    );

    setButtonLoading(
      submitButton,
      true,
      "Submitting..."
    );

    result.textContent = "Submitting demo case...";

    try {
      const response = await submitCase(formData);

      showResult(
        result,
        `Demo case submitted successfully!\n` +
        `Case ID: ${response.case_id}\n` +
        `Status: ${formatStatus(response.status)}\n` +
        `Save this ID to test case tracking below.`
      );

      form.reset();

    } catch (error) {
      showResult(
        result,
        error.message || "Submission failed.",
        "error"
      );

    } finally {
      setButtonLoading(
        submitButton,
        false
      );
    }
  });
}


/* =========================================
   8. FEATURE: CASE TRACKING
========================================= */

async function trackCase(caseId) {
  const normalizedId = normalizeCaseId(caseId);

  if (!normalizedId) {
    throw new Error(
      "Please enter a case reference number."
    );
  }

  if (!CONFIG.demoMode) {
    throw new Error(
      "Live case tracking is not configured."
    );
  }

  const foundCase = demoCases.get(normalizedId);

  if (!foundCase) {
    return null;
  }

  return {
    case_id: foundCase.case_id,
    case_type: foundCase.case_type,
    status: foundCase.status,
    created_at: foundCase.created_at
  };
}


/* =========================================
   9. FEATURE: TRACKING FORM
========================================= */

function initTrackForm() {
  const form = getElement("track-form");
  const result = getElement("track-result");

  if (!form || !result) return;

  const submitButton = form.querySelector(
    'button[type="submit"]'
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (submitButton?.disabled) return;

    const formData = Object.fromEntries(
      new FormData(form)
    );

    setButtonLoading(
      submitButton,
      true,
      "Checking..."
    );

    result.textContent = "Looking up demo case...";

    try {
      const response = await trackCase(
        formData.case_id
      );

      if (!response) {
        showResult(
          result,
          "Case not found. Check the reference number. " +
          "Demo cases are only available until the page reloads.",
          "error"
        );

        return;
      }

      showResult(
        result,
        `Case ID: ${response.case_id}\n` +
        `Restoration: ${response.case_type}\n` +
        `Status: ${formatStatus(response.status)}`
      );

    } catch (error) {
      showResult(
        result,
        error.message || "Tracking failed.",
        "error"
      );

    } finally {
      setButtonLoading(
        submitButton,
        false
      );
    }
  });
}


/* =========================================
   10. INITIALIZATION
========================================= */

function initApp() {
  initThemeToggle();
  initCaseForm();
  initTrackForm();
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initApp
  );
} else {
  initApp();
}
