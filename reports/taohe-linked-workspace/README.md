# 洮河数字孪生联动验收

`/overview` 进入洮河流域总览。点击地图标记或左侧设施，进入该设施的定位视角；九甸峡可继续进入枢纽三维。底部导航始终保留，右侧工程资料随选中设施更新。选择和视角写入地址，支持分享及浏览器后退。海甸峡显示工程资料和资料坐标范围，三维为待建状态。

地图虚线和梯级关系卡用于展示工程资料所述的上下游关系。虚线端点取给定坝址与资料范围的中心，依据的是设施关系，空间线形为示意。九甸峡三维继续使用材质版 GLB，现场地理配准待核。旧黄河上游演示通过 `/overview?demo=1` 访问。

Windows PowerShell 复现：

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '生产构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-jiudianxia.mjs
```

浏览器测试输出流域与三维场景截图及 `three-smoke.json`。模型性能长时采样和本轮操作录像为 NOT_RUN。
