// pin2k — login, "Minhas pastas", popup "Adicionar a:" e botão "Buscar pins novos".
//
// Configuração no Cloudflare Pages (projeto pin2k > Settings):
//   Bindings > KV namespace:      nome da variável PASTAS
//   Variables and Secrets:        CONVITE (Secret) = código pedido pra criar conta
//   (pro botão Buscar pins novos) GITHUB_TOKEN (Secret) e GITHUB_REPO = lauraferrarini/pinterest-kobo
//
// Contas e pastas ficam guardadas no KV (não no GitHub). O robô nunca mexe nelas.
// Cada conta tem as próprias pastas.
// Esqueceu a senha? No KV, apague só "usuario:NOME" e a pessoa cria a conta de novo com o
// mesmo nome: as pastas ("pastas:NOME") voltam. Pra excluir de vez, apague as duas.
// O JavaScript aqui é do tipo antigo (var, function) de propósito: o navegador da Kobo é velho.

const CARREGA_JA = 15; // miniaturas que carregam de cara; as outras carregam ao rolar

// Mesmo script do gerador: carrega ao rolar e descarrega o que ficou bem pra trás.
const LAZY_JS = `(function(){
var VAZIO='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
var imgs=document.getElementsByTagName('img'),lista=[],i;
for(i=0;i<imgs.length;i++){if(imgs[i].getAttribute('data-src'))lista.push(imgs[i]);}
function ver(){
var alt=window.innerHeight||document.documentElement.clientHeight||800;
for(var j=0;j<lista.length;j++){var im=lista[j],r=im.getBoundingClientRect();
if(r.bottom>-2*alt&&r.top<3*alt){if(im.getAttribute('data-on')!='1'){im.src=im.getAttribute('data-src');im.setAttribute('data-on','1');}}
else if(r.bottom<-6*alt||r.top>8*alt){if(im.getAttribute('data-on')=='1'){im.src=VAZIO;im.setAttribute('data-on','0');}}}
}
var t=null;function agendar(){if(t)clearTimeout(t);t=setTimeout(ver,120);}
if(window.addEventListener){window.addEventListener('scroll',agendar,false);window.addEventListener('resize',agendar,false);window.addEventListener('load',ver,false);}
ver();setTimeout(ver,600);
})();`;
const UM_ANO = 60 * 60 * 24 * 365;

const CSS = `
body{margin:0;padding:10px 12px 30px;background:#fff;color:#000;font-family:sans-serif;font-size:20px}
a{color:#000}
h1{font-size:26px;margin:8px 0 12px}
.topo a,.nav a,button{display:inline-block;padding:12px 18px;margin:3px 4px 3px 0;border:2px solid #000;border-radius:8px;background:#fff;color:#000;font-size:20px;text-decoration:none;font-family:sans-serif}
.nav{text-align:center;margin:8px 0}
.nav span{display:inline-block;padding:12px 10px}
.pastas{font-size:0;margin:0 -5px}
.pastas a{display:inline-block;width:50%;padding:5px;box-sizing:border-box;vertical-align:top;text-decoration:none;font-size:20px}
.pastas .capa{display:block;padding-top:133%;border:2px solid #000;background-color:#eee;background-position:center;background-repeat:no-repeat;-webkit-background-size:cover;background-size:cover}
.pastas b{display:block;margin-top:4px}
.pastas i{font-style:normal;font-size:16px}
.grade{font-size:0;margin:0 -4px}
.grade .col{display:inline-block;width:33.33%;vertical-align:top}
.grade .cel{display:block;padding:4px;box-sizing:border-box;position:relative}
.grade .cel a.f{display:block;position:relative;height:0;overflow:hidden;background:#e6e6e6;outline:1px solid #000}
.grade .cel a.f img{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.foto{text-align:center}
.foto .cel{display:inline-block;position:relative;max-width:100%}
.foto img{max-width:100%;max-height:1500px;height:auto;display:block}
.zoom{overflow:auto}
.zoom img{width:200%;max-width:none;height:auto;display:block}
.mais{display:none;position:absolute;top:10px;right:10px;width:36px;padding:7px 0;background:#fff;border:2px solid #000;border-radius:18px}
.mais i{display:block;width:6px;height:6px;border-radius:3px;background:#000;margin:2px auto}
.abas{display:table;width:100%;table-layout:fixed;border:2px solid #000;border-radius:10px;margin:4px 0 14px}
.abas a{display:table-cell;text-align:center;padding:12px 4px;text-decoration:none;font-size:20px}
.abas a.ativa{background:#000;color:#fff}
.info{text-align:center;font-size:16px;margin:6px 0}
.pequeno{text-align:center;font-size:16px;margin:16px 0}
.aviso{border:2px solid #000;border-radius:8px;padding:10px 14px;margin:10px 0;text-align:center}
.campo{margin:12px 0}
.obs{display:block;font-size:15px;line-height:1.3;padding:3px 2px 0;text-decoration:none;color:#000;word-wrap:break-word}
.obsv{display:block;margin:10px 0 4px;border:1px solid #000;border-radius:8px;padding:8px 10px;text-align:left;font-size:18px;line-height:1.4;text-decoration:none;color:#000;word-wrap:break-word;white-space:pre-wrap}
.obsadd{display:block;margin:10px 0 4px;text-align:center;font-size:17px}
input[type=text],input[type=password]{font-size:20px;padding:10px;border:2px solid #000;border-radius:8px;width:60%;box-sizing:border-box;font-family:sans-serif}
`;

