// The skills ribbon's glass: the sheet bent in the vertex shader (band.ts has the same bend for its outline), the glass and the
// groups printed on it in the fragment shader.

// Every vertex is a point (angle, height, radius) on the band; the shader bends it into place, so the
// whole sheet (both faces + the thickness at its edges) flexes as one piece.
export const vertexShader = /* glsl */ `
    attribute vec3 aBand;   // x: angle round the loop, y: height, z: radius
    attribute float aKind;  // 0 outer face (carries the groups), 1 inner face, 2 edge (thickness)
    uniform float uRot, uPhase, uFlex, uR;
    uniform float uAmp;     // wave / twist strength (calmer upright)
    uniform vec2 uTap;      // tap ripple centre on the sheet: (angle, height)
    uniform float uTapT;    // seconds since the tap
    varying vec2 vUv;
    varying float vRing;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying float vKind;
    varying float vFacing;

    void main() {
        float th = aBand.x + uRot;                     // angle as seen from the camera (0 = front)
        float facing = cos(th);
        float side = 1.0 - clamp(facing, 0.0, 1.0);    // 0 at the front, 1 at the sides / back
        float w = 2.0 * aBand.x + uPhase;              // travelling wave along the loop
        float lift = sin(w) * (4.0 + 24.0 * side + uFlex * 1.4) * uAmp;
        float phi = cos(w) * radians(1.5 + 13.0 * side + uFlex * 0.9) * uAmp; // twist of the cross-section

        // tap ripple: a ring spreading over the sheet from the tap point, lifting the glass as it passes
        float dth = mod(aBand.x - uTap.x + 3.14159265, 6.28318531) - 3.14159265;
        float dist = length(vec2(dth * uR, aBand.y - uTap.y));
        float ring = exp(-pow((dist - uTapT * 320.0) / 20.0, 2.0)) * max(0.0, 1.0 - uTapT / 1.1);
        vRing = ring;

        // rotate the cross-section (radial offset, height) by phi around the band's tangent
        float dr = aBand.z - uR + ring * 7.0;
        float y = aBand.y;
        float r = uR + dr * cos(phi) - y * sin(phi);
        float h = dr * sin(phi) + y * cos(phi) + lift;

        vec3 p = vec3(sin(th) * r, h, cos(th) * r);
        vec3 n = vec3(sin(th) * cos(phi), sin(phi), cos(th) * cos(phi));
        if (aKind > 1.5) n = vec3(-sin(th) * sin(phi), cos(phi), -cos(th) * sin(phi)) * sign(aBand.y);
        else if (aKind > 0.5) n = -n;

        vec4 world = modelMatrix * vec4(p, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * n);
        vUv = uv;
        vKind = aKind;
        vFacing = facing;
        gl_Position = projectionMatrix * viewMatrix * world;
    }
`

export const fragmentShader = /* glsl */ `
    uniform sampler2D uMap;
    uniform sampler2D uBump;  // logo height map (white = raised)
    uniform vec2 uTexel;      // one atlas pixel in uv
    uniform vec3 uTint;
    uniform float uLight;   // 1 on light themes: less white sheen, so it doesn't wash out
    uniform float uBack;    // how much of the far side's print shows through
    varying vec2 vUv;
    varying float vRing;
    varying vec3 vNormal;
    varying vec3 vWorld;
    varying float vKind;
    varying float vFacing;

    void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vWorld);
        float ndv = abs(dot(n, v));

        // Clear glass, physically-ish: Schlick fresnel (4% reflective face-on, rising to a mirror at grazing
        // angles) reflecting a soft environment (bright sky above, dark ground below, a hint of the theme's
        // colour), plus one small, tight highlight from a light at the upper left
        vec3 l = normalize(vec3(-0.5, 0.7, 0.6));
        vec3 rf = reflect(-v, n);
        float F = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
        float sky = smoothstep(-0.3, 0.8, rf.y);
        vec3 env = mix(mix(uTint, vec3(1.0), 0.3) * 0.25, mix(uTint, vec3(1.0), 0.7), sky);
        float spec = pow(max(dot(rf, l), 0.0), 140.0) * (0.5 + 0.5 * F * 4.0);
        float sheenK = mix(1.0, 0.45, uLight);

        vec3 col = env;
        float a = 0.015 + F * (0.25 + 0.45 * sky) * sheenK + min(spec * 0.35, 0.35) * sheenK;

        if (vKind > 1.5) {
            // the sheet's edge: looking through the glass's thickness, a tinted line (glass absorbs along it)
            col = mix(uTint, vec3(1.0), 0.35);
            a = 0.14 + F * 0.2 + spec * 0.2;
        } else if (vKind > 0.5) {
            a *= 0.55; // inner face: fainter, gives the sheet its depth
        }

        col = mix(col, vec3(1.0), clamp(spec * 0.6 * sheenK, 0.0, 1.0));

        // the groups, printed on the outer face. They never vanish: towards the sides they dim a little,
        // and round the far side of the loop you see them through the glass, mirrored and faint.
        if (vKind < 0.5 && gl_FrontFacing) {
            vec4 tex = texture2D(uMap, vUv);
            float vis = clamp(0.4 + vFacing * 0.9, 0.4, 1.0);

            // Logos are sculpted into the glass: the height map tilts the surface normal at their
            // edges, so their bevels catch the light (and move with it as the sheet turns and flexes)
            float hc = texture2D(uBump, vUv).r;
            float hl = texture2D(uBump, vUv - vec2(uTexel.x, 0.0)).r;
            float hr = texture2D(uBump, vUv + vec2(uTexel.x, 0.0)).r;
            float hd = texture2D(uBump, vUv - vec2(0.0, uTexel.y)).r;
            float hu = texture2D(uBump, vUv + vec2(0.0, uTexel.y)).r;
            vec2 slope = vec2(hr - hl, hu - hd);
            vec3 tg = normalize(cross(vec3(0.0, 1.0, 0.0), n)); // along the loop
            vec3 bt = cross(n, tg);                              // up the sheet
            vec3 nb = normalize(n - (slope.x * tg + slope.y * bt) * 3.0);
            float relief = clamp(hc * 1.5 + length(slope) * 6.0, 0.0, 1.0);
            float lit = dot(nb, l) - dot(n, l);                  // + on the lit bevel, - in its shadow
            float glint = pow(max(dot(reflect(-l, nb), v), 0.0), 40.0);

            vec3 logo = tex.rgb * (1.0 + clamp(lit, -0.6, 0.6) * 1.1 * relief);
            logo += vec3(1.0) * glint * 0.22 * relief * sheenK;
            float ta = tex.a * vis;
            col = mix(col, logo, ta);
            // the bevel's glint shows on the glass right round the logo too
            col += vec3(1.0) * glint * 0.08 * relief * vis * (1.0 - ta) * sheenK;
            a = a + ta * (1.0 - a) + glint * 0.07 * relief * vis;
        } else if (vKind < 0.5) {
            // far side, seen from inside the loop: the same print, mirrored, faded and a touch dimmer
            vec4 tex = texture2D(uMap, vUv);
            float ta = tex.a * uBack;
            col = mix(col, tex.rgb * 0.85, ta);
            a = a + ta * (1.0 - a);
        }

        // the ripple's crest catches the light
        col = mix(col, vec3(1.0), clamp(vRing * 0.3 * mix(1.0, 0.6, uLight), 0.0, 1.0));
        a = a + vRing * 0.18 * (1.0 - a);

        gl_FragColor = vec4(col, a);
    }
`
