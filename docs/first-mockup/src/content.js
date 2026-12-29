// Every word the user reads about a control lives here: label, the line under it, and its help topic.
// The self-check in app.js fails if a control on screen has no entry, no line or no topic.
const CONTROLS = {
  'step-open': { label: 'Deschide', desc: 'Alege filmarea', help: 'deschid' },
  'step-edit': { label: 'Modifică', desc: 'Schimbă ce vrei', help: 'modific' },
  'step-save': { label: 'Salvează', desc: 'Păstrează rezultatul', help: 'salvez' },
  tutorial: { label: 'Tutorial', desc: 'Înveți pas cu pas', help: 'tutorial', icon: 'cap' },
  lyra: { label: 'Lyra – ajutor', desc: 'Apasă pe mine oricând ai o întrebare.', help: 'lyra' },
  choose: { label: 'Alege un video sau o melodie', desc: 'Se deschide lista cu filmările tale.', help: 'deschid', icon: 'folder' },
  play: { label: 'Pornește', desc: 'Vezi cum arată', help: 'pornesc', icon: 'play' },
  timeline: { label: 'Banda filmării', desc: 'Apasă pe bandă ca să sari acolo.', help: 'pornesc' },
  undo: { label: 'Înapoi un pas', desc: 'Repară ultima schimbare.', help: 'gresit', icon: 'undo' },
  save: { label: 'Salvează', desc: 'Originalul rămâne neatins.', help: 'salvez', icon: 'save' },
  ok: { label: 'Gata', desc: 'Păstrează așa.', help: 'modific', icon: 'check' },
  cancel: { label: 'Renunță', desc: 'Lasă totul cum era.', help: 'gresit', icon: 'x' },
  'tool-trim': { label: 'Scurtează', desc: 'Păstrează doar partea care îți place.', help: 'scurtez', icon: 'trim' },
  'tool-cut': { label: 'Scoate o bucată', desc: 'Șterge ceva din mijloc.', help: 'scot', icon: 'cut' },
  'tool-crop': { label: 'Taie marginile', desc: 'Scoate ce nu vrei să se vadă pe margini.', help: 'margini', icon: 'crop' },
  'tool-rot': { label: 'Rotește', desc: 'Pentru filmări care stau pe o parte.', help: 'rotesc', icon: 'rot' },
  'tool-vol': { label: 'Sunet', desc: 'Mai tare, mai încet sau oprit.', help: 'sunet', icon: 'vol' },
  'tool-sep': { label: 'Separă sunetul', desc: 'Salvează muzica sau vocea separat.', help: 'separ', icon: 'note' },
  'tool-join': { label: 'Lipește', desc: 'Pune mai multe filmări una după alta.', help: 'lipesc', icon: 'join' },
  start: { label: 'Începutul', desc: 'Minus: mai devreme. Plus: mai târziu.', help: 'inceput' },
  end: { label: 'Sfârșitul', desc: 'Minus: mai devreme. Plus: mai târziu.', help: 'inceput' },
  'start-here': { label: 'Pune-l aici', desc: 'Unde s-a oprit filmarea.', help: 'inceput' },
  'end-here': { label: 'Pune-l aici', desc: 'Unde s-a oprit filmarea.', help: 'inceput' },
  crop: { label: 'Marginile', desc: 'Plus taie mai mult. Minus pune la loc.', help: 'margini' },
  'rot-l': { label: 'Spre stânga', desc: 'O răsucire la stânga.', help: 'rotesc', icon: 'rotl' },
  'rot-r': { label: 'Spre dreapta', desc: 'O răsucire la dreapta.', help: 'rotesc', icon: 'rot' },
  vol: { label: 'Cât de tare', desc: 'Minus: mai încet. Plus: mai tare.', help: 'sunet' },
  mute: { label: 'Oprește sunetul', desc: 'Nu se mai aude nimic.', help: 'sunet', icon: 'mute' },
  'save-now': { label: 'Salvează acum', desc: 'Se face un fișier nou.', help: 'salvez', icon: 'save' },
  'back-edit': { label: 'Înapoi la modificări', desc: 'Mai schimbă ceva înainte.', help: 'modific', icon: 'back' },
  stop: { label: 'Oprește salvarea', desc: 'Modificările tale rămân.', help: 'salvez', icon: 'x' },
  watch: { label: 'Vezi rezultatul', desc: 'Pornește filmarea salvată.', help: 'unde', icon: 'play' },
  folder: { label: 'Deschide folderul', desc: 'Vezi unde se află fișierul.', help: 'unde', icon: 'folder' },
  another: { label: 'Altă filmare', desc: 'Începe cu una nouă.', help: 'deschid', icon: 'plus' },
};

