/** This computer's address on the home network, preferring the ranges home routers hand out. */
export function lanAddress(interfaces) {
  const all = Object.values(interfaces).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
  return ['192.168.', '10.', '172.'].map((start) => all.find((a) => a.startsWith(start))).find(Boolean) ?? all[0];
}
