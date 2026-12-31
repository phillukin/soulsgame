'use strict';

// THE THRESHOLD: where the Emberwood goes over into the Undead Caves. The road runs in under the rock (js/ways.js draws it) and becomes the caves' tunnel.
// Both regions hold the same stretch of it, so nothing is seen when crossSeam() (js/passages.js) swaps them. dx, dy: where the caves' tunnel lies in the hub.
// Quiet on both sides of the seam: no enemies, loot or shrines from the mouth to x 1230 of the caves, because only the region you are in has those.
const TUNNEL_COPY = { dx: 25230, dy: 1300, from: -1080 }; // from: how far left the painted tunnel shows; further out the picture of the mouth covers everything
{
  const { hub, undead_caves: caves } = REGIONS, { dx, dy } = TUNNEL_COPY, x = 200, y = 1000, open = () => !introEscaped; // until the explosive from the Undead Castle
  hub.tunnelCopy = TUNNEL_COPY;
  caves.platforms.filter(p => p.style === 'tunnel' && p.x < 2400).forEach(p => hub.platforms.push({ ...p, x: p.x + dx, y: p.y + dy }));
  caves.slopes.filter(s => s.style === 'tunnel' && s.x1 < 2100).forEach(s => hub.slopes.push({ ...s, x1: s.x1 + dx, x2: s.x2 + dx, y1: s.y1 + dy, y2: s.y2 + dy }));
  hub.seams = [...(hub.seams || []), { x: x + dx, y: y + dy, side: 1, to: 'undead_caves', dx: -dx, dy: -dy, surface: true, open }];
  caves.seams = [{ x, y, side: -1, to: 'hub', dx, dy, surface: true, open }];
}
