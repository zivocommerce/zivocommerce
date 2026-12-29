/**
 * Safari before 15 ignores `aspect-ratio`, so frames that size themselves
 * from that property collapse. Emit a padding spacer those browsers can use.
 *
 * Percentage padding on the frame itself is relative to the parent width, so
 * the spacer lives on `::before` and sizes against the frame. Replaced
 * elements such as iframes cannot generate `::before`; those get a
 * content-box padding fallback instead.
 */

const SUPPORTS_QUERY = "not (aspect-ratio: 1 / 1)";

function parseRatio(raw) {
  const value = String(raw)
    .trim()
    .replace(/\s*!important\s*$/i, "")
    .trim();
  if (!value || /^auto\b/i.test(value)) return null;

  const parts = value.split("/").map((part) => part.trim());
  let width;
  let height;
  if (parts.length === 1) {
    width = Number(parts[0]);
    height = 1;
  } else if (parts.length === 2) {
    width = Number(parts[0]);
    height = Number(parts[1]);
  } else {
    return null;
  }

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return null;
  }

  return (height / width) * 100;
}

function formatPadding(percent) {
  const rounded = Math.round(percent * 10000) / 10000;
  return `${rounded}%`;
}

function isInsideFallback(rule) {
  let parent = rule.parent;
  while (parent) {
    if (
      parent.type === "atrule" &&
      parent.name === "supports" &&
      parent.params.includes("aspect-ratio")
    ) {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

function splitSelectors(selector) {
  const parts = [];
  let current = "";
  let depth = 0;
  for (const ch of selector) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (ch === "," && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function isIframeSelector(selector) {
  return splitSelectors(selector).every((part) => /\biframe\b/i.test(part));
}

function withPseudo(selector, pseudo) {
  return splitSelectors(selector)
    .map((part) => `${part}${pseudo}`)
    .join(", ");
}

function ruleHasAspectRatio(rule) {
  let found = false;
  rule.walkDecls("aspect-ratio", () => {
    found = true;
  });
  return found;
}

function supportsHasFallback(node, rule) {
  if (
    node.type !== "atrule" ||
    node.name !== "supports" ||
    node.params !== SUPPORTS_QUERY
  ) {
    return false;
  }

  const spacerSelector = withPseudo(rule.selector, "::before");
  let found = false;
  node.walkRules((inner) => {
    if (inner.selector === rule.selector || inner.selector === spacerSelector) {
      found = true;
    }
  });
  return found;
}

function fallbackAlreadyPresent(rule) {
  // Nested children flatten between a frame and its manual fallback, so look
  // ahead until the next aspect-ratio rule instead of only checking next().
  let next = rule.next();
  while (next) {
    if (supportsHasFallback(next, rule)) return true;
    if (next.type === "rule" && ruleHasAspectRatio(next)) return false;
    next = next.next();
  }
  return false;
}

function createFallback(rule, padding, postcss) {
  const supports = postcss.atRule({
    name: "supports",
    params: SUPPORTS_QUERY,
  });

  if (isIframeSelector(rule.selector)) {
    const iframeRule = postcss.rule({ selector: rule.selector });
    iframeRule.append(
      postcss.decl({ prop: "box-sizing", value: "content-box" }),
      postcss.decl({ prop: "height", value: "0" }),
      postcss.decl({ prop: "padding-bottom", value: padding }),
    );
    supports.append(iframeRule);
    return supports;
  }

  const frameRule = postcss.rule({ selector: rule.selector });
  frameRule.append(postcss.decl({ prop: "position", value: "relative" }));

  const spacerRule = postcss.rule({
    selector: withPseudo(rule.selector, "::before"),
  });
  spacerRule.append(
    postcss.decl({ prop: "content", value: '""' }),
    postcss.decl({ prop: "display", value: "block" }),
    postcss.decl({ prop: "width", value: "100%" }),
    postcss.decl({ prop: "padding-top", value: padding }),
    postcss.decl({ prop: "pointer-events", value: "none" }),
  );

  supports.append(frameRule, spacerRule);
  return supports;
}

module.exports = () => ({
  postcssPlugin: "postcss-aspect-ratio-fallback",
  Rule(rule, { postcss }) {
    if (isInsideFallback(rule) || fallbackAlreadyPresent(rule)) return;

    let ratioDecl = null;
    rule.walkDecls("aspect-ratio", (decl) => {
      ratioDecl = decl;
    });
    if (!ratioDecl) return;

    const percent = parseRatio(ratioDecl.value);
    if (percent == null) return;

    rule.after(createFallback(rule, formatPadding(percent), postcss));
  },
});

module.exports.postcss = true;
