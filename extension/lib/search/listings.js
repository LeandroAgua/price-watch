import { dataBlocks } from "../readers/html.js";

/** Every entry of this type in the page's standard data, whatever it is inside of. */
export function listings(html, type) {
  const found = [];
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    if (node["@type"] === type) return void found.push(node);
    Object.values(node).forEach(walk);
  };
  for (const block of dataBlocks(html)) walk(block);
  return found;
}
