import { login, checkSession } from './auth.js';
import { $, toast } from '/js/utils.js';

checkSession().then(ok => { if (ok) location.replace('/admin/dashboard'); }).catch(() => {});

const form = $('#login-form');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('button[type="submit"]', form);
  btn.disabled = true;
  btn.textContent = 'Signing in…';
  try {
    await login(form.email.value.trim(), form.password.value);
    location.href = '/admin/dashboard';
  } catch (err) {
    toast(err.message || 'Login failed.', 'error');
    btn.disabled = false;
    btn.textContent = 'Sign in →';
  }
});
