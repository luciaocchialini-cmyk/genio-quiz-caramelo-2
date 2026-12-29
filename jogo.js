/* Motor do Caramelo Quiz. As perguntas ficam em perguntas.js. */
{
const $ = id => document.getElementById(id);
const TOTAL = PERGUNTAS.length;

/* ---------- Idioma ----------
   T`texto` devolve a versão em inglês (ingles.js) quando o jogo está em inglês. */
const ingles = () => mem.idioma === 'en';
const T = (s, ...v) => { const k = s.join('{}'); let n = 0; return (ingles() && EN.textos[k] || k).replace(/\{\}/g, () => v[n++]); };
const TELAS = ['menu', 'modos', 'como', 'creditos', 'jogo', 'fimjogo'];
// texto comum ou, se começar com #, um desenho
const poe = (e, t) => { if (t[0] === '#') { e.innerHTML = desenho(t.slice(1)); e.classList.add('comdes'); } else e.textContent = t; };
const artes = t => t.split(' ').map(desenho).join('');
const NOMES = { get classico() { return T`Clássico`; }, get tranquilo() { return T`Tranquilo`; } };

/* ---------- Progresso salvo ---------- */
let mem = { rec: { classico: 0, tranquilo: 0 }, tent: { classico: 0, tranquilo: 0 }, som: true, run: null };
try { Object.assign(mem, JSON.parse(localStorage.getItem(EDICAO.id)) || {}); } catch {}
if (mem.v !== 1) { mem.v = 1; mem.run = null; } // aumente quando trocar as perguntas
if (!mem.idioma) mem.idioma = /^pt/i.test(navigator.language || 'pt') ? 'pt' : 'en'; // primeira visita: idioma do aparelho
const salva = () => { try { localStorage.setItem(EDICAO.id, JSON.stringify(mem)); } catch {} };

/* ---------- Som ---------- */
let ac;
function toca(notas, tipo = 'triangle') {
  if (!mem.som) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    let t = ac.currentTime;
    for (const [de, ate, d] of notas) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = tipo; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(ate, t + d);
      g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); t += d;
    }
  } catch {}
}
const somCerto = () => toca([[523, 523, .08], [784, 784, .16]]);
const somErro = () => toca([[420, 130, .13], [380, 110, .2]], 'sawtooth'); // latido
const somTec = () => toca([[660, 760, .06]]);

/* ---------- Telas ---------- */
let relogios = [];
const limpa = () => { relogios.forEach(r => { clearTimeout(r); clearInterval(r); }); relogios = []; };
const depois = (f, ms) => relogios.push(setTimeout(f, ms));
const cada = (f, ms) => relogios.push(setInterval(f, ms));

function tela(id) {
  limpa();
  TELAS.forEach(t => $(t).hidden = t !== id);
  scrollTo(0, 0);
  if (id === 'menu') {
    $('continuar').hidden = !mem.run;
    if (mem.run) $('continuar').textContent = T`Continuar na pergunta ${mem.run.i + 1} (${NOMES[mem.run.modo]})`;
  }
  if (id === 'modos') for (const [m, el] of [['classico', 'rc'], ['tranquilo', 'rt']])
    $(el).textContent = mem.tent[m] ? T`Recorde: ${mem.rec[m]} de ${TOTAL}. Tentativas: ${mem.tent[m]}.` : T`Ainda sem recorde.`;
}

/* ---------- Partida ---------- */
let preso = true, passo = 0; // preso: ignora toques entre uma pergunta e outra
let regra = null;             // regra especial da pergunta: devolve true se já cuidou do toque
const COM_CACHORRO = ['carinho', 'segura', 'arrasta', 'dica', 'atras'];
const palco = html => { $('palco').innerHTML = html; return $('palco'); };

function comeca(modo) {
  mem.tent[modo]++;
  mem.run = { modo, i: 0, vidas: 3 };
  salva(); mostra();
}

const OSSO = c => `<svg viewBox="0 0 32 32" aria-hidden="true"><g transform="rotate(-40 16 16)" fill="${c ? '#d98c3b' : '#fff'}" stroke="#1d1714" stroke-width="2.4" stroke-linejoin="round"><path d="M9 13h14a4 4 0 1 1 5 3 4 4 0 1 1-5 3H9a4 4 0 1 1-5-3 4 4 0 1 1 5-3z"/></g></svg>`;

function mostraVidas() {
  const r = mem.run;
  $('vidas').innerHTML = r.modo === 'classico' ? T`Clássico` : [1, 2, 3].map(n => OSSO(n <= r.vidas)).join('');
  $('vidas').setAttribute('aria-label', r.modo === 'classico' ? T`Modo clássico` : T`${r.vidas} vidas`);
}

