// WebGL2 stateless post-processing & BRIEF.md §3.2 transition compositor.
// Vocabulary: cut, fade, punch, whip, spin, star, flash, glitch, slice, zoomblur.

const VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FS_MIX = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uHud;
// 0=cut, 1=fade, 2=punch, 3=whip, 4=spin, 5=star, 6=flash, 7=glitch, 8=slice, 9=zoomblur
uniform int uType;
uniform float uK, uAspect, uFrame;
uniform vec4 uParam; // dir / angle / center

float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 sampleClamp(sampler2D s, vec2 uv) {
  return texture(s, clamp(uv, 0.001, 0.999)).rgb;
}

float starDist(vec2 p) {
  p = abs(p);
  return max(p.x + p.y * 0.36, p.y + p.x * 0.36);
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float k = clamp(uK, 0.0, 1.0);
  // Smooth easeInOut for geometric transitions
  float ek = k * k * (3.0 - 2.0 * k);
  vec3 c = sampleClamp(uB, uv);

  if (uType == 1) {
    // fade
    c = mix(sampleClamp(uA, uv), sampleClamp(uB, uv), ek);
  } else if (uType == 2) {
    // punch: A rushes past camera, B lands from zoomed-in with radial blur
    float blurAmt = sin(k * 3.14159265) * 0.09;
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      float f = (float(i) / 6.0 - 0.5) * blurAmt;
      vec2 ua = (uv - 0.5) / (1.0 + ek * 0.65 + f) + 0.5;
      vec2 ub = (uv - 0.5) / (1.35 - ek * 0.35 + f) + 0.5;
      acc += (k < 0.52 ? sampleClamp(uA, ua) : sampleClamp(uB, ub));
    }
    c = acc / 7.0;
  } else if (uType == 3) {
    // whip: fast directional pan with 7-tap motion blur
    float dir = uParam.x; // 0=left, 1=right, 2=up
    float blur = sin(k * 3.14159265) * 0.085;
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 7; i++) {
      float off = (float(i) / 6.0 - 0.5) * blur;
      vec2 u = uv;
      if (dir < 0.5) {
        float x = uv.x + ek + off;
        acc += x < 1.0 ? sampleClamp(uA, vec2(x, uv.y)) : sampleClamp(uB, vec2(x - 1.0, uv.y));
      } else if (dir < 1.5) {
        float x = uv.x - ek + off;
        acc += x >= 0.0 ? sampleClamp(uA, vec2(x, uv.y)) : sampleClamp(uB, vec2(x + 1.0, uv.y));
      } else {
        float y = uv.y + ek + off;
        acc += y < 1.0 ? sampleClamp(uA, vec2(uv.x, y)) : sampleClamp(uB, vec2(uv.x, y - 1.0));
      }
    }
    c = acc / 7.0;
  } else if (uType == 4) {
    // spin: 90-180 deg rotation + zoom + motion blur
    float maxAng = uParam.x > 0.0 ? uParam.x : 1.5708;
    float blur = sin(k * 3.14159265);
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      float dk = (float(i) / 4.0 - 0.5) * 0.06 * blur;
      float kk = clamp(ek + dk, 0.0, 1.0);
      float ang = kk < 0.5 ? kk * maxAng : -(1.0 - kk) * maxAng;
      float sc = 1.0 + blur * 0.25;
      vec2 p = (uv - 0.5) * vec2(uAspect, 1.0) / sc;
      float ca = cos(ang), sa = sin(ang);
      vec2 ru = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca) / vec2(uAspect, 1.0) + 0.5;
      acc += kk < 0.5 ? sampleClamp(uA, ru) : sampleClamp(uB, ru);
    }
    c = acc / 5.0;
  } else if (uType == 5) {
    // star: 4-point Gemini star iris mask with crisp glowing rim
    vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
    float d = starDist(p);
    float rad = ek * 1.32;
    float mask = smoothstep(rad - 0.02, rad + 0.02, d);
    float rim = exp(-abs(d - rad) * 38.0) * sin(k * 3.14159265);
    c = mix(sampleClamp(uB, uv), sampleClamp(uA, uv), mask) + vec3(0.95, 0.66, 0.93) * rim * 0.55;
  } else if (uType == 6) {
    // flash: capped luminance flash cut (<= 0.35)
    float w = sin(k * 3.14159265) * 0.35;
    c = mix(k < 0.4 ? sampleClamp(uA, uv) : sampleClamp(uB, uv), vec3(1.0, 0.96, 0.99), w);
  } else if (uType == 7) {
    // glitch: quantized tear rows swapping A and B
    float gq = floor(uFrame / 6.0);
    float band = floor(uv.y * 18.0);
    float rnd = h21(vec2(band, gq));
    float shift = (rnd - 0.5) * 0.14 * sin(k * 3.14159265);
    c = rnd < k ? sampleClamp(uB, uv + vec2(shift, 0.0)) : sampleClamp(uA, uv - vec2(shift, 0.0));
  } else if (uType == 8) {
    // slice: horizontal strips sliding in alternating directions
    float bands = 10.0;
    float idx = floor(uv.y * bands);
    float dir = mod(idx, 2.0) < 0.5 ? 1.0 : -1.0;
    vec2 ua = vec2(uv.x + dir * ek, uv.y);
    bool inA = ua.x >= 0.0 && ua.x <= 1.0;
    c = inA ? sampleClamp(uA, ua) : sampleClamp(uB, uv);
  } else if (uType == 9) {
    // zoomblur: radial streak push toward center
    float amt = sin(k * 3.14159265) * 0.24;
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      float f = float(i) / 8.0 * amt;
      vec2 u = mix(uv, vec2(0.5), f);
      acc += mix(sampleClamp(uA, u), sampleClamp(uB, u), smoothstep(0.35, 0.72, k));
    }
    c = acc / 9.0;
  }

  vec4 h = texture(uHud, uv);
  o = vec4(h.rgb + c * (1.0 - h.a), 1.0);
}`;

const FS_EXTRACT = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uSrc;
void main() {
  vec3 c = texture(uSrc, vUv).rgb;
  float mx = max(c.r, max(c.g, c.b));
  float mn = min(c.r, min(c.g, c.b));
  float sat = (mx - mn) / max(mx, 1e-4);
  float gate = smoothstep(0.22, 0.55, sat) * smoothstep(0.24, 0.88, mx);
  o = vec4(c * gate, 1.0);
}`;