// Estilo do popup (vai junto nas páginas quando você está logada)
const CSS_POPUP = `
.mais{display:block}
.pop{display:none;position:absolute;z-index:10;width:300px;background:#fff;border:2px solid #000;border-radius:12px;padding:10px 12px;text-align:left;box-shadow:3px 3px 0 #000}
.cab{font-size:20px;font-weight:bold;margin:2px 0 8px}
.cab a{float:right;font-weight:normal;font-size:16px;padding:2px 2px}
.pop form{margin:0 0 6px}
.nova{width:100%;border-collapse:collapse;margin:0 0 8px}
.nova td{padding:0;vertical-align:middle}
.nova .c2{width:72px;padding-left:6px}
.nova input[type=text]{width:100%;font-size:18px;padding:8px;border:2px solid #000;border-radius:8px;box-sizing:border-box;font-family:sans-serif}
.nova button{width:100%;margin:0;padding:8px 0;font-size:18px}
.pop .op{display:block;width:100%;text-align:left;margin:0;padding:10px 12px;font-size:19px}
.ck{display:inline-block;position:relative;width:18px;height:18px;border:2px solid #000;border-radius:4px;vertical-align:middle;margin:0 10px 2px 0}
.op.sim .ck:after{content:"";position:absolute;left:5px;top:0;width:5px;height:11px;border:solid #000;border-width:0 3px 3px 0;-webkit-transform:rotate(45deg);transform:rotate(45deg)}
.pop .tirar{display:block;width:100%;margin:6px 0 0;text-align:center;font-size:18px;padding:10px 4px}
.pop .opobs{display:block;width:100%;text-align:left;margin:8px 0 0;padding:12px 2px 2px;font-size:18px;border:0;border-top:1px solid #000;border-radius:0;background:none;text-decoration:underline}
.obsbox textarea{display:block;width:100%;min-height:160px;box-sizing:border-box;font-size:18px;line-height:1.35;padding:8px;border:2px solid #000;border-radius:8px;font-family:sans-serif;margin:0 0 8px}
.obsbt{width:100%;border-collapse:collapse}
.obsbt td{padding:0;vertical-align:middle}
.obsbt .c2{width:110px;padding-left:6px}
.obsbt button{width:100%;margin:0;padding:10px 0;font-size:18px}
.obsbt .salvar{background:#000;color:#fff}
`;

