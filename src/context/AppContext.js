import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readStore, writeStore } from '../services/storage';
import { auth, db, functions } from '../firebase/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { collection, doc, getDoc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';

const AppContext = createContext(null);
const emptyData = {
  products: [], customers: [], suppliers: [], orders: [], attendance: [], employees: [],
  leads: [], followups: [], categories: [], purchases: [], expenses: [], returns: [],
  offers: [], barcodes: [], credits: [], stores: [], warranties: [], batches: [],
  notifications: [], payroll: [], settings: []
};
const COLLECTIONS = Object.keys(emptyData);
const freshEmptyData = () => Object.fromEntries(COLLECTIONS.map(key => [key, []]));

function firestoreSafeRecord(key, record) {
  const safe = { ...record };
  // Credentials must only live in Firebase Authentication, never in Firestore/local cache.
  if (key === 'employees') {
    delete safe.password;
    delete safe.temporaryPassword;
    delete safe.pass;
  }
  return safe;
}

async function syncCollection(workspaceId, key, previousRows, nextRows) {
  const rows = Array.isArray(nextRows) ? nextRows : [];
  const withIds = rows.map((row, index) => {
    if (row?.id != null) return row;
    // Attendance rows are naturally unique per employee per day; older screens did not assign an id.
    const id = key === 'attendance' && row?.employeeId && row?.date
      ? `${row.employeeId}_${row.date}` : `${key}-${index}`;
    return { ...row, id };
  });
  const previous = new Map((previousRows || []).filter(row => row?.id != null).map(row => [String(row.id), row]));
  const next = new Map(withIds.filter(row => row?.id != null).map(row => [String(row.id), row]));
  const jobs = [];
  next.forEach((row, id) => {
    const clean = firestoreSafeRecord(key, row);
    jobs.push(setDoc(doc(db, 'workspaces', workspaceId, key, id), clean));
  });
  previous.forEach((row, id) => {
    if (!next.has(id)) jobs.push(deleteDoc(doc(db, 'workspaces', workspaceId, key, id)));
  });
  // Individual writes avoid the 500-operation limit of a single Firestore batch.
  await Promise.all(jobs);
}