const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uDir;
void main() {
  vec3 c = texture(uSrc, vUv).rgb * 0.2270270270;
  c += (texture(uSrc, vUv + uDir * 1.3846153846).rgb + texture(uSrc, vUv - uDir * 1.3846153846).rgb) * 0.3162162162;
  c += (texture(uSrc, vUv + uDir * 3.2307692308).rgb + texture(uSrc, vUv - uDir * 3.2307692308).rgb) * 0.0702702703;
  o = vec4(c, 1.0);
}`;

const FS_FINAL = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uBase, uBloom;
uniform float uZoom, uRot, uAberr, uRgbSplit, uGlow, uGlitch, uFlash, uFrame, uAspect, uVig;
uniform vec2 uShake;
uniform vec3 uTint, uFlashCol;

float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
  float cr = cos(uRot), sr = sin(uRot);
  p = vec2(p.x * cr - p.y * sr, p.x * sr + p.y * cr) / max(0.25, uZoom);
  uv = p / vec2(uAspect, 1.0) + 0.5 + uShake;

  if (uGlitch > 0.001) {
    float gq = floor(uFrame / 6.0);
    float band = floor(uv.y * 24.0 + h21(vec2(gq, 3.0)) * 5.0);
    float on = step(0.74, h21(vec2(band, gq)));
    uv.x += on * (h21(vec2(band + 9.0, gq)) - 0.5) * 0.09 * uGlitch;
  }

  vec2 d = uv - 0.5;
  vec2 sp = vec2(uRgbSplit, 0.0);
  vec3 base = vec3(
    texture(uBase, clamp(uv + d * uAberr + sp, 0.001, 0.999)).r,
    texture(uBase, clamp(uv, 0.001, 0.999)).g,
    texture(uBase, clamp(uv - d * uAberr - sp, 0.001, 0.999)).b
  );
  vec3 bloom = texture(uBloom, clamp(uv, 0.001, 0.999)).rgb;
  vec3 c = base + bloom * uTint * (uGlow * 0.48);

  float v = 1.0 - dot(vUv - 0.5, vUv - 0.5) * 0.24 * uVig;
  c *= v;

  c = mix(c, uFlashCol, clamp(uFlash, 0.0, 0.35));
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const TRANS_MAP = {
  cut: 0, fade: 1, punch: 2, whip: 3, spin: 4, star: 5, flash: 6, glitch: 7, slice: 8, zoomblur: 9,
};

export class Post {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.vao = gl.createVertexArray();
    this.pMix = this._prog(VS, FS_MIX);
    this.pExt = this._prog(VS, FS_EXTRACT);
    this.pBlur = this._prog(VS, FS_BLUR);
    this.pFin = this._prog(VS, FS_FINAL);

    this.texA = this._tex();
    this.texB = this._tex();
    this.texHud = this._tex();
    // physical size = logical (1920x1080) * scale; set by resize()
    this.w = canvas.width;
    this.h = canvas.height;
    this.lw = 1920;
    this.lh = 1080;
    this._buildTargets(this.w, this.h);
  }

  _prog(vsSrc, fsSrc) {
    const gl = this.gl;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  _tex() {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  _fbo(w, h) {
    const gl = this.gl;
    const tex = this._tex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, tex, w, h };
  }

  _buildTargets(w, h) {
    this.w = w; this.h = h;
    this.fbMix = this._fbo(w, h);
    const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
    this.fbB1 = this._fbo(bw, bh);
    this.fbB2 = this._fbo(bw, bh);
  }

  /** w,h = physical pixels; lw,lh = logical size. fx.shake / fx.rgbSplit are in logical px. */
  resize(w, h, lw = 1920, lh = 1080) {
    this.canvas.width = w; this.canvas.height = h;
    this.lw = lw; this.lh = lh;
    this._buildTargets(w, h);
  }

  _upload(tex, srcCanvas) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
  }

  _draw(prog, target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : this.w, target ? target.h : this.h);
    gl.useProgram(prog);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  render({ canvasA, canvasB, canvasHud, transType = 'cut', transK = 1, transParam = [0, 0, 0, 0], fx, frame }) {
    const gl = this.gl;
    this._upload(this.texA, canvasA);
    this._upload(this.texB, canvasB);
    this._upload(this.texHud, canvasHud);

    gl.useProgram(this.pMix);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texA);
    gl.uniform1i(gl.getUniformLocation(this.pMix, 'uA'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texB);
    gl.uniform1i(gl.getUniformLocation(this.pMix, 'uB'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texHud);
    gl.uniform1i(gl.getUniformLocation(this.pMix, 'uHud'), 2);
    gl.uniform1i(gl.getUniformLocation(this.pMix, 'uType'), TRANS_MAP[transType] ?? 0);
    gl.uniform1f(gl.getUniformLocation(this.pMix, 'uK'), transK);
    gl.uniform1f(gl.getUniformLocation(this.pMix, 'uAspect'), this.w / this.h);
    gl.uniform1f(gl.getUniformLocation(this.pMix, 'uFrame'), frame);
    gl.uniform4fv(gl.getUniformLocation(this.pMix, 'uParam'), transParam);
    this._draw(this.pMix, this.fbMix);

    gl.useProgram(this.pExt);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbMix.tex);
    gl.uniform1i(gl.getUniformLocation(this.pExt, 'uSrc'), 0);
    this._draw(this.pExt, this.fbB1);

    gl.useProgram(this.pBlur);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbB1.tex);
    gl.uniform1i(gl.getUniformLocation(this.pBlur, 'uSrc'), 0);
    gl.uniform2f(gl.getUniformLocation(this.pBlur, 'uDir'), 1.8 / this.fbB1.w, 0);
    this._draw(this.pBlur, this.fbB2);

    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbB2.tex);
    gl.uniform2f(gl.getUniformLocation(this.pBlur, 'uDir'), 0, 1.8 / this.fbB1.h);
    this._draw(this.pBlur, this.fbB1);

    gl.useProgram(this.pFin);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fbMix.tex);
    gl.uniform1i(gl.getUniformLocation(this.pFin, 'uBase'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.fbB1.tex);
    gl.uniform1i(gl.getUniformLocation(this.pFin, 'uBloom'), 1);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uZoom'), fx.zoom);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uRot'), fx.rot);
    gl.uniform2f(gl.getUniformLocation(this.pFin, 'uShake'), fx.shake[0] / this.lw, fx.shake[1] / this.lh);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uAberr'), fx.aberration);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uRgbSplit'), fx.rgbSplit / this.lw);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uGlow'), fx.glow);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uGlitch'), fx.glitch);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uFlash'), fx.flash);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uFrame'), frame);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uAspect'), this.w / this.h);
    gl.uniform1f(gl.getUniformLocation(this.pFin, 'uVig'), fx.vignette);
    gl.uniform3fv(gl.getUniformLocation(this.pFin, 'uTint'), fx.tint);
    gl.uniform3fv(gl.getUniformLocation(this.pFin, 'uFlashCol'), fx.flashCol);
    this._draw(this.pFin, null);
  }
}
