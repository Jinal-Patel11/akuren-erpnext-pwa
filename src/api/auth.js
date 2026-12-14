import { apiRequest, clearCsrfToken, ensureCsrfToken } from './client';

export async function loginWithPassword(usr, pwd) {
  clearCsrfToken();
  const data = await apiRequest('/api/method/login', {
    method: 'POST',
    body: { usr, pwd },
    skipAuthEvent: true,
  });
  await ensureCsrfToken(true);
  return data;
}

export async function sendEmailLoginLink(email) {
  return apiRequest('/api/method/frappe.www.login.send_login_link', {
    method: 'POST',
    body: { email },
    skipAuthEvent: true,
  });
}

export async function getLoggedUser() {
  const data = await apiRequest('/api/method/frappe.auth.get_logged_user', {
    skipAuthEvent: true,
  });
  return data?.message || null;
}

export async function getUserProfile(email) {
  if (!email || email === 'Guest') return null;
  try {
    const res = await apiRequest(`/api/resource/User/${encodeURIComponent(email)}`, {
      params: {
        fields: JSON.stringify(['name', 'full_name', 'email', 'user_image']),
      },
    });
    return res?.data || { name: email, full_name: email, email };
  } catch {
    return { name: email, full_name: email, email };
  }
}

export async function getDefaultCompany() {
  try {
    const res = await apiRequest('/api/resource/Company', {
      params: {
        fields: JSON.stringify(['name', 'company_name', 'default_currency']),
        limit_page_length: 5,
      },
    });
    return res?.data?.[0] || null;
  } catch {
    return null;
  }
}

export async function logoutUser() {
  try {
    await apiRequest('/api/method/logout', { method: 'POST', skipAuthEvent: true });
  } finally {
    clearCsrfToken();
  }
}
