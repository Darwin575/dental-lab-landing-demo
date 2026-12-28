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

export async function getUserAccess(uid) {
  const userSnap = await getDoc(doc(db, 'users', uid));
  const role = userSnap.exists() ? userSnap.data()?.role : null;

  if (role === 'admin') {
    return { role: 'admin', clinicStatus: null, targetPage: './admin.html' };
  }

  const clinicSnap = await getDoc(doc(db, 'clinics', uid));
  const clinicStatus = clinicSnap.exists() ? clinicSnap.data()?.status : 'pending';
  // Point approved clinics to ./submit-case.html until ./dashboard.html is published.
  // Unapproved accounts are gated before magic-link login, so fall back to ./login.html.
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
