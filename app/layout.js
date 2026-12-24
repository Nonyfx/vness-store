import "./globals.css";
import PressFeedback from "../components/PressFeedback";
import { Cormorant_Garamond, Manrope } from "next/font/google";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], variable: "--serif" });
const sans = Manrope({ subsets: ["latin"], variable: "--sans" });

export const metadata = {
  metadataBase: new URL("https://vness-store.vercel.app"),
  title: "VNESS | Jewelry & Watches",
  description: "Hand-picked pieces for everyday shine, delivered across Nigeria.",
  icons: { icon: "/icon.png", apple: "/brand/vness-logo.png" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={serif.variable + " " + sans.variable + " bg-background"}>
      <body>{children}<PressFeedback /></body>
    </html>
  );
}
