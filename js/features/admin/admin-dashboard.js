import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import { auth } from '../../firebase/auth-service.js';
import { db } from '../../firebase/firebase-config.js';
import { renderHeader } from '../../components/header.js';
import { renderFooter } from '../../components/footer.js';
import { getUserAccess } from '../auth/auth-guard.js';

// Mount shell immediately so header/footer never depend on auth or Firestore.
renderHeader('#header-slot');
renderFooter('#footer-slot');

const statusEl = document.querySelector('#admin-status');
const refreshBtn = document.querySelector('#admin-refresh');
const clinicsListEl = document.querySelector('#pending-clinics-list');
const casesListEl = document.querySelector('#cases-queue-list');

let activeAdminUid = null;

function setStatus(message, isError = false) {
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.classList.toggle('is-error', isError);
}

function renderEmpty(container, text) {
  if (!container) return;
  container.innerHTML = `<p class="muted">${text}</p>`;
}

async function promoteClinic(clinicId, email = '') {
  try {
    setStatus(`Promoting ${email || clinicId}...`);

    // Ensure users/{uid} exists as 'clinic' without ever elevating to 'admin' here.
    await setDoc(
      doc(db, 'users', clinicId),
      {
        role: 'clinic',
        ...(email ? { email } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await setDoc(
      doc(db, 'clinics', clinicId),
      {
        status: 'approved',
        approvedBy: activeAdminUid,
        approvedAt: serverTimestamp(),
      },
      { merge: true }
    );

    setStatus(`Clinic ${email || clinicId} approved.`);
    await loadAdminData();
  } catch (error) {
    console.error('[admin] promoteClinic failed:', error);
    setStatus(error?.message || 'Failed to approve clinic.', true);
  }
}

async function updateCaseStatus(caseId, nextStatus) {
  try {
    await updateDoc(doc(db, 'cases', caseId), {
      status: nextStatus,
      reviewedBy: activeAdminUid,
      reviewedAt: serverTimestamp(),
    });
    setStatus(`Case ${caseId} marked as ${nextStatus}.`);
    await loadAdminData();
  } catch (error) {
    console.error('[admin] updateCaseStatus failed:', error);
    setStatus(error?.message || 'Failed to update case.', true);
  }
}

function renderClinics(docsSnap) {
  if (!clinicsListEl) return;
  if (docsSnap.empty) {
    renderEmpty(clinicsListEl, 'No pending clinic promotions.');
    return;
  }

  clinicsListEl.innerHTML = '';
  for (const snap of docsSnap.docs) {
    const data = snap.data();
    const row = document.createElement('div');
    row.className = 'admin-row';

    const info = document.createElement('div');
    info.innerHTML = `
      <strong>${data.clinicName || data.email || snap.id}</strong>
      <div class="muted">${data.email || 'No email'} · status: ${data.status || 'pending'}</div>
    `;

    const approveBtn = document.createElement('button');
    approveBtn.type = 'button';
    approveBtn.className = 'btn';
    approveBtn.textContent = 'Approve & Promote';
    approveBtn.addEventListener('click', () => promoteClinic(snap.id, data.email || ''));

    row.append(info, approveBtn);
    clinicsListEl.append(row);
  }
}

function renderCases(docsSnap) {
  if (!casesListEl) return;
  if (docsSnap.empty) {
    renderEmpty(casesListEl, 'No submitted cases in queue.');
    return;
  }

  casesListEl.innerHTML = '';
  for (const snap of docsSnap.docs) {
    const data = snap.data();
    const row = document.createElement('div');
    row.className = 'admin-row';

    const info = document.createElement('div');
    info.innerHTML = `
      <strong>${data.clinicName || data.contactEmail || 'Case ' + snap.id}</strong>
      <div class="muted">${data.restorationType || 'Restoration'} · ${data.status || 'submitted'}</div>
    `;

    const actions = document.createElement('div');
    actions.className = 'admin-actions';

    const reviewBtn = document.createElement('button');
    reviewBtn.type = 'button';
    reviewBtn.className = 'btn';
    reviewBtn.textContent = 'In Review';
    reviewBtn.addEventListener('click', () => updateCaseStatus(snap.id, 'in_review'));

    const completeBtn = document.createElement('button');
    completeBtn.type = 'button';
    completeBtn.className = 'btn';
    completeBtn.textContent = 'Complete';
    completeBtn.addEventListener('click', () => updateCaseStatus(snap.id, 'completed'));

    actions.append(reviewBtn, completeBtn);
    row.append(info, actions);
    casesListEl.append(row);
  }
}

async function loadAdminData() {
  setStatus('Loading clinic approvals and cases queue...');

  const pendingQuery = query(
    collection(db, 'clinics'),
    where('status', '==', 'pending')
  );
  const casesQuery = query(
    collection(db, 'cases'),
    orderBy('createdAt', 'desc')
  );

  const [pendingSnap, casesSnap] = await Promise.all([
    getDocs(pendingQuery).catch(() => getDocs(collection(db, 'clinics'))),
    getDocs(casesQuery).catch(() => getDocs(collection(db, 'cases'))),
  ]);

  renderClinics(pendingSnap);
  renderCases(casesSnap);
  setStatus(`Signed in as admin (${activeAdminUid}).`);
}

refreshBtn?.addEventListener('click', () => {
  if (!activeAdminUid) return;
  loadAdminData().catch((err) => {
    console.error('[admin] refresh failed:', err);
    setStatus(err?.message || 'Refresh failed.', true);
  });
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.replace('./login.html?next=./admin.html');
    return;
  }

  try {
    setStatus('Checking administrator access...');
    const access = await getUserAccess(user.uid);
    if (access?.role !== 'admin') {
      window.location.replace('./pending.html');
      return;
    }

    activeAdminUid = user.uid;
    await loadAdminData();
  } catch (error) {
    console.error('[admin] guard failed:', error);
    setStatus(error?.message || 'Unable to verify administrator access.', true);
  }
});
