/* =============================================================
   HOKKAI — Hero scenes (WebGL, ray-marched in real time)
   • Ice Cream : a waffle cone with two hand-scooped rounds,
                 a slow strawberry drip and sprinkles, turning
   • Chocolate : a cream ceramic cup on a saucer, a ribbon of
                 molten chocolate pouring in, swirling surface,
                 rising steam and floating chocolate squares
   Falls back to a still photo if WebGL is not available.
============================================================= */
(function () {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const COMMON = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec3 uOff; uniform float uScale;
const float CAMZ = 8.5; const float FOC = 2.0;
float hash(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z) - 0.5; }
float smin(float a, float b, float k){ float h = clamp(0.5+0.5*(b-a)/k,0.0,1.0); return mix(b,a,h) - k*h*(1.0-h); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0); return length(pa-ba*h)-r; }
float sdRoundCyl(vec3 p, float ra, float h, float rb){ vec2 d = vec2(length(p.xz)-ra+rb, abs(p.y)-h+rb); return min(max(d.x,d.y),0.0)+length(max(d,0.0))-rb; }
float sdRoundBox(vec3 p, vec3 b, float r){ vec3 q = abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0)-r; }
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
`;

  /* ---------------- ICE CREAM ---------------- */
  const ICE = COMMON + `
float sdCone(vec3 p, float h, float r1, float r2){
  vec2 q = vec2(length(p.xz), p.y); vec2 k1 = vec2(r2,h); vec2 k2 = vec2(r2-r1,2.0*h);
  vec2 ca = vec2(q.x-min(q.x,(q.y<0.0)?r1:r2), abs(q.y)-h);
  vec2 cb = q - k1 + k2*clamp(dot(k1-q,k2)/dot(k2,k2),0.0,1.0);
  float s = (cb.x<0.0 && ca.y<0.0) ? -1.0 : 1.0; return s*sqrt(min(dot(ca,ca),dot(cb,cb))); }

float scoop(vec3 p, float r, float sd){
  float d = length(p) - r;
  d += 0.028*noise(p*6.0+sd) + 0.012*noise(p*15.0+sd*2.0) + 0.005*noise(p*34.0);
  float a = atan(p.z,p.x);
  vec2 q = vec2(length(p.xz) - (r*0.95 + 0.04*sin(a*9.0+sd) + 0.02*sin(a*17.0+sd*3.0)), p.y + r*0.44 + 0.035*sin(a*7.0+sd));
  float lip = length(q) - (0.105 + 0.025*sin(a*13.0+sd) + 0.012*noise(p*20.0));
  d = smin(d, lip, 0.09);
  return max(d, -(p.y + r*0.66));
}
vec2 opU(vec2 a, vec2 b){ return a.x<b.x ? a : b; }
float drip(float t){ return 0.18 + 0.34*smoothstep(0.0,1.0,fract(t*0.07)) ; }

