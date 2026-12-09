// Chạy bằng: TMDB_API_KEY=xxx node generate.js
// Đọc template.html (giao diện đầy đủ), sinh index.html + các trang phim + sitemap.xml
const fs = require('fs');

const API_KEY = process.env.TMDB_API_KEY;
const DOMAIN = 'https://reviewphim24h.github.io';
const SITE = 'Review Phim 24H';

function slugify(text) {
  return String(text).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'phim';
}

function esc(str = '') {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} - ${url.replace(API_KEY, '***')}`);
  return res.json();
}

async function fetchMovies() {
  const base = 'https://api.themoviedb.org/3';
  const q = `api_key=${API_KEY}&language=vi-VN`;
  const urls = [
    ...[1, 2, 3].map(p => `${base}/trending/movie/week?${q}&page=${p}`),
    ...[1, 2, 3].map(p => `${base}/movie/popular?${q}&page=${p}`),
    ...[1, 2].map(p => `${base}/movie/now_playing?${q}&page=${p}`),
    ...[1, 2].map(p => `${base}/movie/upcoming?${q}&page=${p}`)
  ];
  const all = [];
  for (const url of urls) {
    try {
      const data = await getJson(url);
      if (Array.isArray(data.results)) all.push(...data.results);
    } catch (e) {
      console.warn('Bỏ qua 1 trang lỗi:', e.message);
    }
  }
  return Array.from(new Map(all.map(m => [m.id, m])).values())
    .filter(m => m.title && m.overview && m.poster_path);
}

function cardHtml(m) {
  return `    <article class="card">
      <a href="${m.file}">
        <img src="${m.poster}" alt="Poster phim ${esc(m.title)}" loading="lazy">
        <div class="card-info">
          <div class="card-title">${esc(m.title)}</div>
          <div class="card-meta"><span>${m.year}</span><span class="rating">★ ${m.rating}</span></div>
        </div>
      </a>
    </article>`;
}

function detailHtml(m, related) {
  const q = encodeURIComponent(m.title);
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(`review phim ${m.title} ${m.year}`)}`;
  const desc = esc(m.overview.slice(0, 150));
  const url = `${DOMAIN}/${m.file}`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Movie', name: m.title,
    description: m.overview, image: m.poster, datePublished: m.date || undefined,
    aggregateRating: m.votes > 0 ? { '@type': 'AggregateRating', ratingValue: m.rating, bestRating: 10, ratingCount: m.votes } : undefined
  }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Review Phim ${esc(m.title)} (${m.year}) - Tóm Tắt &amp; Nơi Xem | ${SITE}</title>
  <meta name="description" content="Review chi tiết phim ${esc(m.title)} (${m.year}): ${desc}...">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="Review Phim ${esc(m.title)} (${m.year})">
  <meta property="og:description" content="${desc}...">
  <meta property="og:image" content="${m.poster}">
  <meta property="og:url" content="${url}">
  <script type="application/ld+json">${ld}</script>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 860px; margin: 0 auto; padding: 16px; line-height: 1.65; background: #07090d; color: #f1f5f9; }
    a { color: #38bdf8; text-decoration: none; }
    .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid rgba(255,255,255,.09); }
    .logo { color: #fff; font-weight: 800; }
    .logo b { background: #e11d48; font-size: .65rem; padding: .1rem .38rem; border-radius: 4px; margin-left: 4px; }
    .head { display: grid; grid-template-columns: 220px 1fr; gap: 20px; margin-bottom: 18px; }
    @media (max-width: 600px) { .head { grid-template-columns: 1fr; } .head img { max-width: 220px; } }
    .head img { width: 100%; aspect-ratio: 2/3; object-fit: cover; border-radius: 10px; background: #1e293b; }
    h1 { font-size: 1.5rem; margin: 0 0 8px; }
    h2 { font-size: 1.1rem; margin: 22px 0 8px; border-left: 4px solid #e11d48; padding-left: 10px; }
    .meta { color: #9ca3af; font-size: .92rem; }
    .rating { color: #fbbf24; font-weight: 700; }
    .btns { display: flex; flex-wrap: wrap; gap: 8px; }
    .btns a { background: #11151c; border: 1px solid rgba(255,255,255,.12); color: #fff; padding: .45rem .8rem; border-radius: 8px; font-size: .85rem; }
    .btns a.yt { background: #e11d48; border-color: #e11d48; font-weight: 700; }
    .rel { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; }
    .rel a { color: #e2e8f0; font-size: .82rem; }
    .rel img { width: 100%; aspect-ratio: 2/3; object-fit: cover; border-radius: 8px; display: block; margin-bottom: 4px; }
    footer { margin-top: 30px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.09); color: #9ca3af; font-size: .8rem; text-align: center; }
  </style>
</head>
<body>
  <div class="top"><a class="logo" href="/">${SITE} <b>24H</b></a><a href="/">← Trang chủ</a></div>
  <div class="head">
    <img src="${m.poster}" alt="Poster phim ${esc(m.title)}">
    <div>
      <h1>Review Phim ${esc(m.title)} (${m.year})</h1>
      <div class="meta">Ngày phát hành: ${esc(m.date || 'Đang cập nhật')} • Đánh giá: <span class="rating">★ ${m.rating}</span>/10</div>
      <h2>Nội dung chính</h2>
      <p>${esc(m.overview)}</p>
    </div>
  </div>
  <h2>Xem phim ở đâu?</h2>
  <p>Tìm phim trên các nền tảng hợp pháp hoặc xem review, trailer chính thức:</p>
  <div class="btns">
    <a class="yt" href="${yt}" target="_blank" rel="noopener noreferrer">▶ Review &amp; Trailer trên YouTube</a>
    <a href="https://www.netflix.com/search?q=${q}" target="_blank" rel="noopener noreferrer">Netflix</a>
    <a href="https://www.disneyplus.com/search?q=${q}" target="_blank" rel="noopener noreferrer">Disney+</a>
    <a href="https://tv.apple.com/search?term=${q}" target="_blank" rel="noopener noreferrer">Apple TV+</a>
  </div>
  <h2>Phim khác bạn có thể thích</h2>
  <div class="rel">
${related.map(r => `    <a href="/${r.file}"><img src="${r.poster}" alt="Poster phim ${esc(r.title)}" loading="lazy">${esc(r.title)}</a>`).join('\n')}
  </div>
  <footer>${SITE} — This product uses the TMDB API but is not endorsed or certified by TMDB.</footer>
</body>
</html>`;
}

async function run() {
  if (!API_KEY) throw new Error('Thiếu biến môi trường TMDB_API_KEY');
  if (!fs.existsSync('template.html')) throw new Error('Thiếu file template.html');

  const raw = await fetchMovies();
  if (raw.length < 10) throw new Error(`Chỉ lấy được ${raw.length} phim, dừng để không ghi đè trang cũ.`);

  fs.mkdirSync('phim', { recursive: true });

  const movies = raw.map(m => {
    const year = (m.release_date || '').slice(0, 4) || '2026';
    return {
      title: m.title, overview: m.overview, year, date: m.release_date || '',
      rating: m.vote_average ? Number(m.vote_average).toFixed(1) : '—',
      votes: m.vote_count || 0,
      poster: `https://image.tmdb.org/t/p/w500${m.poster_path}`,
      file: `phim/${slugify(m.title)}-${year}-${m.id}.html`
    };
  });

  movies.forEach((m, i) => {
    // 8 phim liên quan: lấy các phim kế bên trong danh sách (liên kết nội bộ cho SEO)
    const related = [];
    for (let k = 1; related.length < 8 && k < movies.length; k++) related.push(movies[(i + k) % movies.length]);
    fs.writeFileSync(m.file, detailHtml(m, related), 'utf8');
  });

  const template = fs.readFileSync('template.html', 'utf8');
  const index = template
    .split('{{DOMAIN}}').join(DOMAIN)
    .replace('{{STATIC_CARDS}}', movies.slice(0, 24).map(cardHtml).join('\n'));
  fs.writeFileSync('index.html', index, 'utf8');

  const today = new Date().toISOString().split('T')[0];
  const urls = [`${DOMAIN}/`, `${DOMAIN}/avengers-ngay-tan-the.html`, ...movies.map(m => `${DOMAIN}/${m.file}`)];
  fs.writeFileSync('sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + `\n</urlset>\n`, 'utf8');

  console.log(`Đã cập nhật index.html, sitemap.xml và ${movies.length} trang phim.`);
}

run().catch(e => { console.error(e); process.exit(1); });
