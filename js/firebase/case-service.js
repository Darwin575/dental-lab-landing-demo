import { db } from "./firebase-config.js";
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  orderBy 
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

export async function createCase(caseId, caseType) {
  try {
    const caseRef = doc(db, "cases", caseId);
    await setDoc(caseRef, {
      case_id: caseId,
      case_type: caseType,
      status: "received",
      created_at: new Date().toISOString()
    });
    await addCaseEvent(caseId, "received");
    return true;
  } catch (error) {
    console.error("Error creating case:", error);
    throw error;
  }
}

export async function addCaseEvent(caseId, status) {
  try {
    await addDoc(collection(db, "case_events"), {
      case_id: caseId,
      status: status,
      created_at: new Date().toISOString()
    });
  } catch (error) {
    console.error("Error adding case event:", error);
  }
}

export async function getCaseTimeline(caseId) {
  try {
    const caseDoc = await getDoc(doc(db, "cases", caseId));
    if (!caseDoc.exists()) return null;

    const q = query(
      collection(db, "case_events"),
      where("case_id", "==", caseId),
      orderBy("created_at", "asc")
    );
    const snapshot = await getDocs(q);
    const events = snapshot.docs.map(doc => doc.data());

    return {
      case: caseDoc.data(),
      events: events
    };
  } catch (error) {
    console.error("Error fetching case timeline:", error);
    throw error;
  }
}
