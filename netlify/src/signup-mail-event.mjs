// Netlify runs this when a sign-up has passed its spam filter and is saved. Only on the real site, and only when GMAIL_APP_PASSWORD is set.
import { getStore } from '@netlify/blobs';
import nodemailer from 'nodemailer';
import { signupMails } from './signup-mail.js';
const us = 'danmarksstoerstecirkel@gmail.com';
export default {
  async formSubmitted(event) {
    const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s/g, '');     // Google shows it with spaces
    if (!__LIVE__ || !pass) return;
    const blobs = getStore({ name: 'signup-mail', consistency: 'strong' });
    const post = nodemailer.createTransport({ host: process.env.MAIL_HOST || 'smtp.gmail.com', port: +(process.env.MAIL_PORT || 465), secure: !process.env.MAIL_HOST, auth: { user: us, pass }, connectionTimeout: 8000, socketTimeout: 8000 });
    await signupMails({
      data: event.data, us, site: (process.env.URL || 'https://danmarksstoerstecirkel.dk').replace(/\/$/, ''),
      send: m => post.sendMail({ from: { name: 'Danmarks største cirkel', address: us }, to: { name: '', address: m.to }, subject: m.subject, text: m.text }),
      store: { add: async k => (await blobs.set(k, '1', { onlyIfNew: true })).modified, del: k => blobs.delete(k), list: async () => (await blobs.list()).blobs.map(b => b.key) }
    });
  }
};
