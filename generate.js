const fs = require('fs');

const API_KEY = process.env.TMDB_API_KEY;
const DOMAIN = '[https://reviewphim24h.github.io](https://reviewphim24h.github.io)';

function slugify(text) {
  return text.toString().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function run() {
  if (!fs.existsSync('phim')) fs.mkdirSync('phim');

  const endpoints = [
    `https://api.themoviedb.org/3/movie/popular?api_key=${API_KEY}&language=vi-VN&page=1`,
    `https://api.themoviedb.org/3/movie/now_playing?api_key=${API_KEY}&language=vi-VN&page=1`
  ];

  let movies = [];
  for (const url of endpoints) {
    const res = await fetch(url);
    const data = await res.json();
    if (data.results) movies.push(...data.results);
  }

  const uniqueMovies = Array.from(new Map(movies.map(m => [m.id, m])).values());
  const urls = [`${DOMAIN}/`, `${DOMAIN}/avengers-ngay-tan-the.html`];

  for (const movie of uniqueMovies) {
    if (!movie.overview) continue;

    const year = movie.release_date ? movie.release_date.split('-')[0] : '2026';
    const slug = `${slugify(movie.title)}-${year}-${movie.id}`;
    const filePath = `phim/${slug}.html`;
    const poster = movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : '';

    const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Review Phim ${movie.title} (${year}) - Tóm Tắt & Nơi Xem | Review Phim 24H</title>
  <meta name="description" content="Review chi tiết phim ${movie.title} (${year}): ${movie.overview.slice(0, 150)}...">
  <link rel="canonical" href="${DOMAIN}/${filePath}">
  <style>
    body { font-family: system-ui, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; line-height: 1.6; background: #111; color: #eee; }
    img { max-width: 260px; border-radius: 8px; display: block; margin-bottom: 16px; }
    a { color: #38bdf8; text-decoration: none; }
    .meta { color: #aaa; font-size: 0.95rem; margin-bottom: 16px; }
  </style>
</head>
<body>
  <p><a href="/">← Quay lại Trang chủ Review Phim 24H</a></p>
  <h1>Review Phim ${movie.title} (${year})</h1>
  <div class="meta">Điểm đánh giá: ⭐ ${movie.vote_average}/10 | Ngày phát hành: ${movie.release_date || 'Đang cập nhật'}</div>
  ${poster ? `<img src="${poster}" alt="Poster phim ${movie.title}">` : ''}
  <h2>Nội dung chính</h2>
  <p>${movie.overview}</p>
  <h2>Xem phim ở đâu?</h2>
  <p>Theo dõi lịch chiếu rạp hoặc các nền tảng phát trực tuyến bản quyền (Netflix, VieON, Galaxy Play, FPT Play) cập nhật mới nhất tại <a href="/">Review Phim 24H</a>.</p>
</body>
</html>`;

    fs.writeFileSync(filePath, html, 'utf8');
    urls.push(`${DOMAIN}/${filePath}`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u}</loc><lastmod>${new Date().toISOString().split('T')[0]}</lastmod></url>`).join('\n')}
</urlset>`;

  fs.writeFileSync('sitemap.xml', sitemap, 'utf8');
  console.log(`Đã tạo xong ${urls.length} trang.`);
}

run();
