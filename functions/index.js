const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { randomBytes } = require('node:crypto');

initializeApp();

const db = getFirestore();
const auth = getAuth();

function cleanString(value, field, maxLength = 180, required = false) {
  const result = String(value ?? '').trim();
  if (required && !result) {
    throw new HttpsError('invalid-argument', `${field} जरूरी है।`);
  }
  if (result.length > maxLength) {
    throw new HttpsError('invalid-argument', `${field} बहुत लंबा है।`);
  }
  return result;
}

function makeWorkspaceId(shopName) {
  const slug = shopName.toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28) || 'shop';
  return `${slug}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
}

exports.createOwnerWorkspace = onCall(
  { region: 'asia-south2', timeoutSeconds: 60, memory: '256MiB' },
  async request => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'पहले Super Admin Login करें।');
    }

    const adminProfileSnap = await db.doc(`users/${request.auth.uid}`).get();
    if (!adminProfileSnap.exists || adminProfileSnap.data().role !== 'superadmin') {
      throw new HttpsError('permission-denied', 'केवल Super Admin Owner Account बना सकता है।');
    }

    const details = request.data?.details || {};
    const name = cleanString(details.name, 'Shop Name', 120, true);
    const ownerName = cleanString(details.ownerName, 'Owner Name', 120, true);
    const ownerEmail = cleanString(details.ownerEmail, 'Owner Email', 254, true).toLowerCase();
    const businessType = cleanString(details.businessType || 'General Retail', 'Business Category', 100);
    const phone = cleanString(details.phone, 'Phone Number', 40);
    const address = cleanString(details.address, 'Shop Address', 300);

    // Prevent the same registered email from being attached to multiple shops.
    const existingWorkspace = await db.collection('workspaces')
      .where('ownerEmail', '==', ownerEmail)
      .limit(1)
      .get();
    if (!existingWorkspace.empty) {
      throw new HttpsError('already-exists', 'इस Email ID से एक Workspace पहले से मौजूद है।');
    }

    let ownerUser;
    try {
      ownerUser = await auth.createUser({
        email: ownerEmail,
        displayName: ownerName,
        // A random, undisclosed initial password is replaced by the owner's reset flow.
        password: randomBytes(32).toString('hex'),
        emailVerified: false,
        disabled: false
      });
    } catch (error) {
      if (error.code === 'auth/email-already-exists') {
        throw new HttpsError('already-exists', 'यह Email Firebase Authentication में पहले से registered है।');
      }
      if (error.code === 'auth/invalid-email') {
        throw new HttpsError('invalid-argument', 'Owner Email सही नहीं है।');
      }
      throw new HttpsError('internal', 'Firebase Authentication में Owner Account नहीं बन पाया।');
    }

    const workspaceId = makeWorkspaceId(name);
    const workspaceRef = db.doc(`workspaces/${workspaceId}`);
    const ownerProfileRef = db.doc(`users/${ownerUser.uid}`);

    const workspace = {
      name,
      businessType: businessType || 'General Retail',
      ownerName,
      ownerEmail,
      phone,
      address,
      ownerUid: ownerUser.uid,
      active: true,
      status: 'active',
      createdAt: FieldValue.serverTimestamp(),
      createdBy: request.auth.uid,
      provisioningMethod: 'cloud_function'
    };

    const ownerProfile = {
      uid: ownerUser.uid,
      role: 'owner',
      workspaceId,
      name: ownerName,
      email: ownerEmail,
      shopName: name,
      createdAt: FieldValue.serverTimestamp()
    };

    try {
      await db.runTransaction(async transaction => {
        transaction.create(workspaceRef, workspace);
        transaction.create(ownerProfileRef, ownerProfile);
      });
    } catch (error) {
      // Avoid leaving an orphan Auth account if Firestore provisioning fails.
      await auth.deleteUser(ownerUser.uid).catch(() => {});
      throw new HttpsError('internal', 'Owner Profile या Workspace सेव नहीं हो पाया। कोई पुराना Data नहीं हटाया गया।');
    }

    return {
      workspace: {
        id: workspaceId,
        name,
        businessType: workspace.businessType,
        ownerName,
        ownerEmail,
        phone,
        address,
        ownerUid: ownerUser.uid,
        active: true,
        status: 'active'
      }
    };
  }
);