const SCRIPT_POPUP = `
var PIN2K_ABERTO = false;
function pin2k(el){
  var foto = el.getAttribute('data-foto');
  var pop = document.getElementById('pin2k-pop');
  var volta = location.pathname + location.search + (el.parentNode.id ? '#' + el.parentNode.id : '');
  var ins = pop.getElementsByTagName('input'), i, j, k;
  for (i = 0; i < ins.length; i++) {
    if (ins[i].name == 'foto') ins[i].value = foto;
    if (ins[i].name == 'volta') ins[i].value = volta;
  }
  var tem = PIN2K_M[foto] || [];
  var bs = pop.getElementsByTagName('button');
  for (j = 0; j < bs.length; j++) {
    var p = bs[j].getAttribute('data-p');
    if (!p) continue;
    var sim = false;
    for (k = 0; k < tem.length; k++) if (tem[k] == p) sim = true;
    bs[j].className = sim ? 'op sim' : 'op';
  }
  var opobs = document.getElementById('pin2k-opobs');
  if (opobs) opobs.innerHTML = (window.PIN2K_OBS && PIN2K_OBS[foto]) ? 'Ver observação' : 'Escrever observação';
  pin2kObsFechar();
  pin2kPosicionar(pop, el.getBoundingClientRect());
  return false;
}
/* coloca a caixa junto do que foi tocado: pra esquerda se couber (senão pra direita), pra baixo se couber (senão pra cima) */
function pin2kPosicionar(caixa, r){
  caixa.style.display = 'block';
  var sx = window.pageXOffset || document.documentElement.scrollLeft || 0;
  var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
  var alt = window.innerHeight || document.documentElement.clientHeight;
  var w = caixa.offsetWidth, h = caixa.offsetHeight;
  var x = r.right - w;
  if (x < 4) x = r.left;
  var y = r.bottom + 6;
  if (y + h > alt - 4 && r.top - h - 6 >= 4) y = r.top - h - 6;
  caixa.style.left = (x + sx) + 'px';
  caixa.style.top = (y + sy) + 'px';
  PIN2K_ABERTO = true;
}
function pin2kFechar(){ document.getElementById('pin2k-pop').style.display = 'none'; PIN2K_ABERTO = false; return false; }
function pin2kObsFechar(){ var b = document.getElementById('pin2k-obs'); if (b) b.style.display = 'none'; return false; }
function pin2kAbrirObs(foto, volta, r){
  var box = document.getElementById('pin2k-obs');
  if (!box) return true;
  var ins = box.getElementsByTagName('input'), i;
  for (i = 0; i < ins.length; i++) {
    if (ins[i].name == 'foto') ins[i].value = foto;
    if (ins[i].name == 'volta') ins[i].value = volta;
  }
  box.getElementsByTagName('textarea')[0].value = (window.PIN2K_OBS && PIN2K_OBS[foto]) || '';
  pin2kPosicionar(box, r);
  return false;
}
/* tocar na observação (embaixo da foto) */
function pin2kObs(el){
  pin2kFechar();
  var volta = location.pathname + location.search + (el.parentNode.id ? '#' + el.parentNode.id : '');
  return pin2kAbrirObs(el.getAttribute('data-foto'), volta, el.getBoundingClientRect());
}
/* item "Observação" do menu dos três pontinhos */
function pin2kObsMenu(){
  var pop = document.getElementById('pin2k-pop');
  var r = pop.getBoundingClientRect(), foto = '', volta = '', ins = pop.getElementsByTagName('input'), i;
  for (i = 0; i < ins.length; i++) {
    if (ins[i].name == 'foto') foto = ins[i].value;
    if (ins[i].name == 'volta') volta = ins[i].value;
  }
  pin2kFechar();
  return pin2kAbrirObs(foto, volta, { left: r.left, right: r.right, top: r.top, bottom: r.top });
}
function pin2kDentro(n, cls){ while (n) { if (n.className && (' ' + n.className + ' ').indexOf(' ' + cls + ' ') >= 0) return true; n = n.parentNode; } return false; }
document.onclick = function(e){
  e = e || window.event;
  var t = e.target || e.srcElement;
  if (PIN2K_ABERTO && !pin2kDentro(t, 'pop') && !pin2kDentro(t, 'abre') && !pin2kDentro(t, 'mais')) { pin2kFechar(); pin2kObsFechar(); }
};
`;

// ---------- utilidades ----------

function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const enc = encodeURIComponent;

