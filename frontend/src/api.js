const API_BASE = (typeof window !== 'undefined' && window.location.origin.includes(':8000'))
  ? '/api'
  : (import.meta.env?.VITE_API_BASE || 'http://localhost:8000/api');

export async function fetchRFQs(statusFilter = '') {
  const url = statusFilter ? `${API_BASE}/rfqs?status_filter=${statusFilter}` : `${API_BASE}/rfqs`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch RFQs');
  return res.json();
}

export async function fetchRFQDetails(id) {
  const res = await fetch(`${API_BASE}/rfqs/${id}`);
  if (!res.ok) throw new Error('Failed to fetch RFQ details');
  return res.json();
}

export async function createRFQ(payload) {
  const res = await fetch(`${API_BASE}/rfqs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to create RFQ' }));
    throw new Error(err.detail || 'Failed to create RFQ');
  }
  return res.json();
}

export async function submitQuote(rfqId, payload) {
  const res = await fetch(`${API_BASE}/rfqs/${rfqId}/quotes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to submit quote' }));
    throw new Error(err.detail || 'Failed to submit quote');
  }
  return res.json();
}

export async function seedDemoData() {
  const res = await fetch(`${API_BASE}/rfqs`);
  return res.json();
}