function mostra() {
  tela('jogo');
  const r = mem.run, p = PERGUNTAS[r.i];
  passo = 0; preso = false; regra = null;
  palco(''); $('palco').dataset.verde = '';
  $('rs').hidden = false;
  const j = $('jogo'), d = $('dogq');
  j.classList.remove('escuro', 'chuva', 'espelhado'); d.classList.remove('saiu'); j.onpointerdown = j.onpointermove = null;
  d.onpointerdown = d.onpointerup = d.onpointercancel = null; d.onclick = carinho;
  $('num').textContent = r.i + 1;
  $('prog').style.width = r.i / TOTAL * 100 + '%';
  $('fala').textContent = '';
  $('jogo').classList.toggle('virado', p.tipo === 'virado');
  $('dogq').hidden = !COM_CACHORRO.includes(p.tipo);
  mostraVidas();

  // [[palavra]] no enunciado vira a resposta escondida
  $('q').replaceChildren(...p.q.split(/\[\[|\]\]/).map((s, k) => {
    if (k % 2 === 0) return document.createTextNode(s);
    const b = document.createElement('button');
    b.textContent = s; b.id = 'palavra'; b.onclick = () => certo(b);
    return b;
  }));

  $('rs').replaceChildren(...p.a.map((txt, k) => {
    const b = document.createElement('button');
    poe(b, txt);
    b.onclick = () => responde(k, b);
    return b;
  }));
  if (p.arte) { palco('<div class="arte"></div>').firstChild.innerHTML = artes(p.arte); }
  brinca(p, [...$('rs').children]);
}