vec2 map(vec3 p){
  p -= uOff; p /= uScale;
  p.xz *= rot(uTime*0.32 + uMouse.x*0.6);
  p.yz *= rot(-0.08 + uMouse.y*0.12);
  p.y -= 0.06*sin(uTime*0.9);
  // waffle cone
  vec3 cp = p - vec3(0.0,-1.28,0.0);
  float cone = sdCone(cp, 0.86, 0.035, 0.6);
  float a = atan(p.z,p.x)/6.2831853;
  float g1 = fract(a*14.0 + p.y*1.9), g2 = fract(a*14.0 - p.y*1.9);
  float gr = min(min(g1,1.0-g1), min(g2,1.0-g2));
  cone += 0.022*(1.0 - smoothstep(0.0,0.11,gr));
  vec2 q = vec2(length(p.xz)-0.6, p.y+0.42);
  float rim = length(q) - 0.07;
  vec2 res = vec2(min(cone, rim)*0.8, 1.0);
  // scoops
  float s1 = scoop(p - vec3(0.0,-0.2,0.0), 0.67, 1.3);
  res = opU(res, vec2(s1*0.75, 2.0));
  vec3 c2 = vec3(0.05,0.66,0.0);
  float s2 = scoop(p - c2, 0.57, 4.7);
  float L = drip(uTime);
  float dr = sdCapsule(p, vec3(0.33,0.42,0.36), vec3(0.43,0.42-L,0.44), 0.05);
  dr = smin(dr, length(p - vec3(0.43,0.40-L,0.44)) - 0.072, 0.05);
  s2 = smin(s2, dr, 0.06);
  res = opU(res, vec2(s2*0.75, 3.0));
  // sprinkles on the top scoop
  if (length(p - c2) < 0.75) {
    float sp = 1e5; float id = 0.0;
    for (int i = 0; i < 11; i++) {
      float fi = float(i);
      float th = fi*2.39996 + 0.4; float ph = 0.18 + 0.75*fract(fi*0.618);
      vec3 dir = vec3(cos(th)*sin(ph*1.4), cos(ph*1.4), sin(th)*sin(ph*1.4));
      vec3 cen = c2 + dir*0.585;
      vec3 tan1 = normalize(cross(dir, vec3(sin(fi*3.1),0.3,cos(fi*1.7))));
      float d = sdCapsule(p, cen - tan1*0.05, cen + tan1*0.055, 0.024);
      if (d < sp) { sp = d; id = fi; }
    }
    res = opU(res, vec2(sp, 10.0 + id));
  }
  res.x *= uScale;
  return res;
}

vec3 calcN(vec3 p){ const vec2 e = vec2(1.0,-1.0)*0.0015;
  return normalize(e.xyy*map(p+e.xyy).x + e.yyx*map(p+e.yyx).x + e.yxy*map(p+e.yxy).x + e.xxx*map(p+e.xxx).x); }
float shadow(vec3 ro, vec3 rd){ float res=1.0, t=0.03; for(int i=0;i<26;i++){ float h=map(ro+rd*t).x; res=min(res, 9.0*h/t); t+=clamp(h,0.02,0.25); if(res<0.002||t>4.0) break; } return clamp(res,0.0,1.0); }
float ao(vec3 p, vec3 n){ float o=0.0, s=1.0; for(int i=0;i<5;i++){ float h=0.02+0.11*float(i); o+=(h-map(p+n*h).x)*s; s*=0.75; } return clamp(1.0-2.2*o,0.0,1.0); }

