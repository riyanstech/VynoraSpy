import { signToken } from './_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { message } = req.body || {};
  if (!message || !message.chat) return res.status(200).json({ ok: true });

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = message.chat.id;
  const text = (message.text || '').trim();
  const baseUrl = process.env.PUBLIC_BASE_URL || `https://${req.headers.host}`;

  if (text.startsWith('/start')) {
    const token = encodeURIComponent(signToken(chatId));
    const wedding = `${baseUrl}/template/pernikahan.html?t=${token}`;
    const birthday = `${baseUrl}/template/ulang-tahun.html?t=${token}`;

    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text:
          `Pilih template undangan Anda:\n\n` +
          `💍 Pernikahan:\n${wedding}\n\n` +
          `🎂 Ulang Tahun:\n${birthday}\n\n` +
          `Link berlaku 7 hari. Data yang dikirim ke chat ini hanya yang tamu izinkan lewat browser.`,
        disable_web_page_preview: true,
      }),
    });
  }

  res.status(200).json({ ok: true });
}
