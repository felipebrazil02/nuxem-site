// Montador do site da Nuxem — gera HTML estático em dist/
// Sem dependências externas: rápido, previsível e fácil de manter.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { EMPRESA, PRODUTOS, SOLUCOES, HOME, CONTATO, PILAR, COBERTURA, SETORES_BPF_XISTO } from './src/dados.mjs';
import { redirecionamentosLegados, destinoLegado } from './src/redirecionamentos.mjs';
import { LEITURAS, CATEGORIAS_BLOG } from './src/leituras.mjs';
import { otimizarImagens, preloadHero as preloadImagemPrincipal } from './src/imagens.mjs';
import { comercialBpf } from './src/comercial-bpf.mjs';
import { comercialXisto } from './src/comercial-xisto.mjs';
import { GUIA_XISTO, conteudoGuiaXisto } from './src/guia-xisto.mjs';
import { conteudoPrivacidade } from './src/privacidade.mjs';
import { APROFUNDAMENTO, tabelaClasses, notaTabelaClasses } from './src/aprofundamento-produtos.mjs';

const raiz = dirname(fileURLToPath(import.meta.url));
const dirBlog = join(raiz, 'conteudo', 'blog');
const dist = join(raiz, 'dist');
// A home, os produtos e os artigos entregam o mesmo CSS no HTML antes do primeiro desenho.
// As demais páginas reutilizam a folha externa; nenhuma regra visual é removida.
const estiloHome = readFileSync(join(raiz, 'src', 'estilo.css'), 'utf8');
const usaEstiloInline = caminho => /^(produtos|blog)\/.+/.test(caminho.replace(/\\/g, '/'));
const analyticsMarkup = EMPRESA.gaId ? `<!-- Google tag (gtag.js) -->
<script>
(() => {
if (!['nuxemoil.com.br', 'www.nuxemoil.com.br'].includes(location.hostname)) return;
window.dataLayer = window.dataLayer || [];
window.gtag = function(){window.dataLayer.push(arguments);};
const gtag = window.gtag;
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied'
});
try {
  if (localStorage.getItem('nuxem_consent_v1') === 'granted') {
    gtag('consent', 'update', {
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
      analytics_storage: 'granted'
    });
  }
} catch (error) {}
gtag('js', new Date());
gtag('config', '${EMPRESA.gaId}');
// A biblioteca do Google só é baixada depois que a página carrega (ou na primeira interação),
// para não disputar o processador com o primeiro desenho. A fila acima guarda consentimento e eventos até lá.
let loaded = false;
const load = () => {
  if (loaded) return;
  loaded = true;
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=${EMPRESA.gaId}';
  document.head.appendChild(tag);
};
for (const name of ['pointerdown', 'keydown', 'touchstart', 'scroll']) {
  window.addEventListener(name, load, { once: true, passive: true });
}
if (document.readyState === 'complete') setTimeout(load, 2000);
else window.addEventListener('load', () => setTimeout(load, 2000), { once: true });
})();
</script>
` : '';
const consentBannerMarkup = `<section class="consent-banner" aria-labelledby="consent-title" aria-describedby="consent-description" hidden>
  <div class="consent-copy">
    <h2 id="consent-title">Privacidade e medição</h2>
    <p id="consent-description">Usamos o Google Analytics para entender o uso do site. Com sua autorização, o Google pode armazenar cookies de medição e publicidade. Se você recusar, a medição será limitada e sem cookies.</p>
  </div>
  <div class="consent-actions">
    <button type="button" class="btn consent-reject" data-consent="denied">Recusar cookies</button>
    <button type="button" class="btn consent-accept" data-consent="granted">Aceitar todos</button>
  </div>
</section>`;

// preserva blog existente ANTES de limpar dist — sempre
let blogBackup = null;
const blogDir = join(dist, 'blog');
if (existsSync(blogDir)) {
  blogBackup = join(raiz, '.blogbak');
  mkdirSync(blogBackup, { recursive: true });
  cpSync(blogDir, blogBackup, { recursive: true });
}
if (existsSync(dist)) rmSync(dist, { recursive: true });
mkdirSync(dist, { recursive: true });
cpSync(join(raiz, 'src', 'estilo.css'), join(dist, 'estilo.css'));
cpSync(join(raiz, 'src', 'interface.js'), join(dist, 'interface.js'));
cpSync(join(raiz, 'src', 'imagens'), join(dist, 'imagens'), { recursive: true });
if (existsSync(join(raiz, 'src', 'documentos'))) cpSync(join(raiz, 'src', 'documentos'), join(dist, 'documentos'), { recursive: true });

const ZAP = `https://wa.me/${EMPRESA.whatsappPrincipal}?text=${encodeURIComponent('Olá! Gostaria de uma cotação de óleo combustível.')}`;

// Entidade única da empresa nos dados estruturados. Toda página que descreve a Nuxem usa este
// mesmo nó (ou só o @id), para os buscadores não enxergarem várias organizações diferentes.
const ID_ORGANIZACAO = `${EMPRESA.dominio}/#organizacao`;
const ID_SITE = `${EMPRESA.dominio}/#site`;
const REF_ORGANIZACAO = { '@id': ID_ORGANIZACAO };
const telefoneE164 = EMPRESA.telefoneLink.replace('tel:', '').replace(/^\+(\d{2})(\d{2})(\d{5})(\d{4})$/, '+$1-$2-$3-$4');
const ORGANIZACAO = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': ID_ORGANIZACAO,
  name: 'Nuxem',
  alternateName: 'Nuxem Oil',
  legalName: 'Nuxem Comércio e Transporte de Óleos LTDA',
  description: HOME.description,
  url: `${EMPRESA.dominio}/`,
  // logo-chama.png tem 253×140 px; o ícone de 96×96 fica abaixo do mínimo de 112 px pedido pelo Google.
  logo: { '@type': 'ImageObject', url: `${EMPRESA.dominio}/imagens/logo-chama.png`, width: 253, height: 140 },
  image: `${EMPRESA.dominio}/imagens/hero-usina-asfalto.webp`,
  telephone: '+55-11-91501-1527',
  email: EMPRESA.email,
  address: { '@type': 'PostalAddress', streetAddress: 'Av Brasília, 2242', addressLocality: 'Salto', addressRegion: 'SP', postalCode: '13327-896', addressCountry: 'BR' },
  areaServed: [
    { '@type': 'State', name: 'São Paulo' },
    { '@type': 'State', name: 'Minas Gerais' },
    { '@type': 'State', name: 'Paraná' },
  ],
  contactPoint: [
    { '@type': 'ContactPoint', contactType: 'sales', telephone: '+55-11-91501-1527', email: EMPRESA.email, areaServed: 'BR', availableLanguage: 'pt-BR' },
    { '@type': 'ContactPoint', contactType: 'customer service', telephone: telefoneE164, areaServed: 'BR', availableLanguage: 'pt-BR' },
  ],
  openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' },
  taxID: EMPRESA.cnpj,
  hasMap: EMPRESA.mapaGoogle,
  sameAs: EMPRESA.perfis,
};

// ---------- utilidades ----------
const paginas = []; // para sitemap

function salvar(caminho, html) {
  const dir = join(dist, caminho);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html, 'utf8');
  paginas.push(caminho === '.' ? '/' : `/${caminho.replace(/\\/g, '/')}/`);
}

function mdParaHtml(md) {
  let s = md;
  const linhas = s.split('\n');
  const out = [];
  let emLista = false;
  for (const linha of linhas) {
    const l = linha.trim();
    if (l.startsWith('- ')) {
      if (!emLista) { out.push('<ul>'); emLista = true; }
      out.push(`<li>${inline(l.slice(2))}</li>`);
      continue;
    }
    if (emLista) { out.push('</ul>'); emLista = false; }
    if (l.startsWith('#### ')) out.push(`<h4>${inline(l.slice(5))}</h4>`);
    else if (l.startsWith('### ')) out.push(`<h3>${inline(l.slice(4))}</h3>`);
    else if (l.startsWith('## ')) out.push(`<h2>${inline(l.slice(3))}</h2>`);
    else if (l !== '') out.push(`<p>${inline(l)}</p>`);
  }
  if (emLista) out.push('</ul>');
  return out.join('\n');
}

function inline(t) {
  return t
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
}

function lerFrontmatter(texto) {
  texto = texto.replace(/\r\n/g, "\n");
  const m = texto.match(/^---\n([\s\S]*?)\n---\n?/);
  const meta = {};
  if (m) {
    for (const linha of m[1].split('\n')) {
      const i = linha.indexOf(':');
      if (i > 0) meta[linha.slice(0, i).trim()] = linha.slice(i + 1).trim().replace(/^"|"$/g, '');
    }
  }
  return { meta, corpo: texto.slice(m ? m[0].length : 0) };
}

function dataBr(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  const meses = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  return `${Number(d)} de ${meses[Number(m) - 1]} de ${a}`;
}

function leituras(caminho) {
  const itens = LEITURAS[caminho];
  if (!itens) return '';
  const links = itens.map(([slug, titulo]) => {
    if (!existsSync(join(dirBlog, slug + '.md'))) throw new Error('Artigo de leitura ausente: ' + slug);
    return '<li><a href="/blog/' + slug + '/">' + titulo + '</a></li>';
  }).join('');
  return '<aside class="leituras" aria-label="Guias para escolher e comprar combustível"><h2>Guias para escolher e comprar combustível</h2><ul>' + links + '</ul></aside>';
}