vec3 sprCol(float id){ float k = mod(id,5.0);
  return k<1.0 ? vec3(1.0,0.86,0.25) : k<2.0 ? vec3(0.35,0.62,1.0) : k<3.0 ? vec3(1.0,1.0,0.98) : k<4.0 ? vec3(0.95,0.32,0.45) : vec3(0.45,0.85,0.55); }

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*uRes)/uRes.y;
  vec3 ro = vec3(0.0,0.0,CAMZ);
  vec3 rd = normalize(vec3(uv, -FOC));
  // bounding sphere
  vec3 bc = uOff + vec3(0.0,-0.3,0.0)*uScale; float br = 2.15*uScale;
  vec3 oc = ro - bc; float b = dot(oc,rd); float c = dot(oc,oc) - br*br; float h = b*b - c;
  if (h < 0.0) { gl_FragColor = vec4(0.0); return; }
  float t = max(0.0, -b - sqrt(h)); float tmax = -b + sqrt(h);
  vec2 m = vec2(0.0); bool hit = false;
  for (int i = 0; i < 110; i++) { m = map(ro + rd*t); if (m.x < 0.0012*t) { hit = true; break; } t += m.x; if (t > tmax) break; }
  if (!hit) { gl_FragColor = vec4(0.0); return; }
  vec3 p = ro + rd*t; vec3 n = calcN(p);
  // local coords for texturing
  vec3 lp = (p - uOff)/uScale; lp.xz *= rot(uTime*0.32 + uMouse.x*0.6);
  vec3 alb; float spec = 0.18, sss = 0.0, gloss = 30.0;
  if (m.y < 1.5) {
    float a = atan(lp.z,lp.x)/6.2831853;
    float g1 = fract(a*14.0 + lp.y*1.9), g2 = fract(a*14.0 - lp.y*1.9);
    float gr = min(min(g1,1.0-g1), min(g2,1.0-g2));
    alb = mix(vec3(0.62,0.34,0.12), vec3(0.89,0.63,0.33), smoothstep(0.0,0.14,gr));
    alb *= 0.9 + 0.2*noise(lp*30.0);
    spec = 0.06; gloss = 12.0;
  } else if (m.y < 2.5) {
    alb = vec3(0.70,0.82,0.46);
    alb *= 0.94 + 0.12*noise(lp*7.0);
    alb = mix(alb, vec3(0.42,0.55,0.22), smoothstep(0.36,0.48,noise(lp*48.0))*0.8);
    alb = mix(alb, vec3(0.72,0.55,0.35), smoothstep(0.4,0.48,noise(lp*61.0+9.0))*0.7);
    sss = 0.35;
  } else if (m.y < 3.5) {
    alb = vec3(1.0,0.70,0.76);
    float rip = smoothstep(0.18,0.34, noise(lp*vec3(5.0,9.0,5.0)+7.0));
    alb = mix(alb, vec3(0.86,0.16,0.30), rip*0.75);
    alb = mix(alb, vec3(1.0,0.93,0.90), smoothstep(0.25,0.45,noise(lp*14.0))*0.3);
    sss = 0.4; spec = 0.26; gloss = 44.0;
  } else { alb = sprCol(m.y - 10.0); spec = 0.5; gloss = 60.0; }
  alb = toLin(alb);
  vec3 L = normalize(vec3(-0.55,0.75,0.62));
  float dif = clamp((dot(n,L)+0.3)/1.3,0.0,1.0);
  float sh = shadow(p + n*0.01, L);
  float o = ao(p, n);
  vec3 sky = mix(toLin(vec3(1.0,0.62,0.66)), toLin(vec3(1.0,0.98,0.95)), n.y*0.5+0.5);
  vec3 col = alb * (sky*0.55*o + vec3(1.25,1.12,1.0)*dif*mix(0.25,1.0,sh));
  col += alb * sss * toLin(vec3(1.0,0.75,0.7)) * pow(clamp(dot(-n,L)*0.5+0.5,0.0,1.0),2.0) * 0.6;
  vec3 hv = normalize(L - rd);
  col += spec * pow(max(dot(n,hv),0.0), gloss) * sh * vec3(1.0,0.97,0.93);
  float fr = pow(1.0 - max(dot(n,-rd),0.0), 3.0);
  col += fr * o * toLin(vec3(1.0,0.86,0.9)) * 0.45;
  vec3 L2 = normalize(vec3(0.8,0.2,-0.6));
  col += alb * clamp(dot(n,L2),0.0,1.0) * toLin(vec3(1.0,0.72,0.55)) * 0.35;
  col = col/(1.0+col*0.18);
  col = pow(col, vec3(1.0/2.2));
  gl_FragColor = vec4(col, 1.0);
}`;

  /* ---------------- HOT CHOCOLATE ---------------- */
  const CHOC = COMMON + `
float level(){ return 0.56; }
float ripple(vec2 xz){ vec2 s = xz - vec2(0.12,0.05); float r = length(s);
  return 0.022*sin(r*22.0 - uTime*5.0)*exp(-r*2.2) + 0.008*sin(xz.x*9.0+uTime*1.3)*sin(xz.y*8.0-uTime); }
vec3 chunkPos(int i){
  if (i==0) return vec3(-1.55, 1.75 + 0.08*sin(uTime*1.1), -0.6);
  if (i==1) return vec3(1.65, 1.95 + 0.07*sin(uTime*0.9+2.0), -0.9);
  return vec3(-1.45, -0.55 + 0.06*sin(uTime*1.3+4.0), 1.0); }
float chunk(vec3 p, int i){
  vec3 q = p - chunkPos(i); float fi = float(i);
  q.xy *= rot(uTime*0.35 + fi*2.0); q.yz *= rot(uTime*0.27 + fi);
  float d = sdRoundBox(q, vec3(0.30,0.30,0.085), 0.035);
  float groove = min(abs(q.x), abs(q.y)) - 0.012;
  d = max(d, -max(groove, -(q.z - 0.06)) );
  return d; }