/* As brincadeiras dos botões */
function brinca(p, bs) {
  const alvo = bs[p.c];
  if (p.tipo === 'foge') {
    const falas = [T`Ops!`, T`Quase!`, T`Lento!`, T`Tá bom, cansei.`];
    const caixa = $('rs');
    let f = 0;
    alvo.style.zIndex = 2;
    alvo.addEventListener('pointerdown', e => {
      if (f >= falas.length || preso) return;
      e.preventDefault();
      alvo.dataset.fugiu = '1';
      const { offsetWidth: w, offsetHeight: h, offsetLeft: x, offsetTop: y } = alvo;
      const lugares = [[0, caixa.clientHeight - h], [caixa.clientWidth - w, caixa.clientHeight - h], [0, 0], [x, y]];
      const [nx, ny] = lugares[f];
      alvo.style.transform = `translate(${nx - x}px,${ny - y}px)`;
      $('fala').textContent = falas[f++]; somTec();
    });
  }
  if (p.tipo === 'tamanhos') bs.forEach((b, k) => b.style.transform = `scale(${[.94, 1, .8, .9][k]})`);
  if (p.cores) bs.forEach((b, k) => { b.style.background = p.cores[k]; b.style.color = p.cores[k] === '#f5c927' ? '#000' : '#fff'; });
  if (p.tipo === 'espera') {
    let s = 5;
    $('fala').textContent = 'Faltam 5…';
    cada(() => { if (preso) return; if (--s > 0) $('fala').textContent = `Faltam ${s}…`; else certo(); }, 1000);
  }
  if (p.tipo === 'tempo') {
    let s = 8;
    $('fala').textContent = '8 segundos!';
    cada(() => { if (preso) return; if (--s > 0) $('fala').textContent = `${s}!`; else errado(null, 'Acabou o tempo! Até eu, que sou cachorro, respondi.'); }, 1000);
  }
  if (p.tipo === 'troca') cada(() => {
    if (preso) return;
    const c = [...$('rs').children];
    $('rs').append(c[0]); // cada botão anda uma casa
  }, 1300);
  if (p.tipo === 'encolhe') {
    let e = 1;
    cada(() => { if (preso) return; e = Math.max(.42, e - .06); alvo.style.transform = `scale(${e})`; }, 500);
  }

  /* --- tempo --- */
  if (p.tipo === 'hoje') {
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString(ingles() ? 'en-US' : 'pt-BR', { weekday: 'long' }); };
    [d(-1), d(0), d(1), 'Dia de maldade'].forEach((t, k) => bs[k].textContent = t[0].toUpperCase() + t.slice(1));
  }
  if (p.tipo === 'semaforo') {
    const fases = [['#d3222f', 1800], ['#f5c927', 900], ['#d3222f', 1500], ['#2f9e4f', 1300], ['#f5c927', 700]];
    const luz = palco('<div class="semaforo"><i></i><i></i><i></i></div>').querySelectorAll('i');
    let f = -1;
    const anda = () => {
      f = (f + 1) % fases.length;
      const cor = fases[f][0], n = ['#d3222f', '#f5c927', '#2f9e4f'].indexOf(cor);
      luz.forEach((l, k) => l.style.background = k === n ? cor : '#444');
      $('palco').dataset.verde = n === 2 ? '1' : '';
      depois(() => { if (!preso) anda(); }, fases[f][1]);
    };
    anda();
    regra = (k, b) => k === p.c && !$('palco').dataset.verde && (errado(b, p.z[0]), true);
  }
  if (p.tipo === 'cronometro') {
    const v = palco('<div class="visor">' + T`0,0` + '</div>').firstChild, t0 = performance.now();
    const seg = () => (performance.now() - t0) / 1000, txt = s => s.toFixed(1).replace('.', T`,`);
    cada(() => { if (!preso) v.textContent = seg() < 2.5 ? txt(seg()) : '?,?'; }, 100);
    regra = (k, b) => {
      if (k !== p.c) return false;
      const s = seg(); v.textContent = txt(s);
      if (Math.abs(s - 5) <= .7) certo(b);
      else errado(b, `Parou em ${txt(s)}. ${s < 5 ? 'Apressadinho!' : 'Dormiu no ponto!'}`);
      return true;
    };
  }
  if (p.tipo === 'var') {
    let analise = false;
    regra = (k, b) => {
      if (analise) { errado(b, 'Tocou durante a análise! O VAR anulou.'); return true; }
      if (k !== p.c) return false;
      analise = true; somTec();
      palco('<div class="visor var">VAR</div>');
      $('q').textContent = 'Lance em análise. NÃO toque em nada!';
      let s = 4; $('fala').textContent = 'Olhando a câmera 4…';
      cada(() => { if (preso) return; if (--s > 0) $('fala').textContent = `Olhando a câmera ${s}…`; else { $('q').textContent = 'Gol confirmado!'; certo(b); } }, 1000);
      return true;
    };
  }
  if (p.tipo === 'relogio') palco(`<svg class="relogio" viewBox="0 0 200 200" role="img" aria-label="Relógio no espelho: o ponteiro pequeno aponta para a esquerda e o grande para cima"><rect x="6" y="6" width="188" height="188" rx="8" fill="#dff1fa" stroke="#7c3a10" stroke-width="10"/><circle cx="100" cy="100" r="74" fill="#fff" stroke="#000" stroke-width="6"/>${[...Array(12)].map((_, i) => `<path d="M100 32v${i % 3 ? 8 : 15}" stroke="#000" stroke-width="5" transform="rotate(${i * 30} 100 100)"/>`).join('')}<path d="M100 100V46M100 100H62" stroke="#000" stroke-width="8" stroke-linecap="round"/></svg>`);

  /* --- tela --- */
  if (p.tipo === 'lanterna') {
    const j = $('jogo');
    j.classList.add('escuro');
    const luz = (x, y) => { j.style.setProperty('--x', x + 'px'); j.style.setProperty('--y', y + 'px'); };
    luz(innerWidth / 2, innerHeight * .4);
    let ini = null, moveu = false;
    j.onpointerdown = e => { ini = [e.clientX, e.clientY]; moveu = false; luz(...ini); };
    j.onpointermove = e => { luz(e.clientX, e.clientY); if (ini && Math.hypot(e.clientX - ini[0], e.clientY - ini[1]) > 12) moveu = true; };
    regra = () => { const m = moveu; moveu = false; return m; }; // arrastar a luz não conta como resposta
  }
  if (p.tipo === 'carrega') {
    const b = palco('<button class="carrega" aria-label="Barra em 99%"><i></i><span>99%</span></button>').firstChild;
    b.onclick = () => {
      if (preso) return;
      somTec();
      if (++passo < 3) $('fala').textContent = ['', 'Mexeu um pouquinho!', 'Mais um!'][passo];
      else { b.querySelector('span').textContent = '100%'; b.querySelector('i').style.width = '100%'; certo(); }
    };
  }

  /* --- cachorro --- */
  if (p.tipo === 'desfile') {
    $('rs').hidden = true;
    const c = palco('<div class="pista"></div>').firstChild;
    const saltos = [0, 700, 1000, 1900, 2150, 3000, 3250, 4000, 4300];
    for (let n = 0; n < p.total; n++) depois(() => {
      const i = new Image(); i.src = 'caramelo.png'; i.alt = '';
      i.style.animationDuration = 1.5 + n % 3 * .25 + 's';
      c.append(i); somTec();
    }, 500 + saltos[n]);
    depois(() => { $('rs').hidden = false; $('q').textContent = 'Quantos caramelos passaram?'; }, 2700 + saltos[p.total - 1]);
  }
  if (p.tipo === 'segura') {
    const d = $('dogq');
    let t;
    d.onpointerdown = e => {
      if (preso) return;
      e.preventDefault(); d.setPointerCapture(e.pointerId);
      $('fala').textContent = 'Hmmm… não solta…';
      t = setTimeout(() => certo(), 3000); relogios.push(t);
    };
    d.onpointerup = d.onpointercancel = () => { clearTimeout(t); if (!preso) $('fala').textContent = 'Ei, soltou! De novo.'; };
  }
  if (p.tipo === 'arrasta') {
    alvo.classList.add('arrasta');
    let ini, foi = false;
    alvo.onpointerdown = e => { if (preso) return; ini = [e.clientX, e.clientY]; foi = false; alvo.setPointerCapture(e.pointerId); alvo.style.transition = 'none'; alvo.style.zIndex = 3; };
    alvo.onpointermove = e => { if (!ini || preso) return; const x = e.clientX - ini[0], y = e.clientY - ini[1]; if (Math.hypot(x, y) > 12) foi = true; alvo.style.transform = `translate(${x}px,${y}px) scale(.7)`; };
    alvo.onpointerup = e => {
      if (!ini || preso) return;
      ini = null;
      const r = $('dogq').getBoundingClientRect();
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) { alvo.style.visibility = 'hidden'; return certo(); }
      alvo.style.transition = ''; alvo.style.transform = '';
    };
    regra = (k, b) => {
      if (k !== p.c) return false;
      if (!foi) errado(b, p.z[k]); // só tocou; se arrastou para o lugar errado, volta sem punição
      return true;
    };
  }
  if (p.tipo === 'dica') $('dogq').onclick = () => { if (!preso) { $('fala').textContent = p.dica; somTec(); } };

  /* --- desafios --- */
  if (p.tipo === 'diferente') {
    const certoN = [6, 9, 3, 12][Math.floor(Math.random() * 4)];
    palco('<div class="grade">' + '<button aria-label="Quadradinho"></button>'.repeat(16) + '</div>').querySelectorAll('button').forEach((b, k) => {
      b.style.background = k === certoN ? '#e9a75c' : '#d98c3b';
      b.onclick = () => k === certoN ? certo(b) : errado(null, 'Esse é igualzinho aos outros!');
    });
  }
  if (p.tipo === 'sequencia') {
    let pronto = false;
    $('fala').textContent = 'Preste atenção…';
    p.ordem.forEach((k, n) => {
      depois(() => { bs[k].classList.add('acesa'); toca([[330 + k * 110, 330 + k * 110, .3]]); }, 700 + n * 800);
      depois(() => bs[k].classList.remove('acesa'), 1200 + n * 800);
    });
    depois(() => { pronto = true; $('fala').textContent = 'Sua vez!'; }, 700 + p.ordem.length * 800);
    regra = (k, b) => {
      if (!pronto) { $('fala').textContent = 'Calma, ainda não terminei!'; return true; }
      if (k !== p.ordem[passo]) return false;
      toca([[330 + k * 110, 330 + k * 110, .2]]);
      if (++passo === p.ordem.length) certo(b); else $('fala').textContent = `${passo} de ${p.ordem.length}`;
      return true;
    };
  }
  if (p.tipo === 'penalti') {
    const g = palco('<div class="gol"><img src="caramelo.png" alt="Goleiro caramelo"><i></i></div>').firstChild, gk = g.querySelector('img'), bola = g.querySelector('i');
    const t0 = performance.now(), pos = () => .5 + .5 * Math.sin((performance.now() - t0) / 520); // 0 = esquerda, 1 = direita
    cada(() => { if (!preso) gk.style.left = pos() * 68 + '%'; }, 30);
    regra = (k, b) => {
      if (k !== p.c) return false;
      const x = pos();
      bola.classList.add('chute');
      if (x < .45) { $('q').textContent = 'GOOOOL!'; certo(b); } else errado(b, p.z[0]);
      return true;
    };
  }
  if (p.tipo === 'atrasa') { alvo.style.visibility = 'hidden'; depois(() => { alvo.style.visibility = ''; somTec(); }, 6000); }
  if (p.tipo === 'copos') {
    // lugar[k] = casa da grade em que está o copo k
    let lugar = [0, 1, 2, 3], pronto = false;
    const casas = bs.map(b => [b.offsetLeft, b.offsetTop]);
    bs.forEach((b, k) => b.setAttribute('aria-label', `Copo ${k + 1}`));
    alvo.innerHTML = '<span class="bolinha"></span>';
    $('fala').textContent = 'Ela está aqui. Decore!';
    depois(() => { alvo.textContent = ''; $('fala').textContent = 'Misturando…'; }, 1300);
    [[1, 0], [1, 3], [2, 0], [1, 2], [3, 1]].forEach(([a, b], n) => depois(() => {
      [lugar[a], lugar[b]] = [lugar[b], lugar[a]];
      bs.forEach((x, k) => x.style.transform = `translate(${casas[lugar[k]][0] - casas[k][0]}px,${casas[lugar[k]][1] - casas[k][1]}px)`);
      somTec();
    }, 1700 + n * 620));
    depois(() => { pronto = true; $('fala').textContent = 'Onde está a bolinha?'; }, 1800 + 5 * 620);
    regra = () => !pronto;
  }

  /* ===== Trollagens da edição 2 ===== */
  const mistura = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (p.tipo === 'muda') depois(() => { if (!preso) { $('q').textContent = p.q2; somTec(); } }, 2600);
  if (p.tipo === 'certeza') {
    const etapas = [[T`Tem certeza?`, [T`Não`, T`Sim`, T`Não`, T`Não`], 1], [T`Certeza ABSOLUTA?`, [T`Não`, T`Não`, T`Não`, T`Sim`], 3], [T`Quer mudar de ideia?`, [T`Sim`, T`Sim`, T`Não`, T`Sim`], 2]];
    regra = (k, b) => {
      const ok = passo ? etapas[passo - 1][2] : p.c;
      if (k !== ok) { if (!passo) return false; errado(b, T`Na dúvida, perdeu. Eu sou LINDO!`); return true; }
      if (passo === etapas.length) { certo(b); return true; }
      const e = etapas[passo++];
      $('q').textContent = e[0]; bs.forEach((x, n) => x.textContent = e[1][n]); somTec();
      return true;
    };
  }
  if (p.tipo === 'trocou') regra = (k, b) => { // o primeiro toque só troca as placas de lugar
    if (!passo) { passo = 1; bs.forEach((x, n) => x.textContent = p.a[3 - n]); $('fala').textContent = T`TROQUEI TUDO! Leia de novo.`; somTec(); return true; }
    if (k === 3 - p.c) certo(b); else errado(b, p.z[3 - k]);
    return true;
  };
  if (p.tipo === 'pisca') bs.forEach((b, k) => { b.classList.add('timido'); b.style.animationDelay = k * .55 + 's'; });
  if (p.tipo === 'chuva') { $('jogo').classList.add('chuva'); bs.forEach((b, k) => b.style.animationDelay = -k * 1.5 + 's'); }
  if (p.tipo === 'gira') bs.forEach((b, k) => { b.classList.add('tonto'); b.style.animationDirection = k % 2 ? 'reverse' : 'normal'; });
  if (p.tipo === 'espelho') $('jogo').classList.add('espelhado');
  if (p.tintas) bs.forEach((b, k) => { b.style.background = '#fff'; b.style.color = p.tintas[k]; b.style.webkitTextStroke = '1.5px'; });
  if (p.tipo === 'engorda') {
    const g = bs[(p.c + 1) % 4]; let e = 1;
    g.style.zIndex = 5;
    cada(() => { if (preso) return; e += .22; if (e > 3.6) { e = 1; $('fala').textContent = T`BUUURP! Ele vai comer de novo!`; somTec(); } g.style.transform = `scale(${e})`; }, 400);
  }
  if (p.tipo === 'baratas') {
    $('rs').hidden = true;
    const c = palco('<div class="cozinha"></div>').firstChild;
    const anda = b => { b.style.left = Math.random() * 82 + '%'; b.style.top = Math.random() * 82 + '%'; b.style.rotate = Math.random() * 360 + 'deg'; };
    for (let n = 0; n < p.total; n++) {
      const b = document.createElement('button');
      b.innerHTML = desenho('barata'); b.setAttribute('aria-label', T`Barata`); anda(b);
      b.onpointerdown = () => {
        if (preso || !b.isConnected) return;
        b.remove(); somTec();
        const f = c.children.length;
        if (f) $('fala').textContent = ['', T`Só mais UMA!`, T`Eca!`, T`Que nojo!`, T`Peguei!`, T`PLAFT!`][f]; else certo();
      };
      c.append(b);
    }
    cada(() => { if (!preso) [...c.children].forEach(anda); }, 850);
  }
  if (p.tipo === 'anuncios') {
    $('rs').hidden = true;
    const textos = [[T`PARABÉNS!`, T`Você é o visitante número 1.000.000!`, 'confete'], [T`Seu celular está com 87 vírus`, T`E um deles é um cachorro.`, 'virus'], [T`Ração 50% OFF`, T`Compre 2 e pague 4!`, 'osso'], [T`Este anúncio não fecha`, T`Tente. Eu duvido.`, 'convencido']];
    const c = palco('<div class="anuncios"></div>').firstChild;
    textos.slice().reverse().forEach(([t, s, e], n) => {
      const d = document.createElement('div');
      d.className = 'anuncio'; d.style.transform = `translate(${(n % 2 ? 1 : -1) * n * 4}px,${n * 9}px) rotate(${[-3, 2, -1, 3][n]}deg)`;
      d.innerHTML = `<button class="x" aria-label="${T`Fechar anúncio`}">X</button><span>${desenho(e)}</span><b>${t}</b><p>${s}</p><button class="clica">${T`CLIQUE AQUI`}</button>`;
      let foge = n === 0 ? 3 : 0; // o último anúncio brinca com o X
      const x = d.querySelector('.x');
      x.onclick = ev => {
        ev.stopPropagation();
        if (preso) return;
        somTec();
        if (foge) { foge--; x.style.cssText = [['right:auto;left:8px'], ['top:auto;bottom:8px;right:auto;left:8px'], ['top:auto;bottom:8px']][foge][0]; $('fala').textContent = [T`Tá bom, pode fechar.`, T`Lento!`, T`Ops!`][foge]; return; }
        d.remove(); if (!c.children.length) certo();
      };
      d.querySelector('.clica').onclick = () => errado(null, T`Clicou no anúncio! Agora você tem 88 vírus.`);
      c.append(d);
    });
  }
  if (p.tipo === 'caca') {
    $('rs').hidden = true;
    const N = 56, onde = 8 + Math.floor(Math.random() * 40);
    palco('<div class="caca">' + '<button></button>'.repeat(N) + '</div>').querySelectorAll('button').forEach((b, k) => {
      poe(b, p.grade[k === onde ? 1 : 0]);
      if (k === onde) b.dataset.alvo = '1';
      b.onclick = () => k === onde ? (b.style.background = '#3fbf5f', certo()) : errado(null, p.z[0]);
    });
  }
  if (p.tipo === 'digita') {
    $('rs').hidden = true;
    const c = palco(`<div class="arte">${artes(p.arte)}</div><div class="casas">${'<b></b>'.repeat(p.palavra.length)}</div><div class="teclas"></div>`);
    const t = c.querySelector('.teclas'), casas = c.querySelectorAll('.casas b');
    mistura([...new Set(p.palavra + p.extras)]).forEach(l => {
      const b = document.createElement('button');
      b.textContent = l;
      b.onclick = () => {
        if (preso) return;
        if (l !== p.palavra[passo]) return errado(null, p.z[0]);
        casas[passo++].textContent = l; somTec();
        if (passo === p.palavra.length) return certo();
        if (p.embaralha) t.append(...mistura([...t.children]));
      };
      t.append(b);
    });
  }
  if (p.tipo === 'bomba' || p.tipo === 'coragem') {
    let s = p.tipo === 'bomba' ? 12 : 7;
    const c = palco(`<div class="arte treme">${desenho('bomba')}</div><div class="visor">${s}</div><div class="fios"></div>`), v = c.querySelector('.visor');
    if (p.fios) {
      $('rs').hidden = true;
      p.fios.forEach(([cor, nome], k) => {
        const b = document.createElement('button');
        b.style.setProperty('--f', cor); b.innerHTML = `<span>${nome}</span>`;
        b.onclick = () => { if (preso) return; b.classList.add('cortado'); k === p.c ? certo() : errado(null, p.z[k]); };
        c.querySelector('.fios').append(b);
      });
    }
    cada(() => {
      if (preso) return;
      v.textContent = --s; somTec();
      if (s > 0) return;
      if (p.fios) return errado(null, T`BUM! Acabou o tempo.`);
      c.querySelector('.arte').innerHTML = desenho('confete'); $('q').textContent = T`Era confete!`; certo();
    }, 1000);
  }
  if (p.tipo === 'raspa') {
    const c = palco(`<div class="raspa"><b>${p.segredo}</b><canvas width="600" height="220" aria-label="${T`Raspadinha`}"></canvas></div>`).querySelector('canvas'), x = c.getContext('2d');
    x.fillStyle = '#9aa3ad'; x.fillRect(0, 0, 600, 220);
    x.fillStyle = '#fff'; x.font = '56px Paint, sans-serif'; x.textAlign = 'center'; x.fillText(T`RASPE AQUI`, 300, 130);
    x.globalCompositeOperation = 'destination-out'; x.lineWidth = 70; x.lineCap = 'round';
    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 220 / r.height]; };
    let u = null;
    c.onpointerdown = e => { u = pt(e); c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { if (!u) return; const n = pt(e); x.beginPath(); x.moveTo(...u); x.lineTo(...n); x.stroke(); u = n; };
    c.onpointerup = c.onpointercancel = () => u = null;
  }
  if (p.tipo === 'balao') {
    let n = 0;
    const c = palco(`<div class="arte balao">${desenho('balao')}</div><div class="conta">0</div>`);
    regra = (k, b) => {
      if (k === 0) {
        n++; somTec();
        c.firstChild.style.scale = 1 + n * .1;
        c.lastChild.textContent = n < 4 ? n : 'zzz…';
        if (n > p.alvo) { c.firstChild.innerHTML = desenho('bum'); errado(b, p.z[0]); }
        return true;
      }
      if (k !== p.c) return false;
      c.lastChild.textContent = n;
      if (n === p.alvo) certo(b); else errado(b, T`Você parou no ${n}. Era para parar no ${p.alvo}!`);
      return true;
    };
  }
  if (p.tipo === 'flash') {
    const s = ['hamburguer', 'cachorroquente', 'rosquinha', 'batata', 'pizza', 'queijo', 'melancia', 'taco', 'pizza', 'rosquinha', 'melancia'], c = palco(`<div class="arte">${desenho('hamburguer')}</div>`).firstChild;
    let n = 0, saiu = 0;
    c.dataset.pizza = '';
    cada(() => {
      if (preso) return;
      if (s[n % s.length] === 'pizza') saiu = performance.now();
      const x = s[++n % s.length]; c.innerHTML = desenho(x); c.dataset.pizza = x === 'pizza' ? '1' : '';
    }, 850);
    regra = (k, b) => k === p.c && !c.dataset.pizza && performance.now() - saiu > 200 && (errado(b, p.z[0]), true); // 0,2 s de tolerância
  }
  if (p.tipo === 'bate') {
    let v = 0;
    const c = palco('<div class="balde"><i></i></div>').querySelector('i');
    cada(() => { if (preso) return; v = Math.max(0, v - 1.3); c.style.height = v + '%'; }, 100);
    regra = (k, b) => {
      if (k !== p.c) return false;
      v += 7; c.style.height = Math.min(100, v) + '%'; toca([[300 + v * 5, 320 + v * 5, .05]]);
      if (v >= 100) certo(b);
      return true;
    };
  }
  if (p.tipo === 'atras') {
    alvo.style.visibility = 'hidden';
    const d = $('dogq');
    d.onclick = () => { if (preso) return; d.classList.add('saiu'); alvo.style.visibility = ''; $('fala').textContent = T`Tá bom, eu devolvo.`; somTec(); };
  }
  if (p.tipo === 'rachada') {
    palco('<svg class="racha" viewBox="0 0 400 800" preserveAspectRatio="none" aria-hidden="true"><path d="M230 330L170 250L190 170L110 90L90 0M230 330L300 240L290 150L350 60L340 0M230 330L320 350L360 320L400 340M230 330L250 450L210 540L260 660L230 800M230 330L130 380L80 350L0 400M170 250L240 215L300 240L320 350L250 450L130 380Z M190 170L290 150M80 350L110 210L190 170M210 540L100 520L80 350M360 320L340 480L250 450"/></svg>');
    toca([[900, 200, .12], [1400, 300, .1], [700, 90, .2]], 'square');
    regra = (k, b) => { if (k !== p.c) return false; $('palco').innerHTML = `<div class="fita">${T`FITA ADESIVA`}</div>`; $('q').textContent = T`Novinha em folha!`; certo(b); return true; };
  }
  if (p.tipo === 'chamada') { $('palco').firstChild.classList.add('treme'); cada(() => { if (!preso) toca([[880, 880, .1], [1100, 1100, .1], [880, 880, .1]]); }, 1100); }
}

