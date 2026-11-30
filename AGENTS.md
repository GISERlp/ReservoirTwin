# ReservoirTwin 工程代理约束

本文件基于 `ReservoirTwin_Handoff_20261130/AGENTS.md` 建立，适用于本仓库全部开发与验收阶段。

- 当前优先级：已确认的文字边界与两主页面布局 `A01`/`A02`，Industrial HUD 视觉 `H01`–`H05`；旧图和外部图仅参考。不得以图内虚构数字或菜单扩充需求。
- UI 组件必须可编辑、可交互、有 Props/Events/Slots；禁止把整页图嵌入页面代替实现。
- `frontend/src/twin-ui/` 是独立公共层，禁止导入 `modules/`、业务 store、业务 API、Cesium、Three.js；场景过渡视觉可共用，三维加载和相机由引擎适配器管理。
- 两条正式业务主路由：`/overview` 与 `/reservoir/:reservoirId`；单库业务模式平级切换（`monitor` / `video` / `simulation`），空间场景独立状态。开发预览路由 `/dev/twin-ui` 不进入生产构建。
- UI 先行、后填内容；框架阶段（P0–P5）禁止实现后端、水动力模型、真实设备控制、虚假监测/告警或生产视频流。
- 禁止复制外部专有素材或未审查源码（尤其既有项目 OpenFloodLab AGPL-3.0-only vendor 代码）；须记录依赖及资产许可，安全存放真实数据与密钥。
- 使用 `npm` 与锁定文件 `package-lock.json`；禁止随意升级已通过 Gate 的依赖，升级须记录版本及理由。
- 操作前检查 `git status`，保护工作树；未经授权不得推送 `main`、公开仓库、删除或覆盖用户文件。不得提交大数据/模型原件、凭证、`.env`、本地缓存或构建输出。
- 每阶段输出可复现命令、测试报告、截图/录像、性能采样（适用时）与缺陷清单；无实测证据标注 `NOT_RUN`。
- 遇到可隔离问题记录 `BLOCKED` 并继续不受影响的工作；重大安全/许可/架构冲突立即停止并报告。完成指定 Gate 后 `STOP`，等待人工确认。
