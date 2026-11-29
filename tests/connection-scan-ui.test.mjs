import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { connection, scannedConnection } from '../src/lib/connection.ts';

function renderConnectionForm() {
  let cursor = 0;
  const slots = [];
  const submitted = [];
  const jsx = (type, props) => ({ type, props });
  const dependencies = {
    react: {
      useState(initial) {
        const slot = cursor++;
        if (!(slot in slots)) slots[slot] = initial;
        return [slots[slot], value => { slots[slot] = value; }];
      },
      useRef: value => ({ current: value }),
      useEffect: effect => { effect(); },
    },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Text: 'Text', View: 'View', Alert: { alert() {} } },
    '../components/ConnectionScanner': { __esModule: true, default: 'ConnectionScanner' },
    '../lib/auth': { useAuth: () => ({ profiles: [], connect: async config => { submitted.push(config); } }) },
    '../lib/connection': { connection },
    '../ui': { Button: 'Button', Field: 'Field', Heading: 'Heading', Page: 'Page', useUiTheme: () => ({ C: {}, s: {} }) },
  };
  const code = ts.transpileModule(readFileSync(new URL('../src/app/connect.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, process: { env: {} }, require(name) {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  const flatten = node => Array.isArray(node) ? node.flatMap(flatten) : node?.props ? [node, ...flatten(node.props.children)] : [];
  return { submitted, render() { cursor = 0; return flatten(exports.default()); } };
}

test('scanning switches connection type and prefills an editable address, then Next uses the existing connection flow', () => {
  const { render, submitted } = renderConnectionForm();
  let nodes = render();
  const scanner = nodes.find(node => node.type === 'ConnectionScanner').props;
  scanner.onScan(scannedConnection('deeptutor://connect?kind=server&origin=https%3A%2F%2Ftutor.example.com', scanner.kind));
  assert.deepEqual(submitted, []);

  nodes = render();
  const field = nodes.find(node => node.type === 'Field').props;
  assert.equal(field.label, '服务器地址');
  assert.equal(field.value, 'https://tutor.example.com');
  assert.equal(field.editable, true);

  field.onChangeText('study.example.com:8443');
  render().find(node => node.type === 'Button' && node.props.title === '下一步').props.onPress();
  assert.deepEqual(submitted, [{ kind: 'server', origin: 'https://study.example.com:8443' }]);
});