// ---------- layout ----------
const linkCotacaoProduto = slug => ['oleo-bpf', 'oleo-de-xisto'].includes(slug)
  ? `/contato/?produto=${slug}` : '/contato/';
// Rótulos das páginas-pai usados nas trilhas (BreadcrumbList) de dados estruturados.
const ROTULOS_TRILHA = { produtos: 'Produtos', solucoes: 'Soluções', blog: 'Blog', cobertura: 'Regiões atendidas', 'guia-oleo-bpf': 'Guia do óleo BPF' };
function trilha(caminho, nomePagina) {
  const partes = caminho.replace(/\\/g, '/').split('/').filter(p => p && p !== '.');
  if (!partes.length) return null;
  const itens = [{ nome: 'Início', url: `${EMPRESA.dominio}/` }];
  partes.forEach((_, i) => {
    const acumulado = partes.slice(0, i + 1).join('/');
    const ultimo = i === partes.length - 1;
    const nome = ultimo ? nomePagina : ROTULOS_TRILHA[acumulado];
    if (nome) itens.push({ nome, url: `${EMPRESA.dominio}/${acumulado}/` });
  });
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: itens.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.nome, item: it.url })),
  };
}
// Páginas de blog com título longo perdem o sufixo da marca para não serem cortadas nos resultados do Google
// (o corte começa por volta de 60 caracteres).
const tituloBlog = titulo => (`${titulo} | Blog Nuxem`.length <= 60 ? `${titulo} | Blog Nuxem` : titulo);
function layout({ title, description, caminho, conteudo, ogImage, jsonLd, jsonLdExtra = [], crumbNome, preloadHero, studioArticleId, studioContentHash, language = 'pt' }) {
  const url = `${EMPRESA.dominio}${caminho === '.' ? '/' : `/${caminho.replace(/\\/g, '/')}/`}`;
  const trilhaLd = trilha(caminho, crumbNome || title.split('|')[0].trim());
  const blocosLd = [jsonLd, ...jsonLdExtra, trilhaLd].filter(Boolean);
  const urlContato = linkCotacaoProduto(caminho.replace(/\\/g, '/').match(/^produtos\/([^/]+)$/)?.[1]);
  const nav = [
    ['/', 'Início'],
    ['/produtos/', 'Produtos'],
    ['/solucoes/', 'Soluções'],
    ['/cobertura/', 'Regiões'],
    ['/blog/', 'Blog'],
  ];
  const atual = caminho === '.' ? '/' : `/${caminho.replace(/\\/g, '/')}/`;
  const tipoPagina = caminho === '.' ? 'site-home' : caminho.startsWith('produtos/') ? 'site-product' : 'site-inner';
  const rotulo = caminho.startsWith('produtos') ? 'COMBUSTÍVEIS INDUSTRIAIS' : caminho.startsWith('blog') ? 'CONHECIMENTO NUXEM' : caminho.startsWith('solucoes') ? 'APLICAÇÕES INDUSTRIAIS' : caminho === 'cobertura' ? 'LOGÍSTICA E FORNECIMENTO' : caminho === 'contato' ? 'VAMOS CONVERSAR' : caminho === 'politicadeprivacidade' ? 'PRIVACIDADE' : 'GUIA TÉCNICO';
  conteudo = conteudo.replace('<div class="pagina-topo"><div class="container">', '<div class="pagina-topo"><div class="container"><div class="breadcrumb"><a href="/">Início</a><span>/</span>' + rotulo + '</div>');
  return otimizarImagens(`<!DOCTYPE html>
<html lang="${({pt:'pt-BR',en:'en',es:'es'})[language] || 'pt-BR'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
${studioArticleId && /^[0-9a-f-]{36}$/.test(studioArticleId) ? `<meta name="studio-seo-article" content="${studioArticleId}">` : ''}
${studioContentHash && /^[0-9a-f]{64}$/.test(studioContentHash) ? `<meta name="studio-seo-content" content="${studioContentHash}">` : ''}
<link rel="canonical" href="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:image" content="${EMPRESA.dominio}${ogImage || '/imagens/hero-usina-asfalto.webp'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/imagens/icone-nuxem.png">
${preloadHero ? preloadImagemPrincipal() : ''}
${caminho === '.' ? `<style data-home-css>${estiloHome}</style>` : usaEstiloInline(caminho) ? `<style data-product-css>${estiloHome}</style>` : '<link rel="stylesheet" href="/estilo.css">'}
${analyticsMarkup}
<script src="/interface.js" defer></script>
${blocosLd.map(b => `<script type="application/ld+json">${JSON.stringify(b)}</script>`).join('\n')}
</head>
<body class="${tipoPagina}">
<a class="skip-link" href="#principal">Ir ao conteúdo</a>
<header>
  <div class="header-inner">
    <a class="logo" href="/"><img src="/imagens/logo-chama.png" alt="Nuxem" height="58"></a>
    <button class="menu-toggle" aria-label="Abrir menu" aria-expanded="false" aria-controls="menu-principal">☰</button>
    <nav id="menu-principal" aria-label="Menu principal">
      ${nav.map(([h, t]) => `<a href="${h}"${atual === h ? ' aria-current="page"' : ''}>${t}</a>`).join('\n      ')}
      <a href="${urlContato}" class="cta">Solicitar cotação</a>
    </nav>
  </div>
</header>
<main id="principal">
${conteudo}
</main>
<div class="faixa-cta">
  <div class="container">
    <h2>Planeje o abastecimento de combustível da sua indústria</h2>
    <a class="btn" href="${ZAP}">Consultar fornecimento pelo WhatsApp</a>
  </div>
</div>
<footer>
  <div class="container">
    <div class="grid grid-4">
      <div>
        <h2>Nuxem</h2>
        <p style="font-size:.9rem">Óleo BPF e combustíveis industriais para ${EMPRESA.regiao}. CNPJ: ${EMPRESA.cnpj}</p>
        ${COBERTURA.map(e => `<a href="/cobertura/${e.slug}/">Óleo BPF em ${e.nome}</a>`).join('\n        ')}
      </div>
      <div>
        <h2>Produtos</h2>
        ${PRODUTOS.map(p => `<a href="/produtos/${p.slug}/">${p.nome}</a>`).join('\n        ')}
      </div>
      <div>
        <h2>Soluções</h2>
        ${SOLUCOES.map(s => `<a href="/solucoes/${s.slug}/">${s.nome}</a>`).join('\n        ')}
      </div>
      <div>
        <h2>Contato</h2>
        <a href="${ZAP}">WhatsApp: (11) 91501-1527</a>
        <a href="${EMPRESA.telefoneLink}">Telefone: ${EMPRESA.telefone}</a>
        <a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a>
        <a href="/politicadeprivacidade/">Política de privacidade</a>
        <button type="button" class="privacy-settings" data-open-consent>Preferências de privacidade</button>
      </div>
    </div>
    <div class="creditos">© ${new Date().getFullYear()} Nuxem Comércio e Transporte de Óleos LTDA — ${EMPRESA.endereco}</div>
  </div>
</footer>
${consentBannerMarkup}
<a class="zap-flutuante" href="${ZAP}" aria-label="Conversar no WhatsApp">
  <svg viewBox="0 0 32 32"><path d="M16 3C9.4 3 4 8.4 4 15c0 2.1.6 4.2 1.6 6L4 29l8.2-1.5c1.2.5 2.5.7 3.8.7 6.6 0 12-5.4 12-12S22.6 3 16 3zm0 22.2c-1.2 0-2.4-.2-3.5-.7l-.7-.3-4.9.9 1-4.7-.3-.7c-.9-1.5-1.4-3.2-1.4-4.9 0-5.4 4.4-9.8 9.8-9.8s9.8 4.4 9.8 9.8-4.4 9.4-9.8 9.4zm5.4-7.1c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5-.1-.1-.7-1.7-1-2.3-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.2-.3-.2-.6-.4z"/></svg>
</a>
</body>
</html>`);
}

// ---------- páginas ----------

// Mantém o endereço da política existente no antigo site Wix.
salvar('politicadeprivacidade', layout({
  title: 'Política de Privacidade e Cookies | Nuxem',
  description: 'Entenda os contatos iniciados no site da Nuxem, o uso do Google Analytics e como aceitar, recusar ou rever suas preferências de cookies.',
  caminho: 'politicadeprivacidade',
  conteudo: conteudoPrivacidade(EMPRESA),
}));

