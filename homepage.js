'use strict';

const navLinks = document.querySelectorAll('.nav-list a');
const sections = document.querySelectorAll('.content-section[id]');
function updateNav() {
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 50;
  let active = 'intro';
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= 80) active = section.id;
  }
  if (atEnd) active = sections[sections.length - 1].id;
  navLinks.forEach(link => {
    const current = link.hash === '#' + active;
    link.classList.toggle('is-active', current);
    if (current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function updateProgress() {
  const range = document.documentElement.scrollHeight - window.innerHeight;
  const fraction = range > 0 ? window.scrollY / range : 0;
  document.getElementById('scrollProgress').style.width = (fraction * 100) + '%';
  document.getElementById('backToTop').classList.toggle('visible', window.scrollY > 300);
  updateNav();
}
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
window.addEventListener('load', updateProgress);
navLinks.forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    document.querySelector(link.hash)?.scrollIntoView({ block: 'start' });
  });
});

const newsToggle = document.getElementById('newsToggle');
const earlierNews = document.querySelectorAll('.news-list li:nth-child(n+5)');
function showNews(expanded) {
  earlierNews.forEach(item => { item.hidden = !expanded; });
  newsToggle.setAttribute('aria-expanded', String(expanded));
  newsToggle.textContent = expanded ? 'Show less ↑' : 'All news ↓';
  updateProgress();
}
showNews(false);
newsToggle.hidden = false;
newsToggle.addEventListener('click', () => showNews(newsToggle.getAttribute('aria-expanded') !== 'true'));
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('has-js');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible-section');
        observer.unobserve(entry.target);
      }
    }
  });
  document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));
}

