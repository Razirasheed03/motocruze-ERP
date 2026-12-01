/* eslint-disable @typescript-eslint/no-require-imports */
'use strict';

const { compile, optimize } = require('@tailwindcss/node');
const { Scanner } = require('@tailwindcss/oxide');
const path = require('path');

function tailwindcss(opts = {}) {
  return {
    postcssPlugin: 'tailwindcss',
    async OnceExit(root, { result }) {
      const from = result.opts.from || '';
      const base = opts.base || path.dirname(path.resolve(from)) || process.cwd();
      const shouldOptimize = opts.optimize ?? (process.env.NODE_ENV === 'production');

      const inputCSS = root.toResult({ map: false }).css;

      try {
        const compiler = await compile(inputCSS, {
          from,
          base,
          shouldRewriteUrls: true,
          onDependency(dep) {
            result.messages.push({
              type: 'dependency',
              plugin: 'tailwindcss',
              file: dep,
              parent: from,
            });
          },
        });

        if (compiler.features === 0) return;

        const sources = compiler.root === 'none'
          ? []
          : compiler.root === null
          ? [{ base: process.cwd(), pattern: '**/*', negated: false }]
          : [{ ...compiler.root, negated: false }];

        const scanner = new Scanner({ sources: sources.concat(compiler.sources || []) });
        const candidates = scanner.scan();

        for (const file of scanner.files || []) {
          result.messages.push({
            type: 'dependency',
            plugin: 'tailwindcss',
            file: path.resolve(file),
            parent: from,
          });
        }
        for (const glob of scanner.globs || []) {
          if (glob.pattern && glob.pattern[0] !== '!') {
            result.messages.push({
              type: 'dir-dependency',
              plugin: 'tailwindcss',
              dir: path.resolve(glob.base),
              glob: glob.pattern,
              parent: from,
            });
          }
        }

        let outputCSS = compiler.build(candidates);

        if (shouldOptimize) {
          outputCSS = optimize(outputCSS, { minify: false }).code;
        }

        const postcss = require('postcss');
        const newRoot = postcss.parse(outputCSS, { from });
        root.nodes = newRoot.nodes;
        for (const node of root.nodes) {
          node.parent = root;
        }
      } catch (err) {
        throw root.error(err.message || String(err), { plugin: 'tailwindcss' });
      }
    },
  };
}

tailwindcss.postcss = true;

module.exports = tailwindcss;