export function AppProvider({ children }) {
  const [workspaces, setWorkspaces] = useState(() => readStore('workspaces', []));
  const [user, setUser] = useState(null);
  const [workspaceData, setWorkspaceData] = useState(freshEmptyData);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const workspaceDataRef = useRef(freshEmptyData());
  const userRef = useRef(null);
  const writeQueues = useRef({});
  userRef.current = user;

  useEffect(() => { writeStore('workspaces', workspaces); }, [workspaces]);

  // Platform Admin can list workspace metadata; actual creation is server-provisioned.
  useEffect(() => {
    if (user?.role !== 'superadmin' || !user?.uid) return undefined;
    return onSnapshot(collection(db, 'workspaces'), snapshot => {
      setWorkspaces(snapshot.docs.map(item => ({ ...item.data(), id: item.id })));
    }, error => console.error('Workspace list read failed:', error));
  }, [user?.role, user?.uid]);

  // Firebase Authentication is the source of truth; do not trust a cached browser session.
  useEffect(() => onAuthStateChanged(auth, async firebaseUser => {
    if (!firebaseUser) {
      setUser(null);
      setFirebaseReady(true);
      return;
    }
    try {
      const profileSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (!profileSnap.exists()) {
        await signOut(auth);
        setUser(null);
        setFirebaseReady(true);
        return;
      }
      const profile = profileSnap.data();
      if (!profile.role || (profile.role !== 'superadmin' && !profile.workspaceId)) {
        await signOut(auth);
        setUser(null);
        setFirebaseReady(true);
        return;
      }
      const wsSnap = profile.workspaceId ? await getDoc(doc(db, 'workspaces', profile.workspaceId)) : null;
      setUser({ id: profile.employeeId || firebaseUser.uid, uid: firebaseUser.uid, email: firebaseUser.email, ...profile,
        workspaceId: profile.workspaceId || null,
        shopName: profile.shopName || wsSnap?.data()?.name || (profile.role === 'superadmin' ? 'Platform Control Center' : 'RetailPro') });
    } catch (error) {
      console.error('Unable to load RetailPro user profile:', error);
      await signOut(auth).catch(() => {});
      setUser(null);
    } finally { setFirebaseReady(true); }
  }), []);

  useEffect(() => {
    const workspaceId = user?.workspaceId;
    if (!workspaceId || !user?.uid) {
      workspaceDataRef.current = freshEmptyData();
      setWorkspaceData(freshEmptyData());
      return undefined;
    }
    let active = true;
    const unsubscribers = [];
    workspaceDataRef.current = freshEmptyData();
    setWorkspaceData(freshEmptyData());
    COLLECTIONS.forEach(key => {
      const ref = collection(db, 'workspaces', workspaceId, key);
      const unsubscribe = onSnapshot(ref, snapshot => {
        if (!active) return;
        const rows = snapshot.docs.map(item => ({ ...item.data(), id: item.id }));
        const next = { ...workspaceDataRef.current, [key]: rows };
        workspaceDataRef.current = next;
        setWorkspaceData(next);
        // A convenience cache only; Firestore remains authoritative for signed-in users.
        try { writeStore('workspace_' + workspaceId, next); } catch (error) { console.warn('Local cache unavailable:', error); }
      }, error => console.error(`Firestore read failed for ${key}:`, error));
      unsubscribers.push(unsubscribe);
    });
    return () => { active = false; unsubscribers.forEach(unsubscribe => unsubscribe()); };
  }, [user?.workspaceId, user?.uid]);

  const commitCollection = (key, updater) => {
    const current = workspaceDataRef.current || freshEmptyData();
    const previousRows = current[key] || [];
    const nextRows = typeof updater === 'function' ? updater(previousRows) : updater;
    const safeRows = Array.isArray(nextRows) ? nextRows : [];
    const next = { ...current, [key]: safeRows };
    workspaceDataRef.current = next;
    setWorkspaceData(next);
    const activeUser = userRef.current;
    const workspaceId = activeUser?.workspaceId;
    if (workspaceId && activeUser?.uid) {
      const cleanData = { ...next, [key]: safeRows.map(row => firestoreSafeRecord(key, row)) };
      try { writeStore('workspace_' + workspaceId, cleanData); } catch (error) { console.warn('Local cache unavailable:', error); }
      const queueKey = `${workspaceId}:${key}`;
      const prior = writeQueues.current[queueKey] || Promise.resolve();
      writeQueues.current[queueKey] = prior
        .catch(() => {})
        .then(() => syncCollection(workspaceId, key, previousRows, safeRows))
        .catch(error => {
          console.error(`Firestore write failed for ${key}:`, error);
          if (typeof window !== 'undefined') window.alert(`Firebase में ${key} सेव नहीं हुआ। इंटरनेट और Firestore Rules जाँचें। विवरण: ${error.message}`);
        });
    } else if (workspaceId) {
      writeStore('workspace_' + workspaceId, next);
    }
  };

  const setters = {};
  COLLECTIONS.forEach(key => {
    setters['set' + key.charAt(0).toUpperCase() + key.slice(1)] = value => commitCollection(key, value);
  });

  const login = async (loginId, password) => {
    try {
      const credential = await signInWithEmailAndPassword(auth, String(loginId || '').trim(), password);
      const profileSnap = await getDoc(doc(db, 'users', credential.user.uid));
      if (!profileSnap.exists()) {
        await signOut(auth);
        return { ok: false, message: 'Firebase login सफल है, लेकिन Firestore में users प्रोफाइल नहीं मिली। Admin से UID की प्रोफाइल बनवाएँ।' };
      }
      const profile = profileSnap.data();
      if (!profile.role || (profile.role !== 'superadmin' && !profile.workspaceId)) {
        await signOut(auth);
        return { ok: false, message: 'Firestore user profile में role या workspaceId missing है।' };
      }
      return { ok: true, mode: 'firebase' };
    } catch (error) {
      const messages = {
        'auth/invalid-credential': 'Email या Password गलत है।',
        'auth/user-not-found': 'यह Email Firebase Authentication में नहीं मिला।',
        'auth/too-many-requests': 'कई बार गलत प्रयास हुए हैं। थोड़ी देर बाद कोशिश करें।',
        'auth/network-request-failed': 'Internet connection जाँचें।'
      };
      return { ok: false, message: messages[error.code] || error.message || 'Firebase sign in failed.' };
    }
  };
  const logout = async () => { await signOut(auth); setUser(null); };

  // Trusted Cloud Function creates the Firebase Auth user and workspace profile.
  // The browser never receives an Admin SDK credential or the generated temporary password.
  const createWorkspace = async details => {
    if (userRef.current?.role !== 'superadmin') {
      throw new Error('केवल Super Admin नई Shop बना सकता है।');
    }
    const email = String(details.ownerEmail || '').trim().toLowerCase();
    if (!email) throw new Error('Owner Email जरूरी है।');
    const payload = {
      name: String(details.name || '').trim(),
      businessType: String(details.businessType || 'General Retail').trim(),
      ownerName: String(details.ownerName || '').trim(),
      ownerEmail: email,
      phone: String(details.phone || '').trim(),
      address: String(details.address || '').trim()
    };
    const createOwnerWorkspace = httpsCallable(functions, 'createOwnerWorkspace');
    const response = await createOwnerWorkspace({ details: payload });
    const result = response.data || {};
    let passwordSetupEmailSent = false;
    let emailWarning = '';
    try {
      await sendPasswordResetEmail(auth, email);
      passwordSetupEmailSent = true;
    } catch (emailError) {
      console.error('Owner password setup email failed:', emailError);
      emailWarning = 'Owner अकाउंट और Shop बन गए हैं, लेकिन Password Setup Email नहीं भेजा जा सका। नीचे Resend Email दबाएँ।';
    }
    return {
      ...(result.workspace || {}),
      passwordSetupEmailSent,
      emailWarning
    };
  };

  const resendOwnerSetup = async email => {
    if (userRef.current?.role !== 'superadmin') {
      throw new Error('केवल Super Admin Email दोबारा भेज सकता है।');
    }
    const address = String(email || '').trim().toLowerCase();
    if (!address) throw new Error('Owner Email उपलब्ध नहीं है।');
    await sendPasswordResetEmail(auth, address);
    return { ok: true };
  };

  const value = useMemo(() => ({ user, login, logout, workspaces, setWorkspaces, createWorkspace, resendOwnerSetup,
    firebaseReady, ...workspaceData, ...setters }), [user, workspaces, firebaseReady, workspaceData]);
  if (!firebaseReady) return <div style={{ padding: 24, fontFamily: 'Arial' }}>RetailPro Firebase से जुड़ रहा है…</div>;
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export const useApp = () => useContext(AppContext);
