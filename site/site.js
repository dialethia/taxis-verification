// Decorative plots, drawn locally in a fixed coordinate system.
const tau = Math.PI * 2;
const {sin, cos, PI} = Math;
function draw(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = canvas.getContext('2d');
  const mode = canvas.dataset.art;
  const hero = mode === 'wave';
  const unit = Math.min(w / (hero ? 640 : 320), h / (hero ? 420 : 175));
  c.scale(scale, scale);
  c.translate(w / 2, h / 2 + (hero ? 0 : 14));
  c.scale(unit,unit);
  c.lineJoin = 'round';
  const gold = '#ffad38', pale = '#ffd48b', dim = '#796448';
  function line(points, color, width = 1) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x,y);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function plot(count, fn, color, width) {
    line(Array.from({length:count+1},(_,i)=>fn(i/count)),color,width);
  }
  function dot(x,y,r=3) {
    c.beginPath(); c.arc(x,y,r,0,tau);
    c.fillStyle = pale; c.shadowColor = gold; c.shadowBlur = 12;
    c.fill(); c.shadowBlur = 0;
  }
  if (hero) {
    for (const x of [-244,244]) for (const y of [-160,160]) {
      line([[x-4,y],[x+4,y]],dim);
      line([[x,y-4],[x,y+4]],dim);
    }
    c.rotate(-0.22);
    // A bundle of filaments around a figure eight. The twist separates
    // the two lobes and brings the strands together at the crossing.
    for (let i=0; i<94; i++) {
      const u = i/93;
      const phase = u * tau;
      const ink = c.createLinearGradient(-260,0,260,0);
      ink.addColorStop(0,'#df5c0d');
      ink.addColorStop(.26,'#ffad38');
      ink.addColorStop(.53,'#ff7815');
      ink.addColorStop(.78,'#ffbd53');
      ink.addColorStop(1,'#ef6909');
      c.globalAlpha = .33 + .46 * (.5+.5*cos(phase));
      plot(500, t => {
        const a = t*tau;
        const b = phase + 3*a;
        const r = 18+51*sin(a)**2;
        const x = 215*sin(a)+r*cos(b)*sin(a)+25*cos(a);
        const y = 91*sin(2*a)+r*sin(b)+20*cos(a);
        return [x,y];
      }, ink, .82);
    }
    c.globalAlpha = 1;
    return;
  }
  c.setLineDash([2,5]);
  line([[-140,0],[140,0]],dim);
  c.setLineDash([]);
  if (mode === 'claimant') {
    for (const side of [-1,1]) {
      for (let i=0;i<25;i++) {
        const spread = (i-12)*1.65;
        plot(120,t=>[222*t-111,side*44*(1+cos(PI*t))/2+spread*sin(tau*t)],side<0?'#a3bde899':'#ff9a32bb',.9);
      }
      dot(-111,side*44,4);
    }
    dot(111,0,5);
  } else if (mode === '75eth') {
    for (let i=0;i<=18;i++) {
      const t=i/18, x = 35*cos(t*PI), y = 13*sin(t*PI);
      line([[0,-57],[x,4-y],[0,22],[x,4+y],[0,-57]],i%6?'#eb8a2a99':gold,.85);
      line([[x,12+y],[0,61],[x,12-y]],i%6?'#ec862d99':gold,.85);
    }
    line([[-35,12],[0,30],[35,12]],pale,1.3);
    line([[-35,4],[0,-9],[35,4]],gold);
    dot(-82,0);dot(82,0);
  } else if (mode === 'tripwire') {
    for (let i=0;i<=35;i++) {
      const f=i/35;
      plot(150,t=>[(t-.5)*200, sin(t*PI)*sin(2*tau*t+f*2.6)*44], i%7?'#ef8a2fb0':pale,.8);
    }
    dot(-100,0,4);dot(100,0,4);
  } else {
    for (let i=0;i<3;i++) {
      const y = 26-26*i;
      c.beginPath(); c.moveTo(-66,y);c.lineTo(0,y-28);c.lineTo(66,y);c.lineTo(0,y+28);c.closePath();
      c.fillStyle='#241a10';c.fill();
      for(let j=-60;j<=60;j+=5) {
        const d=28*(1-Math.abs(j)/66);
        line([[j,y-d],[j,y+d]],'#fc9b305e',.9);
      }
      line([[-66,y],[0,y-28],[66,y],[0,y+28],[-66,y]],gold,1.15);
    }
    dot(0,-26,4);dot(0,54);
  }
}
const observer = new ResizeObserver(entries=>entries.forEach(({target})=>draw(target)));
document.querySelectorAll('canvas').forEach(canvas=>observer.observe(canvas));

for (const button of document.querySelectorAll('[data-copy]')) {
  button.setAttribute('aria-live','polite');
  button.addEventListener('click',async()=>{
    const code = button.closest('.code').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent='Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = getSelection();
      selection.removeAllRanges(); selection.addRange(range);
      button.textContent='Selected';
    }
    setTimeout(()=>{button.textContent='Copy';},2000);
  });
}

const filters = document.querySelector('.filters');
if (filters) {
  const hint = document.getElementById('hint');
  const labels = {
    all: hint.textContent,
    shared: 'Bytes 1–32 are identical. A ends here. B uses these bytes for the claimant key.',
    digest: 'Only B carries bytes 33–64. They match the expected digest of the Vending statement.'
  };
  filters.hidden = false;
  for (const button of filters.children) {
    button.addEventListener('click', () => {
      for (const option of filters.children) option.setAttribute('aria-pressed', String(button === option));
      document.querySelector('.pair').dataset.focus = button.dataset.part;
      hint.textContent = labels[button.dataset.part];
    });
  }
}
