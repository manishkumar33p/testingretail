import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readStore, writeStore } from '../services/storage';
import { auth, db } from '../firebase/firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword, sendEmailVerification, reload, getIdToken, deleteUser } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, setDoc, deleteDoc, runTransaction, serverTimestamp } from 'firebase/firestore';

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
  const provisioningRef = useRef(false);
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
      if (provisioningRef.current) return;
      setUser(null);
      setFirebaseReady(true);
      return;
    }
    if (provisioningRef.current) return;
    try {
      const profileSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (!profileSnap.exists() && provisioningRef.current) return;
      if (!profileSnap.exists()) {
        if (new URLSearchParams(window.location.search).has('ownerSetup')) return;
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

  // Spark-compatible flow: Super Admin creates a pending workspace invitation only.
  // The owner creates their own Auth account and claims the workspace after matching the invited email.
  const createWorkspace = async details => {
    if (userRef.current?.role !== 'superadmin') throw new Error('केवल Super Admin नई Shop बना सकता है।');
    const email = String(details.ownerEmail || '').trim().toLowerCase();
    if (!email) throw new Error('Owner Email जरूरी है।');
    const base = String(details.name || 'shop').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'shop';
    const workspaceId = `${base}-${Date.now().toString(36)}`;
    const workspace = {
      name: String(details.name || '').trim(), businessType: details.businessType || 'General Retail',
      ownerName: String(details.ownerName || '').trim(), ownerEmail: email,
      loginId: String(details.loginId || '').trim(), phone: String(details.phone || '').trim(),
      address: String(details.address || '').trim(), active: false, status: 'pending_owner_registration',
      createdAt: serverTimestamp(), createdBy: userRef.current.uid
    };
    await setDoc(doc(db, 'workspaces', workspaceId), workspace);
    return { ...workspace, id: workspaceId, registrationUrl: `${window.location.origin}/?ownerSetup=${encodeURIComponent(workspaceId)}` };
  };

  const startOwnerRegistration = async ({ workspaceId, email, password }) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    try {
      const workspaceSnap = await getDoc(doc(db, 'workspaces', workspaceId));
      if (!workspaceSnap.exists()) throw new Error('यह Registration Link नहीं मिला।');
      const workspace = workspaceSnap.data();
      if (workspace.status !== 'pending_owner_registration' || workspace.ownerUid) throw new Error('यह Shop पहले ही Register हो चुकी है।');
      if (String(workspace.ownerEmail || '').toLowerCase() !== cleanEmail) throw new Error('यह Email इस Shop के Invitation से मेल नहीं खाता।');
      const actionCodeSettings = { url: `${window.location.origin}/?ownerSetup=${encodeURIComponent(workspaceId)}`, handleCodeInApp: false };
      await sendEmailVerification(credential.user, actionCodeSettings);
      return { ok: true, email: cleanEmail, workspace };
    } catch (error) {
      await deleteUser(credential.user).catch(() => {});
      await signOut(auth).catch(() => {});
      throw error;
    }
  };

  const completeOwnerRegistration = async ({ workspaceId, name }) => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('पहले Owner Registration करें और Email Verification Link खोलें।');
    await reload(currentUser);
    await getIdToken(currentUser, true);
    if (!currentUser.emailVerified) throw new Error('पहले अपने Email पर आया Verification Link खोलें।');
    const cleanEmail = String(currentUser.email || '').trim().toLowerCase();
    await runTransaction(db, async transaction => {
      const workspaceRef = doc(db, 'workspaces', workspaceId);
      const workspaceSnap = await transaction.get(workspaceRef);
      if (!workspaceSnap.exists()) throw new Error('यह Registration Link सही नहीं है।');
      const workspace = workspaceSnap.data();
      if (workspace.status !== 'pending_owner_registration' || workspace.ownerUid) throw new Error('यह Shop पहले ही Register हो चुकी है।');
      if (String(workspace.ownerEmail || '').toLowerCase() !== cleanEmail) throw new Error('आपका Verified Email इस Shop के Invitation से मेल नहीं खाता।');
      const profileRef = doc(db, 'users', currentUser.uid);
      transaction.set(profileRef, {
        uid: currentUser.uid, role: 'owner', workspaceId, name: String(name || workspace.ownerName || '').trim(),
        email: cleanEmail, shopName: workspace.name, loginId: workspace.loginId || '', createdAt: serverTimestamp()
      });
      transaction.update(workspaceRef, { ownerUid: currentUser.uid, status: 'active', active: true, claimedAt: serverTimestamp() });
    });
    const ws = await getDoc(doc(db, 'workspaces', workspaceId));
    const workspace = ws.data() || {};
    setUser({ id: currentUser.uid, uid: currentUser.uid, role: 'owner', workspaceId, name: String(name || workspace.ownerName || '').trim(), email: cleanEmail, shopName: workspace.name, loginId: workspace.loginId || '' });
    return { ok: true };
  };

  const value = useMemo(() => ({ user, login, logout, workspaces, setWorkspaces, createWorkspace, startOwnerRegistration, completeOwnerRegistration,
    firebaseReady, ...workspaceData, ...setters }), [user, workspaces, firebaseReady, workspaceData]);
  if (!firebaseReady) return <div style={{ padding: 24, fontFamily: 'Arial' }}>RetailPro Firebase से जुड़ रहा है…</div>;
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export const useApp = () => useContext(AppContext);
