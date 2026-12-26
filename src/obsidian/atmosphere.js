// The same full azimuth is sampled by the dome, the window probes and
// the water. Lower the distant bank to meet the local lake at the horizon.
// The source is daylight, graded in linear space for the solar presets.
export const skyGLSL=`
    uniform sampler2D vista;
    uniform float cloud,rain,lightLevel,beamStrength;
    uniform vec3 sunDir,sunTint,hazeColor;
    vec3 skyRadiance(vec3 d){
      float u=atan(d.z,d.x)*.15915494+.09;
      float v=.5+asin(clamp(d.y,-1.,1.))*.31830989;
      // Do not display the foreground rocks at the panorama's tripod.
      // Below the far shoreline the view sees distant lake, not a row
      // of clamped panorama texels. Reflect the bank about the waterline.
      float water=1.-smoothstep(-.004,.003,d.y);
      vec2 uv=vec2(u,.503+abs(v-.5));
      float ripple=sin(d.y*713.+d.x*13.)*.00083*water;
      uv+=vec2(ripple,ripple*.61);
      // Sampling the wrapped U coordinate with implicit gradients creates
      // a blurred vertical line across the atan seam.
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      vec3 photo=textureGrad(vista,uv,dx,dy).rgb;
      float air=exp(-abs(d.y)*6.5);
      float sun=max(0.,dot(d,sunDir));
      float lowSun=1.-smoothstep(.19,.62,sunDir.y);
      vec3 sky=photo*(vec3(.99,1.04,1.09)+smoothstep(.31,.78,photo.g)*.62);
      sky*=mix(vec3(1.),sunTint,lowSun*(.41+.36*air));
      sky=mix(sky,hazeColor,.15*air);
      vec3 lake=mix(vec3(.033,.073,.082),sky*.85,.48*air+.04);
      sky=mix(sky,lake,water);
      sky+=beamStrength*sunTint*(7.*pow(sun,1220.)+.64*pow(sun,19.)+.34*lowSun*air);
      vec3 mist=vec3(.29,.37,.45)*(1.-rain*.41);
      sky=mix(sky,mist,cloud*(.38+.28*air));
      return sky*lightLevel;
    }
`
