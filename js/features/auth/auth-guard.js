import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import {
  doc,
  getDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { auth } from '../../firebase/auth-service.js';
import { db } from '../../firebase/firebase-config.js'; // use your real Firestore export file


function buildLoginRedirectUrl() {
  const fileName = window.location.pathname.split('/').pop() || 'index.html';
  const currentTarget = `./${fileName}${window.location.search}`;
  const encodedNext = encodeURIComponent(currentTarget);
  return `./login.html?next=${encodedNext}`;
}

export function requireAuth() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();

      if (!user) {
        window.location.replace(buildLoginRedirectUrl());
        return;
      }

      resolve(user);
    });
  });
}

export async function getUserAccess(uid, email = auth.currentUser?.email) {
  let role = null;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    role = userSnap.exists() ? userSnap.data()?.role : null;
  } catch (err) {
    console.warn('[auth-guard] users lookup skipped:', err?.code || err);
  }

  if (role === 'admin') {
    return { role: 'admin', clinicStatus: null, targetPage: './admin.html' };
  }

  let clinicStatus = 'pending';

  try {
    const clinicSnap = await getDoc(doc(db, 'clinics', uid));
    if (clinicSnap.exists()) {
      clinicStatus = clinicSnap.data()?.status || 'pending';
    }
  } catch (err) {
    console.warn('[auth-guard] clinics/{uid} lookup skipped:', err?.code || err);
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
  if (clinicStatus !== 'approved' && normalizedEmail) {
    try {
      const approvedSnap = await getDoc(doc(db, 'approved_emails', normalizedEmail));
      if (approvedSnap.exists()) {
        const approvedStatus = String(approvedSnap.data()?.status || '').toLowerCase();
        if (approvedStatus === 'approved') {
          clinicStatus = 'approved';
        }
      }
    } catch (err) {
      console.warn('[auth-guard] approved_emails lookup skipped:', err?.code || err);
    }
  }

  // Point approved clinics to ./submit-case.html until ./dashboard.html is published.
  const targetPage = clinicStatus === 'approved' ? './submit-case.html' : './login.html';

  return { role: 'clinic', clinicStatus, targetPage };
}


export async function requireRole(expectedRole) {
  const user = await requireAuth();
  const access = await getUserAccess(user.uid);

  if (expectedRole === 'admin' && access.role !== 'admin') {
    window.location.replace(access.targetPage);
    return null;
  }

  if (expectedRole === 'clinic-approved' && access.role !== 'admin') {
    if (access.clinicStatus !== 'approved') {
      window.location.replace('./login.html');
      return null;
    }
  }

  return { user, access };
}
