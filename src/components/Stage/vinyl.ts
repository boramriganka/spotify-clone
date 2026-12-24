import { AnyTrack } from '../../utils/track';
import { Tokens } from '../../core/color/palette';
import { seedOf } from '../../utils/covers';
import { EDGE, LABEL, drawLabel, innerGroove } from './discArt';

/**
 * The disc, lit. A record is a mirror scratched in circles, so a light does not make a spot on it:
 * it makes two blades that point at the light and stay put while the record turns underneath.
 * One quad and one small program. No library.
 */
const VERTEX = 'attribute vec2 a;varying vec2 p;void main(){p=a;gl_Position=vec4(a,0.,1.);}';

const FRAGMENT = `
precision highp float;
varying vec2 p;
uniform vec2 light;      // direction of the lamp, unit length, y up
uniform float turn;      // how far the record has turned
uniform float inner;     // radius where the music stops
uniform float px;        // pixels across the disc
uniform float seed;
uniform vec3 lamp;       // colour of the lamp: the ink of the room
uniform vec3 wall;       // colour of the walls, thrown back faintly
uniform sampler2D paper;
const float EDGE=${EDGE.toFixed(4)};
const float LABEL=${LABEL.toFixed(4)};
const float TAU=6.2831853;

float hash(float n){return fract(sin(n*91.345+seed)*47453.5453);}
float noise(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(i),hash(i+1.),f);}

// Brightness of a surface scratched along t, seen from straight above.
float blade(vec2 t,vec2 l,float tight){
  vec3 h=normalize(vec3(l*.92,.5)+vec3(0.,0.,1.));
  float d=dot(vec3(t,0.),h);
  return pow(max(0.,1.-d*d),tight);
}

void main(){
  float r=length(p),soft=2.4/px;
  float cover=1.-smoothstep(1.-soft*1.2,1.,r);
  if(cover<=0.)discard;
  vec2 out_=p/max(r,1e-4);
  float a=atan(p.y,p.x)-turn;               // angle on the record itself
  // Pressings are never quite flat. This is what makes the turning visible in the shine.
  float warp=.030*sin(a*2.+1.3)+.018*sin(a*5.+r*9.);
  vec2 t=vec2(-out_.y,out_.x)+out_*warp;

  float music=smoothstep(inner-soft,inner+soft,r)*(1.-smoothstep(EDGE-soft,EDGE+soft,r));
  float loud=.45+.75*noise(r*34.)*noise(r*11.+4.);      // loud passages scatter more light
  float ring=hash(floor(r*px*.25));                      // each groove catches it a little differently
  float line=.72+.28*sin(r*px*1.5708);                   // the grooves themselves, four pixels apart

  float key=blade(t,light,mix(34.,170.,ring));
  float fill=blade(t,vec2(-light.y,light.x),120.)*.28;
  vec3 col=vec3(.030,.028,.027)+wall*.035;
  vec3 prism=.86+.14*cos(vec3(0.,2.1,4.2)+r*26.+key*5.);
  // Even in the dark the cut part is a shade lighter than the blank, so how much music there is can be seen.
  col+=music*(.045+.075*line*loud*(.5+.5*ring))*lamp;
  col+=music*line*loud*(key*lamp*prism*.85+fill*mix(lamp,wall,.55));

  // The blank band: smooth plastic, a broad soft shine, and one groove spiralling in to the label.
  float bare=(1.-music)*step(LABEL,r);
  float broad=blade(t,light,18.);
  col+=bare*lamp*broad*.13;
  float spiral=mix(inner,LABEL+.045,fract(a/TAU));
  float runout=1.-smoothstep(soft*.4,soft*1.5,abs(r-spiral));
  float last=1.-smoothstep(soft*.4,soft*1.5,abs(r-LABEL-.045));
  float lead=1.-smoothstep(soft*.4,soft*1.5,abs(r-mix(1.,EDGE,fract(a/TAU+.3))));
  col+=bare*max(max(runout,last),lead)*lamp*(.16+.5*broad);

  // Paper label, printed, with the rim pressed into it.
  float onPaper=1.-smoothstep(LABEL-soft,LABEL,r);
  float c=cos(turn),s=sin(turn);
  vec2 q=mat2(c,-s,s,c)*p/LABEL*.5+.5;
  vec3 ink=texture2D(paper,vec2(q.x,1.-q.y)).rgb;
  float press=1.-.22*(1.-smoothstep(0.,soft*2.5,abs(r-LABEL*.62)));
  ink*=press*(.94+.10*dot(out_*r/LABEL,light));
  col=mix(col,ink,onPaper);

  float hole=1.-smoothstep(.021-soft*.5,.021+soft*.5,r);
  col=mix(col,vec3(.02),hole);
  // The rim is rounded, so it always catches something.
  col+=(1.-smoothstep(0.,.012,abs(r-.992)))*lamp*(.10+.30*max(0.,dot(out_,light)));
  gl_FragColor=vec4(col*cover,cover);
}`;

