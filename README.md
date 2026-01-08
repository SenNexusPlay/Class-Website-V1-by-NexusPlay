# Class-Website V1 by NexusPlay

# Langkah Instalasi
1. Install NodeJS in your device
2. Install mongodb untuk buka secara lokal
3. Generate secret node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(64).toString('hex'))" dua kali
4. Lengkapi file .env
5. npm install
6. Buat Folder Submition -->

mkdir uploads
mkdir uploads\materials
mkdir uploads\assignments
mkdir uploads\submissions
mkdir uploads\exams
mkdir uploads\profiles

7. buka folder di powershell atau cmd
8. ketik bash 
9. ketik npm start atau npm run dev

# Fitur utama saat ini: 
1. Manajemen akun dan autentikasi
Pengguna (guru dan siswa) dapat membuat akun, melakukan login aman, serta diverifikasi perannya sehingga tampilan dan hak akses antara guru dan siswa berbeda dengan jelas.​

2. Dashboard khusus guru dan siswa
Guru memiliki dashboard untuk mengelola kelas, melihat statistik, membuat tugas/ujian, dan mengunggah materi, sedangkan siswa memiliki dashboard untuk melihat kelas yang diikuti, tugas yang harus dikumpulkan, ujian yang akan datang, serta ringkasan nilai.​

3. Manajemen kelas dan bergabung dengan kelas
Guru dapat membuat kelas baru dengan token unik, sementara siswa dapat bergabung ke kelas menggunakan token tersebut sehingga alur masuk kelas tetap terkontrol oleh guru.​

4. Pengelolaan materi pembelajaran
Guru dapat mengunggah materi (misalnya PDF atau dokumen lain) ke dalam kelas sehingga siswa dapat mengakses dan mempelajari materi tersebut secara terpusat di dalam platform.​

5. Tugas dan pengumpulan jawaban
Guru dapat membuat tugas dengan deskripsi, batas waktu, dan bobot nilai, sedangkan siswa dapat mengunggah file jawaban tugas mereka langsung pada tugas terkait, sehingga alur pengumpulan dan arsip tugas lebih rapi.​

6. Penilaian tugas oleh guru
Guru dapat melihat daftar submission siswa, memberi nilai, dan menambahkan feedback sehingga siswa memperoleh umpan balik terstruktur atas pengerjaan tugasnya.​

7. Notifikasi dan pembaruan real-time
Sistem memanfaatkan koneksi real-time untuk memberi notifikasi ketika ada materi baru, tugas baru, atau ujian baru, sehingga baik guru maupun siswa tidak tertinggal informasi penting.​

# Catatan kekurangan saat ini
1. Belum ada School Validation / manajemen sekolah
Saat ini guru dan siswa masih dapat mendaftar akun secara bebas tanpa keterikatan struktur sekolah tertentu, sehingga belum ada mekanisme formal untuk mendaftarkan sekolah, mengonfirmasi akun guru resmi sekolah, lalu mengizinkan siswa mendaftar berdasarkan sekolah tersebut. Idealnya, akan ada alur: daftarkan sekolah → daftarkan akun guru resmi → siswa hanya bisa join ke kelas dalam sekolah tersebut, sehingga hierarki dan validitas akun lebih terjamin.​

2. Fitur lanjutan materi & ujian masih terbatas
Beberapa fitur lanjutan seperti bank soal yang lebih kompleks, analitik hasil ujian yang mendalam, serta manajemen modul materi yang lebih detail (misalnya per-bab/per-topik dengan tracking progres) masih dalam tahap perencanaan dan akan dilengkapi pada versi berikutnya.​

# Prediksi Update (V2)
1. Penambahan validasi dan registrasi sekolah lengkap dengan hirarki admin sekolah, guru, dan siswa.​

2. Penyempurnaan fitur materi dan test (struktur modul, bank soal, analitik nilai, dan kontrol akses yang lebih granular) sehingga pengalaman belajar dan mengajar menjadi lebih lengkap dan terukur.​
