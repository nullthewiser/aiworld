import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';
import typescript from '@rollup/plugin-typescript';

// Nakama runs one plain ES5 file and needs InitModule and the RPC functions at top level.
export default {
  input: 'src/main.ts',
  external: ['nakama-runtime'],
  plugins: [resolve({ extensions: ['.ts', '.js', '.json'] }), commonjs(), json(), typescript({ tsconfig: './tsconfig.json', filterRoot: '../..' })],
  output: { file: 'dist/index.js', format: 'es' },
};
