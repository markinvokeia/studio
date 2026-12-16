/**
 * Claves de traducción que usa el código: las busca en el AST de TypeScript para
 * que check-translations.mjs avise si alguna no existe en src/messages.
 *
 * Reconoce:
 *   - `const t = useTranslations('Ns')` / `await getTranslations('Ns' | { namespace })`
 *     y sus llamadas: t('a.b'), t.rich, t.markup, t.raw, t(cond ? 'a' : 'b').
 *   - El traductor pasado por parámetro o prop a una función del MISMO archivo
 *     (esquemas zod, getColumns(t), <Campo t={t} />, (key) => t(key)).
 *   - t(`grupo.${x}`): solo que exista `grupo`.
 *
 * No ve (no se pueden resolver sin ejecutar): claves guardadas en variables, el
 * valor de `${x}` y el traductor pasado a una función de otro archivo.
 * t.has('…') no cuenta como uso: pregunta justamente si la clave existe.
 */
import ts from 'typescript';

const HOOKS = new Set(['useTranslations', 'getTranslations']);
const METHODS = new Set(['rich', 'markup', 'raw']);
const MAX_DEPTH = 5;

const join = (ns, key) => (ns ? `${ns}.${key}` : key);

function unwrap(node) {
  let n = node;
  while (
    n &&
    (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n) || ts.isAwaitExpression(n))
  ) n = n.expression;
  return n;
}

/** Namespace de un useTranslations()/getTranslations(); undefined si no lo es o no es literal. */
function translatorNamespace(init) {
  const call = unwrap(init);
  if (!call || !ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || !HOOKS.has(call.expression.text)) return undefined;
  const arg = call.arguments[0];
  if (!arg) return '';
  if (ts.isStringLiteralLike(arg)) return arg.text;
  if (!ts.isObjectLiteralExpression(arg)) return undefined;
  const prop = arg.properties.find((p) => p.name && ts.isIdentifier(p.name) && p.name.text === 'namespace');
  if (!prop) return arg.properties.some((p) => !ts.isPropertyAssignment(p)) ? undefined : '';
  return ts.isPropertyAssignment(prop) && ts.isStringLiteralLike(prop.initializer) ? prop.initializer.text : undefined;
}

/** Claves literales y prefijos de grupo que puede valer el primer argumento. */
function keysOf(node) {
  const n = unwrap(node);
  if (ts.isStringLiteralLike(n)) return { keys: [n.text], groups: [] };
  if (ts.isConditionalExpression(n)) {
    const a = keysOf(n.whenTrue);
    const b = keysOf(n.whenFalse);
    return { keys: [...a.keys, ...b.keys], groups: [...a.groups, ...b.groups] };
  }
  if (ts.isTemplateExpression(n) && n.head.text.includes('.')) {
    return { keys: [], groups: [n.head.text.slice(0, n.head.text.lastIndexOf('.'))] };
  }
  return { keys: [], groups: [] };
}

/**
 * @returns {{ key: string, kind: 'key' | 'raw' | 'group', line: number }[]}
 */