function responde(k, b) {
  if (preso) return;
  const p = PERGUNTAS[mem.run.i];
  if (regra && regra(k, b)) return;
  if (b.dataset.fugiu === '1' && $('fala').textContent !== T`Tá bom, cansei.`) return;
  if (b.dataset.fugiu === '1') { b.dataset.fugiu = 'parou'; return; } // o toque que cansou o botão ainda não vale
  if (p.tipo === 'ordem' && k === p.ordem[passo]) {
    b.classList.add('feito'); somTec();
    if (++passo === p.ordem.length) certo(b); else b.disabled = true;
    return;
  }
  if (p.tipo === 'cinco' && k === p.c) {
    if (++passo === 5) return certo(b);
    b.textContent = ['', 'Um!', 'Dois!', 'Três, faz cócegas!', 'Quatro…'][passo]; somTec();
    return;
  }
  if (k === p.c) certo(b); else errado(b, p.z[k]);
}

function certo(b) {
  if (preso) return;
  preso = true; limpa(); somCerto();
  $('jogo').classList.remove('escuro');
  if (b && b.closest('#rs')) b.classList.add('ok');
  $('fala').textContent = ELOGIOS[Math.floor(Math.random() * ELOGIOS.length)];
  const r = mem.run;
  r.i++;
  mem.rec[r.modo] = Math.max(mem.rec[r.modo], r.i);
  const acabou = r.i === TOTAL;
  if (acabou) mem.run = null;
  salva();
  depois(() => acabou ? final(r.modo, TOTAL) : mostra(), 750);
}