// Starfield and diffusion background
const pageStarfield = document.getElementById('pageStarfield');
const pageStarContext = pageStarfield ? pageStarfield.getContext('2d', { alpha: true }) : null;
if (pageStarfield && pageStarContext) {
  const reducePageStarMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pageStars = [];
  let pageStarWidth = 1;
  let pageStarHeight = 1;
  let pageStarFrame = 0;
  let pageStarPreviousTime = performance.now();

  // A procedural reverse-diffusion illustration. The clean sample is a
  // folded surface. Each point retains its own Gaussian noise coordinates.
  const surface = document.createElement('canvas');
  const field = document.getElementById('field');
  const glow = document.createElement('canvas');
  glow.className = 'glow';
  const blur = glow.getContext('2d');
  field.append(surface,glow);
  const ink = surface.getContext('2d');
  const tau = Math.PI * 2;
  const smooth = u => {
    u = Math.min(1, Math.max(0, u));
    return u * u * (3 - 2 * u);
  };
  function normal() {
    return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.sin(tau * Math.random());
  }
  function fold(x, v, layer) {
    const a = x * tau;
    const bell = z => Math.exp(-z*z);
    if (layer === 0) {
      const base = 690 - 412*bell((x-1.03)/.236) - 350*bell((x+.055)/.233) + 24*Math.sin(1.5*a+1);
      return base + v*108 + 96*Math.sin(1.39*a+v*2.87+.63)*(.67+.33*Math.cos(a))
          + 27*Math.sin(2.33*a-2*v) + 8*Math.sin(4*a+v*5.2);
    }
    if (layer === 1) {
      return 710-233*bell((x-.97)/.16)-135*bell((x-.06)/.19) + 145*v
          + 88*Math.cos(a*1.45-4*v+.9)+38*Math.sin(1.8*a+v*4);
    }
    return 681-242*bell((x-1.04)/.22)-232*bell((x+.04)/.299)+v*158
        +94*Math.sin(1.6*a+v*2.94+3.8)+75*Math.cos(1.66*a+v*5+.1);
  }

  let cloud, pixels, clock = 0;
  function buildSurface() {
    const mobile = pageStarWidth <= 900;
    const height = mobile ? 310 : pageStarHeight;
    const scale = Math.min(devicePixelRatio, 1.65, 2240 / pageStarWidth);
    const w = surface.width = Math.round(pageStarWidth * scale);
    const h = surface.height = Math.round(height * scale);
    glow.width = Math.round(pageStarWidth/3);
    glow.height = Math.round(height/3);
    blur.imageSmoothingQuality = 'high';
    pixels = ink.createImageData(w, h);
    // Silver-blue ink. Only the accumulated opacity changes each frame.
    const color = pixels.data;
    for (let i = 0; i < color.length; i += 4) {
      color[i] = 210;
      color[i+1] = 225;
      color[i+2] = 250;
    }
    const n = Math.min(215000, Math.max(18500, Math.round(pageStarWidth * height * .138)));
    const factor = (w*h / n) * 7.6;
    cloud = new Float32Array(n * 10);
    for (let i = 0; i < cloud.length; i += 10) {
      const u = Math.random(), v = Math.random(), choice = Math.random();
      const layer = choice < .58 ? 0 : choice < .82 ? 1 : 2;
      // A few bright filaments give each sheet a visible weave.
      const strand = Math.random() < .72;
      const depth = strand ? Math.round(v*31)/31 : v;
      const y = fold(u, depth, layer) / 960;
      const spread = strand ? .00038 : .002 + Math.pow(Math.random(), 5)*.034;
      const phase = u*tau*1.6+depth*3.1+layer;
      cloud[i] = u;
      cloud[i+1] = y + normal()*spread;
      cloud[i+2] = normal();
      cloud[i+3] = normal();
      cloud[i+4] = normal();
      cloud[i+5] = normal();
      cloud[i+6] = Math.cos(phase);
      cloud[i+7] = Math.sin(phase);
      cloud[i+8] = factor * (.17 + 2.85 * Math.pow(Math.random(), 3)) * (layer===0 ? 1 : .66);
      cloud[i+9] = layer;
    }
  }

  function drawWave(t) {
    const w = surface.width, h = surface.height;
    const phase = t % 18;
    // Seven seconds of denoising, a long quiet hold, then diffuse again.
    const progress = smooth((phase-.35)/7) * (1-smooth((phase-13)/5));
    const levels = [0,1,2].map(index => {
      const falloff = [5.6, 2.8, 1.4][index];
      const sigma = Math.pow(1-progress, falloff);
      return {sigma, signal:Math.sqrt(1-sigma*sigma)};
    });
    const a = Math.cos(t*.078), b = Math.sin(t*.078);
    const c = Math.cos(t*.38), d = Math.sin(t*.38);
    const light = .99 + .12*progress;
    glow.style.opacity = .11 + .52*progress;
    const data = pixels.data;
    for(let j=3;j<data.length;j+=4)data[j]=0;
    for(let i=0;i<cloud.length;i+=10){
      const {sigma, signal} = levels[cloud[i+9]];
      const swell = .011*signal;
      const dx = cloud[i+2]*a + cloud[i+3]*b;
      const dy = cloud[i+4]*a + cloud[i+5]*b;
      const x = cloud[i] + .12*sigma*dx;
      const y = .515 + signal*(cloud[i+1]-.515) + .255*sigma*dy
              + swell*(cloud[i+6]*c+cloud[i+7]*d);
      if(y<=0 || y>=1)continue;
      const fx = (x-Math.floor(x))*(w-1), fy = y*(h-1);
      const ix = fx|0, iy = fy|0;
      const s = fx-ix, r = fy-iy;
      const k = 4*(iy*w+ix)+3, next = k+4*w;
      const p = light*cloud[i+8];
      data[k]      += p*(1-s)*(1-r);
      data[k+4]    += p*s*(1-r);
      data[next]   += p*(1-s)*r;
      data[next+4] += p*s*r;
    }
    ink.putImageData(pixels,0,0);
    blur.globalCompositeOperation = 'copy';
    blur.drawImage(surface,0,0,glow.width,glow.height);
  }

  function rebuildPageStars() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
    pageStarWidth = Math.max(1, window.innerWidth);
    pageStarHeight = Math.max(1, window.innerHeight);
    pageStarfield.width = Math.round(pageStarWidth * ratio);
    pageStarfield.height = Math.round(pageStarHeight * ratio);
    pageStarContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    buildSurface();
    const starCount = pageStarWidth < 700
      ? Math.min(110, Math.max(72, Math.round((pageStarWidth * pageStarHeight) / 6200)))
      : Math.min(210, Math.max(125, Math.round((pageStarWidth * pageStarHeight) / 6200)));
    pageStars.length = 0;
    for (let index = 0; index < starCount; index += 1) {
      const depth = 0.35 + Math.random() * 0.65;
      const major = index < 8;
      const medium = !major && index < 26;
      pageStars.push({
        x: Math.random() * pageStarWidth,
        y: Math.random() * pageStarHeight,
        size: major ? 1.3 + Math.random() * 0.55 : medium ? 0.8 + Math.random() * 0.4 : 0.34 + depth * 0.62,
        alpha: major ? 0.72 + Math.random() * 0.2 : medium ? 0.38 + Math.random() * 0.2 : 0.14 + depth * 0.26,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.28 + Math.random() * 0.46,
        velocityX: 1.8 + depth * 4.2,
        velocityY: -0.5 + Math.random(),
        major: major
      });
    }
    drawPageStars(performance.now(), false);
  }

  function drawPageStars(now, advance) {
    const elapsed = advance ? Math.min(0.12, Math.max(0, (now - pageStarPreviousTime) / 1000)) : 0;
    pageStarPreviousTime = now;
    clock += elapsed;
    const seconds = reducePageStarMotion.matches ? 9 : clock;
    pageStarContext.clearRect(0, 0, pageStarWidth, pageStarHeight);
    drawWave(seconds);
    pageStars.forEach(function (star) {
      if (advance) {
        star.x += star.velocityX * elapsed;
        star.y += star.velocityY * elapsed;
        if (star.x > pageStarWidth + 18) star.x = -18;
        if (star.y > pageStarHeight + 18) star.y = -18;
        if (star.y < -18) star.y = pageStarHeight + 18;
      }
      const twinkle = 0.8 + Math.sin(seconds * star.twinkleSpeed + star.phase) * 0.2;
      const alpha = star.alpha * twinkle * (.39+.61*Math.abs(star.x / pageStarWidth * 2-1));
      if (star.major) {
        const haloRadius = 8 + star.size * 4.2;
        const halo = pageStarContext.createRadialGradient(star.x, star.y, 0, star.x, star.y, haloRadius);
        halo.addColorStop(0, 'rgba(255,255,255,' + alpha * 0.28 + ')');
        halo.addColorStop(0.14, 'rgba(205,205,205,' + alpha * 0.16 + ')');
        halo.addColorStop(0.44, 'rgba(205,205,205,' + alpha * 0.045 + ')');
        halo.addColorStop(1, 'rgba(205,205,205,0)');
        pageStarContext.fillStyle = halo;
        pageStarContext.beginPath();
        pageStarContext.arc(star.x, star.y, haloRadius, 0, Math.PI * 2);
        pageStarContext.fill();
      }
      pageStarContext.fillStyle = 'rgba(205,205,205,' + alpha + ')';
      pageStarContext.beginPath();
      pageStarContext.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      pageStarContext.fill();
      if (star.major) {
        pageStarContext.fillStyle = 'rgba(255,255,255,' + Math.min(1, 0.18 + alpha * 0.6) + ')';
        pageStarContext.beginPath();
        pageStarContext.arc(star.x, star.y, Math.max(0.5, star.size * 0.42), 0, Math.PI * 2);
        pageStarContext.fill();
      }
    });
  }

  function animatePageStars(now) {
    pageStarFrame = 0;
    if (now - pageStarPreviousTime >= 32) drawPageStars(now, true);
    startPageStars();
  }

  function startPageStars() {
    if (!pageStarFrame && !document.hidden && !reducePageStarMotion.matches) {
      pageStarFrame = requestAnimationFrame(animatePageStars);
    }
  }

  function syncPageStarMotion() {
    if (pageStarFrame) cancelAnimationFrame(pageStarFrame);
    pageStarFrame = 0;
    pageStarPreviousTime = performance.now();
    if (reducePageStarMotion.matches) drawPageStars(pageStarPreviousTime, false);
    else startPageStars();
  }

  window.addEventListener('resize', rebuildPageStars);
  if (reducePageStarMotion.addEventListener) reducePageStarMotion.addEventListener('change', syncPageStarMotion);
  else reducePageStarMotion.addListener(syncPageStarMotion);
  document.addEventListener('visibilitychange', syncPageStarMotion);
  rebuildPageStars();
  startPageStars();
}
