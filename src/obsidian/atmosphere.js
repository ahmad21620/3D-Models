export const skyGLSL=`
    uniform sampler2D vista;
    uniform float cloud,rain,lightLevel,beamStrength;
    uniform vec3 sunDir,sunTint,hazeColor;
    vec3 skyRadiance(vec3 d){
      float u=atan(d.z,d.x)/6.2831853;
      float v=.337+d.y*.92;
      // Break the repeating mountain silhouette without a visible wrap seam.
      float roll=sin(18.84956*u+.2)*.058+sin(43.9823*u)*.021;
      float elevation=v+smoothstep(.32,.54,v)*roll;
      vec2 uv=vec2(.33+.65*abs(fract(u*2.+.56)*2.-1.),clamp(elevation,.0,.82));
      vec3 photo=texture2D(vista,uv).rgb;
      vec3 top=vec3(.11,.29,.58);
      vec3 sky=mix(pow(photo,vec3(.87))*1.31+vec3(.093,.10,.106),top,smoothstep(.62,.84,v));
      float luma=dot(sky,vec3(.25,.62,.13));
      sky=mix(sky,vec3(luma),.27);
      float haze=exp(-abs(d.y)*5.);
      sky*=mix(vec3(1.),sunTint,.21+.23*haze);
      sky=mix(sky,hazeColor/max(.06,lightLevel),.31*haze);
      float sun=max(0.,dot(d,sunDir));
      sky+=beamStrength*sunTint*(6.*pow(sun,890.)+.66*pow(sun,11.));
      vec3 mist=vec3(.29,.37,.45)*(1.-rain*.41);
      sky=mix(sky,mist,.75*cloud);
      return sky*lightLevel;
    }
`