// HOME
salvar('.', layout({
  title: HOME.title, description: HOME.description, caminho: '.',
  preloadHero: true,
  jsonLd: ORGANIZACAO,
  jsonLdExtra: [{
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': ID_SITE,
    name: 'Nuxem',
    alternateName: 'Nuxem Oil',
    url: `${EMPRESA.dominio}/`,
    inLanguage: 'pt-BR',
    publisher: REF_ORGANIZACAO,
  }],
  conteudo: `
<section class="site-hero"><div class="container hero-layout"><div class="hero-copy">
  <div class="section-kicker">ENERGIA PARA A INDÚSTRIA</div>
  <h1>${HOME.heroTitulo.replace('não parar', '<em>não parar</em>')}</h1>
  <p>${HOME.heroTexto}</p>
  <div class="botoes">
    <a class="btn btn-laranja" href="${ZAP}">Solicitar cotação no WhatsApp</a>
    <a class="btn btn-vazado" href="/produtos/">Conhecer os produtos</a>
  </div>
</div><div class="hero-visual"><img src="/imagens/hero-usina-asfalto.webp" alt="Usina de asfalto — imagem ilustrativa de aplicação industrial" fetchpriority="high"><div class="visual-label"><span>CONTINUIDADE OPERACIONAL</span><strong>O combustível certo.<br>No ritmo da sua indústria.</strong></div><div class="photo-caption">Aplicação industrial · imagem ilustrativa</div></div></div></section>
<div class="trust-band"><div class="container"><div><b>24h</b><span>Atendimento e suporte</span></div><div><b>Frota própria</b><span>Logística de fornecimento</span></div><div><b>SP · MG · PR</b><span>Regiões atendidas</span></div><a href="/cobertura/">Conheça nossa cobertura ↗</a></div></div>
<section><div class="container">
  <div class="section-kicker">APLICAÇÕES INDUSTRIAIS</div><h2 class="secao">Soluções por segmento</h2>
  <p class="secao-sub">Cada operação térmica tem uma exigência diferente. Atendemos as aplicações mais críticas da indústria:</p>
  <div class="grid ${SOLUCOES.length === 4 ? 'grid-2x2' : 'grid-3'}">
    ${SOLUCOES.map(s => `<div class="card card-foto"><img src="/imagens/${s.imagem}" alt="${s.imagemAlt}" loading="lazy"><h3>${s.nome}</h3><p>${s.resumo}</p><a class="saiba" href="/solucoes/${s.slug}/">Saiba mais →</a></div>`).join('\n    ')}
  </div>
</div></section>
<section class="alt"><div class="container">
  <div class="section-kicker">PORTFÓLIO NUXEM</div><h2 class="secao">Nossos produtos</h2>
  <p class="secao-sub">Combustíveis industriais com produção sob demanda e padrão constante de qualidade:</p>
  <div class="grid grid-3">
    ${PRODUTOS.map(p => `<div class="card card-foto"><img src="/imagens/${p.imagem}" alt="${p.imagemAlt}" loading="lazy" sizes="64px"><h3>${p.nome}</h3><p>${p.resumo}</p><a class="saiba" href="/produtos/${p.slug}/">Ver especificações →</a></div>`).join('\n    ')}
  </div>
</div></section>
<section><div class="container">
  <div class="section-kicker">PARCERIA QUE MOVE</div><h2 class="secao">Por que a Nuxem</h2>
  <p class="secao-sub">Planejamos o abastecimento conforme o consumo e a programação da sua indústria. Consulte a disponibilidade, a especificação e as condições de entrega para sua operação.</p>
  <div class="grid grid-4">
    ${EMPRESA.diferenciais.map(d => `<div class="card"><h3>${d.titulo}</h3><p>${d.texto}</p></div>`).join('\n    ')}
  </div>
</div></section>
<section class="alt"><div class="container">
  <h2 class="secao">Atendemos São Paulo, Minas Gerais e Paraná</h2>
  <p class="secao-sub">Entrega com frota própria em ${EMPRESA.cidades} — e em todas as demais regiões dos três estados.</p>
  <p style="margin-top:8px"><a class="saiba" href="/cobertura/">Ver todas as regiões atendidas →</a></p>
  <p class="secao-sub">${COBERTURA.map(e => `<a href="/cobertura/${e.slug}/">Óleo BPF e xisto em ${e.nome}</a>`).join(' · ')}</p>
</div></section>
<section class="site-editorial"><div class="container"><div class="section-kicker">CONHECIMENTO QUE AJUDA A DECIDIR</div><h2 class="secao">Da especificação à compra.</h2><p class="secao-sub">Conteúdo técnico para quem precisa escolher bem e manter a operação em movimento.</p><div class="grid grid-3"><a class="editorial-card" href="/guia-oleo-bpf/"><span>GUIA TÉCNICO</span><h3>Entenda o óleo BPF.</h3><p>Classificações, aplicações e critérios para a sua operação.</p><b>Explorar o guia ↗</b></a><a class="editorial-card" href="/guia-oleo-de-xisto/"><span>GUIA TÉCNICO</span><h3>Conheça o óleo de xisto.</h3><p>Origem, aplicações e critérios para avaliar o OTE na indústria.</p><b>Explorar o guia ↗</b></a><a class="editorial-card" href="/blog/"><span>BLOG NUXEM</span><h3>Respostas para a indústria.</h3><p>Artigos sobre compra, aplicações, operação e logística.</p><b>Acessar todos os artigos ↗</b></a></div></div></section>`,
}));

// PRODUTOS (índice) — com schema ItemList para rich snippet
salvar('produtos', layout({
  title: 'Óleo combustível industrial: BPF, A1, B1, xisto, BTE | Nuxem',
  description: 'Compare os óleos combustíveis industriais: BPF, OCA1, OCB1, APF, xisto OTE e BTE. Veja enxofre e viscosidade por classe ANP e peça cotação em SP, MG e PR.',
  caminho: 'produtos',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Combustíveis industriais Nuxem',
    itemListElement: PRODUTOS.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${EMPRESA.dominio}/produtos/${p.slug}/`,
      name: p.nome,
    })),
  },
  conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>Óleo combustível industrial: BPF, A1, B1, xisto, BTE e APF</h1>
  <p class="resumo">Óleo BPF, xisto OTE, APF, A1, B1, BTE e alternativas para processos térmicos. Atendimento em São Paulo, Minas Gerais e Paraná.</p>
</div></div>
<section><div class="container">
  <div class="grid grid-3">
    ${PRODUTOS.map(p => `<div class="card card-foto card-produto"><img src="/imagens/${p.imagem}" alt="${p.imagemAlt}" loading="lazy"><h2>${p.nome}</h2><p>${p.resumo}</p><a class="saiba" href="/produtos/${p.slug}/">Conhecer ${p.nome} →</a></div>`).join('\n    ')}
  </div>
</div></section>
<section class="alt"><div class="container"><div class="conteudo">
  <h2>Como comparar os combustíveis</h2>
  <p>A escolha começa pelos limites do equipamento e pelos requisitos da instalação. Os nomes comerciais não substituem a ficha técnica do produto ofertado.</p>
  <table class="specs"><thead><tr><th scope="col">Produto</th><th scope="col">O que conferir na proposta</th></tr></thead><tbody>
    ${PRODUTOS.map(p => `<tr><td><a href="/produtos/${p.slug}/">${p.nome}</a></td><td>${p.criterio}</td></tr>`).join('\n    ')}
  </tbody></table>
  <h3>Classes de óleo combustível da ANP</h3>
  ${tabelaClasses()}
  ${notaTabelaClasses}
  <p>O <a href="/produtos/oleo-de-xisto/#dados-tecnicos">óleo de xisto OTE</a> tem especificação de referência própria: enxofre máximo de 1,0% em massa e PCS de 10.170 kcal/kg no catálogo publicado.</p>
  <p>Compare valores na mesma unidade, distinguindo litros e massa, PCS e PCI. Inclua frete, rendimento, aquecimento e custos de adaptação. Veja a <a href="/blog/oleo-de-xisto-ote-vs-oleo-bpf-diferencas-praticas-para-a-industria/">comparação técnica entre combustíveis</a> e o <a href="/blog/como-especificar-o-oleo-combustivel-certo-para-seu-queimador/">guia de especificação para o queimador</a>.</p>
  <h2>Dados para solicitar uma cotação</h2>
  <p>Informe cidade, volume, consumo, combustível atual, equipamento e restrições da operação. Solicite ficha técnica, ficha de dados de segurança, condições de entrega e identificação do produto. Consulte o <a href="/blog/como-preparar-uma-solicitacao-de-cotacao-de-oleo-combustivel-industrial/">roteiro de cotação</a> e as <a href="/cobertura/">regiões atendidas</a>.</p>
  <p><a class="btn btn-laranja" href="${ZAP}">Solicitar cotação de combustível</a></p>
</div></div></section>`,
}));

