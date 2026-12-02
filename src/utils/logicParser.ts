/**
 * Recursive-descent propositional logic parser, AST transformations, and evaluator.
 * Supports: ! / ¬ / ~ (NOT), & / ∧ (AND), | / ∨ (OR), -> / → (IMPLIES), <-> / ↔ (IFF).
 */

export type LogicNode =
  | { o: 'v'; n: string }
  | { o: '!'; a: LogicNode }
  | { o: '&' | '|' | '>' | '='; a: LogicNode; b: LogicNode };

export const LOGIC_SYMBOLS: Record<'&' | '|' | '>' | '=', string> = {
  '&': '∧',
  '|': '∨',
  '>': '→',
  '=': '↔',
};

export const LOGIC_RULES: Record<'!' | '&' | '|' | '>' | '=', string> = {
  '!': '¬ flips the truth value (T becomes F, F becomes T)',
  '&': '∧ is true only when both operands are true',
  '|': '∨ is false only when both operands are false',
  '>': '→ is false only when the antecedent is true and the consequent is false',
  '=': '↔ is true when both sides have matching truth values',
};

export function normalizeLogicInput(raw: string): string {
  return raw
    .replace(/\s/g, '')
    .replace(/<->|↔/g, '=')
    .replace(/->|→/g, '>')
    .replace(/¬|~/g, '!')
    .replace(/∧|&&/g, '&')
    .replace(/∨|\|\|/g, '|');
}

export function parseLogicFormula(raw: string): LogicNode {
  const s = normalizeLogicInput(raw);
  if (!s) throw new Error('Empty formula');
  let p = 0;
  const peek = () => s[p];

  const parseIff = (): LogicNode => {
    let left = parseImp();
    while (peek() === '=') {
      p++;
      left = { o: '=', a: left, b: parseImp() };
    }
    return left;
  };

  const parseImp = (): LogicNode => {
    const left = parseOr();
    if (peek() === '>') {
      p++;
      return { o: '>', a: left, b: parseImp() };
    }
    return left;
  };

  const parseOr = (): LogicNode => {
    let left = parseAnd();
    while (peek() === '|') {
      p++;
      left = { o: '|', a: left, b: parseAnd() };
    }
    return left;
  };

  const parseAnd = (): LogicNode => {
    let left = parseNot();
    while (peek() === '&') {
      p++;
      left = { o: '&', a: left, b: parseNot() };
    }
    return left;
  };

  const parseNot = (): LogicNode => {
    if (peek() === '!') {
      p++;
      return { o: '!', a: parseNot() };
    }
    return parseAtom();
  };

  const parseAtom = (): LogicNode => {
    const c = peek();
    if (c === '(') {
      p++;
      const expr = parseIff();
      if (peek() !== ')') throw new Error('Mismatched parenthesis');
      p++;
      return expr;
    }
    if (c && /[A-Za-z]/.test(c)) {
      p++;
      return { o: 'v', n: c };
    }
    throw new Error(`Unexpected token near "${c ?? 'end'}"`);
  };

  const root = parseIff();
  if (p < s.length) throw new Error('Trailing characters in formula');
  return root;
}

export function formatAst(node: LogicNode): string {
  if (node.o === 'v') return node.n;
  if (node.o === '!') return '¬' + formatAst(node.a);
  return `(${formatAst(node.a)}${LOGIC_SYMBOLS[node.o]}${formatAst(node.b)})`;
}

export function astLabel(node: LogicNode): string {
  const s = formatAst(node);
  return node.o === 'v' || node.o === '!' ? s : s.slice(1, -1);
}

export function evaluateAst(node: LogicNode, env: Record<string, boolean>): boolean {
  if (node.o === 'v') return Boolean(env[node.n]);
  if (node.o === '!') return !evaluateAst(node.a, env);
  const a = evaluateAst(node.a, env);
  const b = evaluateAst(node.b, env);
  switch (node.o) {
    case '&':
      return a && b;
    case '|':
      return a || b;
    case '>':
      return !a || b;
    case '=':
      return a === b;
  }
}

