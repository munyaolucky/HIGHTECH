type MathToken =
  | { type: 'NUM'; value: number }
  | { type: 'IDENT'; value: string }
  | { type: 'OP'; value: string }
  | { type: 'LPAREN' }
  | { type: 'RPAREN' };

function tokenizeMath(input: string): MathToken[] {
  const tokens: MathToken[] = [];
  let i = 0;
  const s = input.trim();

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) throw new Error(`Invalid number "${numStr}"`);
      tokens.push({ type: 'NUM', value: val });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        ident += s[i++];
      }
      tokens.push({ type: 'IDENT', value: ident });
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'LPAREN' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN' });
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unsupported character "${ch}" in expression`);
  }
  return tokens;
}

export function evaluateSafeMathExpression(
  expression: string,
  variables: Record<string, number> = {}
): { ok: true; value: number } | { ok: false; error: string } {
  try {
    if (!expression.trim()) return { ok: false, error: 'Empty expression' };
    const tokens = tokenizeMath(expression);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parsePrimary = (): number => {
      const tok = peek();
      if (!tok) throw new Error('Unexpected end of expression');
      if (tok.type === 'NUM') {
        consume();
        return tok.value;
      }
      if (tok.type === 'IDENT') {
        consume();
        const lower = tok.value.toLowerCase();
        if (lower === 'sqrt' && peek()?.type === 'LPAREN') {
          consume();
          const inner = parseAddSub();
          if (consume()?.type !== 'RPAREN') throw new Error('Missing closing parenthesis');
          if (inner < 0) throw new Error('Square root of negative value');
          return Math.sqrt(inner);
        }
        if (lower === 'abs' && peek()?.type === 'LPAREN') {
          consume();
          const inner = parseAddSub();
          if (consume()?.type !== 'RPAREN') throw new Error('Missing closing parenthesis');
          return Math.abs(inner);
        }
        if (Object.prototype.hasOwnProperty.call(variables, tok.value)) {
          return variables[tok.value];
        }
        throw new Error(`Unknown variable "${tok.value}"`);
      }
      if (tok.type === 'LPAREN') {
        consume();
        const val = parseAddSub();
        if (consume()?.type !== 'RPAREN') throw new Error('Missing closing parenthesis');
        return val;
      }
      if (tok.type === 'OP' && tok.value === '-') {
        consume();
        return -parsePrimary();
      }
      throw new Error('Syntax error near token');
    };

    const parsePower = (): number => {
      let base = parsePrimary();
      while (peek()?.type === 'OP' && (peek() as { type: 'OP'; value: string }).value === '^') {
        consume();
        const exp = parsePower();
        base = Math.pow(base, exp);
      }
      return base;
    };

    const parseMulDiv = (): number => {
      let left = parsePower();
      while (
        peek()?.type === 'OP' &&
        ['*', '/'].includes((peek() as { type: 'OP'; value: string }).value)
      ) {
        const op = (consume() as { type: 'OP'; value: string }).value;
        const right = parsePower();
        if (op === '/' && right === 0) throw new Error('Division by zero');
        left = op === '*' ? left * right : left / right;
      }
      return left;
    };

    const parseAddSub = (): number => {
      let left = parseMulDiv();
      while (
        peek()?.type === 'OP' &&
        ['+', '-'].includes((peek() as { type: 'OP'; value: string }).value)
      ) {
        const op = (consume() as { type: 'OP'; value: string }).value;
        const right = parseMulDiv();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const result = parseAddSub();
    if (pos < tokens.length) throw new Error('Trailing unexpected tokens');
    if (!Number.isFinite(result)) return { ok: false, error: 'Non-finite calculation' };
    return { ok: true, value: Number(result.toFixed(6)) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid formula' };
  }
}
