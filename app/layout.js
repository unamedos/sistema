import "./globals.css";

export const metadata = {
  title: "Pago Móvil",
  description: "Sistema de registro",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>
        {children}
      </body>
    </html>
  );
}