/* The Vylos badge: the mark in polished metal on a dark enamel shield, mounted on the paint.
   It has its own small canvas so it stays sharp, and it redraws only while the light is moving. */
(function () {
  var VERT = 'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;varying vec2 q;',
    'uniform sampler2D uTex;uniform vec2 uLight;uniform float uPx;uniform vec3 uPaint;',
    'float mk(vec2 p){return (texture2D(uTex,vec2(p.x*.5+.5,.5-p.y*.5)).r-.5)*.16;}',      // distance to the mark, negative inside
    'float pl(vec2 p){return (texture2D(uTex,vec2(p.x*.5+.5,.5-p.y*.5)).g-.5)*.48;}',      // distance to the shield
    'float pf(vec2 p){return (texture2D(uTex,vec2(p.x*.5+.5,.5-p.y*.5)).b-.5)*.16;}',      // the same, finer near its edge
    'float box(float v,float c,float w,float s){return smoothstep(c-w-s,c-w+s,v)-smoothstep(c+w-s,c+w+s,v);}',
    // The same studio the paint reflects: dark floor, bright horizon, softboxes overhead
    'float studio(vec3 r){',
    '  float y=r.y-uLight.y*.34-r.x*uLight.x*.30;float x=r.x-uLight.x*.45;',
    '  return .07+.42*smoothstep(-.35,.9,y)+1.05*box(y,.34,.13,.07)*smoothstep(-1.1,-.2,x)+.75*box(y,.74,.10,.06)+.30*box(y,-.42,.07,.09);}',
    'void main(){',
    '  float e=.009;float P=pf(q),M=mk(q);',
    '  vec2 gp=vec2(pf(q+vec2(e,0.))-pf(q-vec2(e,0.)),pf(q+vec2(0.,e))-pf(q-vec2(0.,e)));gp/=max(length(gp),1e-4);',
    '  vec2 gm=vec2(mk(q+vec2(e,0.))-mk(q-vec2(e,0.)),mk(q+vec2(0.,e))-mk(q-vec2(0.,e)))/(2.*e);',
    '  float W=.052;float rim=clamp(-P/W,0.,1.);',
    '  float onPlate=1.-smoothstep(-uPx,uPx,P);float onRim=1.-smoothstep(W-uPx,W+uPx,-P);float onMark=1.-smoothstep(-uPx,uPx,M);',
    '  vec3 v=normalize(vec3(q*.16,1.));',
    // Rounded rim, gently domed enamel, bevelled mark
    '  vec3 nR=normalize(vec3(gp*cos(rim*3.1416)*1.5,1.));',
    '  vec3 nE=normalize(vec3(q*.34,1.));',
    '  float bev=1.-smoothstep(0.,.022,-M);',
    '  vec3 nM=normalize(vec3(q*.22+gm*bev*1.15,1.));',
    '  float eR=studio(reflect(-v,nR)),eE=studio(reflect(-v,nE)),eM=studio(reflect(-v,nM));',
    '  vec3 gold=vec3(.90,.77,.51),steel=vec3(.95,.96,.98);',
    '  vec3 cR=gold*(.16+1.05*eR)+pow(eR,4.)*.35;',
    '  vec3 cE=uPaint*uPaint*.42+vec3(.55,.70,.92)*eE*.11;',
    '  float seat=smoothstep(W,W+.05,-P);cE*=.45+.55*seat;',                                // shade where the enamel meets the rim
    '  cE*=1.-.62*exp(-max(mk(q+vec2(0.,.018)),0.)*60.);',                                 // and under the raised mark
    '  vec3 cM=steel*(.72+.52*eM)+pow(eM,4.)*.25;',
    '  vec3 c=mix(cE,cM,onMark);c=mix(c,cR,onRim);',
    '  c=c/(1.+.16*c);',
    // Contact shadow on the paint: tight at the edge, softer below
    '  float d1=max(pl(q),0.),d2=max(pl(q+vec2(0.,.05)),0.);float fade=1.-smoothstep(.10,.20,d1);',
    '  float sh=(.60*exp(-d1*42.)+.50*exp(-d2*d2*150.))*fade;',
    '  float a=mix(min(sh,.8),1.,onPlate);',
    '  gl_FragColor=vec4(c*onPlate,a);}'
  ].join('\n');

  window.VylosBadge = function (canvas, paint, still) {
    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var U = function (n) { return gl.getUniformLocation(pr, n); }, uLight = U('uLight'), uPx = U('uPx');
    gl.uniform3fv(U('uPaint'), paint);
    var at = still ? [-.3, .1] : [-1.6, 1.5], aim = [-.3, .1], ready = false, on = true, raf = 0, last = 0;

    function size() {
      var n = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 3));
      if (n && canvas.width !== n) { canvas.width = canvas.height = n; gl.viewport(0, 0, n, n); gl.uniform1f(uPx, 1.4 / n); }
    }
    function frame(t) {
      raf = 0; if (!ready || !on) { last = 0; return; }
      var k = still ? 1 : 1 - Math.exp(-(last ? Math.min(50, t - last) : 16) / 1000 * 3.4); last = t;
      at[0] += (aim[0] - at[0]) * k; at[1] += (aim[1] - at[1]) * k;
      gl.uniform2f(uLight, at[0], at[1]);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (Math.abs(aim[0] - at[0]) + Math.abs(aim[1] - at[1]) > .002) wake(); else last = 0;
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    var pic = new Image();
    pic.onload = function () {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (o) { gl.texParameteri(gl.TEXTURE_2D, o[0], o[1]); });
      ready = true; size(); wake(); canvas.classList.add('on');
    };
    pic.src = canvas.dataset.field;
    canvas.addEventListener('webglcontextlost', function () { on = false; canvas.style.visibility = 'hidden'; });
    addEventListener('resize', function () { size(); wake(); });
    return {
      light: function (x, y) { aim = [x, y]; wake(); },
      show: function (v) { if (v === on) return; on = v; canvas.style.visibility = v ? '' : 'hidden'; if (v) wake(); }
    };
  };
})();