function pagina(titulo, corpo, status = 200, extra = {}) {
  return new Response(
    `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${esc(titulo)}</title><style>${CSS}</style></head><body>${corpo}</body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...extra } },
  );
}

function ir(url, extra = {}) {
  return new Response(null, { status: 303, headers: { Location: url, "cache-control": "no-store", ...extra } });
}

function miniUrl(id) { return `/mini/${id}.jpg`; }
function telaUrl(id) { return `/tela/${id}.jpg`; }
function zoomUrl(id) { return `/zoom/${id}.jpg`; }

// Tamanho das miniaturas (arquivo dims.json gerado pelo robô), pra montar a grade estilo Pinterest.
let DIMS = null;
async function lerDims(env, url) {
  if (!DIMS) {
    try {
      const r = await env.ASSETS.fetch(new URL("/dims.json", url));
      DIMS = r.ok ? await r.json() : {};
    } catch (e) { DIMS = {}; }
  }
  return DIMS;
}

// celulas: [{ id, href, ancora, extra }] -> 3 colunas, cada foto na coluna mais curta
function montarGrade(celulas, dims) {
  const cols = [[], [], []], alturas = [0, 0, 0];
  celulas.forEach((c, n) => {
    const d = dims[c.id] || [0, 0];
    const prop = d[0] ? d[1] / d[0] : 1.33;
    const src = miniUrl(c.id);
    const img = n < CARREGA_JA ? `<img src="${src}" data-src="${src}" data-on="1" alt="">` : `<img data-src="${src}" alt="">`;
    const k = alturas.indexOf(Math.min(...alturas));
    cols[k].push(`<span class="cel" id="${c.ancora}"><a class="f" href="${c.href}" style="padding-top:${(prop * 100).toFixed(2)}%">` +
      `${img}</a>${maisBotao(c.id)}${c.extra || ""}</span>`);
    alturas[k] += prop + (c.extra ? 0.25 : 0);
  });
  return `<div class="grade">${cols.map((c) => `<div class="col">${c.join("")}</div>`).join("")}</div><script>${LAZY_JS}</script>`;
}

function maisBotao(id) {
  return `<a class="mais abre" href="/minhas/salvar?foto=${enc(id)}" onclick="return pin2k(this)" data-foto="${esc(id)}"><i></i><i></i><i></i></a>`;
}

// ---------- observações ----------

// Começo do texto, cortado no último espaço, com "..." se for maior.
function resumo(texto, max) {
  const t = String(texto).replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  const esp = corte.lastIndexOf(" ");
  return (esp > max * 0.6 ? corte.slice(0, esp) : corte) + "...";
}

function linkObs(pasta, id, classe, conteudo) {
  return `<a class="${classe} abre" href="/minhas/obs?pasta=${enc(pasta.id)}&foto=${enc(id)}" ` +
    `onclick="return pin2kObs(this)" data-foto="${esc(id)}">${conteudo}</a>`;
}

function caixaObs(pasta, fotos) {
  const obs = {};
  for (const f of fotos) if (pasta.obs && pasta.obs[f]) obs[f] = pasta.obs[f];
  const json = JSON.stringify(obs).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return `
<div id="pin2k-obs" class="pop obsbox">
  <div class="cab">Observação<a href="#" onclick="return pin2kObsFechar()">Fechar</a></div>
  <form method="post" action="/minhas/obs">
    <input type="hidden" name="pasta" value="${esc(pasta.id)}"><input type="hidden" name="foto" value=""><input type="hidden" name="volta" value="">
    <textarea name="texto" rows="6" placeholder="Escreva aqui..."></textarea>
    <table class="obsbt"><tr><td><button type="submit" name="acao" value="salvar" class="salvar">Salvar</button></td>
    <td class="c2"><button type="submit" name="acao" value="apagar">Apagar</button></td></tr></table>
  </form>
</div>
<script>var PIN2K_OBS = ${json};</script>`;
}

const ITEM_OBS = `<button type="button" id="pin2k-opobs" class="opobs abre" onclick="return pin2kObsMenu()">Escrever observação</button>`;

const ABAS_MINHAS = `<div class="abas"><a href="/">Pinterest</a><a class="ativa" href="/minhas/">Minhas pastas</a></div>`;

// ---------- contas e login ----------

const NOME_OK = /^[a-z0-9._-]{3,30}$/;

function hex(buf) { return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); }

async function hmac(chave, msg) {
  const k = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(chave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)));
}

async function hashSenha(senha, sal) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(sal), iterations: 100000 }, k, 256);
  return hex(bits);
}

// Segredo pra assinar o login (criado sozinho no KV na primeira vez).
async function segredo(env) {
  let s = await env.PASTAS.get("config:segredo");
  if (!s) { s = hex(crypto.getRandomValues(new Uint8Array(32))); await env.PASTAS.put("config:segredo", s); }
  return s;
}

function lerCookie(request, nome) {
  for (const p of (request.headers.get("Cookie") || "").split(/;\s*/)) {
    const i = p.indexOf("=");
    if (i > 0 && p.slice(0, i) === nome) return p.slice(i + 1);
  }
  return "";
}

// Assinatura muda se a senha mudar (aí os aparelhos logados saem).
async function assinatura(env, nome, conta) { return hmac(await segredo(env), `sessao:${nome}:${conta.hash.slice(0, 16)}`); }

async function cookieDe(env, nome, conta) {
  return `pin2k=${nome}.${await assinatura(env, nome, conta)}; Path=/; Max-Age=${UM_ANO}; HttpOnly; Secure; SameSite=Lax`;
}

// Devolve { nome } se estiver logado, ou null.
async function quemEsta(request, env) {
  if (!env.PASTAS) return null;
  const c = lerCookie(request, "pin2k");
  const ponto = c.indexOf(".");
  if (ponto < 1) return null;
  const nome = c.slice(0, ponto);
  if (!NOME_OK.test(nome)) return null;
  const conta = await env.PASTAS.get(`usuario:${nome}`, "json");
  if (!conta || c.slice(ponto + 1) !== (await assinatura(env, nome, conta))) return null;
  return { nome };
}

function destinoSeguro(volta) {
  return volta && volta.startsWith("/") && !volta.startsWith("//") ? volta : "/";
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms)); // atrasa quem tenta adivinhar

async function entrar(request, env, url) {
  if (!env.PASTAS) return faltaKV();
  let erro = "", nome = "";
  let volta = url.searchParams.get("volta") || "/minhas/";
  if (request.method === "POST") {
    const f = await request.formData();
    volta = f.get("volta") || "/minhas/";
    nome = String(f.get("nome") || "").trim().toLowerCase();
    const senha = String(f.get("senha") || "");
    const conta = NOME_OK.test(nome) ? await env.PASTAS.get(`usuario:${nome}`, "json") : null;
    if (conta && (await hashSenha(senha, conta.sal)) === conta.hash) {
      return ir(destinoSeguro(volta), { "Set-Cookie": await cookieDe(env, nome, conta) });
    }
    await esperar(1500);
    erro = `<p class="aviso">Nome ou senha errados.</p>`;
  }
  return pagina("Entrar", `
    ${ABAS_MINHAS}
    <h1>Entrar</h1>${erro}
    <form method="post" action="/entrar">
      <input type="hidden" name="volta" value="${esc(volta)}">
      <div class="campo"><input type="text" name="nome" placeholder="Nome" value="${esc(nome)}" autocapitalize="off" autocorrect="off"></div>
      <div class="campo"><input type="password" name="senha" placeholder="Senha"></div>
      <button type="submit">Entrar</button>
    </form>
    <p class="pequeno">Não tem conta? <a href="/criar-conta?volta=${enc(volta)}">Criar conta</a></p>`);
}

async function criarConta(request, env, url) {
  if (!env.PASTAS) return faltaKV();
  if (!env.CONVITE) {
    return pagina("Falta configurar", `<h1>Falta configurar</h1><p>Cadastre a variável CONVITE no Cloudflare.</p><div class="nav"><a href="/">‹ Início</a></div>`);
  }
  let erro = "", nome = "";
  let volta = url.searchParams.get("volta") || "/minhas/";
  if (request.method === "POST") {
    const f = await request.formData();
    volta = f.get("volta") || "/minhas/";
    nome = String(f.get("nome") || "").trim().toLowerCase();
    const senha = String(f.get("senha") || "");
    const convite = String(f.get("convite") || "").trim();
    if ((await hmac("c", convite)) !== (await hmac("c", env.CONVITE))) {
      await esperar(1500);
      erro = "Código de convite errado.";
    } else if (!NOME_OK.test(nome)) {
      erro = "O nome precisa ter de 3 a 30 letras minúsculas ou números (pode ter . _ -), sem espaço nem acento.";
    } else if (senha.length < 4) {
      erro = "A senha precisa ter pelo menos 4 caracteres.";
    } else if (await env.PASTAS.get(`usuario:${nome}`)) {
      erro = "Esse nome já existe. Escolha outro.";
    } else {
      const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
      const conta = { sal, hash: await hashSenha(senha, sal), criada: new Date().toISOString() };
      await env.PASTAS.put(`usuario:${nome}`, JSON.stringify(conta));
      return ir(destinoSeguro(volta), { "Set-Cookie": await cookieDe(env, nome, conta) });
    }
    erro = `<p class="aviso">${esc(erro)}</p>`;
  }
  return pagina("Criar conta", `
    ${ABAS_MINHAS}
    <h1>Criar conta</h1>${erro}
    <form method="post" action="/criar-conta">
      <input type="hidden" name="volta" value="${esc(volta)}">
      <div class="campo"><input type="text" name="nome" placeholder="Nome (sem espaço)" value="${esc(nome)}" autocapitalize="off" autocorrect="off"></div>
      <div class="campo"><input type="password" name="senha" placeholder="Senha"></div>
      <div class="campo"><input type="text" name="convite" placeholder="Código de convite" autocapitalize="off" autocorrect="off"></div>
      <button type="submit">Criar conta</button>
    </form>
    <p class="pequeno">Já tem conta? <a href="/entrar?volta=${enc(volta)}">Entrar</a></p>`);
}

function faltaKV() {
  return pagina("Falta configurar", `<h1>Falta configurar</h1><p>Falta ligar o armazenamento KV com o nome PASTAS no Cloudflare.</p><div class="nav"><a href="/">‹ Início</a></div>`);
}

// ---------- dados (KV) ----------

async function lerDados(env, u) {
  const d = await env.PASTAS.get(`pastas:${u.nome}`, "json");
  return d && Array.isArray(d.pastas) ? d : { pastas: [] };
}
async function gravar(env, u, dados) { await env.PASTAS.put(`pastas:${u.nome}`, JSON.stringify(dados)); }
function novoId() { return crypto.randomUUID().replace(/-/g, "").slice(0, 10); }
function nomeLimpo(t) { return String(t || "").replace(/\s+/g, " ").trim().slice(0, 80); }

// ---------- popup "Adicionar a:" ----------

// fotos: ids das fotos que aparecem na página (pra marcar em quais pastas cada uma já está)
// extra: HTML a mais no fim do popup (ex.: "Tirar desta pasta")
function popup(dados, fotos, extra = "") {
  const mapa = {};
  for (const f of fotos) {
    const em = dados.pastas.filter((p) => p.fotos.includes(f)).map((p) => p.id);
    if (em.length) mapa[f] = em;
  }
  const ocultos = `<input type="hidden" name="foto" value=""><input type="hidden" name="volta" value="">`;
  return `
<div id="pin2k-pop" class="pop">
  <div class="cab">Adicionar a:<a href="#" onclick="return pin2kFechar()">Fechar</a></div>
  ${formNova(ocultos)}${opcoes(dados, ocultos)}${extra}
</div>
<style>${CSS_POPUP}</style>
<script>var PIN2K_M = ${JSON.stringify(mapa).replace(/</g, "\\u003c")};${SCRIPT_POPUP}</script>`;
}

function formNova(ocultos) {
  return `<form method="post" action="/minhas/salvar">${ocultos}<table class="nova"><tr>` +
    `<td><input type="text" name="nova" placeholder="Nova pasta"></td>` +
    `<td class="c2"><button type="submit">Criar</button></td></tr></table></form>`;
}

function opcoes(dados, ocultos, foto) {
  return dados.pastas.map((p) => {
    const sim = foto !== undefined && p.fotos.includes(foto);
    return `<form method="post" action="/minhas/salvar">${ocultos}<input type="hidden" name="pasta" value="${esc(p.id)}">` +
      `<button type="submit" class="op${sim ? " sim" : ""}" data-p="${esc(p.id)}"><span class="ck"></span>${esc(p.nome)}</button></form>`;
  }).join("");
}

function fotosDaPagina(texto) {
  const ids = [];
  const re = /data-foto="([^"]+)"/g;
  let m;
  while ((m = re.exec(texto))) ids.push(m[1].replace(/&amp;/g, "&"));
  return ids;
}

// ---------- páginas de "Minhas pastas" ----------

function blocoPastas(pastas) {
  if (!pastas.length) {
    return `<p class="info">Nenhuma pasta ainda. Toque nos três pontinhos de uma foto pra criar a primeira.</p>`;
  }
  return `<div class="pastas">` + pastas.map((p) => {
    const capa = p.fotos.length
      ? `<span class="capa" style="background-image:url(${miniUrl(p.fotos[0])})"></span>`
      : `<span class="capa" style="border-style:dashed;background-color:#fff"></span>`;
    const n = p.fotos.length;
    return `<a href="/minhas/pasta?id=${enc(p.id)}">${capa}<b>${esc(p.nome)}</b><i>${n} foto${n === 1 ? "" : "s"}</i></a>`;
  }).join("") + `</div>`;
}

async function minhas(request, env, url, u) {
  const rota = url.pathname.replace(/^\/minhas\/?/, "").replace(/\/$/, "");
  const q = url.searchParams;
  const dados = await lerDados(env, u);
  const achar = (id) => dados.pastas.find((p) => p.id === id);

  if (request.method === "POST") {
    const f = await request.formData();
    const pasta = achar(f.get("pasta"));
    const foto = f.get("foto") || "";
    const volta = f.get("volta") || "";

    if (rota === "criar") {
      const nome = nomeLimpo(f.get("nome"));
      if (nome) { dados.pastas.unshift({ id: novoId(), nome, fotos: [] }); await gravar(env, u, dados); }
      return ir("/minhas/");
    }
    if (rota === "salvar") {
      let alvo = pasta;
      const nova = nomeLimpo(f.get("nova"));
      if (!alvo && nova) { alvo = { id: novoId(), nome: nova, fotos: [] }; dados.pastas.unshift(alvo); }
      if (alvo && foto) {
        const i = alvo.fotos.indexOf(foto);
        if (i >= 0) { alvo.fotos.splice(i, 1); if (alvo.obs) delete alvo.obs[foto]; }
        else alvo.fotos.unshift(foto);
        await gravar(env, u, dados);
      }
      return ir(volta ? destinoSeguro(volta) : `/minhas/salvar?foto=${enc(foto)}`);
    }
    if (rota === "obs" && pasta && pasta.fotos.includes(foto)) {
      const texto = String(f.get("texto") || "").replace(/\r\n/g, "\n").trim().slice(0, 3000);
      pasta.obs = pasta.obs || {};
      if (f.get("acao") === "apagar" || !texto) delete pasta.obs[foto];
      else pasta.obs[foto] = texto;
      await gravar(env, u, dados);
      return ir(volta ? destinoSeguro(volta) : `/minhas/pasta?id=${enc(pasta.id)}`);
    }
    if (rota === "remover" && pasta) {
      pasta.fotos = pasta.fotos.filter((x) => x !== foto);
      if (pasta.obs) delete pasta.obs[foto];
      await gravar(env, u, dados);
      if (!pasta.fotos.length) return ir(`/minhas/pasta?id=${enc(pasta.id)}`);
      const i = Math.min(parseInt(f.get("i") || "0", 10) || 0, pasta.fotos.length - 1);
      return ir(`/minhas/foto?pasta=${enc(pasta.id)}&i=${i}`);
    }
    if (rota === "renomear" && pasta) {
      const nome = nomeLimpo(f.get("nome"));
      if (nome) { pasta.nome = nome; await gravar(env, u, dados); }
      return ir(`/minhas/pasta?id=${enc(pasta.id)}`);
    }
    if (rota === "apagar" && pasta) {
      dados.pastas = dados.pastas.filter((p) => p.id !== pasta.id);
      await gravar(env, u, dados);
      return ir("/minhas/");
    }
    return ir("/minhas/");
  }

  // aba "Minhas pastas"
  if (rota === "") {
    return pagina("Minhas pastas", `
      ${ABAS_MINHAS}${blocoPastas(dados.pastas)}
      <form method="post" action="/minhas/criar" class="campo">
        <input type="text" name="nome" placeholder="Nova pasta"><button type="submit">Criar</button>
      </form>
      <p class="pequeno">Conta: ${esc(u.nome)} · <a href="/sair">Sair</a></p>`);
  }

  // versão sem popup (se o JavaScript não funcionar, os três pontinhos abrem esta página)
  if (rota === "salvar") {
    const foto = q.get("foto") || "";
    const ocultos = `<input type="hidden" name="foto" value="${esc(foto)}">`;
    return pagina("Adicionar a", `
      <div class="nav"><a href="/v/${foto}/">‹ Voltar pra foto</a></div>
      <style>${CSS_POPUP}</style>
      <div class="pop" style="display:block;position:static;margin:10px auto">
        <div class="cab">Adicionar a:</div>
        ${formNova(ocultos)}${opcoes(dados, ocultos, foto)}
      </div>`);
  }

  const pasta = achar(q.get("id") || q.get("pasta"));
  if (!pasta) return ir("/minhas/");
  const pid = enc(pasta.id);
  const fotos = pasta.fotos;
  const topo = `<div class="topo"><a href="/minhas/">‹ Minhas pastas</a></div>`;

  // grade de uma pasta
  if (rota === "pasta") {
    const fatia = fotos;
    const grade = montarGrade(fatia.map((id, k) => ({
      id, ancora: `f-${k}`, href: `/minhas/foto?pasta=${pid}&i=${k}`,
      extra: pasta.obs && pasta.obs[id] ? linkObs(pasta, id, "obs", esc(resumo(pasta.obs[id], 50))) : "",
    })), await lerDims(env, url));
    const vazio = fotos.length ? "" : `<p class="info">Pasta vazia. Toque nos três pontinhos de uma foto pra adicionar.</p>`;
    return pagina(pasta.nome, `
      ${topo}<h1>${esc(pasta.nome)}</h1>${vazio}
      ${grade}
      <p class="pequeno"><a href="/minhas/renomear?id=${pid}">Renomear</a> · <a href="/minhas/apagar?id=${pid}">Apagar pasta</a></p>
      ${popup(dados, fatia, ITEM_OBS)}${caixaObs(pasta, fatia)}`);
  }

  // uma foto da pasta
  if (rota === "foto" || rota === "zoom") {
    if (!fotos.length) return ir(`/minhas/pasta?id=${pid}`);
    const i = Math.min(Math.max(0, parseInt(q.get("i") || "0", 10) || 0), fotos.length - 1);
    const id = fotos[i];
    const aqui = `/minhas/foto?pasta=${pid}&i=${i}`;
    if (rota === "zoom") {
      const voltar = `<div class="nav"><a href="${aqui}">‹ Voltar</a></div>`;
      const obsZoom = pasta.obs && pasta.obs[id]
        ? `<a class="obsv" href="/minhas/obs?pasta=${pid}&foto=${enc(id)}">${esc(pasta.obs[id])}</a>` : "";
      return pagina(pasta.nome, voltar +
        `<div class="zoom"><img src="${zoomUrl(id)}" onerror="this.onerror=null;this.src='${telaUrl(id)}'" alt=""></div>` +
        obsZoom + voltar);
    }
    const nav = `<div class="nav">` +
      (i > 0 ? `<a href="/minhas/foto?pasta=${pid}&i=${i - 1}">‹ Anterior</a>` : "") +
      `<a href="/minhas/pasta?id=${pid}#f-${i}">Grade</a>` +
      (i < fotos.length - 1 ? `<a href="/minhas/foto?pasta=${pid}&i=${i + 1}">Próxima ›</a>` : "") + `</div>`;
    const ampliar = `/minhas/zoom?pasta=${pid}&i=${i}`;
    const tirar = `<form method="post" action="/minhas/remover">` +
      `<input type="hidden" name="pasta" value="${esc(pasta.id)}"><input type="hidden" name="foto" value="${esc(id)}">` +
      `<input type="hidden" name="i" value="${i}"><button type="submit" class="tirar">Tirar de "${esc(pasta.nome)}"</button></form>`;
    return pagina(pasta.nome, nav +
      `<div class="foto"><span class="cel"><a href="${ampliar}"><img src="${telaUrl(id)}" alt=""></a>${maisBotao(id)}</span></div>` +
      (pasta.obs && pasta.obs[id]
        ? linkObs(pasta, id, "obsv", esc(pasta.obs[id]))
        : linkObs(pasta, id, "obsadd", "+ Adicionar observação")) +
      `<div class="info">${esc(pasta.nome)} · ${i + 1} de ${fotos.length}</div>` +
      `<div class="nav"><a href="${ampliar}">Ampliar</a></div>` + nav +
      `<p class="pequeno"><a href="/v/${id}/">Ver no álbum do Pinterest</a></p>` +
      popup(dados, [id], ITEM_OBS + tirar) + caixaObs(pasta, [id]));
  }

  // versão sem caixinha (se o JavaScript não funcionar)
  if (rota === "obs") {
    const foto = q.get("foto") || "";
    const i = fotos.indexOf(foto);
    if (i < 0) return ir(`/minhas/pasta?id=${pid}`);
    const volta = `/minhas/foto?pasta=${pid}&i=${i}`;
    return pagina("Observação", `
      <div class="nav"><a href="${volta}">‹ Voltar</a></div>
      <style>${CSS_POPUP}</style>
      <div class="pop obsbox" style="display:block;position:static;margin:10px auto;width:auto;max-width:520px">
        <div class="cab">Observação</div>
        <form method="post" action="/minhas/obs">
          <input type="hidden" name="pasta" value="${esc(pasta.id)}"><input type="hidden" name="foto" value="${esc(foto)}">
          <input type="hidden" name="volta" value="${esc(volta)}">
          <textarea name="texto" rows="8" placeholder="Escreva aqui...">${esc((pasta.obs && pasta.obs[foto]) || "")}</textarea>
          <table class="obsbt"><tr><td><button type="submit" name="acao" value="salvar" class="salvar">Salvar</button></td>
          <td class="c2"><button type="submit" name="acao" value="apagar">Apagar</button></td></tr></table>
        </form>
      </div>`);
  }

  if (rota === "renomear") {
    return pagina("Renomear", `
      <div class="nav"><a href="/minhas/pasta?id=${pid}">‹ Voltar</a></div>
      <h1>Renomear pasta</h1>
      <form method="post" action="/minhas/renomear">
        <input type="hidden" name="pasta" value="${esc(pasta.id)}">
        <div class="campo"><input type="text" name="nome" value="${esc(pasta.nome)}"></div>
        <button type="submit">Salvar nome</button>
      </form>`);
  }

  if (rota === "apagar") {
    return pagina("Apagar pasta", `
      <h1>Apagar "${esc(pasta.nome)}"?</h1>
      <p>As fotos continuam no site. Só esta pasta some.</p>
      <div class="nav">
        <a href="/minhas/pasta?id=${pid}">Não, voltar</a>
        <form method="post" action="/minhas/apagar" style="display:inline"><input type="hidden" name="pasta" value="${esc(pasta.id)}">
        <button type="submit">Sim, apagar</button></form>
      </div>`);
  }

  return ir("/minhas/");
}

// ---------- botão Buscar pins novos ----------

async function atualizar(env) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    return pagina("Falta configurar", `<h1>Falta configurar</h1><p>Faltam GITHUB_TOKEN e GITHUB_REPO no Cloudflare.</p><div class="nav"><a href="/">‹ Início</a></div>`);
  }
  const r = await fetch(
    `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/atualizar.yml/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "pin2k",
      },
      body: JSON.stringify({ ref: "main" }),
    },
  );
  const texto = r.status === 204
    ? "<h1>Pedido enviado!</h1><p>O robô está buscando os pins novos. Em alguns minutos eles aparecem — é só voltar e recarregar.</p>"
    : `<h1>Não deu certo</h1><p>O GitHub respondeu com o código ${r.status}. Confira se o token ainda é válido.</p>`;
  return pagina("Buscar pins novos", texto + `<div class="nav"><a href="/">‹ Início</a></div>`);
}

