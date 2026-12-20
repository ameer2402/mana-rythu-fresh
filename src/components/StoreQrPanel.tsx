import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Copy, Check, Download, Printer, MessageCircle, ExternalLink } from 'lucide-react';
import { StoreSettings } from '../types';
import { buildWhatsAppUrl, formatINR } from '../utils/format';

interface StoreQrPanelProps {
  settings: StoreSettings;
}

export function StoreQrPanel({ settings }: StoreQrPanelProps) {
  const [customUrl, setCustomUrl] = useState(() =>
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://mana-rythu-fresh.ameerkhan20241a0497.workers.dev'
  );
  const [copied, setCopied] = useState(false);
  const qrWrapperRef = useRef<HTMLDivElement>(null);

  const storeUrl = customUrl.trim() || 'https://mana-rythu-fresh.ameerkhan20241a0497.workers.dev';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadPng = () => {
    const canvas = qrWrapperRef.current?.querySelector('canvas');
    if (!canvas) return;
    // Render a crisp branded printable PNG poster
    const out = document.createElement('canvas');
    out.width = 900;
    out.height = 1150;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = '#fafbf8';
    ctx.fillRect(0, 0, out.width, out.height);

    // Top green header
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, out.width, 230);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(settings.store_name_en, out.width / 2, 105);

    ctx.fillStyle = '#bbf7d0';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(settings.store_name_te, out.width / 2, 160);

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Karimnagar • Fresh Daily Vegetables', out.width / 2, 205);

    // Scan headline
    ctx.fillStyle = '#1c1917';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText('Scan to Order Fresh!', out.width / 2, 315);

    // White QR card
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(210, 355, 480, 480);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 8;
    ctx.strokeRect(210, 355, 480, 480);

    // Draw QR scaled cleanly
    ctx.drawImage(canvas, 240, 385, 420, 420);

    // URL text
    ctx.fillStyle = '#15803d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(storeUrl.replace(/^https?:\/\//, ''), out.width / 2, 885);

    // Features strip
    ctx.fillStyle = '#44403c';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(
      `Free Delivery Above ${formatINR(settings.free_delivery_above)}  •  ₹0 Handling Fee`,
      out.width / 2,
      955
    );
    ctx.font = '24px sans-serif';
    ctx.fillText('COD & UPI Accepted  •  Morning & Evening Slots', out.width / 2, 1005);

    // Contact footer
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 1055, out.width, 95);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`WhatsApp / Call: ${settings.whatsapp_number.replace(/^91/, '')}`, out.width / 2, 1114);

    const link = document.createElement('a');
    link.download = 'mana-rythu-fresh-store-qr.png';
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const shareText = [
    `🥬 *${settings.store_name_en} (${settings.store_name_te})*`,
    `Order fresh daily vegetables in Karimnagar with ₹0 handling fee!`,
    `🚚 Free delivery above ${formatINR(settings.free_delivery_above)} | COD & UPI`,
    '',
    `👉 Order now: ${storeUrl}`,
  ].join('\n');

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Printable Poster Preview */}
      <div className="flex flex-col items-center overflow-hidden rounded-3xl border-2 border-market-800 bg-white shadow-soft">
        <div className="w-full bg-market-800 px-5 py-5 text-center text-white">
          <div className="text-2xl font-extrabold">{settings.store_name_en}</div>
          <div className="mt-0.5 text-base font-bold text-emerald-200">{settings.store_name_te}</div>
          <div className="mt-1 text-xs font-semibold text-amber-200">
            Karimnagar • Fresh Daily Vegetables
          </div>
        </div>

        <div className="flex flex-col items-center px-6 py-6 text-center">
          <h3 className="text-lg font-extrabold text-stone-900">Scan to Open App & Order!</h3>
          <div
            ref={qrWrapperRef}
            className="mt-4 rounded-2xl border-4 border-market-800 bg-white p-3.5 shadow-sm"
          >
            <QRCodeCanvas value={storeUrl} size={220} level="H" includeMargin={false} />
          </div>
          <p className="mt-3 max-w-xs break-all text-xs font-bold text-market-800">
            {storeUrl}
          </p>
          <p className="mt-2 text-xs font-semibold text-stone-600">
            Free delivery above {formatINR(settings.free_delivery_above)} • ₹0 Platform Fee • COD & UPI
          </p>
        </div>

        <div className="w-full bg-market-800 px-4 py-3 text-center text-sm font-extrabold text-white">
          WhatsApp / Call: {settings.whatsapp_number.replace(/^91/, '')}
        </div>
      </div>

      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-card no-print">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900">Store App QR Code & Poster</h2>
          <p className="mt-1 text-xs text-stone-500">
            Print and stick this at your shop, pamphlets, or vegetable bags — anyone who scans it opens your live app directly in their phone browser!
          </p>
        </div>

        <label className="block text-xs font-bold text-stone-700">
          App Link inside QR Code
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://mana-rythu-fresh.ameerkhan20241a0497.workers.dev"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-xs font-semibold outline-none focus:border-market-600 focus:ring-2 focus:ring-market-100"
          />
          <span className="mt-1 block text-[11px] font-normal text-stone-400">
            If you buy a custom `.in` domain later, just paste it here and download a fresh QR.
          </span>
        </label>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-market-800 px-4 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-market-700"
          >
            <Download className="h-4 w-4" />
            Download Printable Poster
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            <Printer className="h-4 w-4" />
            Print Poster
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Link Copied!' : 'Copy Store Link'}
          </button>
          <a
            href={buildWhatsAppUrl(settings.whatsapp_number, shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#1ebe5d]"
          >
            <MessageCircle className="h-4 w-4" />
            Share on WhatsApp
          </a>
        </div>

        <div className="rounded-xl border border-market-200 bg-market-50 p-3 text-xs text-market-900">
          <div className="font-bold">Tip for Customers:</div>
          <p className="mt-1 text-market-800">
            After scanning the QR code, Chrome shows <strong>"Add to Home Screen"</strong> so customers get the app icon right on their phone — no Play Store download needed!
          </p>
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1 font-bold text-market-800 underline"
          >
            Test opening link <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
