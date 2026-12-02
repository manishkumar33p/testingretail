import React, { useState } from 'react';
import './AdminConsole.css';

const initialForm = {
  name: '',
  businessType: 'General Retail',
  customBusinessType: '',
  ownerName: '',
  ownerEmail: '',
  phone: '',
  address: ''
};

export default function AdminConsole({
  workspaces = [],
  onCreateWorkspace,
  onResendOwnerSetup
}) {
  const [form, setForm] = useState(initialForm);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState('');

  const change = event => {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  };

  const submit = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    setCreated(null);

    const email = form.ownerEmail.trim().toLowerCase();
    if (!form.name.trim() || !form.ownerName.trim() || !email) {
      setError('Shop Name, Owner Name और Owner Email भरना जरूरी है।');
      return;
    }

    if (workspaces.some(workspace =>
      String(workspace.ownerEmail || '').trim().toLowerCase() === email
    )) {
      setError('इस Email ID से पहले से Shop/Owner जुड़ा हुआ है।');
      return;
    }

    setLoading(true);
    try {
      const details = {
        ...form,
        name: form.name.trim(),
        ownerName: form.ownerName.trim(),
        ownerEmail: email,
        businessType: form.businessType === 'Other'
          ? (form.customBusinessType.trim() || 'Other')
          : form.businessType
      };
      const result = await onCreateWorkspace(details);
      setCreated(result);
      setForm(initialForm);
      if (result.passwordSetupEmailSent) {
        setNotice('Owner का Firebase Account बन गया है, Shop Active है और Password Setup Email भेज दिया गया है।');
      } else {
        setNotice(result.emailWarning || 'Owner Account और Shop बन गए हैं। Password Setup Email दोबारा भेजें।');
      }
    } catch (err) {
      const messages = {
        'functions/unauthenticated': 'आपका Admin Login समाप्त हो गया है। दोबारा Login करें।',
        'functions/permission-denied': 'केवल Super Admin Owner Account बना सकता है।',
        'functions/already-exists': 'यह Email Firebase Authentication या किसी Workspace में पहले से मौजूद है।',
        'functions/invalid-argument': 'कृपया Shop और Owner की सही जानकारी भरें।'
      };
      setError(messages[err.code] || err.message || 'Owner Account नहीं बन पाया। Firebase Functions Deployment जाँचें।');
    } finally {
      setLoading(false);
    }
  };

  const resendEmail = async () => {
    if (!created?.ownerEmail) return;
    setError('');
    setNotice('');
    setResending(true);
    try {
      await onResendOwnerSetup(created.ownerEmail);
      setCreated(current => ({ ...current, passwordSetupEmailSent: true }));
      setNotice(`Password Setup Email ${created.ownerEmail} पर दोबारा भेज दिया गया है।`);
    } catch (err) {
      setError(err.message || 'Email दोबारा नहीं भेजा जा सका।');
    } finally {
      setResending(false);
    }
  };

  const activeCount = workspaces.filter(workspace =>
    workspace.status === 'active' || workspace.active === true
  ).length;
  const legacyPendingCount = workspaces.filter(workspace =>
    workspace.status === 'pending_owner_registration'
  ).length;

  return (
    <div className="admin-console">
      <div className="page-heading">
        <div>
          <h1>NISS Technology · Platform Admin</h1>
          <p>एक ही Dashboard से Shop और Owner का Firebase Account बनाएँ।</p>
        </div>
        <span className="role-chip">SUPER ADMIN</span>
      </div>

      <div className="admin-metrics">
        <div className="panel"><small>Total Shops / Workspaces</small><strong>{workspaces.length}</strong></div>
        <div className="panel"><small>Active Shops</small><strong>{activeCount}</strong></div>
        <div className="panel"><small>पुराने Pending Invitations</small><strong>{legacyPendingCount}</strong></div>
      </div>

      <section className="panel">
        <h3>＋ Create Shop & Owner Account</h3>
        <p className="muted-copy">
          Submit करते ही Firebase Authentication में Owner Account और Firestore में Owner Profile बनेगी।
          Shop तुरंत Active होगी। Owner को Email पर सुरक्षित Password Setup Link मिलेगा।
        </p>

        <form onSubmit={submit} className="admin-form owner-create-grid">
          <label>
            दुकान / Business Name *
            <input className="form-control" name="name" value={form.name} onChange={change}
              placeholder="e.g. Sharma Fashion Store" required />
          </label>

          <label>
            Business Category *
            <select className="form-control" name="businessType" value={form.businessType} onChange={change}>
              <option>General Retail</option>
              <option>Fashion & Garments</option>
              <option>Grocery / Kirana</option>
              <option>Cosmetics & Accessories</option>
              <option>Footwear</option>
              <option>Restaurant / Cafe</option>
              <option>Wholesale / Distributor</option>
              <option>Electronics</option>
              <option>Pharmacy</option>
              <option>Sports & Fitness</option>
              <option>Hardware & Building Materials</option>
              <option>Electrical & Lighting</option>
              <option>Furniture & Interior</option>
              <option>Stationery & Books</option>
              <option>Gift & Toys</option>
              <option>Automobile Parts</option>
              <option>Mobile & Accessories</option>
              <option>Home Decor</option>
              <option>Other</option>
            </select>
          </label>

          {form.businessType === 'Other' && (
            <label>
              अपनी दुकान का प्रकार लिखें *
              <input className="form-control" name="customBusinessType" value={form.customBusinessType}
                onChange={change} placeholder="e.g. Pet supplies, Interior materials" required />
            </label>
          )}

          <label>
            Shop Owner Full Name *
            <input className="form-control" name="ownerName" value={form.ownerName} onChange={change}
              placeholder="Owner name" required />
          </label>

          <label>
            Owner Registered Email ID *
            <input className="form-control" type="email" name="ownerEmail" value={form.ownerEmail}
              onChange={change} placeholder="owner@example.com" autoComplete="email" required />
          </label>

          <label>
            Phone Number
            <input className="form-control" name="phone" value={form.phone} onChange={change}
              placeholder="Mobile number" />
          </label>

          <label>
            Shop Address
            <input className="form-control" name="address" value={form.address} onChange={change}
              placeholder="Full shop address" />
          </label>

          <div className="owner-form-actions">
            <button className="btn" type="submit" disabled={loading}>
              {loading ? 'Owner Account बनाया जा रहा है…' : 'Create Owner & Activate Shop →'}
            </button>
            {error && <p className="error-copy">{error}</p>}
          </div>
        </form>

        {notice && <div className="success-copy" role="status">{notice}</div>}

        {created && (
          <div className="credential-card">
            <b>✓ Owner Account Created</b>
            <p>Shop: <strong>{created.name}</strong></p>
            <p>Owner: <strong>{created.ownerName}</strong></p>
            <p>Registered Email: <strong>{created.ownerEmail}</strong></p>
            <p>Workspace ID: <strong>{created.id}</strong></p>
            <p>Status: <strong>Active</strong></p>
            <p>Password: <strong>Email के Password Setup Link से Owner खुद सेट करेगा</strong></p>
            <button className="btn secondary" type="button" onClick={resendEmail} disabled={resending}>
              {resending ? 'Sending…' : 'Resend Password Setup Email'}
            </button>
            <small>Security: Password Firebase Authentication में रहेगा। App या Firestore में Password सेव नहीं होगा।</small>
          </div>
        )}
      </section>

      <section className="panel employee-panel">
        <h3>Created Shop Workspaces</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Shop</th><th>Owner</th><th>Email</th><th>Business</th><th>Phone</th><th>Status</th></tr>
            </thead>
            <tbody>
              {workspaces.length ? workspaces.map(workspace => (
                <tr key={workspace.id}>
                  <td><b>{workspace.name}</b><small>{workspace.address}</small></td>
                  <td>{workspace.ownerName || '—'}</td>
                  <td>{workspace.ownerEmail || '—'}</td>
                  <td>{workspace.businessType || '—'}</td>
                  <td>{workspace.phone || '—'}</td>
                  <td>
                    <span className="badge">
                      {workspace.status === 'pending_owner_registration'
                        ? 'Legacy Pending'
                        : (workspace.active === false ? 'Inactive' : 'Active')}
                    </span>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="6" className="empty-state">अभी कोई दुकान नहीं बनी है।</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {legacyPendingCount > 0 && (
        <div className="notice-copy">
          पहले के Pending Invitations को सुरक्षित रखा गया है। नए Owner अब इस पुराने Registration URL Flow से नहीं बनेंगे।
          पुराने Pending Workspace को बिना जाँच के Active नहीं किया गया है।
        </div>
      )}
    </div>
  );
}
