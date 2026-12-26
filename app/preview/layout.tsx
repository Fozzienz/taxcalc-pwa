import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Preview",
};

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`nextjs-portal{display:none!important}`}</style>
      {children}
    </>
  );
}
