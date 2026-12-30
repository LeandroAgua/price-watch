// Minimal robots.txt support: the "*" group, wildcards, longest match wins.
export function parseRobots(text) {
  const rules = [];
  let agents = [];
  let inRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const match = raw.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2];
    if (key === "user-agent") {
      if (inRules) agents = [];
      inRules = false;
      agents.push(value);
    } else if (key === "allow" || key === "disallow") {
      inRules = true;
      if (value && agents.includes("*")) rules.push({ allow: key === "allow", path: value });
    }
  }
  return rules;
}

function matches(pattern, path) {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (const part of parts.slice(1, -1)) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  if (parts.length === 1) return !anchored || at === path.length;
  const last = parts.at(-1);
  return anchored ? path.length - last.length >= at && path.endsWith(last) : path.indexOf(last, at) >= 0;
}

export function isAllowed(rules, url) {
  const { pathname, search } = new URL(url);
  let best = { allow: true, path: "" };
  for (const rule of rules) {
    if (!matches(rule.path, pathname + search)) continue;
    const longer = rule.path.length - best.path.length;
    if (longer > 0 || (longer === 0 && rule.allow)) best = rule;
  }
  return best.allow;
}