// Catálogo sob cotação: WebPage, sem oferta ou avaliações públicas elegíveis para Product snippets.
for (const p of PRODUTOS) {
  const comercial = p.slug === 'oleo-bpf' ? comercialBpf(EMPRESA)
    : p.slug === 'oleo-de-xisto' ? comercialXisto(EMPRESA) : null;
  const extra = APROFUNDAMENTO[p.slug];
  const faqCompleto = [...p.faq, ...(extra?.faq || [])];
  // O FAQPage repete exatamente as perguntas visíveis: as comerciais (BPF/xisto) e as do produto.
  const faqComercial = [...(comercial?.perguntas || '').matchAll(/<h3>([^]*?)<\/h3>\s*<p>([^]*?)<\/p>/g)].map(([, p, r]) => ({ p, r }));
  const faqSchema = [...faqComercial, ...faqCompleto];
  const secoesExtra = (extra?.secoes || []).map(sec => `<h2>${sec.titulo}</h2>\n  ${sec.blocos.map(b => (b.startsWith('<') ? b : `<p>${b}</p>`)).join('\n  ')}`).join('\n  ');
  salvar(join('produtos', p.slug), layout({
    title: p.title, description: p.description, caminho: `produtos/${p.slug}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: p.nome,
      description: p.description,
      inLanguage: 'pt-BR',
      isPartOf: { '@type': 'WebSite', '@id': ID_SITE, name: 'Nuxem', url: `${EMPRESA.dominio}/` },
      about: REF_ORGANIZACAO,
      // A página continua indexável; não criar preços ou avaliações para obter rich results.
      url: `${EMPRESA.dominio}/produtos/${p.slug}/`,
    },
    jsonLdExtra: faqSchema.length ? [{
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqSchema.map(q => ({ '@type': 'Question', name: q.p, acceptedAnswer: { '@type': 'Answer', text: q.r.replace(/<[^>]+>/g, '') } })),
    }] : [],
    conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>${p.h1 || p.nome}</h1>
  <p class="resumo">${comercial?.resumo || p.resumo}</p>
  ${comercial?.abertura || ''}
</div></div>
<div class="container product-layout"><div class="conteudo">
  ${comercial?.fornecimento || ''}
  ${p.corpo.map(par => `<p>${par}</p>`).join('\n  ')}
  <h2 id="dados-tecnicos">${p.tituloSpecs || 'Dados para especificação'}</h2>
  <p>${p.notaSpecs}</p>
  <table class="specs">
    ${p.specs.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('\n    ')}
  </table>
  ${p.observacaoSpecs ? `<p class="nota-tecnica">${p.observacaoSpecs}</p>` : ''}
  ${p.documentos?.length ? `<aside class="documentos-produto" aria-label="Fontes e documentos técnicos"><h3>Fontes e documentos técnicos</h3><ul>${p.documentos.map(d => `<li><a href="${d.url}">${d.titulo}</a></li>`).join('')}</ul></aside>` : ''}
  <p><strong>Aplicações:</strong> ${p.aplicacoes}</p>
  ${secoesExtra}
${comercial?.cotacao || ''}
${p.orientacao ? `  <h2>${comercial ? 'Documentação para confirmar a compra' : 'Como solicitar sua cotação'}</h2><p>${p.orientacao}</p>` : ''}
  <h2>Perguntas sobre ${p.nome}</h2>
  ${comercial?.perguntas || ''}
  ${faqCompleto.map(({p: pergunta, r}) => `<h3>${pergunta}</h3><p>${r}</p>`).join('\n  ')}
  ${p.slug === 'oleo-bpf' ? '<p>Para outras dúvidas sobre armazenamento, aquecimento e especificação, consulte as <a href="/guia-oleo-bpf/faq/">perguntas frequentes sobre óleo BPF</a>.</p>' : ''}
${leituras(`produtos/${p.slug}`)}
  <p><a class="btn btn-laranja" href="${comercial?.whatsapp || ZAP}">Solicitar cotação de ${p.nome}</a></p>
</div><aside class="quote-panel"><div class="section-kicker">SUA PRÓXIMA ENTREGA</div><h2>${comercial?.painelTitulo || 'Vamos encontrar a melhor opção?'}</h2><p>${comercial?.painelTexto || 'Informe o produto, o volume e sua cidade. Nossa equipe orienta sua cotação.'}</p><a class="btn btn-laranja" href="${linkCotacaoProduto(p.slug)}">${comercial?.painelBotao || 'Solicitar uma cotação ↗'}</a><a class="panel-link" href="#dados-tecnicos">Consultar dados técnicos ↓</a><hr><div class="panel-detail"><b>Atendimento 24h</b><span>SP, MG e PR · Frota própria</span></div><a class="panel-link" href="/produtos/">← Todos os produtos</a></aside></div>`,
  }));
}

// PILAR — página pilar "Guia Completo do Óleo BPF"
salvar(PILAR.slug, layout({
  title: PILAR.title, description: PILAR.description, caminho: PILAR.slug,
  // Sem datePublished/dateModified: só entram quando houver uma data real de publicação ou revisão.
  jsonLd: {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: PILAR.h1, description: PILAR.description, inLanguage: 'pt-BR',
    image: `${EMPRESA.dominio}/imagens/hero-usina-asfalto.webp`,
    author: { '@type': 'LocalBusiness', '@id': ID_ORGANIZACAO, name: EMPRESA.nome, url: `${EMPRESA.dominio}/` },
    publisher: { '@type': 'LocalBusiness', '@id': ID_ORGANIZACAO, name: EMPRESA.nome, logo: ORGANIZACAO.logo },
    mainEntityOfPage: `${EMPRESA.dominio}/${PILAR.slug}/`,
  },
  conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>${PILAR.h1}</h1>
  <p class="resumo">${PILAR.resumo}</p>
  <p>Está procurando um fornecedor? Confira pedido mínimo, região atendida e condições para abastecer sua operação.</p>
  <div class="botoes"><a class="btn btn-laranja" href="/produtos/oleo-bpf/">Consultar fornecimento de óleo BPF</a></div>
</div></div>
<div class="container"><div class="conteudo">
  ${PILAR.secoes.map(s => s.ehFaq ? `
    <h2>${s.titulo}</h2>
    ${s.perguntas.map(q => `<h3>${q.p}</h3><p>${q.r}</p>`).join('')}
  ` : `
    <h2>${s.titulo}</h2>
    ${(s.paragrafos || []).map(p => `<p>${p}</p>`).join('\n')}
    ${s.tabelaClasses ? tabelaClasses() + notaTabelaClasses : ''}
    ${s.lista ? `<ul>${s.lista.map(i => i.link ? `<li><a href="${i.link}">${i.texto}</a></li>` : `<li>${i.texto}</li>`).join('')}</ul>` : ''}
  `).join('\n')}
  ${leituras(PILAR.slug)}
  <p>Consulte também as <a href="/guia-oleo-bpf/faq/">perguntas frequentes sobre óleo BPF</a>, reunidas em uma página para facilitar a consulta.</p>
  <h2>Da especificação à cotação de óleo BPF</h2>
  <p>Já sabe o consumo da sua operação? A Nuxem fornece BPF a partir de 5.000 litros por entrega, sob demanda e com planejamento mensal. Informe cidade, volume e equipamento para consultar as condições.</p>
  <p><a href="/produtos/oleo-bpf/#cotacao-bpf">Veja como solicitar preço e programação de entrega de BPF</a>.</p>
  <p style="margin-top:32px"><a class="btn btn-laranja" href="${ZAP}">Iniciar cotação de óleo BPF no WhatsApp</a></p>
</div></div>`}));
salvar(PILAR.slug + '/faq', layout({
  title: 'Óleo BPF é inflamável? Perguntas frequentes | Nuxem',
  description: 'Óleo BPF é inflamável? Veja respostas sobre ponto de fulgor, tipos, aquecimento, armazenamento e poder calorífico do óleo combustível industrial.',
  caminho: PILAR.slug + '/faq',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (PILAR.secoes.find(s => s.ehFaq)?.perguntas || []).map(q => ({
      '@type': 'Question',
      name: q.p,
      acceptedAnswer: { '@type': 'Answer', text: q.r },
    })),
  },
  conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>Perguntas Frequentes sobre Óleo BPF</h1>
  <p class="resumo">Respostas técnicas para as dúvidas mais comentes sobre óleo combustível industrial.</p>
</div></div>
<div class="container"><div class="conteudo">
  ${PILAR.secoes.filter(s => s.ehFaq)[0]?.perguntas.map(q => `<h2>${q.p}</h2><p>${q.r}</p>`).join('') || ''}
  <p><a class="btn btn-laranja" href="/${PILAR.slug}/">← Voltar ao guia completo</a></p>
</div></div>`}));

