import "./globals.css";
import type { Metadata } from "next";
import localFont from "next/font/local";

/* Nunito Sans (the brand's web substitute for Avenir), served from this site. Open Font Licence: src/fonts/OFL-LICENSE.txt */
const nunito = localFont({
  variable: "--font-nunito", display: "swap",
  src: [
    { path: "../fonts/nunito-sans-latin-400-normal.woff2", weight: "400" }, { path: "../fonts/nunito-sans-latin-ext-400-normal.woff2", weight: "400" },
    { path: "../fonts/nunito-sans-latin-600-normal.woff2", weight: "600" }, { path: "../fonts/nunito-sans-latin-ext-600-normal.woff2", weight: "600" },
    { path: "../fonts/nunito-sans-latin-700-normal.woff2", weight: "700" }, { path: "../fonts/nunito-sans-latin-ext-700-normal.woff2", weight: "700" },
    { path: "../fonts/nunito-sans-latin-800-normal.woff2", weight: "800" }, { path: "../fonts/nunito-sans-latin-ext-800-normal.woff2", weight: "800" }
  ]
});
export const metadata: Metadata = { title: "SocEnt 360 · the^delta", robots: { index: false, follow: false }, icons: { icon: "/favicon.svg" } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-GB" className={nunito.variable}><body>{children}</body></html>;
}
