export const VERT = `attribute vec2 position;varying vec2 v_uv;void main(){v_uv=position*0.5+0.5;gl_Position=vec4(position,0.0,1.0);}`;

const NOISE_GLSL = `
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);
  float a=hash(i),b=hash(i+vec2(1.0,0.0)),c=hash(i+vec2(0.0,1.0)),d=hash(i+vec2(1.0,1.0));
  return mix(a,b,u.x)+(c-a)*u.y*(1.0-u.x)+(d-b)*u.x*u.y;
}`;

export const TRAIL_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_prev;
uniform vec2 u_res,u_mouse,u_prev_mouse;
uniform float u_moving,u_time,u_fade;
${NOISE_GLSL}
vec2 curl(vec2 p){
  float e=0.01;
  return vec2(noise(p+vec2(0.0,e))-noise(p-vec2(0.0,e)),noise(p-vec2(e,0.0))-noise(p+vec2(e,0.0)))/(2.0*e);
}
void main(){
  vec2 texel=1.0/u_res;
  vec2 flow=curl(v_uv*2.4+u_time*0.08)*0.0028+curl(v_uv*5.5-u_time*0.05)*0.0012;
  vec4 c=texture2D(u_prev,v_uv-flow)*0.32
    +(texture2D(u_prev,v_uv-flow+vec2(texel.x,0.0))+texture2D(u_prev,v_uv-flow-vec2(texel.x,0.0))
     +texture2D(u_prev,v_uv-flow+vec2(0.0,texel.y))+texture2D(u_prev,v_uv-flow-vec2(0.0,texel.y)))*0.17;
  c*=0.975;
  vec2 aspect=vec2(u_res.x/u_res.y,1.0),pa=v_uv-u_prev_mouse,ba=u_mouse-u_prev_mouse;
  float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.0,1.0);
  float dist=length((pa-ba*h)*aspect),speed=length(ba*aspect)*u_res.y;
  float radius=mix(0.028,0.055,clamp(speed*0.012,0.0,1.0));
  float splat=exp(-dist*dist/(radius*radius))*u_moving*mix(0.55,1.35,clamp(speed*0.02,0.0,1.0))*u_fade;
  vec3 dye=mix(vec3(0.72,1.0,0.24),vec3(1.0,0.42,0.24),0.35+0.35*sin(u_time*0.7));
  c.rgb+=dye*splat*0.55;
  c.a=min(1.0,c.a+splat*0.85);
  gl_FragColor=clamp(c,0.0,1.0);
}`;

export const DISPLAY_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform float u_time,u_scroll,u_fade;
uniform vec2 u_res,u_mouse;
uniform sampler2D u_trail;
${NOISE_GLSL}
void main(){
  vec2 uv=v_uv;
  float mdim=min(u_res.x,u_res.y);
  vec2 p=(gl_FragCoord.xy-0.5*u_res.xy)/mdim,m=(u_mouse-0.5*u_res.xy)/mdim;
  float t=u_time*0.12,scroll=u_scroll*0.35;
  float field=noise(p*2.2+vec2(t,scroll))*0.65+noise(p*4.8-vec2(t*0.7,-scroll*0.4))*0.35;
  float glow=exp(-length(p-m*0.45)*2.8)*0.55;
  float band=smoothstep(0.35,0.75,field+glow*0.35);
  float filament=smoothstep(0.62,0.64,field+sin(p.x*8.0+t*2.0)*0.04);
  vec3 signal=vec3(0.72,1.0,0.24),ember=vec3(1.0,0.42,0.24);
  vec3 col=mix(vec3(0.02),vec3(0.07,0.08,0.07),field);
  col=mix(col,signal*0.22,band*0.55)+signal*filament*0.18+ember*glow*0.12+signal*exp(-length(p)*1.4)*0.05;
  if(u_fade>0.0){
    vec4 trail=texture2D(u_trail,uv);
    vec2 wobble=vec2(noise(uv*6.0+t)-0.5,noise(uv*6.0-t+2.3)-0.5)*0.004;
    float smoke=max(trail.a,texture2D(u_trail,uv+wobble).a*0.85);
    vec3 trailCol=mix(mix(ember,signal,clamp(trail.g/max(trail.r+0.001,0.001),0.0,1.0)),trail.rgb,0.65);
    col=mix(col,col+trailCol*0.55,smoothstep(0.02,0.55,smoke)*u_fade*0.85)
      +trailCol*smoke*smoke*0.35*u_fade+signal*smoothstep(0.35,0.9,smoke)*0.22*u_fade;
  }
  gl_FragColor=vec4(col*smoothstep(1.25,0.2,length(uv-0.5)),1.0);
}`;

export type Fbo = { tex: WebGLTexture; fbo: WebGLFramebuffer };

export function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string) {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); gl.deleteShader(s); return null; }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc), fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  const program = vs && fs && gl.createProgram();
  if (!vs || !fs || !program) { gl.deleteShader(vs); gl.deleteShader(fs); return null; }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(program));
    gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
    return null;
  }
  return { program, vs, fs };
}

export function createFbo(gl: WebGLRenderingContext, w: number, h: number): Fbo | null {
  const tex = gl.createTexture(), fbo = gl.createFramebuffer();
  if (!tex || !fbo) { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); return null; }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  if (!ok) { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); return null; }
  return { tex, fbo };
}

export const destroyFbo = (gl: WebGLRenderingContext, f: Fbo | null) => {
  if (f) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fbo); }
};
