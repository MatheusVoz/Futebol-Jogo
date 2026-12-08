// =============================================================================
// runtime/glkey.js — Tirar o fundo de vídeos na placa de vídeo (WebGL).
// Copiar cada quadro para o processador e mexer pixel por pixel trava o celular;
// aqui a mesma conta de applyKey() roda no shader, em resolução cheia.
// Um só contexto WebGL serve todos os vídeos; o resultado é copiado para o
// canvas de cada vídeo (cópia de placa para placa, rápida).
// =============================================================================

const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*0.5+0.5,0.5-p.y*0.5);gl_Position=vec4(p,0.0,1.0);}';
const FS = [
  'precision mediump float;',
  'varying vec2 uv;uniform sampler2D t;uniform vec3 k;uniform float tol;uniform float green;uniform float blue;',
  'void main(){',
  '  vec4 c=texture2D(t,uv);',
  '  float d=length((c.rgb-k)*255.0);',
  '  float soft=tol*0.7;',
  '  float a=c.a;',
  '  if(d<tol){a=0.0;}',
  '  else if(d<tol+soft){',
  '    a=a*((d-tol)/soft);',
  '    if(green>0.5){float m=max(c.r,c.b);c.g=min(c.g,m);}',
  '  }',
  // fundo azul: brilhos e bordas misturados com o azul ficam meio transparentes e sem o tom azul
  '  if(blue>0.5&&a>0.0&&d<tol*4.0){',
  '    float m=max(c.r,c.g);float s=c.b-m;',
  '    if(s>0.0){float ks=max(k.b-max(k.r,k.g),0.2)*0.4;float f=clamp(1.0-s/ks,0.0,1.0);a=a*f;c.rgb=clamp((c.rgb-(1.0-f)*k)/max(f,0.05),0.0,1.0);c.b=min(c.b,max(c.r,c.g));}',
  '  }',
  '  gl_FragColor=vec4(c.rgb,a);',
  '}',
].join('\n');

let gl = null, cv = null, prog = null, tex = null, U = null, failed = false;

function setup() {
  if (failed) return false;
  if (gl && !gl.isContextLost()) return true;
  try {
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
    if (!gl) { failed = true; return false; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    U = { blue: gl.getUniformLocation(prog, 'blue'), k: gl.getUniformLocation(prog, 'k'), tol: gl.getUniformLocation(prog, 'tol'), green: gl.getUniformLocation(prog, 'green'), t: gl.getUniformLocation(prog, 't') };
    gl.uniform1i(U.t, 0);
    return true;
  } catch (e) {
    failed = true; gl = null;
    return false;
  }
}

/**
 * Desenha `src` (vídeo) sem o fundo em `out` (canvas 2D, já no tamanho certo).
 * Devolve false se a placa de vídeo não puder (aí quem chamou usa o jeito antigo).
 */
export function glKey(src, key, out, outG) {
  if (!setup()) return false;
  const w = out.width, h = out.height;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h);
  try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); }
  catch (e) { return false; }
  const green = key.g > key.r + 40 && key.g > key.b + 40;
  gl.uniform3f(U.k, key.r / 255, key.g / 255, key.b / 255);
  gl.uniform1f(U.tol, key.tol || 70);
  gl.uniform1f(U.green, green ? 1 : 0);
  gl.uniform1f(U.blue, key.b > key.r + 40 && key.b > key.g + 40 ? 1 : 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (gl.isContextLost()) return false;
  outG.clearRect(0, 0, w, h);
  outG.drawImage(cv, 0, 0);
  return true;
}

export const glKeyOk = () => setup();