function errado(b, zoeira) {
  if (preso) return;
  preso = true; limpa(); somErro();
  $('jogo').classList.remove('escuro');
  const r = mem.run;
  const morreu = r.modo === 'classico' || --r.vidas === 0;
  if (b) { b.classList.add('nao'); b.textContent = [T`Errou!`, T`Eu não!`, T`Ha, ha!`, T`Caiu!`][r.i % 4]; }
  $('fala').textContent = zoeira;
  if (morreu) mem.run = null;
  salva();
  if (morreu) return depois(() => final(r.modo, r.i, zoeira), 900);
  mostraVidas();
  depois(mostra, 2200); // tempo de ler a piada e tentar de novo
}

function final(modo, acertos, zoeira) {
  tela('fimjogo');
  const venceu = acertos === TOTAL;
  $('ft').textContent = venceu ? T`Você zerou!` : T`Errou!`;
  $('zoa').textContent = venceu ? T`Você sobreviveu a todas as trollagens. O Caramelo já está planejando vingança.` : zoeira;
  $('placar').textContent = T`${NOMES[modo]}: ${acertos} de ${TOTAL} certas. Recorde: ${mem.rec[modo]}.`;
  $('titulo').textContent = TITULOS.filter(t => acertos >= t[0]).pop()[1];
  $('denovo').textContent = venceu ? T`Jogar de novo` : T`Voltar à pergunta 1`;
  $('denovo').onclick = () => comeca(modo);
  if (venceu) toca([[523, 523, .12], [659, 659, .12], [784, 784, .12], [1046, 1046, .35]]);
}