export interface Vinyl {
  press: (track: AnyTrack, tokens: Tokens, side: number) => void;
  /** `turn` and `lamp` in radians, clockwise on screen. */
  draw: (turn: number, lamp: number) => void;
  dispose: () => void;
}

const compile = (gl: WebGLRenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
  return shader;
};

/** Null when the browser cannot. The caller falls back to the drawn disc. */
export const createVinyl = (canvas: HTMLCanvasElement): Vinyl | null => {
  let gl: WebGLRenderingContext | null = null;
  try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); } catch { /* fall through */ }
  if (!gl) return null;
  const context = gl;
  let ready = false;
  const at: Record<string, WebGLUniformLocation | null> = {};
  let pressed: Parameters<Vinyl['press']> | null = null;
  let last: [number, number] = [0, -0.8];

  const build = () => {
    const program = context.createProgram()!;
    context.attachShader(program, compile(context, context.VERTEX_SHADER, VERTEX));
    context.attachShader(program, compile(context, context.FRAGMENT_SHADER, FRAGMENT));
    context.linkProgram(program);
    if (!context.getProgramParameter(program, context.LINK_STATUS)) throw new Error('link');
    context.useProgram(program);
    context.bindBuffer(context.ARRAY_BUFFER, context.createBuffer());
    context.bufferData(context.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), context.STATIC_DRAW);
    const a = context.getAttribLocation(program, 'a');
    context.enableVertexAttribArray(a);
    context.vertexAttribPointer(a, 2, context.FLOAT, false, 0, 0);
    ['light', 'turn', 'inner', 'px', 'seed', 'lamp', 'wall', 'paper'].forEach(name => { at[name] = context.getUniformLocation(program, name); });
    context.bindTexture(context.TEXTURE_2D, context.createTexture());
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR);
    ready = true;
  };

  const vinyl: Vinyl = {
    press: (track, tokens, side) => {
      pressed = [track, tokens, side];
      if (!ready) return;
      const px = Math.max(1, Math.min(1400, Math.round(side * Math.min(2, window.devicePixelRatio || 1))));
      if (canvas.width !== px) { canvas.width = canvas.height = px; context.viewport(0, 0, px, px); }
      const unit = (c: number[]) => c.map(v => v / 255) as [number, number, number];
      // A dark ink would be a dark lamp. Light rooms get daylight, faintly warm.
      const lamp = tokens.ink[0] + tokens.ink[1] + tokens.ink[2] > 380 ? unit(tokens.ink) : ([1, 0.97, 0.92] as [number, number, number]);
      context.uniform1f(at.px, px);
      context.uniform1f(at.inner, innerGroove(track));
      context.uniform1f(at.seed, (seedOf(track.id) % 1000) / 37);
      context.uniform3f(at.lamp, ...lamp);
      context.uniform3f(at.wall, ...unit(tokens.ground));
      context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, drawLabel(track, tokens));
      context.generateMipmap(context.TEXTURE_2D);
      vinyl.draw(...last);
    },
    draw: (turn, lampAt) => {
      last = [turn, lampAt];
      if (!ready || !pressed) return;
      context.uniform1f(at.turn, -(turn % (Math.PI * 2)));
      context.uniform2f(at.light, Math.cos(lampAt), -Math.sin(lampAt));
      context.drawArrays(context.TRIANGLES, 0, 3);
    },
    dispose: () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', found);
    },
  };
  // Phones take the context away when they are short of memory, and give it back later.
  const lost = (event: Event) => { event.preventDefault(); ready = false; };
  const found = () => { try { build(); if (pressed) vinyl.press(...pressed); } catch { ready = false; } };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', found);
  try { build(); } catch { return null; }
  return vinyl;
};
