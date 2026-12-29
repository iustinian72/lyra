// Lyra: one layered SVG. Moods are CSS classes on the wrapper: idle, lie, alert, fetch, happy, worried.
const LYRA_EAR = `
  <path class="fur-dark" d="M71 45 C50 40 37 62 33 90 C30 112 31 130 39 143 C43 137 46 141 50 151 C54 143 58 143 62 149 C65 140 70 139 73 131 C80 112 82 88 80 66 C79 55 77 48 71 45 Z"/>
  <path class="fur-line" d="M59 62 C51 78 55 88 49 101 C44 112 48 122 43 131 M70 70 C65 86 68 96 62 109 C58 119 61 128 57 136"/>`;

function lyraSVG() {
  return `<svg viewBox="0 0 220 222" class="lyra-svg" aria-hidden="true" focusable="false">
  <ellipse class="ly-shadow" cx="110" cy="211" rx="76" ry="7"/>
  <g class="ly-tail"><path class="fur" d="M150 193 C170 190 186 176 191 153 C197 160 196 167 200 172 C203 184 190 202 160 207 Z"/>
    <path class="fur-line" d="M165 196 C178 192 188 182 192 170"/></g>
  <g class="ly-sit">
    <path class="fur-dark" d="M66 210 C40 210 42 172 70 164 L150 164 C178 172 180 210 154 210 Z"/>
    <path class="fur" d="M80 104 C66 132 62 172 74 206 L146 206 C158 172 154 132 140 104 Z"/>
    <path class="fur-pale" d="M88 108 C80 128 82 144 88 156 C92 152 94 158 97 168 C101 163 104 168 110 178 C116 168 119 163 123 168 C126 158 128 152 132 156 C138 144 140 128 132 108 Z"/>
    <path class="fur" d="M82 160 C80 178 80 190 80 203 L105 203 C106 188 105 176 103 166 Z"/>
    <path class="fur" d="M138 160 C140 178 140 190 140 203 L115 203 C114 188 115 176 117 166 Z"/>
    <path class="fur-line" d="M105 180 V203 M115 180 V203"/>
    <ellipse class="fur-light" cx="91" cy="205" rx="17" ry="8"/><ellipse class="fur-light" cx="129" cy="205" rx="17" ry="8"/>
    <path class="fur-line" d="M86 203 V209 M94 203 V210 M126 203 V210 M134 203 V209"/>
  </g>
  <g class="ly-lie">
    <path class="fur" d="M34 208 C24 176 58 156 110 156 C164 156 196 176 186 208 Z"/>
    <path class="fur-dark" d="M150 208 C146 184 172 176 185 190 C189 197 188 204 186 208 Z"/>
    <path class="fur-light" d="M62 211 C56 198 66 192 80 193 L94 195 L94 211 Z M158 211 C164 198 154 192 140 193 L126 195 L126 211 Z"/>
  </g>
  <g class="ly-head">
    <g class="ly-collar"><path d="M78 108 C94 124 126 124 142 108 L143 118 C126 134 94 134 77 118 Z" fill="#1D4F7C"/><circle cx="110" cy="133" r="7.5" fill="#F2C24B" stroke="#B98613" stroke-width="1.5"/></g>
    <path class="fur" d="M110 20 C80 20 64 42 64 70 C64 100 84 118 110 118 C136 118 156 100 156 70 C156 42 140 20 110 20 Z"/>
    <path class="fur-light" d="M84 31 C88 18 98 22 101 14 C106 20 112 12 117 17 C121 15 124 22 134 29 C128 34 124 30 120 37 C115 31 110 40 104 34 C99 39 92 31 84 31 Z"/>
    <path class="fur-light" d="M110 44 C104 56 102 66 98 76 C84 80 80 92 86 102 C92 113 102 116 110 116 C118 116 128 113 134 102 C140 92 136 80 122 76 C118 66 116 56 110 44 Z"/>
    <path class="ly-tongue" d="M103 100 C102 112 105 119 110 119 C115 119 118 112 117 100 Z" fill="#E88A8F"/>
    <path class="ly-mouth" d="M110 88 V97 M110 97 C106 104 98 104 94 98 M110 97 C114 104 122 104 126 98"/>
    <path class="ly-frown" d="M110 88 V96 M97 104 C102 97 118 97 123 104"/>
    <path class="ly-nose" d="M99 78 C99 72 121 72 121 78 C121 84 114 90 110 90 C106 90 99 84 99 78 Z"/>
    <ellipse cx="105" cy="77" rx="3.4" ry="1.6" fill="#fff" opacity=".55"/>
    <g class="ly-eyes">
      <g><ellipse cx="87" cy="65" rx="8.5" ry="9.5" fill="#33201A"/><circle cx="90" cy="61" r="3" fill="#fff"/><circle cx="84.5" cy="68.5" r="1.5" fill="#fff" opacity=".7"/></g>
      <g><ellipse cx="133" cy="65" rx="8.5" ry="9.5" fill="#33201A"/><circle cx="136" cy="61" r="3" fill="#fff"/><circle cx="130.5" cy="68.5" r="1.5" fill="#fff" opacity=".7"/></g>
    </g>
    <path class="ly-lids" d="M78 66 C82 71 92 71 96 66 M124 66 C128 71 138 71 142 66"/>
    <g class="ly-brows"><path class="b1" d="M80 51 C84 47 90 47 93 50"/><path class="b2" d="M127 50 C130 47 136 47 140 51"/></g>
    <g transform="translate(-5 0)"><g class="ly-ear l">${LYRA_EAR}</g></g>
    <g transform="translate(225 0) scale(-1 1)"><g class="ly-ear r">${LYRA_EAR}</g></g>
    <g class="ly-ball"><circle cx="110" cy="106" r="14" fill="#2F8F5B"/><path d="M98 99 C106 103 108 112 104 119 M122 99 C114 103 112 112 116 119" stroke="#fff" stroke-width="2.2" fill="none"/></g>
  </g></svg>`;
}

const Lyra = {
  mood: 'idle', base: 'idle', timer: null, last: Date.now(),
  els() { return document.querySelectorAll('.lyra'); },
  set(mood) { this.base = mood; this.show(mood); this.last = Date.now(); },
  show(mood) { this.mood = mood; this.els().forEach(e => { if (!e.dataset.fixed) e.className = 'lyra ' + mood; }); },
  // Small idle habits, spaced out so she stays calm. Never moves when the user asked for less motion.
  start() {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wake = () => { this.last = Date.now(); if (this.mood.startsWith('lie')) this.show(this.base); };
    addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
    if (still) return;
    setInterval(() => {
      if (this.base !== 'idle') return;
      if (Date.now() - this.last > 40000) return this.show('lie');
      const act = ['wag', 'tilt', 'look', 'wag'][Math.floor(Math.random() * 4)];
      this.show('idle ' + act);
      setTimeout(() => { if (this.mood === 'idle ' + act) this.show('idle'); }, 2600);
    }, 6000);
  },
};