vec2 map(vec3 p){
  p -= uOff; p /= uScale;
  p.xz *= rot(-0.5 + uMouse.x*0.5 + 0.12*sin(uTime*0.25));
  vec3 q = p - vec3(0.0,-0.15,0.0);
  // the cup
  float outer = sdRoundCyl(q, 0.93, 0.74, 0.07);
  float inner = sdRoundCyl(q - vec3(0.0,0.22,0.0), 0.84, 0.74, 0.05);
  float cup = max(outer, -inner);
  vec3 hq = q - vec3(1.0,0.06,0.0);
  float handle = length(vec2(length(hq.xy)-0.34, hq.z)) - 0.085;
  handle = max(handle, -(length(q.xz)-0.9));
  cup = smin(cup, handle, 0.05);
  // saucer
  vec3 sq = p - vec3(0.0,-0.94,0.0);
  float rr = length(sq.xz);
  float sau = sdRoundCyl(sq - vec3(0.0, 0.03*smoothstep(0.9,1.5,rr), 0.0), 1.52, 0.035, 0.03);
  vec2 res = vec2(min(cup, sau), 1.0);
  // chocolate in the cup
  float liq = max(q.y - (level() + ripple(q.xz)), length(q.xz) - 0.845);
  liq = max(liq, -(q.y + 0.4));
  // the pour
  vec3 s = p - vec3(0.12, 0.0, 0.05);
  s.x += 0.035*sin(p.y*2.2 + uTime*2.6) * smoothstep(0.3,2.0,p.y);
  float rad = 0.05 + 0.035*smoothstep(0.4,4.5,p.y) + 0.005*sin(p.y*7.0 - uTime*9.0) + 0.003*sin(p.y*19.0 - uTime*17.0);
  float stream = length(s.xz) - rad;
  stream = max(stream, -(p.y - 0.15));
  vec2 sk = vec2(length(q.xz - vec2(0.12,0.05)) - (0.15 + 0.04*sin(uTime*7.0)), q.y - level() - 0.01);
  float crown = length(sk) - 0.028;
  float choc = smin(smin(liq, stream, 0.09), crown, 0.04);
  res = choc < res.x ? vec2(choc, 2.0) : res;
  // floating squares
  float ch = min(chunk(p,0), min(chunk(p,1), chunk(p,2)));
  res = ch < res.x ? vec2(ch, 3.0) : res;
  res.x *= uScale * 0.85;
  return res;
}
vec3 calcN(vec3 p){ const vec2 e = vec2(1.0,-1.0)*0.0015;
  return normalize(e.xyy*map(p+e.xyy).x + e.yyx*map(p+e.yyx).x + e.yxy*map(p+e.yxy).x + e.xxx*map(p+e.xxx).x); }
