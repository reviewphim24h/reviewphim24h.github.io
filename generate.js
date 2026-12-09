const fs = require('fs');

const API_KEY = process.env.TMDB_API_KEY;
const DOMAIN = 'https://reviewphim24h.github.io';

function slugify(text) {
  return text.toString().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function run() {
  if (!API_KEY) {
    throw new Error('Thiếu biến môi trường TMDB_API_KEY');
  }

  if (!fs.existsSync('phim')) fs.mkdirSync('phim', { recursive: true });

  const endpoints = [
    `https://api.themoviedb.org/3/movie/popular?api_key=${API_KEY}&language=vi-VN&page=1`,
    `https://api.themoviedb.org/3/movie/now_playing?api_key=${API_KEY}&language=vi-VN&page=1`
  ];

  let movies = [];
  for (const url of endpoints) {
    const res = await fetch(url);
    const data = await res.json();
    if (Array.isArray(data.results)) movies.push(...data.results);
  }

  const uniqueMovies = Array.from(new Map(movies.map(m => [m.id, m])).values());
  const urls = [`${DOMAIN}/`];
  const cardsHtml = [];

  for (const movie of uniqueMovies) {
    if (!movie.overview || !movie.title) continue;

    const year = movie.release_date ? movie.release_date.split('-')[0] : '2026';
    const slug = `${slugify(movie.title)}-${year}-${movie.id}`;
    const filePath = `phim/${slug}.html`;
    const poster = movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : '';
    const rating = movie.vote_average ? Number(movie.vote_average).toFixed(1) : 'N/A';

    const safeTitle = escapeHtml(movie.title);
    const safeOverview = escapeHtml(movie.overview);
    const safeShortDesc = escapeHtml(movie.overview.slice(0, 150));
    const safeDate = escapeHtml(movie.release_date || 'Đang cập nhật');

    const detailHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Review Phim ${safeTitle} (${year}) - Tóm Tắt &amp; Nơi Xem | Review Phim 24H</title>
  <meta name="description" content="Review chi tiết phim ${safeTitle} (${year}): ${safeShortDesc}...">
  <link rel="canonical" href="${DOMAIN}/${filePath}">
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; line-height: 1.65; background: #111; color: #eee; }
    img { max-width: 260px; width: 100%; height: auto; border-radius: 8px; display: block; margin-bottom: 16px; }
    a { color: #38bdf8; text-decoration: none; }
    .meta { color: #aaa; font-size: 0.95rem; margin-bottom: 16px; }
  </style>
</head>
<body>
  <p><a href="/">← Quay lại Trang chủ Review Phim 24H</a></p>
  <h1>Review Phim ${safeTitle} (${year})</h1>
  <div class="meta">Điểm đánh giá: ⭐ ${rating}/10 | Ngày phát hành: ${safeDate}</div>
  ${poster ? `<img src="${poster}" alt="Poster phim ${safeTitle}" loading="lazy">` : ''}
  <h2>Nội dung chính</h2>
  <p>${safeOverview}</p>
  <h2>Xem phim ở đâu?</h2>
  <p>Theo dõi lịch chiếu rạp hoặc các nền tảng phát trực tuyến bản quyền (Netflix, VieON, Galaxy Play, FPT Play) cập nhật mới nhất tại <a href="/">Review Phim 24H</a>.</p>
</body>
</html>`;

    fs.writeFileSync(filePath, detailHtml, 'utf8');
    urls.push(`${DOMAIN}/${filePath}`);

    cardsHtml.push(`    <article class="card">
      <a href="${filePath}">
        ${poster ? `<img src="${poster}" alt="Poster phim ${safeTitle}" loading="lazy">` : '<div class="no-poster">Chưa có poster</div>'}
        <div class="card-body">
          <h2>${safeTitle} (${year})</h2>
          <div class="rating">⭐ ${rating}/10 · ${safeDate}</div>
          <p>${safeShortDesc}...</p>
        </div>
      </a>
    </article>`);
  }

  const indexHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Review Phim 24H - Cập Nhật Phim Hay, Tóm Tắt &amp; Lịch Chiếu Mới Nhất</title>
  <meta name="description" content="Tổng hợp review phim chiếu rạp, phim hot mỗi ngày, điểm đánh giá và tóm tắt nội dung nhanh chóng tại Review Phim 24H.">
  <link rel="canonical" href="${DOMAIN}/">
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 1120px; margin: 0 auto; padding: 20px 16px; background: #111; color: #f3f4f6; line-height: 1.5; }
    header { margin-bottom: 24px; border-bottom: 1px solid #262626; padding-bottom: 14px; }
    h1 { margin: 0 0 6px; font-size: 1.6rem; color: #fff; }
    .subtitle { margin: 0; color: #9ca3af; font-size: 0.95rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
    .card { background: #1b1b1f; border: 1px solid #2a2a30; border-radius: 10px; overflow: hidden; transition: transform 0.15s ease; }
    .card:hover { transform: translateY(-2px); }
    .card a { color: inherit; text-decoration: none; display: block; height: 100%; }
    .card img { width: 100%; aspect-ratio: 2 / 3; object-fit: cover; display: block; background: #26262c; }
    .no-poster { width: 100%; aspect-ratio: 2 / 3; display: flex; align-items: center; justify-content: center; background: #26262c; color: #9ca3af; font-size: 0.9rem; }
    .card-body { padding: 12px; }
    .card-body h2 { margin: 0 0 6px; font-size: 1rem; color: #fff; }
    .rating { font-size: 0.85rem; color: #fbbf24; margin-bottom: 8px; }
    .card-body p { margin: 0; font-size: 0.85rem; color: #cbd5e1; }
    @media (max-width: 480px) {
      .grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
      .card-body { padding: 10px; }
      .card-body h2 { font-size: 0.92rem; }
    }
  </style>
</head>
<body>
  <header>
    <h1>Review Phim 24H</h1>
    <p class="subtitle">Danh sách phim nổi bật &amp; đang chiếu được cập nhật tự động hằng ngày</p>
  </header>
  <main class="grid">
${cardsHtml.join('\n')}
  </main>
</body>
</html>`;

  fs.writeFileSync('index.html', indexHtml, 'utf8');

  const today = new Date().toISOString().split('T')[0];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>`;

  fs.writeFileSync('sitemap.xml', sitemap, 'utf8');
  console.log(`Đã cập nhật index.html, sitemap.xml và ${uniqueMovies.length} trang phim.`);
}

run();
