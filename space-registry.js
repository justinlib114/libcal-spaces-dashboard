"use strict";
const { timingSafeEqual } = require("node:crypto");

function createSpaceRegistry(tokens) {
  let spaces = new Map();
  return {
    replace(items) {
      spaces = new Map(items.map(item => [String(item.id), String(item.name || "Unnamed space")]));
    },
    has: id => spaces.has(String(id)),
    name: id => spaces.get(String(id)),
    all: () => Array.from(spaces, ([eid, name]) => ({ eid, name })),
    tablets: () => Array.from(spaces, ([eid, name]) => ({ eid, name })).filter(p => tokens.has(p.eid)),
    hasTablet: id => spaces.has(String(id)) && tokens.has(String(id)),
    verifyToken(id, candidate) {
      // Restrict even the anonymous polling endpoints to configured, discovered spaces.
      const token = spaces.has(String(id)) && tokens.get(String(id));
      return typeof token === "string" && typeof candidate === "string" &&
        /^[a-f0-9]{64}$/i.test(candidate) &&
        timingSafeEqual(Buffer.from(token, "hex"), Buffer.from(candidate, "hex"));
    }
  };
}
module.exports = { createSpaceRegistry };
