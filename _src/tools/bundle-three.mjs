/* Builds assets/vendor/three.r188.min.js from three-entry.js.
   Run in _src/tools after "npm install":  node bundle-three.mjs */
import { build } from "esbuild";
import { statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const outfile = at("../../assets/vendor/three.r188.min.js");

/* One addition to Three.js. PMREMGenerator (it turns the studio into reflections) compiles its shaders at
   the moment it uses them, and the page stands still while the browser does that. compileAsync() creates
   and compiles them ahead of time. It relies on names inside r188: check it when the version changes. */
const ahead = {
  name: "pmrem-compile-async",
  setup: (b) => b.onLoad({ filter: /three[\\/]build[\\/]three\.module\.js$/ }, async ({ path }) => {
    const code = await readFile(path, "utf8");
    for (const name of ["_getGGXMaterial", "_getIntegrationMaterial", "_getBlurMaterial"])
      if (!code.includes(`function ${name}()`)) throw new Error(`${name} is not in this version of Three.js`);
    return { loader: "js", contents: code + `
      PMREMGenerator.prototype.compileAsync = async function ( scene ) {
        const renderer = this._renderer, camera = new PerspectiveCamera(), box = this._cubeMapGenerator._boxMesh.geometry;
        this._ggxMaterial ??= _getGGXMaterial();
        this._integrationMaterial ??= _getIntegrationMaterial();
        this._blurMaterial ??= _getBlurMaterial();
        const set = new Mesh( box, this._ggxMaterial );
        set.add( new Mesh( box, this._integrationMaterial ), new Mesh( box, this._blurMaterial ) );
        const before = renderer.getRenderTarget();
        this._setSize( 256 );
        renderer.setRenderTarget( this._getSourceTarget( true ) ); // the same shader is another program when it draws to the screen
        const ready = [ renderer.compileAsync( scene, camera ), renderer.compileAsync( set, camera ) ];
        renderer.setRenderTarget( before );
        await Promise.all( ready );
      };` };
  })
};

await build({
  plugins: [ahead],
  entryPoints: [at("./three-entry.js")],
  bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none",
  banner: { js: "/**\n * @license\n * Copyright 2010-2026 Three.js Authors\n * SPDX-License-Identifier: MIT\n */" },
  outfile
});
console.log(`three.r188.min.js: ${(statSync(outfile).size / 1024).toFixed(0)} KB`);
