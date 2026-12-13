// MEUS LANÇAMENTOS – ligação do app Produção MCB com a planilha de respostas.
// Script vinculado à planilha "FORMULÁRIO - PRODUÇÃO DIÁRIA DOS PICADORES (Respostas)".
const ABA = 'Respostas ao formulário 1';
const ABA_HIST = 'HISTÓRICO DE EDIÇÕES';
const ABA_PIN = 'PINS LÍDERES';
const DIAS_VER = 30, DIAS_EDITAR = 7;
const COL_LIDER = ['Líder da frente', 'Líder da frente (picador parado)', 'Equipe de folga (líder)'];
const TZ = 'America/Sao_Paulo';

function doGet(e) {
  const p = e.parameter || {};
  let out;
  try {
    const lider = String(p.lider || '').trim();
    if (!lider || !pinOk_(lider, p.pin)) throw new Error('Senha incorreta');
    if (p.acao === 'editar') out = editar_(lider, Number(p.linha), JSON.parse(p.mudancas || '{}'));
    else out = listar_(lider);
  } catch (err) { out = { ok: false, erro: String(err.message || err) }; }
  const txt = JSON.stringify(out);
  if (p.callback) return ContentService.createTextOutput(p.callback + '(' + txt + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}

function nomeBase_(s) { return String(s || '').split('(')[0].trim().toLowerCase(); }

function pinOk_(lider, pin) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PIN);
  if (!sh) return false;
  const v = sh.getDataRange().getDisplayValues();
  for (let i = 1; i < v.length; i++) if (nomeBase_(v[i][0]) === nomeBase_(lider)) return String(v[i][1]).trim() === String(pin || '').trim();
  return false;
}

function dataProd_(s) { const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null; }
function diasAtras_(d) { const h = new Date(); h.setHours(0, 0, 0, 0); return Math.round((h - d) / 86400000); }

function doLider_(row, idx, lider) {
  const b = nomeBase_(lider);
  return idx.some(i => i >= 0 && nomeBase_(row[i]) === b);
}

function listar_(lider) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA);
  const v = sh.getDataRange().getDisplayValues();
  const head = v[0], iData = head.indexOf('Data da produção');
  const idx = COL_LIDER.map(c => head.indexOf(c));
  const itens = [];
  for (let r = 1; r < v.length; r++) {
    const row = v[r];
    if (!doLider_(row, idx, lider)) continue;
    const d = dataProd_(row[iData]); if (!d) continue;
    const da = diasAtras_(d); if (da > DIAS_VER) continue;
    const campos = [];
    head.forEach((h, c) => campos.push({ c, h, v: row[c] }));
    itens.push({ linha: r + 1, editavel: da <= DIAS_EDITAR && da >= 0, campos });
  }
  itens.sort((a, b) => b.linha - a.linha);
  return { ok: true, lider, diasEditar: DIAS_EDITAR, itens };
}

function editar_(lider, linha, mudancas) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(ABA);
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
    if (!(linha >= 2 && linha <= sh.getLastRow())) throw new Error('Lançamento não encontrado');
    const rg = sh.getRange(linha, 1, 1, head.length), row = rg.getDisplayValues()[0];
    if (!doLider_(row, COL_LIDER.map(c => head.indexOf(c)), lider)) throw new Error('Esse lançamento não é seu');
    const iData = head.indexOf('Data da produção');
    const d = dataProd_(row[iData]);
    if (!d || diasAtras_(d) > DIAS_EDITAR) throw new Error('Passou de ' + DIAS_EDITAR + ' dias – peça ao Matheus para corrigir');
    const bloqueadas = [0].concat(COL_LIDER.map(c => head.indexOf(c)));
    let hist = ss.getSheetByName(ABA_HIST);
    if (!hist) { hist = ss.insertSheet(ABA_HIST); hist.appendRow(['Editado em', 'Líder', 'Linha da planilha', 'Picador', 'Data da produção', 'Turno', 'Campo', 'Antes', 'Depois']); hist.setFrozenRows(1); }
    const agora = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
    const iPic = head.indexOf('Picador'), iTur = head.indexOf('Turno');
    const nd = mudancas[iData] != null ? dataProd_(mudancas[iData]) : d;
    if (!nd) throw new Error('Data inválida (use dd/mm/aaaa)');
    if (diasAtras_(nd) < 0) throw new Error('Data no futuro não vale');
    let n = 0;
    Object.keys(mudancas).forEach(k => {
      const c = Number(k); if (!(c >= 0 && c < head.length) || bloqueadas.includes(c)) return;
      const novo = String(mudancas[k] == null ? '' : mudancas[k]).trim();
      if (novo === String(row[c]).trim()) return;
      sh.getRange(linha, c + 1).setValue(novo);
      hist.appendRow([agora, lider, linha, row[iPic], row[iData], row[iTur], head[c], row[c], novo]);
      n++;
    });
    return { ok: true, alterados: n };
  } finally { lock.releaseLock(); }
}

// Rodar uma vez pelo editor: cria a aba de senhas com um PIN de 4 números por líder.
function criarPins() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(ABA_PIN);
  if (sh) return;
  sh = ss.insertSheet(ABA_PIN);
  sh.appendRow(['Líder', 'PIN']);
  ['Paulo Cesar', 'Emerson', 'Marcos Vinicius', 'Jeferson', 'Maxwell'].forEach(n => sh.appendRow([n, "'" + (1000 + Math.floor(Math.random() * 9000))]));
}
