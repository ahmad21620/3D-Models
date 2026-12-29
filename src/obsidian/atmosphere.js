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
      float water=1.-smoothstep(-.006,.003,d.y);
      vec2 uv=vec2(u,.503+abs(v-.5));
      // Crosswind breaks long straight bands in the reflected bank.
      // Fade high frequencies as they fall below a pixel at the horizon.
      float slope=d.y*713.+d.x*13.;
      float chop=sin(21.*d.z+36.*d.x+136.*d.y);
      float resolve=1.-smoothstep(1.7,3.8,fwidth(slope));
      float ripple=sin(slope+2.7*chop)*resolve+.47*chop;
      uv+=vec2(.00091,.00084)*ripple*water;
      // Sampling the wrapped U coordinate with implicit gradients creates
      // a blurred vertical line across the atan seam.
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      vec3 photo=textureGrad(vista,uv,dx,dy).rgb;
      float air=exp(-abs(d.y)*6.5);
      float sun=max(0.,dot(d,sunDir));
      float lowSun=1.-smoothstep(.19,.62,sunDir.y);
      // Retain the cloud luminance range away from the solar disc.
      // Blue open sky has less red energy high above the horizon.
      float openSky=smoothstep(.04,.44,d.y)*smoothstep(.21,.56,photo.b);
      vec3 sky=photo*mix(vec3(1.,1.04,1.09),vec3(.55,.78,1.09),openSky);
      sky*=mix(vec3(1.),sunTint,lowSun*(.41+.36*air));
      sky=mix(sky,hazeColor,.15*air);
      float mirror=.32*air+.32*air*air+.052;
      vec3 lake=mix(vec3(.027,.067,.079),sky*.89,mirror);
      lake*=1.+.069*ripple*smoothstep(.002,.047,-d.y);
      lake=mix(lake,hazeColor,.13*air*air);
      sky=mix(sky,lake,water);
      sky+=beamStrength*sunTint*(7.*pow(sun,1220.)+.64*pow(sun,19.)+.34*lowSun*air);
      vec3 mist=vec3(.29,.37,.45)*(1.-rain*.41);
      sky=mix(sky,mist,cloud*(.38+.28*air));
      return sky*lightLevel;
    }
`
