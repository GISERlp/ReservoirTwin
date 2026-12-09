# 候选 tokens 静态对比度校验

按 sRGB 相对亮度公式计算纯色不透明组合。此检查不代表实际网页已满足 WCAG，半透明浮层、地图背景、浏览器状态、图表及焦点仍须人工与自动化测试。

| 前景 | 背景 | 比值 | 目标 | 状态 |
|---|---|---:|---:|---|
| text | surface | 16.03:1 | 4.5:1 | PASS |
| textSecondary | surface | 7.69:1 | 4.5:1 | PASS |
| textMuted | surface | 5.43:1 | 4.5:1 | PASS |
| textMuted | canvas | 5.02:1 | 4.5:1 | PASS |
| accent | surface | 6.35:1 | 4.5:1 | PASS |
| onAccent | accent | 6.35:1 | 4.5:1 | PASS |
| onAccent | accentHover | 8.19:1 | 4.5:1 | PASS |
| onAccent | accentPressed | 10.39:1 | 4.5:1 | PASS |
| success | successSurface | 5.22:1 | 4.5:1 | PASS |
| warning | warningSurface | 5.08:1 | 4.5:1 | PASS |
| danger | dangerSurface | 5.67:1 | 4.5:1 | PASS |
| unknown | unknownSurface | 4.84:1 | 4.5:1 | PASS |
| focus | surface | 6.35:1 | 3:1 | PASS |
| borderInteractive | surface | 3.65:1 | 3:1 | PASS |
| borderInteractive | canvas | 3.37:1 | 3:1 | PASS |
