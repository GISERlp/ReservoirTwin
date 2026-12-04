# 闸口、泄槽与下游水面验收

## 开闸近景

二号闸开启。水从闸叶下方贴着门槛流出，纵断面在泄槽起点连续弯下。水层有厚薄和圆滑侧缘，表面起伏随时间前进。坝坡上的水纹顺坡拉长，白沫断续分布。 [开闸近景](gate-close-up.png)

## 下游衔接

水层在坡脚逐渐收薄，撞水处有可见飞溅和局部翻滚的白沫。泡沫向下游扩散，边缘渐隐，河面反光仍可见。 [下游衔接](downstream-connection.png)

## 复验

Windows PowerShell

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
```

在本地生产预览打开 `/reservoir/jiudianxia?scene=virtual`，选「下游」，仅开启二号闸。滚轮拉近观察闸口，略微拉远并斜视坡脚查看水层入河。两张图在 Chrome 实际渲染后截取。水层和飞溅均为虚拟演示，纵断面测试覆盖门槛、泄槽转折、坡脚及入河连续性。

生产构建、149 项单元测试和 Chrome 回归通过。Chrome 回归确认单孔开闸、构件点选与相机操作可用，无页面或着色器错误。本机 NVIDIA GPU 的 13 帧样本间隔中位数为 6.9 ms。开闸与浪花录像保留在本目录的本地文件 `slope-motion-review.mp4`。跨设备性能为 NOT_RUN。
