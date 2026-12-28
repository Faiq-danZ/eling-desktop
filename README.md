# ELING

Efficient Local Intelligent Notification Guide untuk Windows x64.

**[Unduh ELING.exe dari rilis terbaru](https://github.com/Faiq-danZ/eling-desktop/releases/latest)** · [Lihat tema terang](previews/light-home.png)

![Beranda ELING dengan agenda mingguan dan timer Pomodoro](previews/dark-home.png)

Unduh `ELING.exe` pada bagian **Assets**, lalu klik dua kali untuk menjalankannya tanpa instalasi. Paket belum ditandatangani secara digital. Untuk memeriksa integritas file, bandingkan hasil `Get-FileHash .\ELING.exe -Algorithm SHA256` di PowerShell dengan nilai dalam `SHA256SUMS.txt` pada rilis yang sama.

Jalankan **APLIKASI JADI\ELING.exe**. Saat pertama kali dijalankan, data masih kosong. Portabilitas berlaku untuk program. Untuk membawa data ke komputer lain, gunakan Pengaturan → Ekspor, lalu Impor di perangkat tujuan. Font, ikon, dan suara lonceng tersedia secara lokal. Membuka tautan HTTP atau HTTPS memakai browser bawaan.

## Penggunaan

- Di Pengaturan → Pomodoro, **Uji suara** memainkan dua pasang nada naik untuk akhir fokus, lalu satu nada ringan untuk akhir istirahat. Mematikan **Suara alarm Pomodoro** hanya membisukan alarm otomatis. Notifikasi Windows dan banner tetap aktif. Klik banner untuk memulai sesi berikutnya.
- Backup v1 mendukung kolom opsional `settings.alarm` berupa boolean. Jika kolom ini tidak ada, suara aktif secara default.

- Alt + E membuka formulir tugas selama aplikasi berjalan jika pintasan tersedia. Periksa statusnya di Pengaturan. Tekan / di Beranda untuk mencari.
- Klik kartu untuk mengedit, membuka tautan, atau menambahkan Langkah Kecil. Klik lingkaran untuk menyelesaikan tugas. Pengingat tugas berbunyi saat tenggat.
- Tombol Fokus memulai sesi baru terkait tugas. Ikon di kanan atas Pomodoro membuka timer melayang. Seret area nama tugas untuk memindahkannya. Mengganti mode atau durasi aktif mengatur ulang sesi. Hanya sesi fokus yang selesai dihitung. Minggu dimulai Senin.
- Pengingat kuliah aktif 15 menit sebelum kelas. Biarkan aplikasi terbuka atau diminimalkan agar pengingat berjalan dan izinkan notifikasi Windows. Sesi berjalan yang sudah berakhir saat aplikasi tertutup dicatat ketika dibuka kembali.
- Absensi dihitung dari jumlah Hadir dibagi jumlah pertemuan yang sudah dicatat, termasuk Izin. Tombol panah balik mengoreksi entri terakhir. Rata-rata hanya mencakup mata kuliah dengan catatan absensi.

## Penyimpanan dan pemulihan

Proses utama memvalidasi setiap perubahan dan menulis file sementara sebelum mengganti `%APPDATA%\ELING\eling-data.json`. File dan backup berupa JSON biasa. Simpan di lokasi pribadi. Impor mengganti seluruh data setelah konfirmasi. Salinan lama disimpan di folder yang sama sebagai `eling-data.json.<waktu>.bak`. Untuk memulihkan, impor salinan yang diberi ekstensi .json. Bila aplikasi tidak dapat membuka file rusak, tutup aplikasi, ganti nama file rusak agar tetap tersedia, lalu salin backup yang valid sebagai eling-data.json.

## Kontrak backup v1

File UTF-8 maksimal 16 MiB. Gunakan objek berikut sebagai contoh untuk integrasi Android. Semua tanggal kalender dan jam mengikuti waktu lokal. ID unik lintas koleksi, maksimal 64 karakter huruf ASCII, angka, garis bawah atau tanda hubung.

```json
{
  "version": 1,
  "settings": {"name":"Faiq","theme":"dark","focus":25,"rest":5},
  "tasks": [{
    "id":"t1","title":"Baca modul","date":"2026-12-30","time":"19:00",
    "category":1,"priority":3,"notes":"","url":"","remind":true,"done":"",
    "steps":[{"text":"Bab satu","done":false}]
  }],
  "classes": [{
    "id":"c1","title":"Kalkulus","day":1,"time":"08:00","until":"09:40",
    "room":"A","teacher":"","remind":true,"attendance":["H","I"]
  }],
  "events":[{"id":"e1","title":"UTS","date":"2026-12-31"}],
  "sessions":[{"date":"2026-12-28","minutes":25}],
  "timer":{"mode":"focus","left":1500000,"end":0,"task":""}
}
```

- category 1–5 mengikuti urutan Kuliah, Kerjaan, Pribadi, Hobi, Lainnya. priority 1–4 berarti Kritis, Tinggi, Sedang, Rendah. done pada tugas berisi tanggal selesai YYYY-MM-DD atau string kosong.
- day 1–6 berarti Senin sampai Sabtu. attendance maksimal 16 nilai H atau I.
- theme bernilai dark atau light. focus dan rest dalam menit bulat 1–180. mode bernilai focus atau rest. left adalah milidetik tersisa saat mulai atau jeda terakhir. end adalah waktu akhir Unix dalam milidetik atau 0 saat berhenti. task berisi ID tugas atau string kosong.
- Sumber validasi ada di store.js. Transfer manual memerlukan aplikasi Android yang membaca dan menulis format yang sama.

## Pengembangan dari CMD

Gunakan Node.js dan npm. Instalasi awal serta pengambilan alat build memerlukan koneksi bila belum tersimpan di cache.

```bat
npm ci
npm start
npm test
build_exe.cmd
```

Tutup ELING sebelum menguji agar Alt + E tersedia. Tes memakai profil sementara dan dialog file simulasi. Build membersihkan dist lalu menyalin hanya ELING.exe ke APLIKASI JADI. Jalankan `node assets.cjs` untuk membuat ulang ICO dari logo SVG dan menyalin font serta Lucide lokal. Paket portable belum ditandatangani secara digital.