float shadow(vec3 ro, vec3 rd){ float res=1.0, t=0.03; for(int i=0;i<24;i++){ float h=map(ro+rd*t).x; res=min(res, 8.0*h/t); t+=clamp(h,0.02,0.3); if(res<0.002||t>5.0) break; } return clamp(res,0.0,1.0); }
float ao(vec3 p, vec3 n){ float o=0.0, s=1.0; for(int i=0;i<5;i++){ float h=0.02+0.12*float(i); o+=(h-map(p+n*h).x)*s; s*=0.75; } return clamp(1.0-2.0*o,0.0,1.0); }
vec3 env(vec3 r){ return mix(toLin(vec3(0.95,0.55,0.25)), toLin(vec3(1.0,0.96,0.88)), smoothstep(-0.3,0.7,r.y)) + vec3(1.2)*smoothstep(0.9,0.985,dot(r, normalize(vec3(-0.5,0.7,0.5)))); }
float n2(vec2 p){ return noise(vec3(p, 0.0)); }
float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.03; a*=0.5; } return s; }

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5*uRes)/uRes.y;
  vec3 ro = vec3(0.0, 2.6 + uMouse.y*0.6, CAMZ - 0.4);
  vec3 ta = vec3(0.0, 0.15, 0.0);
  vec3 cw = normalize(ta - ro), cu = normalize(cross(cw, vec3(0.0,1.0,0.0))), cv = cross(cu, cw);
  vec3 rd = normalize(uv.x*cu + uv.y*cv + FOC*cw);
  // steam (screen space, rising above the cup)
  vec3 top = uOff + vec3(-0.1,0.7,0.0)*uScale;
  vec3 dq = top - ro;
  vec2 tp = vec2(dot(dq,cu), dot(dq,cv)) * FOC/dot(dq,cw);
  vec2 sv = (uv - tp)/uScale;
  float steam = 0.0;
  if (sv.y > 0.0 && sv.y < 0.75 && abs(sv.x) < 0.35) {
    float w = sv.x + 0.05*sin(sv.y*9.0 - uTime*1.3);
    float f = fbm2(vec2(w*7.0, sv.y*3.5 - uTime*0.55));
    steam = smoothstep(0.0,0.35,f+0.12) * exp(-w*w/0.012) * smoothstep(0.0,0.08,sv.y) * (1.0 - smoothstep(0.25,0.72,sv.y)) * 0.55;
  }
  // bounds: cup region + the stream column above it
  vec3 bmin = uOff + vec3(-2.3,-1.25,-1.6)*uScale, bmax = uOff + vec3(2.3,6.0,1.6)*uScale;
  vec3 inv = 1.0/rd; vec3 t0 = (bmin-ro)*inv, t1 = (bmax-ro)*inv;
  vec3 tn = min(t0,t1), tf = max(t0,t1);
  float tN = max(max(tn.x,tn.y),tn.z), tF = min(min(tf.x,tf.y),tf.z);
  vec4 outc = vec4(vec3(1.0,0.98,0.95)*steam, steam);
  if (tF < max(tN,0.0)) { gl_FragColor = outc; return; }
  float t = max(tN, 0.0); vec2 m; bool hit = false;
  for (int i = 0; i < 120; i++) { m = map(ro + rd*t); if (m.x < 0.0012*t) { hit = true; break; } t += m.x; if (t > tF) break; }
  if (!hit) { gl_FragColor = outc; return; }
  vec3 p = ro + rd*t; vec3 n = calcN(p);
  vec3 lp = (p - uOff)/uScale; lp.xz *= rot(-0.5 + uMouse.x*0.5 + 0.12*sin(uTime*0.25));
  vec3 L = normalize(vec3(-0.5,0.7,0.5));
  float sh = shadow(p + n*0.01, L);
  float o = ao(p, n);
  vec3 refl = reflect(rd, n);
  float fr = 0.04 + 0.96*pow(1.0 - max(dot(n,-rd),0.0), 5.0);
  vec3 col;
  if (m.y < 1.5) {
    vec3 alb = toLin(vec3(0.97,0.94,0.89));
    float dif = clamp(dot(n,L),0.0,1.0);
    col = alb*(toLin(vec3(1.0,0.84,0.72))*0.5*o + vec3(1.15,1.08,1.0)*dif*mix(0.3,1.0,sh));
    col += env(refl)*mix(0.06,0.55,fr)*o;
  } else {
    vec3 alb = toLin(vec3(0.30,0.13,0.06));
    if (m.y < 2.5) {
      vec2 xz = lp.xz - vec2(0.0,0.0); float r = length(xz); float a = atan(xz.y, xz.x);
      float sw = sin(a*1.0 + r*15.0 - uTime*0.7);
      float cream = smoothstep(0.55,0.85,sw) * smoothstep(0.75,0.3,r) * (1.0 - step(0.4, abs(lp.y - 0.2)));
      alb = mix(alb, toLin(vec3(0.62,0.38,0.22)), cream*0.85);
    } else { alb = toLin(vec3(0.24,0.10,0.05)); }
    float dif = clamp(dot(n,L),0.0,1.0);
    col = alb*(toLin(vec3(1.0,0.7,0.5))*0.35*o + vec3(1.1,1.0,0.92)*dif*mix(0.25,1.0,sh));
    vec3 hv = normalize(L - rd);
    col += pow(max(dot(n,hv),0.0), 90.0)*1.6*sh + pow(max(dot(n,hv),0.0), 14.0)*0.08;
    col += env(refl)*mix(0.02,0.3,fr)*o*0.7;
  }
  col = col/(1.0+col*0.15);
  col = pow(col, vec3(1.0/2.2));
  col = mix(col, vec3(1.0,0.98,0.95), steam*0.6);
  gl_FragColor = vec4(col, 1.0);
}`;

  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }';

  class Scene {
    constructor(canvas, kind) {
      this.c = canvas; this.kind = kind; this.ok = false;
      this.mx = 0; this.my = 0; this.tx = 0; this.ty = 0;
      this.scale = 0.8; this.slow = 0; this.visible = true;
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'high-performance' });
      if (!gl) return;
      this.gl = gl;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
      const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, kind === 'ice' ? ICE : CHOC);
      if (!vs || !fs) return;
      const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
      gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = {}; ['uRes', 'uTime', 'uMouse', 'uOff', 'uScale'].forEach((k) => (this.u[k] = gl.getUniformLocation(pr, k)));
      gl.clearColor(0, 0, 0, 0);
      this.ok = true;
      window.addEventListener('pointermove', (e) => { this.tx = e.clientX / window.innerWidth - 0.5; this.ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });
      this.resize();
    }
    resize() {
      if (!this.ok) return;
      const r = this.c.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(2, Math.round(r.width * dpr * this.scale)), h = Math.max(2, Math.round(r.height * dpr * this.scale));
      if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
      this.gl.viewport(0, 0, w, h);
      const aspect = r.width / r.height, halfH = 0.5 * 8.5 / 2.0, halfW = halfH * aspect;
      const mobile = aspect < 0.95;
      if (this.kind === 'ice') {
        this.off = mobile ? [0, halfH * 0.56, 0] : [halfW * 0.42, 0.25, 0];
        this.sc = mobile ? Math.min(0.42, halfW / 2.3) : Math.min(0.86, halfW * 0.25);
      } else {
        this.off = mobile ? [0.15, halfH * 0.4, 0] : [halfW * 0.45, -0.2, 0];
        this.sc = mobile ? Math.min(0.46, halfW / 3.2) : Math.min(0.74, halfW * 0.21);
      }
      // short phones (wide-ish hero): smaller and higher so it never meets the headline
      if (mobile && aspect > 0.6) { this.sc *= 0.82; this.off[1] += halfH * 0.06; }
    }
    draw(now) {
      if (!this.ok || !this.visible) return;
      if (!this.off) { this.resize(); if (!this.off) return; }
      const gl = this.gl, t0 = performance.now();
      this.mx += (this.tx - this.mx) * 0.04; this.my += (this.ty - this.my) * 0.04;
      gl.uniform2f(this.u.uRes, this.c.width, this.c.height);
      gl.uniform1f(this.u.uTime, reduce ? 6.0 : now / 1000);
      gl.uniform2f(this.u.uMouse, this.mx, this.my);
      gl.uniform3f(this.u.uOff, this.off[0], this.off[1], this.off[2]);
      gl.uniform1f(this.u.uScale, this.sc);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // adapt the resolution to the device: drop it if frames get heavy
      if (this.frames === undefined) this.frames = 0;
      this.frames++;
      if (this.last) {
        const dt = now - this.last;
        if (this.frames > 20 && dt > 34) { this.slow++; if (this.slow > 20 && this.scale > 0.42) { this.scale -= 0.1; this.slow = 0; this.resize(); } }
        else this.slow = Math.max(0, this.slow - 1);
      }
      this.last = now;
      return performance.now() - t0;
    }
  }

  function HeroScenes(root) {
    const scenes = [];
    root.querySelectorAll('[data-hero-gl]').forEach((cv) => {
      const s = new Scene(cv, cv.dataset.heroGl);
      const hero = cv.closest('.hero');
      if (!s.ok) { hero.classList.add('no-gl'); return; }
      hero.classList.add('has-gl');
      new IntersectionObserver((es) => es.forEach((e) => (s.visible = e.isIntersecting))).observe(hero);
      scenes.push(s);
    });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => scenes.forEach((s) => s.resize()), 120); });
    return {
      tick(now) { scenes.forEach((s) => { if (!s.c.closest('[hidden]')) s.draw(now); }); },
      resize() { scenes.forEach((s) => s.resize()); },
    };
  }
  window.HokkaiHero = HeroScenes;
})();
