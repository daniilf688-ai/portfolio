import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'io.github.daniilf688.planner',
  appName: 'Мой Планер',
  webDir: 'dist',
  backgroundColor: '#f6f7fb',
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#f6f7fb',
  },
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
}

export default config
