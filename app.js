// Ambil elemen dari HTML
const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('output_canvas');
const canvasCtx = canvasElement.getContext('2d');

// --- Logika yang sama dari Python ---
const gestureMessages = {
  "ONE": "Halo!",
  "TWO": "Perkenalkan, saya Fira",
  "FIVE": "Terimakasih",
  "FIST": "Salam kenal"
};

let lastGesture = null;
let indonesianVoice = null;

// Fungsi untuk memuat suara (voice) Bahasa Indonesia
function loadVoices() {
  const voices = window.speechSynthesis.getVoices();
  indonesianVoice = voices.find(voice => voice.lang === 'id-ID');
  // Jika tidak ada 'id-ID', coba 'id-US' atau 'id_ID'
  if (!indonesianVoice) {
    indonesianVoice = voices.find(voice => voice.lang.startsWith('id'));
  }
}

// Panggil loadVoices saat daftar suara berubah
window.speechSynthesis.onvoiceschanged = loadVoices;
// Panggil juga saat pertama kali
loadVoices();


// Fungsi untuk berbicara (menggantikan gTTS + playsound)
function speak(gesture, text) {
  // Hanya berbicara jika gesturnya baru
  if (gesture !== lastGesture) {
    lastGesture = gesture;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "id-ID"; // Set bahasa ke Indonesia

    // Gunakan suara Bahasa Indonesia jika ditemukan
    if (indonesianVoice) {
      utterance.voice = indonesianVoice;
    }

    window.speechSynthesis.cancel(); // Hentikan suara sebelumnya (jika ada)
    window.speechSynthesis.speak(utterance);
  }
}

// Fungsi deteksi gestur (diterjemahkan dari Python)
function detectGesture(landmarks) {
  const fingerTips = [8, 12, 16, 20];
  const thumbTip = 4;

  let fingers = [];
  for (const tip of fingerTips) {
    // Cek jika ujung jari (tip) Y lebih kecil dari sendi di bawahnya (tip - 2)
    fingers.push(landmarks[tip].y < landmarks[tip - 2].y);
  }

  // Logika thumb:
  // Di Python Anda, frame di-flip, jadi 'x <' berarti thumb keluar.
  // Di JS, feed video mentah tidak di-flip, jadi kita balik logikanya
  // untuk tangan kanan (x > berarti thumb keluar).
  const thumb = landmarks[thumbTip].x > landmarks[thumbTip - 2].x;

  const allFingersUp = fingers.every(f => f);
  const noFingersUp = !fingers.some(f => f);

  // Deteksi gestur
  if (fingers[0] && !fingers[1] && !fingers[2] && !fingers[3]) {
    return "ONE";
  } else if (fingers[0] && fingers[1] && !fingers[2] && !fingers[3]) {
    return "TWO";
  } else if (allFingersUp && thumb) {
    return "FIVE";
  } else if (noFingersUp && !thumb) {
    return "FIST";
  } else {
    return null;
  }
}
// --- Akhir logika Python ---


// Fungsi yang dipanggil setiap kali MediaPipe mendapatkan hasil
function onResults(results) {
  // Atur ukuran canvas
  canvasElement.width = videoElement.videoWidth;
  canvasElement.height = videoElement.videoHeight;

  // Bersihkan canvas
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

  // Flip canvas secara horizontal agar seperti cermin (sama seperti cv2.flip)
  canvasCtx.scale(-1, 1);
  canvasCtx.translate(-canvasElement.width, 0);

  // Gambar feed video ke canvas
  canvasCtx.drawImage(
    results.image, 0, 0, canvasElement.width, canvasElement.height);

  let gestureText = "";
  let currentGesture = null;

  // Jika ada tangan terdeteksi
  if (results.multiHandLandmarks) {
    for (const landmarks of results.multiHandLandmarks) {
      // Gambar landmark tangan
      drawConnectors(canvasCtx, landmarks, HAND_CONNECTIONS, { color: '#00FF00', lineWidth: 5 });
      drawLandmarks(canvasCtx, landmarks, { color: '#FF0000', lineWidth: 2 });

      // Deteksi gestur
      currentGesture = detect_gesture(landmarks);
      
      if (currentGesture && gestureMessages[currentGesture]) {
        gestureText = gestureMessages[currentGesture];
        // Panggil fungsi bicara
        speak(currentGesture, gestureText);
      }
    }
  }

  // Jika tidak ada gestur terdeteksi, reset lastGesture
  if (!currentGesture) {
    lastGesture = null;
  }

  // Kembalikan canvas ke normal (un-flip) untuk menggambar teks
  canvasCtx.restore();

  // Gambar teks gestur di atas video
  if (gestureText) {
    canvasCtx.font = "bold 48px sans-serif";
    canvasCtx.fillStyle = "#00FF00"; // Hijau
    canvasCtx.strokeStyle = "#000000"; // Outline hitam
    canvasCtx.lineWidth = 3;
    canvasCtx.strokeText(gestureText, 50, 100);
    canvasCtx.fillText(gestureText, 50, 100);
  }
}

// Inisialisasi MediaPipe Hands
const hands = new Hands({
  locateFile: (file) => {
    return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`;
  }
});

hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7
});

// Set fungsi callback
hands.onResults(onResults);

// Inisialisasi kamera
const camera = new Camera(videoElement, {
  onFrame: async () => {
    // Kirim frame video ke MediaPipe
    await hands.send({ image: videoElement });
  },
  width: 640,
  height: 480
});

// Mulai kamera
camera.start();