// SOLUÇÕES (índice)
salvar('solucoes', layout({
  title: 'Soluções por Segmento: Caldeiras, Asfalto, Fundições | Nuxem',
  description: 'Combustível industrial para usinas de asfalto, caldeiras, fundições, fornos e secadores em SP, MG e PR. Veja a solução para a sua operação.',
  caminho: 'solucoes',
  conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>Soluções por segmento</h1>
  <p class="resumo">Fornecimento pensado para a realidade de cada operação térmica.</p>
</div></div>
<section><div class="container">
  <p class="secao-sub">Cada operação térmica tem exigências próprias de especificação, consumo e programação. Escolha o seu segmento para ver os dados a informar na cotação, os produtos indicados e os artigos técnicos relacionados. A Nuxem atende São Paulo, Minas Gerais e Paraná com frota própria e atendimento 24 horas; confira as <a href="/cobertura/">regiões atendidas</a>.</p>
  <div class="grid grid-2x2">
    ${SOLUCOES.map((s, i) => `<div class="card card-foto"><img src="/imagens/${s.imagem}" alt="${s.imagemAlt}" ${i === 0 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'}><h2>${s.nome}</h2><p>${s.resumo}</p><a class="saiba" href="/solucoes/${s.slug}/">Saiba mais →</a></div>`).join('\n    ')}
  </div>
</div></section>`,
}));

// SOLUÇÕES (páginas individuais)
for (const s of SOLUCOES) {
  const rel = PRODUTOS.filter(p => s.produtosRelacionados.includes(p.slug));
  salvar(join('solucoes', s.slug), layout({
    title: s.title, description: s.description, caminho: `solucoes/${s.slug}`,
    crumbNome: s.nome,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `Fornecimento de combustível industrial para ${s.nome.toLowerCase()}`,
      description: s.description,
      serviceType: 'Fornecimento de óleo combustível industrial',
      provider: { '@id': `${EMPRESA.dominio}/#organizacao`, '@type': 'LocalBusiness', name: 'Nuxem', url: `${EMPRESA.dominio}/` },
      areaServed: COBERTURA.map(e => ({ '@type': 'State', name: e.nome })),
      url: `${EMPRESA.dominio}/solucoes/${s.slug}/`,
    },
    jsonLdExtra: s.faq?.length ? [{
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: s.faq.map(q => ({ '@type': 'Question', name: q.p, acceptedAnswer: { '@type': 'Answer', text: q.r } })),
    }] : [],
    conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>${s.title.split('|')[0].trim()}</h1>
  <p class="resumo">${s.resumo}</p>
</div></div>
<div class="container"><div class="conteudo">
  <img class="foto-pagina" src="/imagens/${s.imagem}" alt="${s.imagemAlt}">
  ${s.corpo.map(par => `<p>${par}</p>`).join('\n  ')}
  ${(s.secoes || []).map(sec => `<h2>${sec.titulo}</h2>\n  ${sec.paragrafos.map(par => `<p>${par}</p>`).join('\n  ')}`).join('\n  ')}
  <h2>Produtos indicados</h2>
  <ul>
    ${rel.map(p => `<li><a href="/produtos/${p.slug}/">${p.nome}</a> — ${p.resumo}</li>`).join('\n    ')}
  </ul>
  <h2>Conteúdo técnico relacionado</h2>
  <ul>
    ${s.artigosRelacionados.map(a => `<li><a href="/blog/${a}/">${a.replace(/-/g, ' ')}</a></li>`).join('\n    ')}
  </ul>
  ${s.faq?.length ? `<h2>Perguntas frequentes</h2>\n  ${s.faq.map(q => `<h3>${q.p}</h3><p>${q.r}</p>`).join('\n  ')}` : ''}
  <h2>Atendimento por região</h2>
  <p>Atendemos ${COBERTURA.map(e => `<a href="/cobertura/${e.slug}/">${e.nome}</a>`).join(', ')}. Veja as condições de cada estado e outras dúvidas no <a href="/guia-oleo-bpf/faq/">FAQ sobre óleo BPF</a>.</p>
  <p><a class="btn btn-laranja" href="${ZAP}">Solicitar cotação para ${s.nome.toLowerCase()}</a></p>
</div></div>`,
  }));
}

// BLOG
// Gera título legível a partir do slug p/ posts antigos sem metadados (herança Wix)
function tituloDoSlug(slug) {
  const siglas = new Set(['bpf', 'a1', 'a2', 'b1', 'bte', 'ocbv', 'anp', 'sp', 'api', 'cnp', 'cst']);
  const lig = new Set(['de', 'para', 'em', 'e', 'com', 'na', 'no', 'da', 'do', 'por', 'o', 'a', 'os', 'as', 'um', 'uma', 'ao', 'aos']);
  return slug.split('-').map((w, i) => {
    if (siglas.has(w)) return w.toUpperCase();
    if (lig.has(w)) return w;
    if (w === 'oleo') return 'Óleo';
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
}
const posts = [];
const arquivosBlog = existsSync(dirBlog) ? readdirSync(dirBlog).filter(f => f.endsWith('.md')) : [];
for (const f of arquivosBlog) {
  const { meta, corpo } = lerFrontmatter(readFileSync(join(dirBlog, f), 'utf8'));
  // remove o cabeçalho repetido do Wix (título + autor + data + tempo de leitura)
  let corpoLimpo = corpo
    .replace(/^[\s\S]*?min de leitura\s*\n/, '')
    .trim();
  posts.push({
    slug: f.replace(/\.md$/, ''),
    slugOriginal: meta.slugOriginal || '',
    title: meta.title, description: meta.description, date: meta.date, updated: meta.updated, category: meta.category,
    studioArticleId: meta.studioArticleId, studioContentHash: meta.studioContentHash,
    language: ['pt','en','es'].includes(meta.language) ? meta.language : 'pt',
    html: mdParaHtml(corpoLimpo),
  });
}
posts.sort((a, b) => (a.date < b.date ? 1 : -1));

// Página informativa central de xisto, com diretório dos artigos existentes.
const artigosXisto = posts.filter(p => (p.slug.includes('xisto') || SETORES_BPF_XISTO.includes(p.slug)) && p.language === 'pt');
salvar(GUIA_XISTO.slug, layout({
  title: GUIA_XISTO.title, description: GUIA_XISTO.description, caminho: GUIA_XISTO.slug,
  jsonLd: {
    '@context': 'https://schema.org', '@type': 'Article',
    headline: GUIA_XISTO.h1, description: GUIA_XISTO.description,
    datePublished: '2026-10-19', dateModified: '2026-10-19', inLanguage: 'pt-BR',
    author: { '@type': 'LocalBusiness', '@id': ID_ORGANIZACAO, name: EMPRESA.nome, url: `${EMPRESA.dominio}/` },
    publisher: { '@type': 'LocalBusiness', '@id': ID_ORGANIZACAO, name: EMPRESA.nome, logo: ORGANIZACAO.logo },
    image: `${EMPRESA.dominio}/imagens/hero-usina-asfalto.webp`,
    mainEntityOfPage: `${EMPRESA.dominio}/${GUIA_XISTO.slug}/`,
  },
  conteudo: `<div class="pagina-topo"><div class="container">
    <h1>${GUIA_XISTO.h1}</h1><p class="resumo">${GUIA_XISTO.resumo}</p>
    <p>Para comprar na Nuxem: consumo a partir de 200 mil litros por mês, planejamento mensal e disponibilidade sob consulta.</p>
    <div class="botoes"><a class="btn btn-laranja" href="/produtos/oleo-de-xisto/">Consultar fornecimento de óleo de xisto</a></div>
  </div></div><div class="container"><div class="conteudo">
    <p class="post-meta">Publicado em 19 de outubro de 2026 — Equipe Nuxem</p>
    ${conteudoGuiaXisto()}
    <h2 id="artigos-xisto">Artigos para aprofundar a avaliação do óleo de xisto</h2>
    <p>Escolha o assunto relacionado à sua aplicação ou etapa de compra. Os artigos detalham os critérios apresentados neste guia.</p>
    <ul>${artigosXisto.map(p => `<li><a href="/blog/${p.slug}/">${p.title}</a></li>`).join('')}</ul>
  </div></div>`,
}));

const titulosPorSlug = Object.fromEntries(posts.map(p => [p.slug, p.title]));

function listagemBlog(todos) {
  const grupos = CATEGORIAS_BLOG.map(c => ({ ...c, posts: todos.filter(p => (p.category || 'operacao') === c.slug) })).filter(c => c.posts.length);
  return `<div class="pagina-topo"><div class="container">
  <h1>Blog Nuxem</h1>
  <p class="resumo">Guias sobre óleo BPF, óleo de xisto e combustíveis industriais. Encontre orientações para comprar, operar e planejar o abastecimento.</p>
</div></div>
<section><div class="container lista-posts">
  <div class="blog-search" hidden><label for="buscar-artigos">O que você precisa saber?</label><input id="buscar-artigos" type="search" placeholder="Busque por produto, aplicação ou dúvida…"><p id="busca-status" role="status"></p></div>
  <aside class="leituras" aria-label="Assuntos do blog"><h2>Encontre artigos por assunto</h2><ul>
    ${grupos.map(c => `<li><a href="#${c.slug}">${c.titulo} (${c.posts.length})</a></li>`).join('')}
  </ul></aside>
  ${leituras('blog')}
  <p>Comece pelos guias: <a href="/guia-oleo-bpf/">óleo BPF: significado e aplicações</a> ou <a href="/guia-oleo-de-xisto/">óleo de xisto: o que é e para que serve</a>.</p>
  ${grupos.map(c => `<div class="grupo-blog" id="${c.slug}"><h2>${c.titulo}</h2>${c.posts.map(p => `<div class="card"><h3><a href="/blog/${p.slug}/">${p.title}</a></h3><p class="post-meta">${p.updated ? 'Atualizado em ' + dataBr(p.updated) : p.dataExibicao || dataBr(p.date)}</p><p>${p.description}</p></div>`).join('')}</div>`).join('')}
</div></section>`;
}

salvar('blog', layout({
  title: 'Blog Nuxem | Óleo BPF, Xisto e Combustíveis Industriais',
  description: 'Guias de compra, operação e aplicações de óleo BPF e óleo de xisto. Compare combustíveis e planeje o abastecimento em SP, MG e PR.',
  caminho: 'blog',
  conteudo: listagemBlog(posts),
}));

function relacionados(post, todos, n = 3) {
  const ignorar = new Set(['oleo', 'para', 'como', 'entre', 'industrial', 'industriais']);
  const palavras = t => new Set(t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !ignorar.has(w)));
  const base = palavras(post.title);
  return todos
    .filter(o => o.slug !== post.slug && o.language === post.language && !post.html.includes(`href="/blog/${o.slug}/"`))
    .map(o => ({ o, pontos: [...palavras(o.title)].filter(w => base.has(w)).length }))
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, n)
    .map(r => r.o);
}

for (const p of posts) {
  const capa = existsSync(join(raiz, 'src', 'imagens', 'blog', `${p.slug}.webp`)) ? `/imagens/blog/${p.slug}.webp` : null;
  const rel = relacionados(p, posts);
  salvar(join('blog', p.slug), layout({
    title: tituloBlog(p.title), crumbNome: p.title, description: p.description, caminho: `blog/${p.slug}`,
    studioArticleId: p.studioArticleId, studioContentHash: p.studioContentHash, language: p.language,
    ogImage: capa,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: p.title,
      description: p.description,
      datePublished: p.date,
      ...(p.updated ? { dateModified: p.updated } : {}),
      inLanguage: p.language === 'pt' ? 'pt-BR' : p.language,
      // Sem capa própria, usa a mesma imagem que a página já declara em og:image.
      image: `${EMPRESA.dominio}${capa || '/imagens/hero-usina-asfalto.webp'}`,
      author: { '@type': 'LocalBusiness', '@id': ID_ORGANIZACAO, name: 'Nuxem', url: `${EMPRESA.dominio}/` },
      publisher: { '@type': 'LocalBusiness', '@id': ID_ORGANIZACAO, name: 'Nuxem', logo: ORGANIZACAO.logo },
      mainEntityOfPage: `${EMPRESA.dominio}/blog/${p.slug}/`,
    },
    conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>${p.title}</h1>
</div></div>
<div class="container"><div class="conteudo">
  <p class="post-meta">Publicado em ${dataBr(p.date)} — Equipe Nuxem</p>
${p.updated ? `<p class="post-meta">Atualizado em ${dataBr(p.updated)}</p>` : ''}
  ${capa ? `<img class="foto-pagina" src="${capa}" alt="${p.title}">` : ''}
  ${p.html}
  ${(p.slug.includes('xisto') || SETORES_BPF_XISTO.includes(p.slug)) && p.language === 'pt' ? '<aside class="leituras" aria-label="Guia de óleo de xisto"><h2>Entenda o combustível antes de aprofundar a aplicação</h2><p>Consulte o <a href="/guia-oleo-de-xisto/">guia de óleo de xisto: o que é, para que serve e aplicações</a>. Para comprar, veja as <a href="/produtos/oleo-de-xisto/">condições de fornecimento de óleo de xisto OTE</a>.</p></aside>' : ''}
  <h2>Leia também</h2>
  <ul>
    ${rel.map(r => `<li><a href="/blog/${r.slug}/">${r.title}</a></li>`).join('\n    ')}
  </ul>
  <p style="margin-top:32px"><a class="btn btn-laranja" href="${ZAP}">Falar com a Nuxem no WhatsApp</a></p>
</div></div>`,
  }));
}

