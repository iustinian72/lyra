# Records Lyra's answers ahead of time with a free Romanian voice (Piper, voice "mihai", CC0), so the app can read aloud on any computer.
#   pip install piper-tts, download ro_RO-mihai-medium.onnx(.json), then:  python scripts/make-voice.py path/to/voice.onnx
# Only texts that changed since the last run are recorded again.
import hashlib, json, os, re, subprocess, sys, tempfile, wave
from concurrent.futures import ThreadPoolExecutor
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(root, 'ui', 'voce'); os.makedirs(out, exist_ok=True)
node = os.environ.get('NODE', 'node')
texts = json.loads(subprocess.run([node, '-e', "const s=require('fs').readFileSync(process.argv[1],'utf8');const{TOPICS,PARTS}=new Function(s+';return{TOPICS,PARTS}')();const o={};for(const[k,t]of Object.entries(TOPICS))o[k]=t.q+' '+t.a;PARTS.forEach((p,i)=>p.steps.forEach((s,j)=>o[`p${i}-${j}`]=(j?'':`Partea ${i+1}: ${p.name}. `)+s.txt));process.stdout.write(JSON.stringify(o))", os.path.join(root, 'ui', 'content.js')], capture_output=True, check=True).stdout.decode('utf-8'))
def spoken(t):
    for a, b in [('456 devine singur 4:56', 'patru, cinci, șase devine singur patru minute și cincizeci și șase de secunde'), ('MP4', 'em pe patru'), ('MP3', 'em pe trei'), ('4K', 'patru ka'), ('DCIM', 'de ce i em'), ('WhatsApp', 'uotsap'), ('YouTube', 'iutub'), ('✕', 'iks'), ('0:45-4:56, 7:10-8:30', 'zero patruzeci și cinci, liniuță, patru cincizeci și șase'), ('0:45,3', 'zero, patruzeci și cinci virgulă trei'), ('0:45', 'zero patruzeci și cinci'), ('4:56', 'patru cincizeci și șase'), ('0:03', 'zero zero trei'), ('0:10', 'zero zece'), ('1:10', 'unu zece'), ('25 MB', 'douăzeci și cinci de megabaiți'), ('Ctrl', 'control'), (' JPG', ' jpg'), ('MOV, AVI, WMV, MKV', 'mov, avi'), ('WAV, ', '')]: t = t.replace(a, b)
    return re.sub(r'[„”…]', '', t)
def main():
    from piper import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(sys.argv[1]); known = {}; idx = os.path.join(out, 'index.json')
    if os.path.exists(idx): known = json.load(open(idx, encoding='utf-8'))
    todo = {k: t for k, t in texts.items() if known.get(k) != hashlib.sha1(spoken(t).encode()).hexdigest()[:12] or not os.path.exists(os.path.join(out, k + '.mp3'))}
    def one(kv):
        k, t = kv; f = os.path.join(tempfile.gettempdir(), f'lyra-voce-{k}.wav')
        with wave.open(f, 'wb') as w: voice.synthesize_wav(spoken(t), w, syn_config=SynthesisConfig(length_scale=1.12))
        subprocess.run([os.path.join(root, 'ffmpeg', 'ffmpeg.exe'), '-v', 'error', '-y', '-i', f, '-af', 'loudnorm=I=-17:TP=-2', '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', os.path.join(out, k + '.mp3')], check=True); os.remove(f); known[k] = hashlib.sha1(spoken(t).encode()).hexdigest()[:12]
    with ThreadPoolExecutor(3) as p: list(p.map(one, todo.items()))
    for f in os.listdir(out):
        if f.endswith('.mp3') and f[:-4] not in texts: os.remove(os.path.join(out, f))
    json.dump({k: v for k, v in known.items() if k in texts}, open(idx, 'w', encoding='utf-8'), indent=0, sort_keys=True); print(len(todo), 'recorded,', len(texts), 'in all,', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out)) >> 10, 'KB')
main()
