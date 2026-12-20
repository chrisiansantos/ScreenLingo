export interface UrlCaptureCheck {
  allowed: boolean;
  reasonTitle?: string;
  reasonDetail?: string;
}

const RESTRICTED_PROTOCOLS = [
  'chrome:',
  'chrome-extension:',
  'chrome-search:',
  'devtools:',
  'edge:',
  'about:',
  'view-source:',
  'data:',
  'javascript:',
];

const RESTRICTED_HOSTS = [
  'chrome.google.com/webstore',
  'chromewebstore.google.com',
  'addons.mozilla.org',
  'microsoftedge.microsoft.com/addons',
];

export function checkUrlCapturable(rawUrl: string | undefined): UrlCaptureCheck {
  if (!rawUrl || !rawUrl.trim()) {
    return {
      allowed: false,
      reasonTitle: 'Página no compatible con captura',
      reasonDetail:
        'Chrome no expone contenido capturable en esta pestaña. Abre una página web normal e inténtalo de nuevo.',
    };
  }

  const lower = rawUrl.trim().toLowerCase();

  for (const proto of RESTRICTED_PROTOCOLS) {
    if (lower.startsWith(proto)) {
      return {
        allowed: false,
        reasonTitle: 'Página interna protegida por Chrome',
        reasonDetail:
          'Por seguridad, Google Chrome impide que las extensiones dibujen herramientas de selección o capturen páginas internas del navegador (como chrome:// o la página de nueva pestaña). Cambia a una página web normal para usar ScreenLingo.',
      };
    }
  }

  for (const hostPath of RESTRICTED_HOSTS) {
    if (lower.includes(hostPath)) {
      return {
        allowed: false,
        reasonTitle: 'Tienda de extensiones protegida',
        reasonDetail:
          'Google Chrome restringe la ejecución de extensiones dentro de Chrome Web Store. Abre cualquier otro sitio web para usar ScreenLingo.',
      };
    }
  }

  if (lower.startsWith('file://')) {
    return {
      allowed: true,
      reasonTitle: 'Archivo local',
      reasonDetail:
        'Si ves un error en archivos locales (file://), activa «Permitir acceso a las URL de archivo» en los detalles de ScreenLingo en chrome://extensions/.',
    };
  }

  return { allowed: true };
}