// where: screens on which the topic is offered first. show: what "Arată-mi" points at. words: how people may ask.
const TOPICS = {
  deschid: { q: 'Cum deschid o filmare?', a: 'Apasă butonul mare „Alege un video sau o melodie”. Apare lista cu filmările tale. Apasă pe cea pe care o vrei și se deschide singură.', where: ['open'], show: 'choose', words: 'deschid video melodie muzica fisier gasesc incep telefon mp3 mp4' },
  formate: { q: 'Ce fel de fișiere merg?', a: 'Aproape orice: filmări de pe telefon sau cameră și melodii (MP4, MOV, AVI, MP3, WAV și altele). Dacă unul nu merge, îți spun de ce și ce poți încerca.', where: ['open'], show: 'choose', words: 'format mp4 mp3 avi mov wav tip fisier merge' },
  stric: { q: 'Pot să stric filmarea?', a: 'Nu. Filmarea ta originală nu se schimbă niciodată. Când salvezi, se face un fișier nou, iar cel vechi rămâne exact cum era.', where: ['open', 'edit', 'save'], words: 'stric sterg pierd original frica sigur pericol' },
  modific: { q: 'Ce pot să schimb?', a: 'Apasă pe unul dintre butoanele din dreapta. Sub fiecare scrie ce face. Poți folosi oricâte vrei, unul după altul. Când ești mulțumit, apasă „Salvează”.', where: ['edit'], show: 'tools', words: 'schimb modific unelte butoane ce fac editez' },
  pornesc: { q: 'Cum pornesc filmarea?', a: 'Apasă „Pornește”. Ca să o oprești, apasă același buton încă o dată. Poți apăsa oriunde pe bandă ca să sari la acel moment.', where: ['edit'], show: 'play', words: 'pornesc opresc play vad redau stop banda' },
  scurtez: { q: 'Cum fac filmarea mai scurtă?', a: 'Apasă „Scurtează”. Alegi unde să înceapă și unde să se termine. Ce e în afară nu se mai vede.', where: ['edit'], show: 'tool-trim', words: 'scurt taie incepe termina lunga trim' },
  inceput: { q: 'Cum aleg începutul și sfârșitul?', a: 'Apasă plus sau minus lângă „Începutul” și „Sfârșitul”. Fiecare apăsare mută cu o secundă. Sau pornește filmarea, oprește-o unde vrei și apasă „Pune-l aici”.', where: ['trim', 'cut'], show: 'start', words: 'inceput sfarsit secunda muta plus minus' },
  scot: { q: 'Cum șterg ceva din mijloc?', a: 'Apasă „Scoate o bucată”. Alegi de unde până unde să se șteargă. Partea cu dungi dispare, iar restul se lipește la loc.', where: ['cut'], show: 'tool-cut', words: 'sterg mijloc bucata reclama scot elimin' },
  margini: { q: 'Cum tai marginile?', a: 'Apasă „Taie marginile”. Cu plus tai mai mult dintr-o parte, cu minus pui la loc. Ce rămâne luminos se păstrează.', where: ['crop'], show: 'tool-crop', words: 'margini decupez crop colt deget imagine mare' },
  rotesc: { q: 'Filmarea stă pe o parte. Ce fac?', a: 'Apasă „Rotește”, apoi „Spre stânga” sau „Spre dreapta” până când stă drept.', where: ['rot'], show: 'tool-rot', words: 'rotesc parte stramb intors culcat drept' },
  sunet: { q: 'Cum schimb sunetul?', a: 'Apasă „Sunet”. Cu plus se aude mai tare, cu minus mai încet. „Oprește sunetul” face filmarea mută.', where: ['vol'], show: 'tool-vol', words: 'sunet tare incet mut volum aud opresc' },
  separ: { q: 'Cum salvez doar muzica?', a: 'Apasă „Separă sunetul” și alege „Doar sunetul”. Primești un fișier MP3, ca o melodie, pe care îl poți asculta oriunde.', where: ['sep'], show: 'tool-sep', words: 'muzica separ sunet mp3 extrag voce cantec' },
  lipesc: { q: 'Cum pun două filmări una după alta?', a: 'Apasă „Lipește” și alege filmarea care să vină după. Poți repeta de câte ori vrei.', where: ['join'], show: 'tool-join', words: 'lipesc unesc doua adaug impreuna' },
  gresit: { q: 'Am greșit ceva. Cum repar?', a: 'Apasă „Înapoi un pas”, jos în stânga. Fiecare apăsare repară încă o schimbare, oricât de multe ai făcut.', where: ['edit', 'trim', 'cut', 'crop', 'rot', 'vol', 'sep', 'join'], show: 'undo', words: 'gresit repar inapoi anulez undo refac' },
  salvez: { q: 'Cum salvez?', a: 'Apasă butonul verde „Salvează”. Dacă nu știi ce să alegi, lasă „Video obișnuit” și apasă „Salvează acum”. Merge aproape peste tot.', where: ['save'], show: 'save-now', words: 'salvez pastrez gata termin export' },
  trimit: { q: 'Vreau să-l trimit pe WhatsApp.', a: 'Alege „Video mai mic”. Se trimite mai repede și ocupă mai puțin loc pe telefon.', where: ['save', 'done'], show: 'c-small', words: 'whatsapp email trimit mic nepoti facebook' },
  unde: { q: 'Unde găsesc filmarea salvată?', a: 'În folderul Videoclipuri, apoi Lyra. După ce salvezi, butonul „Deschide folderul” te duce direct acolo.', where: ['done'], show: 'folder', words: 'unde gasesc salvat folder videoclipuri pierdut' },
  tutorial: { q: 'Vreau să văd din nou tutorialul.', a: 'Apasă „Tutorial”, sus în dreapta. Folosește o filmare de probă, așa că lucrul tău rămâne neatins.', where: [], show: 'tutorial', words: 'tutorial invat lectie pas' },
  lyra: { q: 'Cine ești tu?', a: 'Sunt Lyra. Stau aici jos pe fiecare ecran. Când nu știi ce să faci, apasă pe mine.', where: [], show: 'lyra', words: 'cine lyra caine ajutor' },
};

