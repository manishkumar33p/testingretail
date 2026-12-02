import React, { useEffect, useState } from 'react';
export default function Settings({ user, settings = [], setSettings }) {
  const saved = settings[0] || {};
  const [shop, setShop] = useState(saved.shopName || user?.shopName || 'My Store');
  const [currency, setCurrency] = useState(saved.currency || 'INR (₹)');
  const [businessType, setBusinessType] = useState(saved.businessType || user?.businessType || 'General Retail');
  const [message, setMessage] = useState('');
  useEffect(() => { setShop(saved.shopName || user?.shopName || 'My Store'); setCurrency(saved.currency || 'INR (₹)'); setBusinessType(saved.businessType || user?.businessType || 'General Retail'); }, [saved.shopName, saved.currency, saved.businessType, user?.shopName, user?.businessType]);
  const save = () => {
    const record = { ...saved, id: saved.id || 'store-settings', shopName: shop.trim(), currency, businessType, updatedAt: new Date().toISOString() };
    setSettings?.(old => [record, ...(old || []).filter(item => item.id !== record.id)]);
    setMessage('Settings saved to your Firebase workspace.');
  };
  return <><div className="page-heading"><div><h1>Settings</h1><p>Configure your store profile and preferences.</p></div></div><div className="panel settings-panel"><h3>Store profile</h3><div className="form-grid"><div className="form-field"><label>Store name</label><input className="form-control" value={shop} onChange={e=>{setShop(e.target.value);setMessage('');}}/></div><div className="form-field"><label>Currency</label><select className="form-control" value={currency} onChange={e=>setCurrency(e.target.value)}><option>INR (₹)</option><option>USD ($)</option><option>GBP (£)</option></select></div><div className="form-field"><label>Admin email</label><input className="form-control" value={user?.email||''} readOnly/></div><div className="form-field"><label>Business type</label><select className="form-control" value={businessType} onChange={e=>setBusinessType(e.target.value)}><option>General Retail</option><option>Fashion & Garments</option><option>Grocery</option><option>Cosmetics</option><option>Pharmacy</option><option>Electronics</option><option>Furniture & Interior</option><option>Other</option></select></div></div><button className="btn" style={{marginTop:18}} onClick={save}>Save settings</button>{message&&<span style={{marginLeft:12,color:'#07865d',fontSize:12}}>{message}</span>}</div></>;
}