export interface SubformulaEntry {
  node: LogicNode;
  key: string;
}

export function collectSubformulas(
  node: LogicNode,
  vars: string[],
  subs: SubformulaEntry[]
): void {
  if (node.o === 'v') {
    if (!vars.includes(node.n)) vars.push(node.n);
    return;
  }
  collectSubformulas(node.a, vars, subs);
  if (node.o !== '!') {
    collectSubformulas(node.b, vars, subs);
  }
  const key = astLabel(node);
  if (!subs.some((item) => item.key === key)) {
    subs.push({ node, key });
  }
}

const PRECEDENCE: Record<string, number> = { '|': 1, '&': 2 };

export function prettyAst(node: LogicNode, parentPrec = 0): string {
  if (node.o === 'v') return node.n;
  if (node.o === '!') return '¬' + prettyAst(node.a, 3);
  if (node.o === '&' || node.o === '|') {
    const q = PRECEDENCE[node.o];
    const joined = `${prettyAst(node.a, q)} ${node.o === '&' ? '∧' : '∨'} ${prettyAst(node.b, q)}`;
    return q < parentPrec ? `(${joined})` : joined;
  }
  return `(${prettyAst(node.a)}${LOGIC_SYMBOLS[node.o]}${prettyAst(node.b)})`;
}

export function eliminateImplications(node: LogicNode): LogicNode {
  if (node.o === 'v') return node;
  if (node.o === '!') return { o: '!', a: eliminateImplications(node.a) };
  if (node.o === '>') {
    return {
      o: '|',
      a: { o: '!', a: eliminateImplications(node.a) },
      b: eliminateImplications(node.b),
    };
  }
  if (node.o === '=') {
    const ea = eliminateImplications(node.a);
    const eb = eliminateImplications(node.b);
    return {
      o: '&',
      a: { o: '|', a: { o: '!', a: ea }, b: eb },
      b: { o: '|', a: { o: '!', a: eb }, b: ea },
    };
  }
  return { o: node.o, a: eliminateImplications(node.a), b: eliminateImplications(node.b) };
}

export function pushNegationInward(node: LogicNode, negated = false): LogicNode {
  if (node.o === 'v') return negated ? { o: '!', a: node } : node;
  if (node.o === '!') return pushNegationInward(node.a, !negated);
  const nextOp = negated ? (node.o === '&' ? '|' : '&') : (node.o as '&' | '|');
  return {
    o: nextOp,
    a: pushNegationInward(node.a, negated),
    b: pushNegationInward(node.b, negated),
  };
}

export function distributeOperator(node: LogicNode, outerOp: '&' | '|'): LogicNode {
  if (node.o === 'v' || node.o === '!') return node;
  const innerOp: '&' | '|' = outerOp === '&' ? '|' : '&';
  const a = distributeOperator(node.a, outerOp);
  const b = distributeOperator(node.b, outerOp);
  if (node.o === outerOp) return { o: outerOp, a, b };
  if (a.o === outerOp) {
    return {
      o: outerOp,
      a: distributeOperator({ o: innerOp, a: a.a, b }, outerOp),
      b: distributeOperator({ o: innerOp, a: a.b, b }, outerOp),
    };
  }
  if (b.o === outerOp) {
    return {
      o: outerOp,
      a: distributeOperator({ o: innerOp, a, b: b.a }, outerOp),
      b: distributeOperator({ o: innerOp, a, b: b.b }, outerOp),
    };
  }
  return { o: innerOp, a, b };
}

export function flattenOperator(node: LogicNode, op: '&' | '|'): LogicNode[] {
  if (node.o === op) {
    return [...flattenOperator(node.a, op), ...flattenOperator(node.b, op)];
  }
  return [node];
}
