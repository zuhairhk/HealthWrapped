let Haptics: any = null;
try { Haptics = require('react-native-haptic-feedback').default; } catch {}

export function lightTap() {
  try { Haptics?.trigger('impactLight', { enableVibrateFallback: false }); } catch {}
}