export function findUsedKeys(fileName, text) {
  // La mayoría de los archivos no traduce nada: evita parsearlos.
  if (!/\b(use|get)Translations\b/.test(text)) return [];
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

  const functions = new Map(); // nombre -> nodo (null si el nombre se repite en el archivo)
  const callSites = new Map(); // nombre -> [{ node, scope }]
  const uses = [];

  const declareFunction = (name, fn) => functions.set(name, functions.has(name) ? null : fn);
  const addCall = (name, node, scope) => {
    if (!callSites.has(name)) callSites.set(name, []);
    callSites.get(name).push({ node, scope });
  };

  function bindPattern(pattern, scope, entryFor) {
    if (ts.isIdentifier(pattern)) {
      scope[pattern.text] = entryFor(null);
      return;
    }
    for (const el of pattern.elements) {
      if (!ts.isBindingElement(el)) continue;
      if (!ts.isIdentifier(el.name)) bindPattern(el.name, scope, () => null);
      else scope[el.name.text] = ts.isObjectBindingPattern(pattern) ? entryFor((el.propertyName ?? el.name).getText(sf)) : null;
    }
  }

  function declareStatements(statements, scope) {
    for (const st of statements) {
      if (ts.isFunctionDeclaration(st) && st.name) {
        declareFunction(st.name.text, st);
        scope[st.name.text] = null;
      }
      if (!ts.isVariableStatement(st)) continue;
      for (const d of st.declarationList.declarations) {
        const ns = d.initializer && ts.isIdentifier(d.name) ? translatorNamespace(d.initializer) : undefined;
        bindPattern(d.name, scope, () => (ns === undefined ? null : { ns }));
        // const f = (…) => …, memo(function …), useCallback((…) => …), forwardRef(…)
        let init = d.initializer && unwrap(d.initializer);
        if (init && ts.isCallExpression(init) && init.arguments[0]) init = unwrap(init.arguments[0]);
        if (ts.isIdentifier(d.name) && init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) declareFunction(d.name.text, init);
      }
    }
  }

  (function visit(node, outer) {
    let scope = outer;
    if (ts.isFunctionLike(node) && node.parameters) {
      scope = Object.create(outer);
      node.parameters.forEach((p, index) => bindPattern(p.name, scope, (prop) => ({ fn: node, index, prop })));
    }
    if (ts.isSourceFile(node) || ts.isBlock(node)) {
      scope = Object.create(scope);
      declareStatements(node.statements, scope);
    }
    if (ts.isCallExpression(node)) {
      let callee = node.expression;
      let method = null;
      if (ts.isPropertyAccessExpression(callee) && METHODS.has(callee.name.text)) {
        method = callee.name.text;
        callee = callee.expression;
      }
      if (ts.isIdentifier(callee)) {
        if (!method) addCall(callee.text, node, scope);
        if (scope[callee.text] && node.arguments[0]) uses.push({ entry: scope[callee.text], node, method });
      }
    }
    if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ts.isIdentifier(node.tagName)) addCall(node.tagName.text, node, scope);
    ts.forEachChild(node, (child) => visit(child, scope));
  })(sf, Object.create(null));

  const nameOf = new Map([...functions].filter(([, fn]) => fn).map(([name, fn]) => [fn, name]));

  /** Namespaces con los que puede llegar un traductor. */
  function namespaces(entry, depth = 0) {
    if (!entry || depth > MAX_DEPTH) return [];
    if ('ns' in entry) return [entry.ns];
    const out = [];
    for (const { node, scope } of callSites.get(nameOf.get(entry.fn)) ?? []) {
      if (!ts.isCallExpression(node)) {
        if (!entry.prop || entry.index !== 0) continue;
        const attr = node.attributes.properties.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === entry.prop);
        if (attr?.initializer && ts.isJsxExpression(attr.initializer)) out.push(...fromExpression(attr.initializer.expression, scope, depth + 1));
        continue;
      }
      const arg = node.arguments[entry.index] && unwrap(node.arguments[entry.index]);
      if (!arg) continue;
      if (!entry.prop) out.push(...fromExpression(arg, scope, depth + 1));
      else if (ts.isObjectLiteralExpression(arg)) {
        const prop = arg.properties.find((p) => p.name?.getText(sf) === entry.prop);
        if (prop && ts.isShorthandPropertyAssignment(prop)) out.push(...namespaces(scope[prop.name.text], depth + 1));
        else if (prop && ts.isPropertyAssignment(prop)) out.push(...fromExpression(prop.initializer, scope, depth + 1));
      }
    }
    return out;
  }

  function fromExpression(expression, scope, depth) {
    const e = expression && unwrap(expression);
    if (!e) return [];
    if (ts.isIdentifier(e)) return namespaces(scope[e.text], depth);
    // (key) => t(key)  ·  (key) => t(`Grupo.${key}`)
    if (!ts.isArrowFunction(e) || !e.parameters[0] || !ts.isIdentifier(e.parameters[0].name)) return [];
    const param = e.parameters[0].name.text;
    const body = unwrap(e.body);
    if (!ts.isCallExpression(body) || !ts.isIdentifier(body.expression) || !body.arguments[0] || body.expression.text === param) return [];
    const inner = unwrap(body.arguments[0]);
    const isParam = (x) => ts.isIdentifier(unwrap(x)) && unwrap(x).text === param;
    const base = namespaces(scope[body.expression.text], depth);
    if (isParam(inner)) return base;
    if (ts.isTemplateExpression(inner) && inner.templateSpans.length === 1 && inner.templateSpans[0].literal.text === '' && inner.head.text.endsWith('.') && isParam(inner.templateSpans[0].expression)) {
      return base.map((ns) => join(ns, inner.head.text.slice(0, -1)));
    }
    return [];
  }

  const found = [];
  for (const { entry, node, method } of uses) {
    const { keys, groups } = keysOf(node.arguments[0]);
    if (!keys.length && !groups.length) continue;
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    for (const ns of new Set(namespaces(entry))) {
      for (const k of keys) found.push({ key: join(ns, k), kind: method === 'raw' ? 'raw' : 'key', line });
      for (const g of groups) found.push({ key: join(ns, g), kind: 'group', line });
    }
  }
  return found;
}
