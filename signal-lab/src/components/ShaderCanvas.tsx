import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { createFbo, createProgram, destroyFbo, DISPLAY_FRAG, TRAIL_FRAG, VERT, type Fbo } from "./shaderPrograms";

export function ShaderCanvas({ scrollRef }: { scrollRef: MutableRefObject<number> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [contextVersion, setContextVersion] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!canvas || !gl) return;
    gl.clearColor(0.02, 0.02, 0.02, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const trailBuilt = createProgram(gl, VERT, TRAIL_FRAG);
    const displayBuilt = createProgram(gl, VERT, DISPLAY_FRAG);
    if (!trailBuilt || !displayBuilt) {
      for (const b of [trailBuilt, displayBuilt]) if (b) { gl.deleteProgram(b.program); gl.deleteShader(b.vs); gl.deleteShader(b.fs); }
      return;
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    const tPos = gl.getAttribLocation(trailBuilt.program, "position");
    const dPos = gl.getAttribLocation(displayBuilt.program, "position");
    const u = (p: WebGLProgram, names: readonly string[]) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
    const tu = u(trailBuilt.program, ["u_prev", "u_res", "u_mouse", "u_prev_mouse", "u_moving", "u_time", "u_fade"]);
    const du = u(displayBuilt.program, ["u_time", "u_res", "u_mouse", "u_scroll", "u_trail", "u_fade"]);
    const bindQuad = (prog: WebGLProgram, loc: number) => { gl.useProgram(prog); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); };

    const lowPower = navigator.hardwareConcurrency <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    const trailScale = lowPower ? 0.35 : 0.5;
    let lastScroll = -1, raf = 0, resizeTimer = 0, width = 1, height = 1, trailW = 0, trailH = 0, trailFrames = 0, lastFrame = 0;
    let readFbo: Fbo | null = null, writeFbo: Fbo | null = null, pointerSeen = false, contextLost = false, running = false;
    const start = performance.now();
    const m = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, moving: 0 };

    const resize = () => {
      if (contextLost) return;
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : 1.5);
      canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      const w = Math.max(2, Math.floor(width * trailScale)), h = Math.max(2, Math.floor(height * trailScale));
      if (w === trailW && h === trailH && readFbo && writeFbo) return;
      trailW = w; trailH = h;
      destroyFbo(gl, readFbo); destroyFbo(gl, writeFbo);
      readFbo = createFbo(gl, w, h); writeFbo = createFbo(gl, w, h);
      if (readFbo) { gl.bindFramebuffer(gl.FRAMEBUFFER, readFbo.fbo); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    };

    const onResize = () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(resize, 100); };
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / width, ny = 1 - e.clientY / height;
      if (!pointerSeen) { m.px = nx; m.py = ny; pointerSeen = true; } else { m.px = m.x; m.py = m.y; }
      m.x = nx; m.y = ny;
      m.moving = Math.min(1, Math.hypot((m.x - m.px) * width, (m.y - m.py) * height) * 0.08);
      if (m.moving > 0) trailFrames = 180;
    };

    const draw = (now: number) => {
      if (!running) return;
      const scroll = scrollRef.current;
      // Native rAF cadence while the trail or scroll is live (as on HEAD); ~30fps only when fully idle.
      const idle = trailFrames <= 0 && scroll === lastScroll;
      if ((idle || lowPower) && now - lastFrame < 30) { raf = requestAnimationFrame(draw); return; }
      lastFrame = now; lastScroll = scroll;
      const t = (now - start) / 1000;
      const fade = Math.max(0.22, 1 - Math.min(1, scroll * 1.15) * 0.78);

      if (trailFrames > 0 && readFbo && writeFbo) {
        bindQuad(trailBuilt.program, tPos);
        gl.bindFramebuffer(gl.FRAMEBUFFER, writeFbo.fbo);
        gl.viewport(0, 0, trailW, trailH);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, readFbo.tex);
        gl.uniform1i(tu.u_prev, 0); gl.uniform2f(tu.u_res, trailW, trailH);
        gl.uniform2f(tu.u_mouse, m.x, m.y); gl.uniform2f(tu.u_prev_mouse, m.px, m.py);
        gl.uniform1f(tu.u_moving, m.moving); gl.uniform1f(tu.u_time, t); gl.uniform1f(tu.u_fade, fade);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        [readFbo, writeFbo] = [writeFbo, readFbo];
        if (--trailFrames === 0) gl.clear(gl.COLOR_BUFFER_BIT);
        m.moving *= 0.86; m.px = m.x; m.py = m.y;
      }

      bindQuad(displayBuilt.program, dPos);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(du.u_time, t); gl.uniform2f(du.u_res, canvas.width, canvas.height);
      gl.uniform2f(du.u_mouse, m.x * canvas.width, m.y * canvas.height);
      gl.uniform1f(du.u_scroll, scroll); gl.uniform1f(du.u_fade, fade * Math.min(1, trailFrames / 30));
      if (readFbo) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, readFbo.tex); gl.uniform1i(du.u_trail, 0); }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(draw);
    };

    const startLoop = () => { if (!running && !document.hidden && !contextLost) { running = true; lastFrame = 0; raf = requestAnimationFrame(draw); } };
    const stopLoop = () => { running = false; cancelAnimationFrame(raf); };
    const onVis = () => (document.hidden ? stopLoop() : startLoop());
    const onLost = (e: Event) => { e.preventDefault(); contextLost = true; stopLoop(); };
    const onRestored = () => setContextVersion((v) => v + 1);

    resize();
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    startLoop();

    return () => {
      stopLoop(); window.clearTimeout(resizeTimer);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
      if (contextLost) return;
      destroyFbo(gl, readFbo); destroyFbo(gl, writeFbo);
      for (const b of [trailBuilt, displayBuilt]) { gl.deleteProgram(b.program); gl.deleteShader(b.vs); gl.deleteShader(b.fs); }
      gl.deleteBuffer(buffer);
    };
  }, [scrollRef, contextVersion]);

  return <canvas ref={canvasRef} className="shader-canvas" aria-hidden="true" />;
}
