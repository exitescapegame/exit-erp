/* gm-ia.js — Game master IA no Painel de Salas (Exit System)
   - Botão "Gabarito" no card de cada sala: só a equipe logada vê (lido de gm_config, que o tablet não acessa).
   - Monitoramento por IA dentro do card: estado do grupo, alertas de risco e o que a IA faria (fase de aprendizado).
   - Modo por sala: Desligado / Monitorar. "Rodar sozinho" fica bloqueado até o fim do treino daquela sala.
   Nada aqui envia coisa alguma ao tablet ou aos jogadores. Se este arquivo falhar, o painel segue normal. */
(function () {
  'use strict';
  if (window.__GMIA__) return; window.__GMIA__ = true;

  var GM = { cfg: {}, obs: {}, sug: {}, status: null, aberto: {}, coment: {} };
  var ROT = { progredindo: 'Progredindo', explorando: 'Explorando', travado: 'Travado', perdido: 'Perdido', forcando: 'Forçando',
    burlando: 'Burlando', danificando: 'Danificando', regras: 'Desrespeitando regras', risco: 'Risco', sem_imagem: 'Sem imagem', incerto: 'Incerto' };
  var ALERTA = { forcando: 1, burlando: 1, danificando: 1, regras: 1, risco: 1 };
  var TIPO = { dica_cadastrada: 'Dica cadastrada', dica_instantanea: 'Dica instantânea', segurar: 'Segurar (não interferir)', susto: 'Susto', intervir: 'Intervir', alerta: 'Alerta' };

  function e(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ok() { return typeof sb !== 'undefined' && typeof G !== 'undefined' && G && G.papel; }
  function admin() { return ok() && G.papel === 'administrador'; }
  function operador() { return ok() && (G.papel === 'administrador' || G.papel === 'operador'); }
  function sessao(salaId) { try { return sesDe(salaId); } catch (x) { return null; } }
  function cerebroOnline() { return GM.status && (Date.now() - Date.parse(GM.status.visto_em)) < 30000; }
  function mmss(s) { s = Math.max(0, s | 0); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  // ---------- bloco dentro do card ----------
  function bloco(s) {
    var c = GM.cfg[s.id];
    if (!ok() || !c) return '';
    var ses = sessao(s.id), modo = c.modo || 'desligado';
    var h = '<div class="gmia" id="gmia_' + s.id + '" style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px">';
    h += '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">'
      + '<b style="font-size:13px">Game master IA</b>'
      + '<span class="tag' + (modo === 'desligado' ? '' : ' gold') + '">' + (modo === 'desligado' ? 'Desligado' : 'Monitorando · aprendizado') + '</span>'
      + (modo !== 'desligado' ? '<span class="tag' + (cerebroOnline() ? ' ok' : ' bad') + '">' + (cerebroOnline() ? 'Câmeras/IA conectadas' : 'IA fora do ar') + '</span>' : '')
      + '<span style="flex:1"></span>'
      + (c.conhecimento ? '<button class="btn soft sm" data-gmia-gab="' + s.id + '">Gabarito</button>' : '')
      + (admin() ? '<button class="btn soft sm" data-gmia-modo="' + s.id + '">' + (modo === 'desligado' ? 'Monitorar' : 'Desligar IA') + '</button>' : '')
      + (admin() ? '<button class="btn soft sm" disabled title="Fica liberado quando o treino desta sala terminar">Rodar sozinho · após o treino</button>' : '')
      + '</div>'
      + (modo !== 'desligado' ? '<div class="note" style="margin-top:4px">A IA ajuda; o game master continua acompanhando o jogo o tempo todo.</div>' : '');
    if (modo !== 'desligado' && ses) {
      var o = (GM.obs[ses.id] || [])[0], al = (GM.obs[ses.id] || []).filter(function (x) { return x.alerta && !x.alerta_visto; });
      al.forEach(function (a) {
        h += '<div style="margin-top:8px;background:var(--badbg);border:2px solid #b42318;border-radius:12px;padding:8px 10px;font-size:13px">'
          + '<b style="color:#b42318">⚠ ' + e(ROT[a.estado] || 'Alerta') + '</b> · ' + mmss(a.segundo_jogo) + '<br>' + e(a.tipo_alerta || a.resumo || '')
          + (operador() ? '<div style="margin-top:6px"><button class="btn soft sm" data-gmia-ciente="' + a.id + '">Ciente</button></div>' : '') + '</div>';
      });
      if (o) {
        h += '<div class="note" style="margin-top:8px;color:var(--text)"><span class="tag' + (ALERTA[o.estado] ? ' bad' : (o.estado === 'progredindo' || o.estado === 'explorando') ? ' ok' : '') + '">' + e(ROT[o.estado] || o.estado) + '</span>'
          + (o.enigma_atual ? ' <span class="tag">' + e(o.enigma_atual) + '</span>' : '') + ' ' + e(o.resumo || '')
          + (o.perdidos ? '<br><b>Perdido:</b> ' + e(o.perdidos) : '') + '</div>';
      } else h += '<div class="note" style="margin-top:8px">Aguardando a primeira leitura das câmeras.</div>';
      var sg = (GM.sug[ses.id] || [])[0];
      if (sg) {
        h += '<div style="margin-top:8px;background:var(--s3);border-radius:12px;padding:8px 10px;font-size:13px">'
          + '<b>A IA faria</b> (' + mmss(sg.segundo_jogo) + '): ' + e(TIPO[sg.tipo] || sg.tipo) + (sg.enigma ? ' · ' + e(sg.enigma) : '')
          + (sg.texto ? '<div style="margin:4px 0;font-style:italic">“' + e(sg.texto) + '”</div>' : '')
          + '<div class="note">' + e(sg.motivo || '') + '</div>';
        if (sg.status === 'registrada' && operador()) {
          h += '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center">'
            + '<button class="btn soft sm" data-gmia-av="' + sg.id + '|concordo">Concordo</button>'
            + '<button class="btn soft sm" data-gmia-av="' + sg.id + '|discordo">Discordo</button>'
            + '<input data-gmia-com="' + sg.id + '" placeholder="Por quê? (ensina a IA)" value="' + e(GM.coment[sg.id] || '') + '" style="flex:1;min-width:140px;border:1px solid var(--line2);border-radius:20px;padding:5px 10px;font-size:12px"></div>';
        } else if (sg.status !== 'registrada') h += '<div class="note" style="margin-top:4px">Avaliação: ' + e(sg.status) + (sg.comentario ? ' — ' + e(sg.comentario) : '') + '</div>';
        h += '</div>';
      }
    } else if (modo !== 'desligado') h += '<div class="note" style="margin-top:6px">A IA começa a observar quando o jogo iniciar.</div>';
    return h + '</div>';
  }

  // ---------- ligar ao painel sem mexer no código dele ----------
  function instalar() {
    if (typeof cardHtml !== 'function' || typeof bindCard !== 'function') return setTimeout(instalar, 500);
    var cardOrig = cardHtml, bindOrig = bindCard;
    window.cardHtml = cardHtml = function (s) {
      var h = cardOrig.apply(this, arguments);
      try { var b = bloco(s); if (b) { var i = h.lastIndexOf('</div>'); if (i > 0) h = h.slice(0, i) + b + h.slice(i); } } catch (x) { }
      return h;
    };
    window.bindCard = bindCard = function (s) {
      var r = bindOrig.apply(this, arguments);
      try { ligar(s); } catch (x) { }
      return r;
    };
    carregar(); setInterval(carregar, 4000);
  }

  function ligar(s) {
    var c = document.getElementById('card_' + s.id); if (!c) return;
    c.querySelectorAll('[data-gmia-gab]').forEach(function (b) { b.onclick = function () { abrirGabarito(s); }; });
    c.querySelectorAll('[data-gmia-modo]').forEach(function (b) { b.onclick = async function () {
      var atual = (GM.cfg[s.id] || {}).modo || 'desligado', novo = atual === 'desligado' ? 'aprendizado' : 'desligado';
      b.disabled = true;
      var r = await sb.from('gm_config').update({ modo: novo, atualizado_em: new Date().toISOString() }).eq('sala_id', s.id).select('modo');
      if (r.error || !r.data || !r.data.length) { b.disabled = false; if (typeof toast === 'function') toast('Não foi possível mudar o modo da IA.'); return; }
      GM.cfg[s.id].modo = novo; if (typeof toast === 'function') toast(novo === 'desligado' ? 'IA desligada nesta sala.' : 'IA monitorando esta sala (aprendizado: nada é enviado aos jogadores).');
      atualizarBloco(s.id);
    }; });
    c.querySelectorAll('[data-gmia-ciente]').forEach(function (b) { b.onclick = async function () {
      b.disabled = true; await sb.from('gm_observacoes').update({ alerta_visto: true }).eq('id', b.dataset.gmiaCiente); carregar();
    }; });
    c.querySelectorAll('[data-gmia-com]').forEach(function (i) { i.oninput = function () { GM.coment[i.dataset.gmiaCom] = i.value; }; });
    c.querySelectorAll('[data-gmia-av]').forEach(function (b) { b.onclick = async function () {
      var p = b.dataset.gmiaAv.split('|'); b.disabled = true;
      await sb.from('gm_sugestoes').update({ status: p[1], comentario: (GM.coment[p[0]] || '').trim() || null, avaliado_por: G.uid, avaliado_em: new Date().toISOString() }).eq('id', p[0]);
      delete GM.coment[p[0]]; carregar();
    }; });
  }

  function atualizarBloco(salaId) {
    var el = document.getElementById('gmia_' + salaId), s = (typeof SALAS !== 'undefined' ? SALAS : []).filter(function (x) { return x.id === salaId; })[0];
    if (!el || !s) return;
    var ativo = document.activeElement; if (ativo && el.contains(ativo) && ativo.tagName === 'INPUT') return; // não atrapalha quem está digitando
    var tmp = document.createElement('div'); tmp.innerHTML = bloco(s);
    if (tmp.firstChild) { el.replaceWith(tmp.firstChild); ligar(s); }
  }

  function abrirGabarito(s) {
    var c = GM.cfg[s.id] || {}, ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(20,16,40,.45);z-index:95;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div style="background:var(--card);border-radius:20px;max-width:720px;width:100%;max-height:85vh;overflow:auto;padding:22px;box-shadow:var(--sh)">'
      + '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b style="font-size:17px">Gabarito — ' + e(s.nome) + '</b><span style="flex:1"></span><button class="btn soft sm" data-x>Fechar</button></div>'
      + '<div class="note" style="margin-bottom:12px">Só a equipe vê. Nunca enviar senha, número, conta ou resposta aos jogadores.</div>'
      + '<div style="line-height:1.6;font-size:14px;white-space:pre-wrap">' + e(c.conhecimento || 'Sem gabarito cadastrado.') + '</div></div>';
    ov.onclick = function (x) { if (x.target === ov || x.target.hasAttribute('data-x')) ov.remove(); };
    document.body.appendChild(ov);
  }

  // ---------- dados ----------
  async function carregar() {
    if (!ok()) return;
    try {
      var cf = await sb.from('gm_config').select('sala_id,modo,conhecimento');
      if (cf.error) return;
      var antes = JSON.stringify(GM.cfg);
      GM.cfg = {}; (cf.data || []).forEach(function (r) { GM.cfg[r.sala_id] = r; });
      var ses = (typeof SESSOES !== 'undefined' ? SESSOES : []).filter(function (x) { return GM.cfg[x.sala_id] && GM.cfg[x.sala_id].modo !== 'desligado'; }).map(function (x) { return x.id; });
      GM.obs = {}; GM.sug = {};
      var ligada = Object.keys(GM.cfg).some(function (id) { return GM.cfg[id].modo !== 'desligado'; });
      if (ligada) { var st = await sb.from('gm_status').select('visto_em,detalhe').eq('servico', 'cerebro').maybeSingle(); GM.status = st.data || null; }
      if (ses.length) {
        var r = await Promise.all([
          sb.from('gm_observacoes').select('id,sessao_id,criado_em,segundo_jogo,enigma_atual,estado,resumo,perdidos,alerta,tipo_alerta,alerta_visto').in('sessao_id', ses).order('criado_em', { ascending: false }).limit(60),
          sb.from('gm_sugestoes').select('id,sessao_id,criado_em,segundo_jogo,tipo,enigma,texto,motivo,status,comentario').in('sessao_id', ses).order('criado_em', { ascending: false }).limit(30)
        ]);
        (r[0].data || []).forEach(function (o) { (GM.obs[o.sessao_id] = GM.obs[o.sessao_id] || []).push(o); });
        (r[1].data || []).forEach(function (o) { (GM.sug[o.sessao_id] = GM.sug[o.sessao_id] || []).push(o); });
      }
      Object.keys(GM.cfg).forEach(function (id) { if (document.getElementById('gmia_' + id)) atualizarBloco(id); });
      if (antes !== JSON.stringify(GM.cfg) && typeof renderView === 'function') { var a = document.activeElement; if (!a || !/INPUT|TEXTAREA/.test(a.tagName)) renderView(); }
    } catch (x) { }
  }

  instalar();
})();
