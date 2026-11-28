# 老恶魔交易系统 Dashboard V1.1

可部署的 BTC/ETH 交易辅助终端。包含 Binance 公共行情、K线图、策略条件提示、仓位风险计算器、利润阶梯保护和交易前检查表。

## 功能
- BTC/ETH 24h ticker（经 Next API route 请求 Binance）
- BTC/ETH K线（15m / 1h / 4h / 1d）
- TradingView Lightweight Charts
- 策略卡片：趋势突破 / 趋势回调 / 极端反转（目前为规则说明和示意评分，不是实时自动信号）
- 仓位计算：风险金额、止损距离、名义仓位、保证金估算、数量、R:R、目标盈利
- 阶梯式盈利提取
- 本地交易检查清单

## 本地运行
需安装 Node.js 20.9+。

```bash
npm install
npm run dev
```
浏览器打开 http://localhost:3000

## 部署到 Vercel
1. 解压项目并上传到 GitHub 新建仓库。
2. 登录 Vercel，选择 Add New → Project，导入该 GitHub repo。
3. Framework Preset 选择 Next.js（通常自动识别）。
4. 无需配置环境变量，点击 Deploy。
5. 部署后打开分配的域名。

## 数据与限制
- 数据来自 Binance 公共 API，不需要 API Key，也不连接账户。
- 部分网络/地区可能无法访问 Binance API；若行情显示连接失败，可改用其他公开数据源。
- 策略模块的分数是展示占位，不是经过历史回测的信号。不要把它当作买卖指令。
- 风险计算未纳入手续费、资金费率、滑点、合约规格差异或强平价格。
- V1.1 不执行交易，不存储用户数据。

## 下一阶段
V1.2：自动读取 D1/4H/1H OHLCV，计算 EMA、市场结构、ATR、成交量相对值，生成透明的多周期评分和条件状态。
V1.3：策略信号提醒与交易日志。
V2：历史回测、风险限制和可选 Telegram 提醒。自动交易另行评估并默认关闭。
