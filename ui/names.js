// Words under every photo or film, written in one list. They belong to the picture, not to a time, so they follow it when the order changes.
const NAMES = {
  rows() { const cards = new Set(W().edits.filter(e => e.k === 'join' && e.card).flatMap(e => e.items.map(x => String(x.u)))), m = new Map(); for (const c of clips()) { const u = Model.clipOf(c.u); if (!cards.has(u) && !m.has(u)) m.set(u, c); } return [...m]; },
  body(d) {
    const l = this.rows(), films = l.some(([, c]) => MEDIA[c.id].kind !== 'photo');
    return `<div class="names" data-id="namelist">${l.map(([u, c], i) => { const m = MEDIA[c.id]; return `<label class="name"><span class="mini">${pic(m.poster)}</span><input data-name="${esc(u)}" maxlength="120" value="${esc(d.by[u] || '')}" placeholder="${i ? '' : m.kind === 'photo' ? 'de exemplu: Mama, 1974' : 'de exemplu: La mare, 1988'}" aria-label="Textul pentru ${i + 1}: ${esc(m.name)}" autocomplete="off"></label>`; }).join('')}</div>${more(`<div class="field"><b>Unde</b>${seg('pos', [['top', 'Sus'], ['mid', 'La mijloc'], ['bottom', 'Jos']])}</div><div class="field"><b>Mărime</b>${seg('size', [['s', 'Mic'], ['m', 'Potrivit'], ['l', 'Mare']])}</div><div class="field"><b>Culoare</b>${seg('color', [['white', 'Alb'], ['yellow', 'Galben'], ['box', 'Pe fond alb']])}</div>${films ? `<div class="field"><b>La filmări</b>${seg('long', [['', '5 secunde'], ['1', 'Tot timpul']])}</div>` : ''}`)}`;
  },
  show(u) { const o = Player.layout(), i = o.list.findIndex(s => Model.clipOf(s.u) === u); if (i < 0) return; const s = o.list[i], a = o.st[i] + (o.J[i]?.d || 0), b = o.st[i] + s.b - s.a - (o.J[i + 1]?.d || 0); Player.stop(); Player.seek(Math.min((a + b) / 2, a + 1.5 * o.x)); }, // the picture being written about, without its transitions
};
document.addEventListener('focusin', e => { if (e.target.dataset?.name != null && S.tool === 'names') NAMES.show(e.target.dataset.name); });
document.addEventListener('input', e => { const u = e.target.dataset?.name; if (u != null && S.tool === 'names') change(d => { d.by = { ...d.by, [u]: e.target.value }; }); });
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.dataset?.name == null) return; const l = $$('[data-name]'), n = l[l.indexOf(e.target) + 1]; n ? n.focus() : e.target.blur(); });
