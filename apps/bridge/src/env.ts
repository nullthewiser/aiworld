// What the bridge is told by its environment. No default secrets: they must be set.
export function settings(env: Partial<Record<string, string>>) {
  // BRIDGE_WORLDS is "name:secret,name:secret".
  const tokens = Object.fromEntries((env.BRIDGE_WORLDS ?? '').split(',').filter(Boolean).map((p): [string, string] => {
    const [world, ...secret] = p.split(':');
    return [String(world), secret.join(':')];
  }));
  return { tokens, adminToken: env.BRIDGE_ADMIN_TOKEN ?? '', host: env.HOST ?? '127.0.0.1', port: Number(env.PORT ?? 8095) };
}
