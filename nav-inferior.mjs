// Menu inferior do colaborador: só o app instalado (PWA) no Android precisa da folga extra
// acima da barra de botões do sistema (teste no Galaxy A15, ver docs/MENU-INFERIOR-MOBILE.md).
// No navegador e no iPhone a área segura do aparelho já resolve.
export function isAndroidInstalledApp(userAgent, standalone) {
  return standalone === true && /android/i.test(String(userAgent || ""));
}
