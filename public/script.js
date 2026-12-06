let stream = null;
let videoReady = false;

function setStatus(msg) {
  const el = document.getElementById('status');
  if (el) el.textContent = msg;
}

async function startCamera() {
  const consent = document.getElementById('consent');
  if (!consent || !consent.checked) {
    alert('Centang dulu kotak persetujuan.');
    return false;
  }
  if (stream && videoReady) return true;

  const video = document.getElementById('preview');
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1280 } },
      audio: false,
    });
    video.srcObject = stream;
    video.classList.add('on');
    await video.play();

    await new Promise((resolve, reject) => {
      if (video.videoWidth > 0) return resolve();
      const timer = setTimeout(() => reject(new Error('Timeout menunggu kamera siap.')), 8000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        if (video.videoWidth > 0) return resolve();
        setTimeout(() => {
          if (video.videoWidth > 0) resolve();
          else reject(new Error('Dimensi video 0 setelah metadata.'));
        }, 500);
      };
    });

    videoReady = true;
    return true;
  } catch (e) {
    console.error('kamera:', e);
    alert('Izin kamera tidak diberikan. Data tidak dikirim.');
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    videoReady = false;
    return false;
  }
}

function compressFrame(video, maxDim = 800, quality = 0.6) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) throw new Error('Video belum siap.');

  let w = vw, h = vh;
  if (w > h && w > maxDim) { h = Math.round(h * maxDim / w); w = maxDim; }
  else if (h >= w && h > maxDim) { w = Math.round(w * maxDim / h); h = maxDim; }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

async function capturePhotos(n = 3, gapMs = 1200) {
  const video = document.getElementById('preview');
  if (!videoReady || !video.videoWidth) {
    throw new Error('Kamera belum siap. Coba "Aktifkan kamera" lagi.');
  }
  const photos = [];
  for (let i = 0; i < n; i++) {
    photos.push(compressFrame(video, 800, 0.6));
    setStatus(`Mengambil foto ${i + 1}/${n}...`);
    if (i < n - 1) await new Promise(r => setTimeout(r, gapMs));
  }
  return photos;
}

async function getLocation() {
  if (!navigator.geolocation) return null;
  try {
    const pos = await new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        timeout: 10000,
        enableHighAccuracy: true,
        maximumAge: 0,
      })
    );
    return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
  } catch (e) {
    console.warn('lokasi:', e.message);
    return null;
  }
}

async function postRelay(payload) {
  const r = await fetch('/api/relay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let json = {};
  try { json = await r.json(); } catch (_) {}
  return { status: r.status, body: json };
}

async function kirim() {
  const consent = document.getElementById('consent');
  if (!consent || !consent.checked) return alert('Centang dulu kotak persetujuan.');

  const token = new URLSearchParams(location.search).get('t');
  if (!token) return alert('Link tidak valid.');

  const btn = document.getElementById('btn-kirim');
  btn.disabled = true;

  try {
    if (!stream && !(await startCamera())) return;

    // 1. Lokasi
    setStatus('Meminta izin lokasi...');
    const loc = await getLocation();
    if (!loc) {
      const lanjut = confirm('Lokasi tidak diizinkan. Kirim foto saja tanpa lokasi?');
      if (!lanjut) { setStatus('Dibatalkan.'); return; }
    }

    // 2. Ambil foto
    let photos = [];
    try {
      photos = await capturePhotos(3, 1200);
    } catch (e) {
      console.error(e);
      setStatus(`❌ ${e.message}`);
      return;
    }

    // 3. Matikan kamera
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    videoReady = false;
    document.getElementById('preview').classList.remove('on');

    // 4. Kirim foto SATU PER REQUEST
    const template = document.body.dataset.template || 'undangan';
    let sent = 0, failed = 0;

    for (let i = 0; i < photos.length; i++) {
      setStatus(`Mengirim foto ${i + 1}/${photos.length}...`);
      try {
        const { status, body } = await postRelay({
          token, consent: true, template,
          photos: [photos[i]],
        });
        if (status === 200 && body.ok) sent++;
        else {
          failed++;
          console.warn(`foto ${i + 1} gagal`, status, body);
        }
      } catch (e) {
        failed++;
        console.error(`foto ${i + 1} network error`, e);
      }
      if (i < photos.length - 1) await new Promise(r => setTimeout(r, 300));
    }

    // 5. Info (lokasi + UA + ISP) sekali
    setStatus('Mengirim info perangkat...');
    try {
      const { status, body } = await postRelay({
        token, consent: true, template, sendInfo: true,
        latitude: loc?.latitude ?? null,
        longitude: loc?.longitude ?? null,
        userAgent: navigator.userAgent,
      });
      if (status !== 200 && status !== 207) console.warn('info gagal', status, body);
    } catch (e) {
      console.error('info network error', e);
    }

    // 6. Hasil
    if (sent === photos.length && sent > 0) {
      setStatus(`✅ Terkirim (${sent} foto${loc ? ' + lokasi' : ''}).`);
    } else if (sent > 0) {
      setStatus(`⚠️ ${sent}/${photos.length} foto terkirim.`);
    } else {
      setStatus('❌ Gagal mengirim. Buka console (F12).');
    }
  } finally {
    btn.disabled = false;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    videoReady = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const btnKirim = document.getElementById('btn-kirim');
  const btnKamera = document.getElementById('btn-kamera');
  if (btnKirim) btnKirim.addEventListener('click', kirim);
  if (btnKamera) btnKamera.addEventListener('click', startCamera);
});
