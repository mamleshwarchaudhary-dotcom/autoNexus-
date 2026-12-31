import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1e5eff] text-white text-xs font-semibold hover:bg-[#1449d6] transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        Install Mobile App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowIOSGuide(true)}
        className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-white/20 text-white text-xs font-medium hover:bg-white/10 transition-colors whitespace-nowrap"
      >
        <Smartphone className="w-3.5 h-3.5" />
        {isIOS ? 'Install on iOS' : 'Mobile App (PWA)'}
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white text-[#0d1520] rounded-xl max-w-md w-full p-6 border border-[#e2e6ec]">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-display text-lg font-bold">Install autoNexus on Mobile</h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1 text-[#526072] hover:text-[#0d1520]"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-2 text-sm text-[#526072] leading-relaxed">
              autoNexus runs as an installable Progressive Web App (PWA) sharing the exact same database,
              authentication, and inventory as the desktop marketplace.
            </p>
            <div className="mt-4 space-y-2 text-sm text-[#0d1520]">
              <p><strong>iPhone / iPad (Safari):</strong> Tap <em>Share</em>, then choose <em>Add to Home Screen</em>.</p>
              <p><strong>Android (Chrome):</strong> Open the browser menu and select <em>Install App</em> or <em>Add to Home screen</em>.</p>
              <p className="text-xs text-[#526072] pt-2 border-t border-[#e2e6ec]">
                Packaging note: This web app is not yet a store-published Android APK/iOS IPA. Use Capacitor with the built <code>dist/</code> bundle for native store packaging.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full py-2.5 rounded-lg bg-[#0d1520] text-white text-sm font-semibold hover:bg-[#1e5eff] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