// ---------- roteamento ----------

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const p = url.pathname;

  if (p === "/entrar") return entrar(request, env, url);
  if (p === "/criar-conta") return criarConta(request, env, url);
  if (p === "/sair") {
    return ir("/", { "Set-Cookie": "pin2k=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax" });
  }
  if (p === "/atualizar") {
    if (request.method !== "POST") return ir("/");
    return atualizar(env);
  }
  if (p === "/minhas" || p.startsWith("/minhas/")) {
    if (!env.PASTAS) return faltaKV();
    const u = await quemEsta(request, env);
    if (!u) return ir(request.method === "GET" ? `/entrar?volta=${enc(p + url.search)}` : "/entrar");
    return minhas(request, env, url, u);
  }

  // Páginas do Pinterest: com login, ganham os três pontinhos + popup.
  if (p.startsWith("/p/") || p.startsWith("/v/")) {
    const u = await quemEsta(request, env);
    if (!u) return next();
    const pedido = new Request(request);
    pedido.headers.delete("If-None-Match");
    pedido.headers.delete("If-Modified-Since");
    const resp = await next(pedido);
    if (!(resp.headers.get("content-type") || "").includes("text/html")) return resp;
    let texto = await resp.text();
    const fotos = fotosDaPagina(texto);
    if (fotos.length) texto = texto.replace("</body>", popup(await lerDados(env, u), fotos) + "</body>");
    const h = new Headers(resp.headers);
    h.delete("content-length");
    h.delete("etag");
    h.set("cache-control", "no-store");
    return new Response(texto, { status: resp.status, headers: h });
  }

  return next();
}
