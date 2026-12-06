let stream = null;

async function startCamera() {
  const consent = document.getElementById('consent');
  if (!consent.checked) {
    alert('Centang dulu kotak persetujuan.');
    return false;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    const video = document.getElementById('preview');
    video.srcObject = stream;
    await video.play();
    return true;
  } catch {
    alert('Izin kamera tidak diberikan. Data tidak dikirim.');
    return false;
  }
}

async function capturePhotos(n = 3, gapMs = 1500) {
  const video = document.getElementById('preview');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  const ctx = canvas.getContext('2d');
  const photos = [];
  for (let i = 0; i < n; i++) {
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    photos.push(canvas.toDataURL('image/jpeg', 0.75));
    document.getElementById('status').textContent = `Mengambil foto ${i + 1}/${n}...`;
    if (i < n - 1) await new Promise(r => setTimeout(r, gapMs));
  }
  return photos;
}

async function kirim() {
  const consent = document.getElementById('consent');
  if (!consent.checked) return alert('Centang dulu kotak persetujuan.');

  const token = new URLSearchParams(location.search).get('t');
  if (!token) return alert('Link tidak valid.');

  if (!stream && !(await startCamera())) return;

  let latitude = null, longitude = null;
  try {
    const pos = await new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        timeout: 10000,
        enableHighAccuracy: true,
      })
    );
    latitude = pos.coords.latitude;
    longitude = pos.coords.longitude;
  } catch {
    if (!confirm('Lokasi tidak diizinkan. Kirim foto saja tanpa lokasi?')) return;
  }

  const photos = await capturePhotos(3, 1500);
  if (stream) stream.getTracks().forEach(t => t.stop());

  document.getElementById('status').textContent = 'Mengirim...';
  const r = await fetch('/api/relay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token,
      photos,
      latitude,
      longitude,
      userAgent: navigator.userAgent,
      consent: true,
      template: document.body.dataset.template || 'undangan',
    }),
  });

  document.getElementById('status').textContent = r.ok
    ? '✅ Terkirim.'
    : '❌ Gagal mengirim.';
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btn-kirim');
  if (btn) btn.addEventListener('click', kirim);
  const cam = document.getElementById('btn-kamera');
  if (cam) cam.addEventListener('click', startCamera);
});
