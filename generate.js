// Mỗi mục trên menu có 1 file data/<id>.json tải sẵn từ TMDB (điện thoại không cần gọi TMDB)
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

// ===== Danh mục (mỗi mục = 1 file data/<id>.json) =====
const item = (name, mediaType, genres = '', origLang = '') => ({ name, mediaType, genres, origLang });
const ROW_CATEGORIES = [
    { label: 'Phim Điện Ảnh', items: [item('Tất cả Phim Điện Ảnh','movie'), item('Phim Hành Động','movie','28'), item('Phim Phiêu Lưu','movie','12'), item('Phim Tâm Lý','movie','18')] },
    { label: 'Phim Hài', items: [item('Tất cả Phim Hài','movie','35'), item('Hài Tình Cảm','movie','35,10749'), item('Hài Hành Động','movie','35,28'), item('Hài Gia Đình','movie','35,10751')] },
    { label: 'Phim Tình Cảm', items: [item('Tất cả Phim Tình Cảm','movie','10749'), item('Tình Cảm Lãng Mạn - Hài','movie','10749,35'), item('Tình Cảm - Tâm Lý','movie','10749,18'), item('Phim Bộ Tình Cảm','tv','18')] },
    { label: 'Phim Bộ', items: [item('Tất cả Phim Bộ','tv'), item('Phim Bộ Hàn Quốc','tv','','ko'), item('Phim Bộ Trung Quốc','tv','','zh'), item('Phim Bộ Thái Lan','tv','','th')] },
    { label: 'Phim Kinh Dị', items: [item('Tất cả Phim Kinh Dị','movie','27'), item('Kinh Dị - Giật Gân','movie','27,53'), item('Siêu Nhiên - Bí Ẩn','movie','27,9648')] },
    { label: 'Phim Hoạt Hình', items: [item('Tất cả Phim Hoạt Hình','movie','16'), item('Anime Nhật Bản','movie','16','ja'), item('Hoạt Hình Gia Đình','movie','16,10751')] },
    { label: 'Phim Tài Liệu', items: [item('Tất cả Phim Tài Liệu','movie','99'), item('Tài Liệu Khoa Học - Tự Nhiên','movie','99'), item('Tài Liệu Lịch Sử - Xã Hội','tv','99')] },
    { label: 'Phim Khoa Học Viễn Tưởng', items: [item('Tất cả Viễn Tưởng','movie','878'), item('Viễn Tưởng Hành Động','movie','878,28'), item('Series Khoa Học Viễn Tưởng','tv','10765')] },
    { label: 'Phim Thiếu Nhi', items: [item('Tất cả Phim Thiếu Nhi','movie','16,10751'), item('Thiếu Nhi Vui Nhộn','movie','10751,35'), item('Chương Trình Thiếu Nhi','tv','10762')] },
    { label: 'TV Shows', items: [item('Tất cả TV Shows','tv','10764|10767'), item('Show Thực Tế','tv','10764'), item('Talkshow & Giải Trí','tv','10767')] },
    { label: 'Quốc Gia Khác', items: [item('Phim Việt','movie','','vi'), item('Phim Âu Mỹ','movie','','en'), item('Phim Hàn','tv','','ko'), item('Phim Trung','tv','','zh'), item('Phim Thái','tv','','th'), item('Phim Nhật','movie','','ja')] }
];

