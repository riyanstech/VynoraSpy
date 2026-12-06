function setStatus(msg, kind = '') {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = msg;
  el.className = kind;
}

function updateCounter() {
  const ta = document.getElementById('ucapan');
  const c = document.getElementById('count');
  if (ta && c) c.textContent = String(ta.value.length);
}

async function kirimUcapan() {
  const namaEl = document.getElementById('nama');
  const ucapanEl = document.getElementById('ucapan');
  const btn = document.getElementById('btn-kirim');

  const nama = (namaEl.value || '').trim().replace(/\s+/g, ' ');
  const ucapan = (ucapanEl.value || '').trim();

  if (nama.length < 2) { setStatus('Nama minimal 2 karakter.', 'err'); namaEl.focus(); return; }
  if (ucapan.length < 3) { setStatus('Ucapan minimal 3 karakter.', 'err'); ucapanEl.focus(); return; }

  const token = new URLSearchParams(location.search).get('t');
  if (!token) { setStatus('Link tidak valid.', 'err'); return; }

  btn.disabled = true;
  setStatus('Mengirim...', 'pending');

  try {
    const r = await fetch('/api/relay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'ucapan', token, consent: true, nama, ucapan }),
    });
    const j = await r.json().catch(() => ({}));

    if (r.ok && j.ok) {
      setStatus('✅ Terima kasih! Ucapanmu sudah terkirim.', 'ok');
      namaEl.value = '';
      ucapanEl.value = '';
      updateCounter();
      btn.textContent = 'Kirim Lagi 💌';
    } else {
      setStatus('❌ ' + (j.error || 'Gagal mengirim. Coba lagi.'), 'err');
    }
  } catch (e) {
    console.error(e);
    setStatus('❌ Gagal terhubung ke server.', 'err');
  } finally {
    btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btn-kirim');
  const ta = document.getElementById('ucapan');
  if (btn) btn.addEventListener('click', kirimUcapan);
  if (ta) {
    ta.addEventListener('input', updateCounter);
    updateCounter();
  }
  // Enter di input nama pindah ke textarea
  const nama = document.getElementById('nama');
  if (nama) {
    nama.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); ta?.focus(); }
    });
  }
  // Ctrl/Cmd+Enter di textarea untuk kirim
  if (ta) {
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        kirimUcapan();
      }
    });
  }
});
