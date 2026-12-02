/**
 * Graph string parsers and circular layout generators for undirected and weighted graphs.
 */

export interface ParsedUndirectedGraph {
  edges: [string, string][];
  vertices: string[];
  err: string;
}

export function parseUndirectedGraph(input: string, maxVertices = 16): ParsedUndirectedGraph {
  const tokens = input
    .replace(/\s*(->|→|–|—)\s*/g, '-')
    .replace(/\s*-\s*/g, '-')
    .split(/[,;]+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap((group) => {
      const parts = group.split(/\s+/);
      return parts.length === 2 && !group.includes('-') ? [parts.join('-')] : parts;
    });

  const edges: [string, string][] = [];
  const vertices: string[] = [];

  for (const token of tokens) {
    const parts = token.split('-');
    if (parts.length > 2 || parts.some((x) => !/^\w{1,8}$/.test(x))) {
      return {
        edges,
        vertices,
        err: `"${token}" is not valid. Write edges like A-B or 1-2 (letters or digits, up to 8 characters).`,
      };
    }
    if (parts.length === 2 && parts[0] === parts[1]) {
      return {
        edges,
        vertices,
        err: `"${token}" is a self-loop. Use two different vertices.`,
      };
    }
    parts.forEach((v) => {
      if (!vertices.includes(v)) vertices.push(v);
    });
    if (
      parts.length === 2 &&
      !edges.some(
        ([a, b]) =>
          (a === parts[0] && b === parts[1]) || (a === parts[1] && b === parts[0])
      )
    ) {
      edges.push([parts[0], parts[1]]);
    }
  }

  if (!vertices.length) {
    return { edges, vertices, err: 'Enter some edges, for example A-B, B-C, C-A.' };
  }
  if (vertices.length > maxVertices) {
    return {
      edges,
      vertices,
      err: `Use at most ${maxVertices} vertices (you entered ${vertices.length}).`,
    };
  }
  return { edges, vertices, err: '' };
}

export interface ParsedWeightedGraph {
  edges: [string, string][];
  weights: Record<string, number>;
  vertices: string[];
  err: string;
}

export function parseWeightedGraph(input: string, maxVertices = 14): ParsedWeightedGraph {
  const tokens = input
    .replace(/\s*([-:])\s*/g, '$1')
    .split(/[,;\s]+/)
    .filter(Boolean);

  const edges: [string, string][] = [];
  const weights: Record<string, number> = {};
  const vertices: string[] = [];

  for (const token of tokens) {
    const match = /^(\w{1,8})-(\w{1,8}):(\d+(?:\.\d+)?)$/.exec(token);
    if (!match) {
      return {
        edges,
        weights,
        vertices,
        err: `"${token}" is not valid. Write A-B:4 (two vertices, then a non-negative weight).`,
      };
    }
    const [, a, b, wStr] = match;
    if (a === b) {
      return {
        edges,
        weights,
        vertices,
        err: `"${token}" is a self-loop. Use two different vertices.`,
      };
    }
    if (edges.some(([u, v]) => (u === a && v === b) || (u === b && v === a))) {
      return {
        edges,
        weights,
        vertices,
        err: `Edge ${a}-${b} is repeated. List each undirected edge once.`,
      };
    }
    [a, b].forEach((v) => {
      if (!vertices.includes(v)) vertices.push(v);
    });
    edges.push([a, b]);
    weights[`${a}|${b}`] = Number(wStr);
  }

  if (!edges.length) {
    return {
      edges,
      weights,
      vertices,
      err: 'Enter weighted edges, for example A-B:4, B-C:2, A-C:7.',
    };
  }
  if (vertices.length > maxVertices) {
    return {
      edges,
      weights,
      vertices,
      err: `Use at most ${maxVertices} vertices (you entered ${vertices.length}).`,
    };
  }

  return { edges, weights, vertices, err: '' };
}

export function circularLayout(
  vertices: string[],
  cx = 220,
  cy = 155,
  rx = 135,
  ry = 110
): Record<string, [number, number]> {
  const positions: Record<string, [number, number]> = {};
  const count = Math.max(1, vertices.length);
  vertices.forEach((v, idx) => {
    const angle = (2 * Math.PI * idx) / count - Math.PI / 2;
    positions[v] = [
      Math.round(cx + rx * Math.cos(angle)),
      Math.round(cy + ry * Math.sin(angle)),
    ];
  });
  return positions;
}

export function edgeKey(a: string, b: string): string {
  return `${a}|${b}`;
}
