import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WebGLProgramParametersWithUniforms, WebGLRenderer } from 'three';
import { paint } from '../src/view/material.ts';

test('verschieden helle Lampen teilen sich einen Shader und behalten ihren Wert', () => {
  const [matt, hell] = [0.6, 1.4].map((lamp) => {
    const m = paint({ lamp }), s = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>\n#include <emissivemap_fragment>' } as unknown as WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(s, null as unknown as WebGLRenderer);
    return { key: m.customProgramCacheKey(), code: s.fragmentShader, lampe: s.uniforms.uLampe!.value as number };
  });
  assert.equal(matt!.key, hell!.key);
  // Der Shader kommt von dem, der zuerst da war. Steht der Wert im Text, leuchtet der andere falsch.
  assert.equal(matt!.code, hell!.code);
  assert.match(matt!.code, /lampLight\(vWp, wn\)\*uLampe/);
  assert.deepEqual([matt!.lampe, hell!.lampe], [0.6, 1.4]);
});