/* ---------- Troca de idioma ---------- */
const PT = { perguntas: [...PERGUNTAS], titulos: TITULOS.map(t => [...t]), elogios: [...ELOGIOS] };
const fixos = []; // textos do index.html: [onde, original, como trocar]
{
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const x = w.currentNode, s = x.data.trim(); if (s && x.parentNode.tagName !== 'SCRIPT') fixos.push([s, v => x.data = x.data.replace(x.data.trim(), () => v)]); }
  for (const a of ['aria-label', 'alt']) document.querySelectorAll(`[${a}]`).forEach(e => e.getAttribute(a) && fixos.push([e.getAttribute(a), v => e.setAttribute(a, v)]));
}
function traduz() {
  const en = ingles();
  PERGUNTAS.splice(0, TOTAL, ...PT.perguntas.map((p, i) => en ? { ...p, ...EN.perguntas[i] } : p));
  TITULOS.forEach((t, i) => t[1] = en ? EN.titulos[i] : PT.titulos[i][1]);
  ELOGIOS.splice(0, ELOGIOS.length, ...(en ? EN.elogios : PT.elogios));
  fixos.forEach(([s, poe]) => poe(en && EN.textos[s] || s));
  document.documentElement.lang = en ? 'en' : 'pt-BR';
  $('idioma').textContent = en ? 'Português' : 'English';
  $('idioma').lang = en ? 'pt-BR' : 'en';
}
traduz();
$('idioma').onclick = () => { mem.idioma = ingles() ? 'pt' : 'en'; salva(); traduz(); mostraSom(); tela('menu'); };