// corrige links de artigos relacionados nas soluções (títulos legíveis)
for (const s of SOLUCOES) {
  const caminho = join(dist, 'solucoes', s.slug, 'index.html');
  let html = readFileSync(caminho, 'utf8');
  for (const a of s.artigosRelacionados) {
    if (titulosPorSlug[a]) html = html.replace(`>${a.replace(/-/g, ' ')}<`, `>${titulosPorSlug[a]}<`);
  }
  writeFileSync(caminho, html, 'utf8');
}

// CONTATO — com schema Organization (NAP completo)
salvar('contato', layout({
  title: CONTATO.title, description: CONTATO.description, caminho: 'contato',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    '@id': `${EMPRESA.dominio}/contato/#webpage`,
    url: `${EMPRESA.dominio}/contato/`,
    name: 'Fale com a Nuxem',
    inLanguage: 'pt-BR',
    isPartOf: { '@id': ID_SITE },
    about: REF_ORGANIZACAO,
    mainEntity: REF_ORGANIZACAO,
  },
  jsonLdExtra: [ORGANIZACAO],
  conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>Fale com a Nuxem</h1>
  <p class="resumo">Cotação de óleo combustível em SP, MG e PR. Informe produto, cidade e consumo para consultar disponibilidade e programar o fornecimento.</p>
</div></div>
<div class="container"><div class="conteudo">
  <h2>Prepare sua solicitação de cotação</h2>
  <p id="cotacao-ajuda">Os campos com * são obrigatórios. Ao continuar, o WhatsApp abrirá com os dados preenchidos. Revise a mensagem e toque em enviar para falar com a Nuxem. O formulário não envia um pedido automaticamente.</p>
  <form class="quote-form" onsubmit="enviarZap(event)" aria-describedby="cotacao-ajuda">
    <div><label>Produto*<select required name="produto"><option value="">Selecione o produto</option>${PRODUTOS.map(p => `<option data-product-slug="${p.slug}">${p.nome}</option>`).join('')}<option>Preciso de orientação</option></select></label></div>
    <div><label>Cidade de entrega*<input required name="cidade" autocomplete="address-level2" maxlength="100"></label></div>
    <div><label>Estado de entrega*<select required name="uf" autocomplete="address-level1"><option value="">Selecione o estado</option><option>São Paulo</option><option>Minas Gerais</option><option>Paraná</option><option>Outro estado — consultar atendimento</option></select></label></div>
    <div><label>Consumo mensal estimado (opcional)<input name="consumo" placeholder="Ex.: 30.000 L/mês ou ainda não sei" maxlength="100"></label></div>
    <div><label>Volume por entrega (opcional)<input name="volume" placeholder="Ex.: 5.000 L — informe a unidade" maxlength="100"></label></div>
    <div><label>Aplicação (opcional)<select name="segmento"><option value="">Selecione ou informe na mensagem</option><option>Usina de asfalto</option><option>Caldeira</option><option>Fundição</option><option>Forno industrial</option><option>Outro</option></select></label></div>
    <div><label>Nome*<input required name="nome" autocomplete="name" maxlength="100"></label></div>
    <div><label>Empresa*<input required name="empresa" autocomplete="organization" maxlength="150"></label></div>
    <div><label>Telefone/WhatsApp (opcional)<input type="tel" name="fone" autocomplete="tel" maxlength="30"></label></div>
    <div><label>Tipo de demanda (opcional)<select name="demanda"><option value="">Selecione a demanda</option><option>Cotação pontual</option><option>Fornecimento recorrente</option><option>Preciso de orientação</option></select></label></div>
    <div class="quote-wide"><label>Mensagem (opcional)<textarea name="msg" maxlength="2000" placeholder="Informe combustível atual, equipamento e data desejada, se souber."></textarea></label></div>
    <div class="quote-conditions quote-wide"><strong>Condições de fornecimento</strong><p><a href="/produtos/oleo-bpf/">Óleo BPF</a>: a partir de 5.000 litros por entrega, sob demanda e com planejamento mensal. Até 200 km de Salto/SP, entrega no mesmo dia ou em até 1 dia útil, mediante confirmação da programação.</p><p><a href="/produtos/oleo-de-xisto/">Óleo de xisto OTE</a>: consumo a partir de 200 mil litros por mês, planejamento mensal obrigatório e disponibilidade sob consulta. Os prazos do BPF não se aplicam automaticamente ao xisto.</p><p>Outros produtos e localidades: consulte volume, disponibilidade e prazo com a equipe.</p></div>
    <button class="btn btn-laranja" type="submit">Continuar cotação no WhatsApp</button>
    <p class="quote-wide quote-help">Prefere outro canal? <a href="mailto:${EMPRESA.email}">Envie sua solicitação por e-mail</a> ou <a href="${EMPRESA.telefoneLink}">fale por telefone</a>. Nenhuma compra é confirmada nesta etapa.</p>
  </form>
  <script>
  function enviarZap(e) {
    e.preventDefault();
    const f = e.target;
    if (!f.reportValidity()) return;
    const valor = name => f.elements.namedItem(name).value.trim();
    const linhas = ['Olá! Gostaria de solicitar uma cotação à Nuxem.'];
    for (const [campo, rotulo] of [['produto','Produto'],['cidade','Cidade'],['uf','Estado'],['consumo','Consumo mensal'],['volume','Volume por entrega'],['segmento','Aplicação'],['nome','Nome'],['empresa','Empresa'],['fone','Contato'],['demanda','Demanda'],['msg','Mensagem']]) {
      if (valor(campo)) linhas.push(rotulo + ': ' + valor(campo));
    }
    window.open('https://wa.me/${EMPRESA.whatsappPrincipal}?text=' + encodeURIComponent(linhas.join('\\n')), '_blank', 'noopener,noreferrer');
  }
  </script>
  <div class="contato-direto">
    <h2>Contato direto</h2>
    <p><strong>WhatsApp:</strong> <a href="${ZAP}">(11) 91501-1527</a></p>
    <p><strong>Telefone:</strong> <a href="${EMPRESA.telefoneLink}">${EMPRESA.telefone}</a></p>
    <p><strong>E-mail:</strong> <a href="mailto:${EMPRESA.email}">${EMPRESA.email}</a></p>
    <p><strong>Endereço:</strong> ${EMPRESA.endereco} · <a href="${EMPRESA.mapaGoogle}" target="_blank" rel="noopener">Ver no Google Maps</a></p>
    <p><strong>CNPJ:</strong> ${EMPRESA.cnpj}</p>
</div></div></div>`}));

// COBERTURA — página com os estados atendidos (SEO local MG/PR)
salvar('cobertura', layout({
  title: 'Regiões Atendidas | Óleo BPF em SP, MG e PR | Nuxem',
  description: 'Óleo BPF e combustíveis industriais com frota própria em São Paulo, Minas Gerais e Paraná: Belo Horizonte, Curitiba, Uberlândia e mais.',
  caminho: 'cobertura',
  jsonLd: ORGANIZACAO,
  conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>Regiões atendidas pela Nuxem</h1>
  <p class="resumo">Entrega de óleo BPF e combustíveis industriais com frota própria e atendimento 24h em São Paulo, Minas Gerais e Paraná.</p>
</div></div>
<section><div class="container">
  <div class="grid grid-3">
    ${COBERTURA.map(e => `
    <div class="card">
      <h2>${e.nome} (${e.uf})</h2>
      <p>${e.chamada}</p>
      <p><strong>Cidades:</strong> ${e.cidades}</p>
      <p style="margin-top:12px"><a class="saiba" href="/cobertura/${e.slug}/">Óleo BPF e xisto em ${e.nome} →</a></p>
      <p style="margin-top:12px"><a class="btn btn-laranja" href="${ZAP}">Cotação para ${e.nome}</a></p>
    </div>`).join('\n    ')}
  </div>
</div></section>
<section class="alt"><div class="container">
  <h2 class="secao">Atendemos onde sua operação precisa</h2>
  <p class="secao-sub">Frota própria, produção sob demanda e padrão constante de qualidade — do interior de SP ao polo metalúrgico de MG e às caldeiras do PR.</p>
  <p><a class="btn" href="${ZAP}">Falar com a Nuxem agora</a></p>
</div></section>`}));

