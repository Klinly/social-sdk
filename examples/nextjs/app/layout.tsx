export const metadata = {
  title: "social-sdk Next.js example",
  description: "Minimal Next.js integration with social-sdk mock provider",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