/* ---------- Botões fixos ---------- */
$('ed').textContent = EDICAO.numero;
$('enfeites').innerHTML = artes('bomba pizza barata raio');
document.documentElement.style.setProperty('--cor', EDICAO.cor);
let trollou = false; // a primeira trollagem é no próprio menu
$('jogar').onclick = () => { if (trollou) { $('jogar').textContent = T`Começar`; return tela('modos'); } trollou = true; $('jogar').textContent = T`De novo!`; somTec(); };
$('bcomo').onclick = () => tela('como');
$('bcred').onclick = () => tela('creditos');
$('classico').onclick = () => comeca('classico');
$('tranquilo').onclick = () => comeca('tranquilo');
$('continuar').onclick = () => { mostra(); if (saiu === mem.run.i) { saiu = -1; certo(); } };
$('pmenu').onclick = () => tela('menu');
let saiu = -1; // pergunta que só passa saindo e voltando
$('sair').onclick = () => { if (!preso && tipoAtual() === 'sair') saiu = mem.run.i; tela('menu'); };
document.querySelectorAll('.volta').forEach(b => b.onclick = () => tela('menu'));
const tipoAtual = () => mem.run && PERGUNTAS[mem.run.i].tipo;
$('num').onclick = () => { if (!preso && tipoAtual() === 'numero') certo(); };
$('barra').onclick = () => { if (!preso && tipoAtual() === 'barra') certo(); };
function carinho() {
  if (preso || tipoAtual() !== 'carinho') return;
  if (++passo < 3) { $('fala').textContent = ['', 'Hmm… mais.', 'Atrás da orelha…'][passo]; somTec(); } else certo();
}
const mostraSom = () => $('som').textContent = mem.som ? T`Som: sim` : T`Som: não`;
$('som').onclick = () => {
  if (!preso && tipoAtual() === 'som') return certo(); // silêncio! não muda a preferência de som
  mem.som = !mem.som; salva(); mostraSom(); };
mostraSom();
tela('menu');

/* Funciona sem internet quando instalado pelo GitHub Pages */
if (location.hostname.endsWith('github.io') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