// PÁGINAS REGIONAIS — uma por estado atendido (SEO local para SP, MG e PR)
for (const e of COBERTURA) {
  const urlPagina = `${EMPRESA.dominio}/cobertura/${e.slug}/`;
  const outras = COBERTURA.filter(o => o.slug !== e.slug);
  for (const a of e.artigos) if (!existsSync(join(dirBlog, a + '.md'))) throw new Error(`Artigo regional ausente: ${a}`);
  salvar(join('cobertura', e.slug), layout({
    title: e.title, description: e.description, caminho: `cobertura/${e.slug}`, crumbNome: e.nome,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: `Fornecimento de óleo BPF e óleo de xisto em ${e.nome}`,
      description: e.description,
      serviceType: 'Fornecimento de óleo combustível industrial',
      provider: { '@id': `${EMPRESA.dominio}/#organizacao`, '@type': 'LocalBusiness', name: 'Nuxem', url: `${EMPRESA.dominio}/` },
      areaServed: { '@type': 'State', name: e.nome },
      url: urlPagina,
    },
    jsonLdExtra: [{
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: e.faq.map(q => ({ '@type': 'Question', name: q.p, acceptedAnswer: { '@type': 'Answer', text: q.r } })),
    }],
    conteudo: `
<div class="pagina-topo"><div class="container">
  <h1>${e.h1}</h1>
  <p class="resumo">${e.resumo}</p>
</div></div>
<div class="container"><div class="conteudo">
  ${e.paragrafos.map(par => `<p>${par}</p>`).join('\n  ')}
  <h2>Cidades e polos atendidos em ${e.nome}</h2>
  <p><strong>Cidades:</strong> ${e.cidades}.</p>
  <p>${e.polos}</p>
  <h2>Soluções por aplicação em ${e.nome}</h2>
  <ul>
    ${e.aplicacoes.map(slug => { const sol = SOLUCOES.find(x => x.slug === slug); return `<li><a href="/solucoes/${sol.slug}/">${sol.nome}</a> — ${sol.resumo}</li>`; }).join('\n    ')}
  </ul>
  <h2>Produtos disponíveis</h2>
  <ul>
    ${PRODUTOS.map(p => `<li><a href="/produtos/${p.slug}/">${p.nome}</a></li>`).join('\n    ')}
  </ul>
  <h2>Artigos sobre ${e.nome}</h2>
  <ul>
    ${e.artigos.map(a => `<li><a href="/blog/${a}/">${a}</a></li>`).join('\n    ')}
  </ul>
  <h2>Perguntas frequentes</h2>
  <div class="faq-regional">
  ${e.faq.map(q => `<h3>${q.p}</h3><p>${q.r}</p>`).join('\n  ')}
  </div>
  <p>Veja também: ${outras.map(o => `<a href="/cobertura/${o.slug}/">óleo BPF em ${o.nome}</a>`).join(' e ')}, e as <a href="/cobertura/">regiões atendidas</a>.</p>
  <p style="margin-top:32px"><a class="btn btn-laranja" href="${ZAP}">Solicitar cotação para ${e.nome}</a></p>
</div></div>`,
  }));
}

// Títulos legíveis nos links de artigos das páginas regionais (mesmo tratamento das soluções).
for (const e of COBERTURA) {
  const caminho = join(dist, 'cobertura', e.slug, 'index.html');
  let html = readFileSync(caminho, 'utf8');
  for (const a of e.artigos) {
    if (titulosPorSlug[a]) html = html.replace(`>${a}<`, `>${titulosPorSlug[a]}<`);
  }
  writeFileSync(caminho, html, 'utf8');
}

// ---------- redirecionamentos (links antigos do Wix → páginas novas) ----------
const mapaRedirects = new Map(redirecionamentosLegados);
for (const p of posts.filter(p => p.slugOriginal)) {
  mapaRedirects.set(`/post/${p.slugOriginal.replace(/\/$/, '')}/`, `/blog/${p.slug}/`);
}
const regras = [];
for (const [origem, destino] of mapaRedirects) {
  if (existsSync(join(dist, origem, 'index.html'))) continue;
  if (!existsSync(join(dist, destino, 'index.html'))) throw new Error(`Destino de redirecionamento ausente: ${destino}`);
  for (const variante of [origem, origem.slice(0, -1)]) {
    regras.push(`${encodeURI(variante)} ${destino} 301`);
  }
}
writeFileSync(join(dist, '_redirects'), [...new Set(regras)].join('\n') + '\n', 'utf8');

// Página de erro em português: a Netlify serve /404.html para endereços inexistentes.
// Fica fora do sitemap, sem canonical, sem dados estruturados e com noindex.
writeFileSync(join(dist, '404.html'), layout({
  title: 'Página não encontrada | Nuxem',
  description: 'O endereço acessado não existe ou mudou. Veja os produtos, as soluções por segmento ou fale com a Nuxem.',
  caminho: '404',
  conteudo: `
<section><div class="container"><div class="conteudo">
  <h1>Página não encontrada</h1>
  <p>O endereço acessado não existe ou mudou de lugar. Você pode continuar por um destes caminhos:</p>
  <ul>
    <li><a href="/produtos/">Produtos: óleo BPF, óleo de xisto e outros combustíveis industriais</a></li>
    <li><a href="/solucoes/">Soluções por segmento</a></li>
    <li><a href="/cobertura/">Regiões atendidas</a></li>
    <li><a href="/blog/">Blog</a></li>
    <li><a href="/contato/">Solicitar cotação</a></li>
  </ul>
  <p><a class="btn btn-laranja" href="/">Voltar para a página inicial</a></p>
</div></div></section>`,
})
  .replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex">')
  .replace(/<meta property="og:url"[^>]*>\n/, '')
  .replace(/<script type="application\/ld\+json">[^]*?<\/script>\n?/g, ''), 'utf8');