const slugCat = s => slugify(s);
const CATEGORIES = ROW_CATEGORIES.map(c => ({
  label: c.label,
  items: c.items.map(it => ({ ...it, id: `${slugCat(c.label)}-${slugCat(it.name)}` }))
}));

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} - ${url.replace(API_KEY, '***')}`);
  return res.json();
}

const BASE = 'https://api.themoviedb.org/3';
const Q = () => `api_key=${API_KEY}&language=vi-VN`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchPages(path, pages) {
  const out = [];
  for (let p = 1; p <= pages; p++) {
    const join = path.includes('?') ? '&' : '?';
    try {
      const data = await getJson(`${BASE}${path}${join}${Q()}&page=${p}`);
      if (Array.isArray(data.results)) out.push(...data.results);
      if (p >= (data.total_pages || 1)) break;
    } catch (e) {
      console.warn('Bỏ qua 1 trang lỗi:', e.message);
    }
    await sleep(60);
  }
  return out;
}

const uniq = list => Array.from(new Map(list.map(m => [m.id, m])).values());

// Bản ghi gọn lưu vào file JSON cho điện thoại đọc
function record(m, type) {
  const title = m.title || m.name || m.original_title || m.original_name;
  if (!title || !m.poster_path) return null;
  const date = m.release_date || m.first_air_date || '';
  return {
    id: m.id, mediaType: type, title,
    year: date.slice(0, 4) || '—',
    rating: m.vote_average ? Number(m.vote_average).toFixed(1) : '—',
    overview: (m.overview || 'Phim này chưa có mô tả tiếng Việt.').slice(0, 320),
    posterPath: m.poster_path
  };
}

async function buildData(trendingRaw) {
  fs.mkdirSync('data', { recursive: true });
  const search = new Map();
  const add = r => { if (r) search.set(r.mediaType + r.id, r); };

  const trending = uniq(trendingRaw).map(m => record(m, 'movie')).filter(Boolean);
  trending.forEach(add);
  fs.writeFileSync('data/trending.json', JSON.stringify(trending));

  for (const cat of CATEGORIES) {
    for (const it of cat.items) {
      let path = `/discover/${it.mediaType}?sort_by=popularity.desc&include_adult=false&vote_count.gte=5`;
      if (it.genres) path += `&with_genres=${encodeURIComponent(it.genres)}`;
      if (it.origLang) path += `&with_original_language=${it.origLang}`;
      const list = uniq(await fetchPages(path, 5)).map(m => record(m, it.mediaType)).filter(Boolean);
      const file = `data/${it.id}.json`;
      if (list.length) {
        fs.writeFileSync(file, JSON.stringify(list));
        list.forEach(add);
      } else if (fs.existsSync(file)) {
        // lần này lỗi: giữ file cũ và vẫn đưa vào kho tìm kiếm
        JSON.parse(fs.readFileSync(file, 'utf8')).forEach(add);
        console.warn('Giữ dữ liệu cũ cho', it.id);
      } else {
        fs.writeFileSync(file, '[]');
      }
    }
  }
  fs.writeFileSync('data/search.json', JSON.stringify([...search.values()]));
  console.log(`Đã ghi dữ liệu cho ${search.size} phim.`);
}

async function fetchMovies() {
  const trendingRaw = await fetchPages('/trending/movie/week', 3);
  const rest = [
    ...await fetchPages('/movie/popular', 3),
    ...await fetchPages('/movie/now_playing', 2),
    ...await fetchPages('/movie/upcoming', 2)
  ];
  const movies = uniq([...trendingRaw, ...rest]).filter(m => m.title && m.overview && m.poster_path);
  return { trendingRaw, movies };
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

  const { trendingRaw, movies: raw } = await fetchMovies();
  if (raw.length < 10) throw new Error(`Chỉ lấy được ${raw.length} phim, dừng để không ghi đè trang cũ.`);

  fs.mkdirSync('phim', { recursive: true });
  await buildData(trendingRaw);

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
    .replace('{{CATEGORIES_JSON}}', () => JSON.stringify(CATEGORIES))
    .replace('{{STATIC_CARDS}}', () => movies.slice(0, 24).map(cardHtml).join('\n'));
  fs.writeFileSync('index.html', index, 'utf8');

  const today = new Date().toISOString().split('T')[0];
  const urls = [`${DOMAIN}/`, `${DOMAIN}/avengers-ngay-tan-the.html`, ...movies.map(m => `${DOMAIN}/${m.file}`)];
  fs.writeFileSync('sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + `\n</urlset>\n`, 'utf8');

  console.log(`Đã cập nhật index.html, sitemap.xml và ${movies.length} trang phim.`);
}

run().catch(e => { console.error(e); process.exit(1); });
