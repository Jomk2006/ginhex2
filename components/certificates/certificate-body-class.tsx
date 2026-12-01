"use client";

import { useEffect } from "react";

/** Marks <body> so print CSS can hide the site chrome on the certificate page only. */
export function CertificateBodyClass() {
  useEffect(() => {
    document.body.classList.add("gx-cert-page");
    return () => document.body.classList.remove("gx-cert-page");
  }, []);
  return null;
}
