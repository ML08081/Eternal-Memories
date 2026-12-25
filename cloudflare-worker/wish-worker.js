/**
 * ============================================================================
 *  Eternal Memories · 心愿同步到 GitHub 仓库 `wishes/` 目录的免费 Cloudflare Worker
 * ============================================================================
 *  为什么需要这个中转脚本？
 *    因为 GitHub Pages 是纯静态公开网页，绝对不能把 GitHub Token 直接写在前端代码里
 *    （否则会被 GitHub 立即自动吊销且存在安全风险）。
 *    Cloudflare Workers 免费额度高达 10 万次/天，把 Token 加密存在 Worker 环境变量里，
 *    网页许愿时自动把心愿 commit 到你的仓库 `wishes/` 文件夹中！
 *
 *  3 分钟部署步骤：
 *  1. 在 GitHub 生成一个 Fine-grained Personal Access Token：
 *     GitHub 右上角头像 -> Settings -> Developer settings -> Personal access tokens -> Fine-grained tokens
 *     - Repository access: 仅勾选 `ML08081/Eternal-Memories`
 *     - Repository permissions: `Contents` 选择 `Read and write`
 *  2. 登录 https://dash.cloudflare.com -> Workers & Pages -> Create -> Create Worker：
 *     - 把本文件全部代码粘贴进去并点击 Deploy
 *     - 进入 Worker 的 Settings -> Variables and Secrets，添加 Secret：
 *       * `GITHUB_TOKEN`：粘贴第 1 步生成的 GitHub Token（选 Secret 加密）
 *       * （可选）`WISH_CLIENT_SECRET`：自定义一个口令，防外部滥用
 *  3. 把部署好的 Worker 网址（如 https://eternal-wish.xxx.workers.dev）
 *     填到仓库 `memories.js` 的 `window.CHRISTMAS_CONFIG.wishSync.endpoint` 中即可！
 */

const GITHUB_OWNER = 'ML08081';
const GITHUB_REPO = 'Eternal-Memories';
const GITHUB_BRANCH = 'main';
const WISH_DIR = 'wishes';

const ALLOWED_ORIGINS = [
  'https://ml08081.github.io',
  'http://localhost:8765',
  'http://127.0.0.1:8765',
  'http://localhost:8766',
  'http://127.0.0.1:8766'
];

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Wish-Secret',
    'Access-Control-Max-Age': '86400'
  };
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function formatBeijingTime(date = new Date()) {
  const bj = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const y = bj.getUTCFullYear();
  const m = pad(bj.getUTCMonth() + 1);
  const d = pad(bj.getUTCDate());
  const hh = pad(bj.getUTCHours());
  const mm = pad(bj.getUTCMinutes());
  const ss = pad(bj.getUTCSeconds());
  return {
    display: `${y}-${m}-${d} ${hh}:${mm}:${ss} (UTC+8)`,
    fileStamp: `${y}-${m}-${d}_${hh}${mm}${ss}`
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'Method Not Allowed' }), {
        status: 405,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    if (env.WISH_CLIENT_SECRET) {
      const provided = request.headers.get('X-Wish-Secret') || '';
      if (provided !== env.WISH_CLIENT_SECRET) {
        return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
          status: 401,
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }
    }

    if (!env.GITHUB_TOKEN) {
      return new Response(JSON.stringify({ ok: false, error: 'Missing GITHUB_TOKEN secret' }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }

    try {
      const body = await request.json();
      const wish = String(body.wish || '').trim().slice(0, 120);
      const user = String(body.user || '星河访客').trim().slice(0, 32);

      if (!wish) {
        return new Response(JSON.stringify({ ok: false, error: 'Empty wish' }), {
          status: 400,
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }

      const { display, fileStamp } = formatBeijingTime(new Date());
      const rand = Math.random().toString(36).slice(2, 6);
      const filePath = `${WISH_DIR}/${fileStamp}_${rand}.md`;

      const markdown = [
        `# ✦ 流星心愿`,
        ``,
        `- **许愿人**：${user}`,
        `- **时间**：${display}`,
        `- **心愿内容**：`,
        ``,
        `> ${wish.replace(/\r?\n/g, '\n> ')}`,
        ``
      ].join('\n');

      const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`;
      const ghRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
          'Accept': 'application/vnd.github+json',
          'User-Agent': 'Eternal-Memories-Wish-Worker',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: `✦ New wish from ${user} (${fileStamp})`,
          content: toBase64Utf8(markdown),
          branch: GITHUB_BRANCH
        })
      });

      if (!ghRes.ok) {
        const errText = await ghRes.text();
        return new Response(JSON.stringify({ ok: false, error: 'GitHub API error', detail: errText }), {
          status: 502,
          headers: { ...headers, 'Content-Type': 'application/json' }
        });
      }

      const data = await ghRes.json();
      return new Response(JSON.stringify({ ok: true, path: filePath, commit: data.commit?.sha || '' }), {
        status: 200,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    } catch (err) {
      return new Response(JSON.stringify({ ok: false, error: err.message || 'Internal Error' }), {
        status: 500,
        headers: { ...headers, 'Content-Type': 'application/json' }
      });
    }
  }
};