// ---------- sitemap e robots ----------
// lastmod só quando há uma data real de publicação ou atualização do conteúdo; nunca a data do build.
const DATAS_FIXAS = { [`/${GUIA_XISTO.slug}/`]: '2026-10-19' };
const dataIsoValida = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
function entradaSitemap(caminho) {
  const post = caminho.startsWith('/blog/') ? posts.find(x => `/blog/${x.slug}/` === caminho) : null;
  const data = DATAS_FIXAS[caminho] || (post && (dataIsoValida(post.updated) ? post.updated : dataIsoValida(post.date) ? post.date : ''));
  return `  <url><loc>${EMPRESA.dominio}${caminho}</loc>${data ? `<lastmod>${data}</lastmod>` : ''}</url>`;
}
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...new Set(paginas)].map(entradaSitemap).join('\n')}
</urlset>`;
writeFileSync(join(dist, 'sitemap.xml'), sitemap, 'utf8');

console.log(`Site gerado: ${paginas.length} páginas em dist/`);

// restaura blog existente se não foi regenerado
// mescla blog backup com o recém-gerado: só entra o que não foi regenerado
if (blogBackup && existsSync(blogBackup)) {
  for (const entry of readdirSync(blogBackup)) {
    const src = join(blogBackup, entry);
    const dst = join(blogDir, entry);
    if (!existsSync(dst)) cpSync(src, dst, { recursive: true });
  }
  rmSync(blogBackup, { recursive: true });
  // re-escaneia dist/blog/ para incluir posts restaurados na listagem
  const todosSlugs = readdirSync(blogDir).filter(e => statSync(join(blogDir, e)).isDirectory());
  for (const slug of todosSlugs) {
    const idx = join(blogDir, slug, 'index.html');
    if (existsSync(idx) && !posts.find(p => p.slug === slug)) {
      let html = readFileSync(idx, 'utf8');
      // Atualiza também o snippet conhecido dos posts antigos: um loader estático
      // continuaria enviando dados de prévias mesmo com a proteção nas páginas novas.
      let mudouGtag = false;
      if (EMPRESA.gaId && !html.includes(analyticsMarkup)) {
        html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, script => {
          const nossoAnalytics = script.includes(EMPRESA.gaId)
            && (script.includes('googletagmanager.com/gtag/js') || /gtag\s*\(\s*['"]config/.test(script));
          return nossoAnalytics ? '' : script;
        });
        html = html.replace('</head>', `${analyticsMarkup}\n</head>`);
        mudouGtag = true;
      }
      if (!html.includes('src="/interface.js"')) {
        html = html.replace('</head>', '<script src="/interface.js" defer></script>\n</head>');
        mudouGtag = true;
      }
      if (!html.includes('class="consent-banner"')) {
        html = html.replace('</body>', `${consentBannerMarkup}\n</body>`);
        mudouGtag = true;
      }
      // migra refs .jpg -> .webp nos posts restaurados (quando o webp existe)
      const htmlAntes = html;
      html = html.replace(/(["'])([^"']*?)([a-z0-9-]+)\.jpg\1/g, (m, q, pre, nome) => {
        const webp = join(raiz, 'src', 'imagens', `${nome}.webp`);
        const webpBlog = join(raiz, 'src', 'imagens', 'blog', `${nome}.webp`);
        return (existsSync(webp) || existsSync(webpBlog)) ? `${q}${pre}${nome}.webp${q}` : m;
      });
      const mudouWebp = html !== htmlAntes;
      const tm = html.match(/<h1>([^<]+)<\/h1>/);
      const jd = html.match(/"datePublished":"([^"]+)"/);
      const dm = html.match(/Publicado em (\d+) de (\w+) de (\d+)/);
      const mm = html.match(/<meta name="description" content="([^"]+)"/);
      // posts antigos (herança Wix) podem ter title/H1 vazios — deriva título do slug
      // ou da meta description (que começa com o título real, ex: "Óleo B1: ... Aotimização")
      let titulo = (tm && tm[1].trim()) ? tm[1].trim() : '';
      const tituloSlug = tituloDoSlug(slug);
      let tituloDesc = '';
      if (mm && mm[1].trim().startsWith('Óleo')) {
        const corte = mm[1].match(/[a-zà-ú][A-ZÀ-Ú]/);
        if (corte && corte.index < 90) tituloDesc = mm[1].slice(0, corte.index + 1).trim();
      }
      const novo = tituloDesc || titulo || tituloSlug;
      const titleAtual = html.match(/<title>([^<]*)<\/title>/);
      const esperado = tituloBlog(novo);
      const mudouTitulo = novo !== titulo || !titleAtual || titleAtual[1].trim() !== esperado;
      if (mudouTitulo) {
        titulo = novo;
        html = html
          .replace(/<title>[^<]*<\/title>/, `<title>${tituloBlog(titulo)}</title>`)
          .replace(/<h1>[^<]*<\/h1>/, `<h1>${titulo}</h1>`)
          .replace(/"headline":"[^"]*"/, `"headline":"${titulo}"`);
      }
      if (mudouTitulo || mudouWebp || mudouGtag) writeFileSync(idx, html, 'utf8');
      // converte data pt-BR para ISO para ordenação correta
      const meses = { janeiro:'01',fevereiro:'02',março:'03',abril:'04',maio:'05',junho:'06',julho:'07',agosto:'08',setembro:'09',outubro:'10',novembro:'11',dezembro:'12' };
      let dataIso = jd ? jd[1] : '';
      if (!dataIso && dm) dataIso = `${dm[3]}-${meses[dm[2]]||'00'}-${dm[1].padStart(2,'0')}`;
      posts.push({
        slug,
        slugOriginal: '',
        title: titulo,
        description: mm ? mm[1] : '',
        date: dataIso,
        dataExibicao: dm ? `${dm[1]} de ${dm[2]} de ${dm[3]}` : (jd ? dataBr(jd[1]) : ''),
      });
    }
  }
  posts.sort((a, b) => (a.date < b.date ? 1 : -1));
  // regera a listagem do blog com todos os posts
  writeFileSync(join(blogDir, 'index.html'), layout({ title: 'Blog Nuxem | Óleo BPF, Xisto e Combustíveis Industriais', description: 'Guias de compra, operação e aplicações de óleo BPF e óleo de xisto. Compare combustíveis e planeje o abastecimento em SP, MG e PR.', caminho: 'blog', conteudo: listagemBlog(posts) }), 'utf8');
  // atualiza sitemap com blog posts
  // Uma URL por página. Não usar a data do build como atualização de conteúdo.
  const paginasUnicas = [...new Set([...paginas, ...posts.map(p => `/blog/${p.slug}/`)])];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paginasUnicas.map(entradaSitemap).join('\n')}
</urlset>`;
  writeFileSync(join(dist, 'sitemap.xml'), sitemap, 'utf8');
  console.log(`  + ${todosSlugs.length - arquivosBlog.length} posts restaurados do backup`);
}

// Links internos apontam ao conteúdo final, inclusive nos HTMLs legados preservados.
function atualizarLinksLegados(diretorio) {
  for (const entry of readdirSync(diretorio, { withFileTypes: true })) {
    const arquivo = join(diretorio, entry.name);
    if (entry.isDirectory()) atualizarLinksLegados(arquivo);
    else if (entry.name.endsWith('.html')) {
      const html = readFileSync(arquivo, 'utf8');
      const atualizado = html.replace(/href="(\/(?:blog|post)\/[^"?#]+)"/g, (match, url) => {
        if (existsSync(join(dist, url, 'index.html'))) return match;
        return `href="${destinoLegado(url)}"`;
      });
      if (atualizado !== html) writeFileSync(arquivo, atualizado, 'utf8');
    }
  }
}
atualizarLinksLegados(dist);

// ---------- llms.txt, robots e IndexNow ----------
// robots.txt: libera tudo e nomeia os robôs de busca e de IA, para não haver dúvida de que podem ler o site.
const ROBOS = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot'];
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\n${ROBOS.map(r => `User-agent: ${r}`).join('\n')}\nAllow: /\n\nSitemap: ${EMPRESA.dominio}/sitemap.xml\n`, 'utf8');

// llms.txt: resumo do site em Markdown para assistentes de IA. Só repete o que as páginas já publicam.
const umaLinha = t => String(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const itemLlms = (caminho, nome, descricao) => `- [${umaLinha(nome)}](${EMPRESA.dominio}${caminho})${descricao ? `: ${umaLinha(descricao)}` : ''}`;
const postsLlms = posts.filter(p => existsSync(join(dist, 'blog', p.slug, 'index.html'))).sort((a, b) => a.slug.localeCompare(b.slug));
const llms = `# ${EMPRESA.nome}

> ${umaLinha(HOME.description)}

Nuxem Comércio e Transporte de Óleos LTDA (CNPJ ${EMPRESA.cnpj}) fornece óleo combustível industrial para ${EMPRESA.regiao}. Base: ${EMPRESA.endereco}. Pedidos de óleo BPF a partir de 5.000 litros por entrega; preço, prazo e disponibilidade são confirmados na cotação.

Contato para cotação: WhatsApp +${EMPRESA.whatsappPrincipal}, telefone ${EMPRESA.telefone}, e-mail ${EMPRESA.email}, ${EMPRESA.dominio}/contato/

## Produtos

${PRODUTOS.map(p => itemLlms(`/produtos/${p.slug}/`, p.nome, p.description)).join('\n')}

## Aplicações

${SOLUCOES.map(s => itemLlms(`/solucoes/${s.slug}/`, s.nome, s.description)).join('\n')}

## Regiões atendidas

${COBERTURA.map(e => itemLlms(`/cobertura/${e.slug}/`, e.nome, e.description)).join('\n')}

## Guias técnicos

${itemLlms(`/${PILAR.slug}/`, PILAR.h1, PILAR.description)}
${itemLlms(`/${GUIA_XISTO.slug}/`, 'Guia do óleo de xisto', GUIA_XISTO.description)}
${itemLlms('/guia-oleo-bpf/faq/', 'Perguntas frequentes sobre óleo BPF', '')}

## Artigos

${postsLlms.map(p => itemLlms(`/blog/${p.slug}/`, p.title || p.titulo || p.slug, p.description || '')).join('\n')}
`;
writeFileSync(join(dist, 'llms.txt'), llms, 'utf8');

// IndexNow: arquivo da chave e impressão digital de cada página. O plugin em netlify/plugins/indexnow
// compara com a versão publicada e avisa o Bing apenas das URLs que mudaram.
writeFileSync(join(dist, `${EMPRESA.indexNowKey}.txt`), EMPRESA.indexNowKey, 'utf8');
const urlsFinais = [...readFileSync(join(dist, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const digitais = {};
for (const url of urlsFinais) {
  const arquivo = join(dist, url.slice(EMPRESA.dominio.length), 'index.html');
  if (!existsSync(arquivo)) continue;
  const html = readFileSync(arquivo, 'utf8');
  const partes = [html.match(/<title>[^]*?<\/title>/)?.[0], html.match(/<meta name="description"[^>]*>/)?.[0], html.match(/<main[^]*?<\/main>/)?.[0] ?? html];
  digitais[url] = createHash('sha256').update(partes.join('\n')).digest('hex').slice(0, 16);
}
writeFileSync(join(dist, 'indexnow-manifest.json'), JSON.stringify(digitais), 'utf8');
