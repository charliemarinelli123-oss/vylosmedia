/* The painted surface: one full-screen shader that lights a sculpted body panel
   like a studio lightbox would. It draws only when something changes. */
(function () {
  var VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 uRes;uniform vec2 uLight;uniform float uScroll;',
    'uniform vec3 uFrom;uniform vec3 uTo;uniform float uCoat;uniform float uLamp;uniform vec4 uMark;uniform sampler2D uTex;uniform float uDim;',   // colors before and after the spray, and how far it has travelled
    'uniform vec3 uFinish;',                                      // x: blur (satin), y: metallic flake, z: clear coat strength
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}',
    // Height of the panel: a haunch, a crisp shoulder line and a scooped flank under it
    'float body(vec2 p){',
    '  float line=.25+.10*p.x-.06*p.x*p.x;',
    '  float d=p.y-line;',
    '  float upper=.16-.62*d-.55*d*d;',
    '  float lower=.16+.34*d-.42*d*d;',
    '  float h=smin(upper,lower,.045+.06*smoothstep(-.2,1.6,-p.x));',
    '  float l2=-.46+.20*p.x;float e=p.y-l2;',
    '  h+=.055*smoothstep(-.09,.10,e)*(1.-smoothstep(.1,.75,e))*(1.-smoothstep(.0,.9,p.x));',
    '  h-=.10*p.x*p.x*.5;',
    '  return h;}',
    'float box(float v,float c,float w,float s){return smoothstep(c-w-s,c-w+s,v)-smoothstep(c+w-s,c+w+s,v);}',
    // What the paint reflects: dark floor, a lit horizon, two long softboxes overhead
    'float studio(vec3 r,float k){',
    '  float y=r.y-uLight.y*.16-uScroll*.35;float x=r.x-uLight.x*.30;',
    '  float s=.012+k*.22;',
    '  float v=.05;',
    '  v+=.26*smoothstep(-.25-k*.2,.85,y);',
    '  v+=.95*box(y,.60,.055,s)*smoothstep(-1.0,-.45,x)*(1.-smoothstep(.50,.95,x));',
    '  v+=.62*box(y,.86,.04,s)*smoothstep(-.6,-.1,x)*(1.-smoothstep(.3,.8,x));',
    '  v+=.20*smoothstep(.35,.95,abs(x));',
    '  return v;}',
    'void main(){',
    '  vec2 uv=gl_FragCoord.xy/uRes;',
    '  vec2 p=(gl_FragCoord.xy*2.-uRes)/max(uRes.y,uRes.x*.62);',
    '  if(uRes.x<uRes.y){p=(gl_FragCoord.xy*2.-uRes)/uRes.y*1.05+vec2(.28,-.02);}',
    '  float e=2.2/uRes.y;',
    '  float h=body(p);',
    '  vec2 g=vec2(body(p+vec2(e,0.))-h,body(p+vec2(0.,e))-h)/e;',
    '  vec3 n=normalize(vec3(-g*1.25,1.));',
    '  vec3 v=normalize(vec3(p*.22,1.));',
    '  vec3 r=reflect(-v,n);',
    '  float edge=uCoat*1.5-.25+.10*(noise(p*3.)-.5)+.05*(noise(p*26.)-.5);',
    '  float front=uv.x*.8+uv.y*.2;',
    '  float coat=smoothstep(front-.09,front+.05,edge);',
    '  vec3 col=mix(uFrom,uTo,coat);',
    '  float k=uFinish.x;',
    '  float env=studio(r,k);',
    '  float soft=studio(r,.9);',
    '  float dif=.34+.66*clamp(dot(n,normalize(vec3(.15+uLight.x*.4,.75+uLight.y*.2,.62))),0.,1.);',
    '  vec3 base=col*col*(.24+1.05*dif*dif)+col*soft*.55;',
    '  float fl=noise(gl_FragCoord.xy*.62)*hash(gl_FragCoord.xy);',
    '  base+=col*uFinish.y*pow(fl,5.)*(.15+soft)*2.4;',
    '  float fres=.05+.95*pow(1.-clamp(dot(n,v),0.,1.),4.);',
    '  vec3 c=base+vec3(1.,.992,.975)*env*(.20+fres*.9)*uFinish.z+vec3(1.)*pow(env,3.)*.34*uFinish.z*(1.-k);',
    '  c*=1.-.30*smoothstep(.5,1.7,length(p*vec2(.72,1.)));',
    '  c*=mix(1.,.27,uDim);',                                                  // studio lights down, headlight stays on
    // The mark: glass light guides set flush in the paint, switched on along their length
    '  vec2 q=(p-uMark.xy)/uMark.z;vec2 t=vec2(q.x*.5+.5,.5-q.y*.5);',
    '  if(uMark.w>.002&&t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){',
    '    vec3 m=texture2D(uTex,t).rgb;float d=(.5-m.r)*.05;float far=m.b*m.b*.25;',
    '    float px=1.3/(uRes.y*uMark.z*.5);if(uRes.y<uRes.x*.62)px=1.3/(uRes.x*.31*uMark.z);',
    '    float inside=1.-smoothstep(-px,px,d);',
    '    float lit=smoothstep(m.g-.02,m.g+.07,uLamp*1.12-.04);',
    '    float halo=smoothstep(m.g-.26,m.g+.07,uLamp*1.12-.04);',
    '    float head=lit*exp(-pow((uLamp*1.12-.04-m.g)/.09,2.));',             // the bright front as it travels
    '    float show=uMark.w*smoothstep(0.,.08,min(min(t.x,1.-t.x),min(t.y,1.-t.y)));',
    '    vec3 white=vec3(.92,.965,1.);',
    '    c*=1.-.45*show*(1.-smoothstep(0.,.006,d))*(1.-inside);',
    '    c+=white*show*halo*(.34*exp(-far*34.)+.13*exp(-far*11.))*(1.-inside)*(.45+uTo)*(1.+.6*uDim+head*.7);',
    '    float core=smoothstep(0.,.013,-d);',
    '    vec3 guide=c*.34+vec3(.05)+vec3(.20)*(1.-smoothstep(.0,.004,abs(d+.002)));',
    '    guide=mix(guide,mix(white*.93,vec3(1.12),core)+head*.4,lit);',
    '    c=mix(c,guide,inside*show);}',
    '  c*=1.-.45*smoothstep(.80,1.,uv.y);',
    '  c=c/(1.+.22*c);c=pow(c,vec3(1./1.12));',
    '  c+=(hash(gl_FragCoord.xy)-.5)/200.;',
    '  gl_FragColor=vec4(c,1.);}'
  ].join('\n');

  var FINISH = { gloss: [0, .06, 1], satin: [.85, 0, .34], metallic: [.14, 2.4, .9] };

  window.VylosPaint = function (canvas, still) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var U = {};
    ['uRes', 'uLight', 'uScroll', 'uFrom', 'uTo', 'uCoat', 'uLamp', 'uMark', 'uTex', 'uDim', 'uFinish'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });

    var primer = [.44, .45, .46];
    var s = { light: [-.5, .1], aim: [-.5, .1], scroll: 0, aimScroll: 0, from: primer, to: primer, coat: 1, dim: 0, aimDim: 0, lamp: 0, show: 0, spot: null, next: 'hero', ready: false, fin: FINISH.gloss.slice(), aimFin: FINISH.gloss };
    var visible = true, raf = 0, last = 0, quality = 1, slow = 0, dead = false;

    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
      var w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    }
    function draw() {
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform2f(U.uLight, s.light[0], s.light[1]);
      gl.uniform1f(U.uScroll, s.scroll);
      gl.uniform3fv(U.uFrom, s.from); gl.uniform3fv(U.uTo, s.to);
      gl.uniform1f(U.uCoat, s.coat); gl.uniform1f(U.uLamp, s.lamp); place(); gl.uniform4f(U.uMark, mark[0], mark[1], mark[2], s.show); gl.uniform1f(U.uDim, s.dim); gl.uniform3fv(U.uFinish, s.fin);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // Where the mark sits, in the shader's own units: x, y, size
    var mark = [0, 0, 1];
    function place() {
      var w = canvas.width, h = canvas.height, tall = w < h, half = tall ? w / h * 1.05 : w / Math.max(h, w * .62), top = tall ? 1.05 : h / Math.max(h, w * .62);
      if (s.spot === 'contact') mark = [-half * .58, top * .36, .42];
      else mark = tall ? [.28, -.05, Math.min(.36, half * .85)] : [half * .52, -top * .30, .66];
    }
    if (window.VylosMark) {
      var pic = new Image();
      pic.onload = function () {
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pic);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); });
        setTimeout(function () { s.ready = true; wake(); }, still ? 0 : 500);
      };
      pic.src = window.VylosMark;
    }
    function near(a, b) { return Math.abs(a - b) < .0008; }
    // Easing is time based, so it looks the same at 60 and 120 frames a second
    function frame(t) {
      raf = 0;
      if (dead || !visible) { last = 0; return; }
      var gap = last ? t - last : 16, dt = Math.min(50, gap) / 1000; last = t;
      if (gap > 24 && gap < 200) { if (++slow > 12 && quality > .5) { quality *= .8; slow = 0; size(); } } else if (slow > 0) slow -= .5;
      var a = still ? 1 : 1 - Math.exp(-dt * 4.2), i, busy = false;
      for (i = 0; i < 2; i++) { s.light[i] += (s.aim[i] - s.light[i]) * a; if (!near(s.light[i], s.aim[i])) busy = true; }
      s.scroll += (s.aimScroll - s.scroll) * (still ? 1 : 1 - Math.exp(-dt * 12)); if (!near(s.scroll, s.aimScroll)) busy = true;
      for (i = 0; i < 3; i++) { s.fin[i] += (s.aimFin[i] - s.fin[i]) * a; if (!near(s.fin[i], s.aimFin[i])) busy = true; }
      s.dim += (s.aimDim - s.dim) * a; if (!near(s.dim, s.aimDim)) busy = true;
      if (s.coat < 1) { s.coat = still ? 1 : Math.min(1, s.coat + dt / 1.9); busy = true; }
if (s.ready) {
        // Fade the mark out before it moves, then switch it on in the new spot
        if (s.spot !== s.next) { s.show = still ? 0 : Math.max(0, s.show - dt / .25); if (s.show === 0) { s.spot = s.next; s.lamp = 0; } busy = true; }
        else if (s.spot !== 'none') {
          if (s.show < 1) { s.show = still ? 1 : Math.min(1, s.show + dt / .35); busy = true; }
          else if (s.lamp < 1) { s.lamp = still ? 1 : Math.min(1, s.lamp + dt / 1.5); busy = true; }
        }
      }
      draw();
      if (busy) wake(); else last = 0;
    }
    function wake() { if (!raf && visible && !dead) raf = requestAnimationFrame(frame); }

    canvas.addEventListener('webglcontextlost', function () { dead = true; canvas.style.visibility = 'hidden'; });
    window.addEventListener('resize', function () { size(); wake(); });
    size(); wake();

    return {
      spray: function (rgb) { s.from = s.coat < .5 ? s.from : s.to; s.to = rgb; s.coat = 0; wake(); },
      light: function (x, y) { s.aim = [x, y]; wake(); },
      dim: function (v) { if (v !== s.aimDim) { s.aimDim = v; wake(); } },
      mark: function (spot) { if (spot !== s.next) { s.next = spot; wake(); } },
      scroll: function (v) { s.aimScroll = v; wake(); },
      finish: function (n) { s.aimFin = FINISH[n] || FINISH.gloss; wake(); },
      show: function (on) { if (on === visible) return; visible = on; last = 0; if (on) wake(); }
    };
  };
})();
