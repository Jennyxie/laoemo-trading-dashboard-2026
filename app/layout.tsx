import "./globals.css";
export const metadata = {
  title: "老恶魔交易系统 | BTC/ETH Dashboard",
  description: "BTC/ETH market monitor, strategy scanner, risk and capital management dashboard."
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}