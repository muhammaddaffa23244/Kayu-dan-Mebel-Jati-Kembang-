"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

/*
 * Google Analytics 4 (Subbab 1.1 & 2.7): mengamati jumlah pengguna, views,
 * keterlibatan, dan aktivitas konversi (view_item, add_to_cart, begin_checkout, purchase).
 * Aktif hanya bila Measurement ID diisi Superadmin di Pengaturan Website.
 */

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    gtag?: Gtag;
    dataLayer?: unknown[];
  }
}

export function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(measurementId)});`}
      </Script>
    </>
  );
}

/** Mengirim satu event GA4 saat halaman dimuat (mis. setelah produk ditambahkan ke keranjang). */
export function TrackEvent({ name, params }: { name: string; params?: Record<string, unknown> }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    let tries = 0;
    const fire = () => {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, params ?? {});
      } else if (tries++ < 20) {
        setTimeout(fire, 250); // menunggu skrip gtag selesai dimuat
      }
    };
    fire();
  }, [name, params]);
  return null;
}
