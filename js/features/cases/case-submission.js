import {
  addDoc,
  collection,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';

const db = getFirestore();

export function createGuestAccess() {
  return {
    role: 'guest',
    clinicStatus: 'none',
    clinicId: null,
    clinicName: '',
    dentistName: '',
    prcLicense: '',
    contactEmail: '',
    contactPhone: '',
    region: '',
  };
}

export function isVerifiedClinicAccess(user, access) {
  return Boolean(user) && (access.role === 'admin' || access.clinicStatus === 'approved');
}

async function safeGetDoc(ref) {
  try {
    const snap = await getDoc(ref);
    return snap.exists() ? snap.data() : {};
  } catch {
    return {};
  }
}

export async function resolveUserAccess(user) {
  if (!user) return createGuestAccess();

  const email = (user.email || '').trim().toLowerCase();
  const [profile, clinic, approved] = await Promise.all([
    safeGetDoc(doc(db, 'users', user.uid)),
    safeGetDoc(doc(db, 'clinics', user.uid)),
    email ? safeGetDoc(doc(db, 'approved_emails', email)) : Promise.resolve({}),
  ]);

  const approvedStatus = String(approved.status || '').toLowerCase();
  const role = profile.role || (approvedStatus === 'admin' ? 'admin' : 'clinic');
  const clinicStatus =
    clinic.status ||
    profile.clinicStatus ||
    (approvedStatus === 'approved' ? 'approved' : 'pending');

  return {
    role,
    clinicStatus,
    clinicId: profile.clinicId || user.uid,
    clinicName:
      clinic.clinicName ||
      clinic.name ||
      approved.clinicName ||
      approved.practiceName ||
      profile.clinicName ||
      '',
    dentistName:
      clinic.dentistName ||
      approved.dentistName ||
      profile.dentistName ||
      user.displayName ||
      '',
    prcLicense:
      clinic.prcLicenseNumber ||
      clinic.prcLicense ||
      approved.prcLicense ||
      profile.prcLicenseNumber ||
      '',
    contactEmail:
      clinic.email ||
      clinic.contactEmail ||
      approved.email ||
      profile.contactEmail ||
      user.email ||
      '',
    contactPhone: clinic.contactPhone || approved.contactPhone || profile.contactPhone || '',
    region: clinic.region || approved.region || profile.region || '',
  };
}

export function validateCaseStep(stepNumber, data, hasStep3File) {
  const errors = [];

  if (stepNumber === 1) {
    if (!data.country) errors.push('Country is required.');
    if (!data.clinicName) errors.push('Clinic Name is required.');
    if (!data.dentistName) errors.push('Dentist Name is required.');
    if (!data.contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail)) {
      errors.push('Valid Email is required.');
    }
  }

  if (stepNumber === 2) {
    if (!data.patientRef) errors.push('Patient Reference / Code is required.');
    if (!/^\d{4,10}$/.test(data.prcLicense)) {
      errors.push('PRC License Number must be 4–10 digits.');
    }
    if (!data.caseType) errors.push('Restoration Category is required.');
  }

  if (stepNumber === 3) {
    if (!hasStep3File && !data.externalFileLink) {
      errors.push('Attach at least one scan/Rx file or provide an external share link.');
    }
    if (data.externalFileLink) {
      try {
        const parsed = new URL(data.externalFileLink);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          errors.push('External file link must start with http:// or https://.');
        }
      } catch {
        errors.push('External file link must be a valid URL.');
      }
    }
  }

  return errors;
}

function generateTrackingCode() {
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `ND-${suffix}`;
}

export async function submitCaseRecord(data, user, access) {
  const verifiedClinic = isVerifiedClinicAccess(user, access);
  const submissionType = verifiedClinic ? 'verified_clinic' : 'guest_intake';
  const trackingCode = generateTrackingCode();

  const caseDoc = {
    trackingCode,
    status: 'received',
    submissionType,
    clinic: {
      country: data.country,
      region: data.region,
      name: data.clinicName,
      practiceName: data.practiceName,
      practiceAddress: data.practiceAddress,
      monthlyVolume: data.monthlyVolume,
      dentistName: data.dentistName,
      prcLicenseNumber: data.prcLicense,
      contactEmail: data.contactEmail,
      contactPhone: data.contactPhone,
      clinicId: verifiedClinic ? access.clinicId : null,
    },
    restoration: {
      patientRef: data.patientRef,
      caseType: data.caseType,
      toothNumbers: data.toothNumbers,
      selectedTeeth: data.selectedTeeth,
      shade: data.shade,
      stumpShade: data.stumpShade,
      dueDate: data.dueDate || null,
      notes: data.notes,
      rxChecklist: data.rxChecklist,
    },
    attachments: {
      metadata: data.fileMetadata,
      externalFileLink: data.externalFileLink || null,
    },
    submittedByUid: user ? user.uid : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, 'cases'), caseDoc);

  // Guest-safe write: skip pre-read (blocked for guests) and let rules reject overwrites
  const emailKey = data.contactEmail.trim().toLowerCase();
  if (!verifiedClinic && emailKey) {
    try {
      await setDoc(doc(db, 'approved_emails', emailKey), {
        status: 'pending',
        clinicName: data.clinicName,
        lastCaseId: docRef.id,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Existing approved/admin/pending email safely blocked by Firestore rules
    }
  }

  return { id: docRef.id, trackingCode, submissionType };
}