// Tutorial chapters. Each one can start on its own (setup), so it can be stopped and resumed.
// A step ends only when the user does the thing (ev), never on a timer.
const CHAPTERS = [
  { name: 'Fă cunoștință cu Lyra', at: 'open', steps: [
    { t: 'lyra', ev: 'help-open', txt: 'Eu sunt Lyra și stau mereu aici jos. Când ai o întrebare, apasă pe mine. Încearcă acum!' },
    { t: 'help-close', ev: 'help-close', txt: 'Vezi? Aici găsești răspunsuri. Acum apasă „Închide”.' } ] },
  { name: 'Deschide o filmare', at: 'open', steps: [
    { t: 'choose', ev: 'picker', txt: 'Orice începe de aici. Apasă butonul mare.' },
    { t: 'pick-munte', ev: 'opened', txt: 'Acestea sunt filmări de probă. Apasă pe „Vacanță la munte”.' } ] },
  { name: 'Pornește și oprește', at: 'edit', steps: [
    { t: 'play', ev: 'play', txt: 'Apasă „Pornește” ca să vezi filmarea.' },
    { t: 'play', ev: 'pause', txt: 'Foarte bine! Același buton o și oprește. Apasă-l încă o dată.' } ] },
  { name: 'Scurtează filmarea', at: 'edit', steps: [
    { t: 'tool-trim', ev: 'tool', txt: 'Hai să o facem mai scurtă. Apasă „Scurtează”.' },
    { t: 'start', ev: 'draft', times: 3, txt: 'Alegem unde începe. Apasă pe plus, lângă „Începutul”.' },
    { t: 'ok', ev: 'commit', txt: 'Partea întunecată de pe bandă nu se va mai vedea. Apasă „Gata”.' } ] },
  { name: 'Repară o greșeală', at: 'edited', steps: [
    { t: 'undo', ev: 'undo', txt: 'Te-ai răzgândit? Nu-i nimic. Apasă „Înapoi un pas” și totul revine cum era.' } ] },
  { name: 'Salvează', at: 'edited', steps: [
    { t: 'save', ev: 'save-screen', txt: 'Când ești mulțumit, apasă butonul verde.' },
    { t: 'save-now', ev: 'saving', txt: '„Video obișnuit” e ales deja și merge aproape peste tot. Apasă „Salvează acum”.' },
    { t: 'progress', ev: 'saved', txt: 'Acum aștept împreună cu tine. Nu trebuie să apeși nimic.' } ] },
];
